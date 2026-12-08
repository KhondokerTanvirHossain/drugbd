package com.niramoy.bddrug.adapter.persistence;
import com.niramoy.bddrug.application.port.CheckQueryPort;
import com.niramoy.bddrug.domain.DdinterCode;
import com.niramoy.bddrug.domain.PublicMode;
import org.springframework.r2dbc.core.DatabaseClient;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;
import java.util.*;

/**
 * Four set-based queries per check: products (with their public label, ReviewSql.publicLabelOf, §7.4.1), ingredients,
 * DDInter codes (with their ddinter_drug row), then pairs among those codes.
 */
@Component
public class R2dbcCheckAdapter implements CheckQueryPort {
    private final DatabaseClient db;
    private final PairReviewReader pairReviews;
    private final PublicMode mode;
    public R2dbcCheckAdapter(DatabaseClient db, PairReviewReader pairReviews, PublicMode mode) {
        this.db = db;
        this.pairReviews = pairReviews;
        this.mode = mode;
    }

    private record CodeRow(String bdsId, DdinterCode code, boolean listed, String name) {}
    private record Codes(Map<String, List<DdinterCode>> byBds, Set<String> listed, Map<String, String> names) {}

    @Override public Mono<CheckData> load(List<String> conceptIds) {
        String[] ids = conceptIds.toArray(String[]::new);
        Mono<List<ProductRow>> products = db.sql("""
                SELECT bp.concept_id, bp.trade_name, bp.generic_content_raw, cd.route, %s AS review
                FROM curated.brand_product bp LEFT JOIN curated.clinical_drug cd ON cd.bdc_id = bp.bdc_id
                WHERE bp.concept_id = ANY(:ids)""".formatted(ReviewSql.publicLabelOf("bp.concept_id", mode)))
            .bind("ids", ids)
            .map(r -> new ProductRow(r.get("concept_id", String.class), r.get("trade_name", String.class),
                r.get("generic_content_raw", String.class), r.get("route", String.class),
                r.get("review", String.class)))
            .all().collectList();
        Mono<List<IngredientRow>> ingredients = db.sql("""
                SELECT bpi.concept_id, bpi.xm_code, bpi.ingredient_name, s.bds_id, curated.display_name(s.bds_id, s.preferred_name) AS preferred_name, ic.coverage
                FROM curated.brand_product_ingredient bpi
                LEFT JOIN curated.substance_code c ON c.system = 'ICD11_XM' AND c.code = bpi.xm_code
                LEFT JOIN curated.substance s ON s.bds_id = c.bds_id
                LEFT JOIN curated.interaction_coverage ic ON ic.bds_id = s.bds_id
                WHERE bpi.concept_id = ANY(:ids)
                ORDER BY bpi.concept_id, bpi.xm_code""")
            .bind("ids", ids)
            .map(r -> new IngredientRow(r.get("concept_id", String.class), r.get("xm_code", String.class),
                r.get("ingredient_name", String.class), r.get("bds_id", String.class), r.get("preferred_name", String.class),
                r.get("coverage", String.class)))
            .all().collectList();
        return Mono.zip(products, ingredients).flatMap(t -> {
            String[] bds = t.getT2().stream().map(IngredientRow::bdsId).filter(Objects::nonNull).distinct()
                .toArray(String[]::new);
            return codes(bds).flatMap(codes -> Mono.zip(pairs(codes.byBds()),
                    pairReviews.forCodes(codes.byBds().values().stream().flatMap(List::stream).map(DdinterCode::code).toList(), null))
                .map(p -> new CheckData(t.getT1(), t.getT2(), codes.byBds(), codes.listed(), p.getT1(), p.getT2(), codes.names())));
        });
    }

    /**
     * Every DDINTER code of the substances; listed = it has a ddinter_drug row (its full pair list is stored, §7.4);
     * names = DDInter's own name of each listed code.
     */
    private Mono<Codes> codes(String[] bdsIds) {
        if (bdsIds.length == 0) return Mono.just(new Codes(Map.of(), Set.of(), Map.of()));
        return db.sql("""
                SELECT c.bds_id, c.code, c.route_scope, d.ddinter_id IS NOT NULL AS listed, d.name
                FROM curated.substance_code c
                LEFT JOIN curated.ddinter_drug d ON d.ddinter_id = c.code
                WHERE c.system = 'DDINTER' AND c.bds_id = ANY(:bds)""")
            .bind("bds", bdsIds)
            .map(r -> new CodeRow(r.get("bds_id", String.class),
                new DdinterCode(r.get("code", String.class), r.get("route_scope", String.class)),
                Boolean.TRUE.equals(r.get("listed", Boolean.class)), r.get("name", String.class)))
            .all().collectList()
            .map(rows -> {
                Map<String, List<DdinterCode>> byBds = new HashMap<>();
                Set<String> listed = new HashSet<>();
                Map<String, String> names = new HashMap<>();
                for (CodeRow c : rows) {
                    byBds.computeIfAbsent(c.bdsId(), k -> new ArrayList<>()).add(c.code());
                    if (c.listed()) listed.add(c.code().code());
                    if (c.name() != null) names.put(c.code().code(), c.name());
                }
                return new Codes(byBds, listed, names);
            });
    }

    private Mono<List<PairRow>> pairs(Map<String, List<DdinterCode>> codes) {
        String[] all = codes.values().stream().flatMap(List::stream).map(DdinterCode::code).distinct().toArray(String[]::new);
        if (all.length < 2) return Mono.just(List.of());
        return db.sql("""
                SELECT p.ddinter_a, p.ddinter_b, p.severity, p.actions, p.interaction_id, t.interaction, t.management
                FROM curated.ddinter_pair p
                LEFT JOIN curated.ddinter_interaction_text t ON t.interaction_id = p.interaction_id
                WHERE p.ddinter_a = ANY(:codes) AND p.ddinter_b = ANY(:codes)""")
            .bind("codes", all)
            .map(r -> new PairRow(r.get("ddinter_a", String.class), r.get("ddinter_b", String.class),
                r.get("severity", String.class), R2dbcSubstanceAdapter.list(r, "actions"),
                r.get("interaction", String.class), r.get("management", String.class), r.get("interaction_id", String.class)))
            .all().collectList();
    }
}
