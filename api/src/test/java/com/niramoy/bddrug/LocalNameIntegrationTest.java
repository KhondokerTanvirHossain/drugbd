package com.niramoy.bddrug;

import static com.niramoy.bddrug.TestSupport.internal;

import java.sql.DriverManager;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.reactive.AutoConfigureWebTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * D82: a substance whose ICD-11 XM code has a local name in curated.local_name is shown as "{local} ({stored name})" on
 * every surface that shows our substance name, the same string everywhere (the desk joins ingredient and pair names by
 * equality), while names[] and DDInter's own names stay as stored.
 */
@Testcontainers
@SpringBootTest
@AutoConfigureWebTestClient
class LocalNameIntegrationTest {
    @Container static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16");

    @DynamicPropertySource static void props(DynamicPropertyRegistry r) { TestSupport.props(r, pg); }

    static final String SHOWN = "Paracetamol (acetaminophen)";

    @BeforeAll static void seed() throws Exception {
        PilotSeed.migrateAndSeed(pg);
        try (var c = DriverManager.getConnection(pg.getJdbcUrl(), pg.getUsername(), pg.getPassword()); var s = c.createStatement()) {
            s.execute("""
                INSERT INTO curated.local_name (xm_code, icd11_name, local_name, note, decided_on)
                 VALUES ('XM6XF8', 'Acetaminophen', 'Paracetamol', 'test', DATE '2026-12-07'),
                        ('XM5S93', 'Warfarin', NULL, 'test: decided, no local name', DATE '2026-12-07'),
                        ('XM3R26', 'Domperidone', 'Motilone', 'test: a local name no stored name holds', DATE '2026-12-07');
                INSERT INTO ops.batch (batch_id, status, item_count, run_at) VALUES ('L-1','in_review',2,'2026-12-07T08:00:00Z');
                INSERT INTO ops.batch_run (batch_id, run_at, stages, counts, concept_ids) VALUES
                 ('L-1','2026-12-07T08:00:00Z','{dgda,substances,clinical,ddinter}','{}','{}');
                INSERT INTO ops.batch_item (batch_id, source, concept_id, review, note, extracted_at) VALUES
                 ('L-1','DGDA-Drugs','N-1','ok',NULL,'2026-12-07T09:00:00Z'),   -- public, for search
                 ('L-1','DGDA-Drugs','W-1','pending',NULL,'2026-12-07T09:00:00Z');
                INSERT INTO ops.batch (batch_id, status, item_count, run_at) VALUES ('L-2','in_review',1,'2026-12-07T08:00:00Z');
                INSERT INTO ops.batch_run (batch_id, run_at, stages, counts, concept_ids) VALUES
                 ('L-2','2026-12-07T08:00:00Z','{dgda,substances,clinical,ddinter}','{}','{}');
                INSERT INTO ops.batch_item (batch_id, source, concept_id, review, note, extracted_at) VALUES
                 ('L-2','DGDA-Drugs','D-1','ok',NULL,'2026-12-07T09:00:00Z');
                """);
        }
    }

    @Autowired WebTestClient web;

    @Test void theDeskShowsTheSameNameOnTheIngredientAndItsPairs() {
        internal(web).get().uri("/v1/review/batches/L-1/items/N-1").exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.ingredients[0].name").isEqualTo(SHOWN)
            .jsonPath("$.data.ingredients[0].names[?(@.type == 'icd11')].name").isEqualTo(List.of("Acetaminophen"))
            .jsonPath("$.data.ingredients[0].ddinter.chosen[0].name").isEqualTo("Acetaminophen")   // DDInter's own name
            .jsonPath("$.data.batchPairs.pairs[0].substance").isEqualTo(SHOWN)
            .jsonPath("$.data.batchPairs.pairs[0].partnerSubstance").isEqualTo("Warfarin");   // a NULL local name: unchanged
        internal(web).get().uri("/v1/review/batches/L-1/items/W-1").exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.batchPairs.pairs[0].substance").isEqualTo("Warfarin")
            .jsonPath("$.data.batchPairs.pairs[0].partnerSubstance").isEqualTo(SHOWN);
    }

    @Test void thePublicProductAndSubstancePagesShowIt() {
        internal(web).get().uri("/v1/products/N-1?scope=all").exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.clinicalDrug.ingredients[0].name").isEqualTo(SHOWN)
            .jsonPath("$.data.clinicalDrug.displayName").isEqualTo("Acetaminophen 500 mg tablet");   // stored, unchanged
        internal(web).get().uri("/v1/substances/BDS-000005?scope=all").exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.preferredName").isEqualTo(SHOWN)
            .jsonPath("$.data.names[?(@.name == 'Acetaminophen')].nameType").isEqualTo("icd11");
    }

    @Test void searchShowsItAndFindsItByEitherName() {
        for (String q : List.of("paracetamol", "acetaminophen"))
            internal(web).get().uri("/v1/search?scope=all&q={q}", q).exchange().expectStatus().isOk().expectBody()
                .jsonPath("$.data.substances[0].bdsId").isEqualTo("BDS-000005")
                .jsonPath("$.data.substances[0].preferredName").isEqualTo(SHOWN)
                .jsonPath("$.data.substances[0].matchedName").isEqualTo(SHOWN)
                .jsonPath("$.data.substances[0].matchedNameType").isEqualTo("preferred");
    }

    @Test void aProductFoundByItsSubstanceNamesItAsShown() {
        internal(web).get().uri("/v1/search?scope=all&q=acetaminophen").exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.products[?(@.conceptId == 'N-1')].matchedOn").isEqualTo(List.of("substance"))
            .jsonPath("$.data.products[?(@.conceptId == 'N-1')].matchedName").isEqualTo(List.of(SHOWN));
    }

    @Test void searchFindsALocalNameThatNoStoredNameHolds() {
        internal(web).get().uri("/v1/search?scope=all&q=motilone").exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.substances[0].bdsId").isEqualTo("BDS-000004")
            .jsonPath("$.data.substances[0].preferredName").isEqualTo("Motilone (domperidone)")
            .jsonPath("$.data.substances[0].matchedNameType").isEqualTo("preferred")
            .jsonPath("$.data.products[?(@.conceptId == 'D-1')].matchedName").isEqualTo(List.of("Motilone (domperidone)"));
    }

    @Test void theCheckerShowsIt() {
        internal(web).post().uri("/v1/interactions/check?scope=all").contentType(MediaType.APPLICATION_JSON)
            .bodyValue(Map.of("conceptIds", List.of("N-1", "W-1"))).exchange().expectStatus().isOk().expectBody()
            .jsonPath("$.data.products[?(@.conceptId == 'N-1')].substances[0].name").isEqualTo(List.of(SHOWN));
    }
}
