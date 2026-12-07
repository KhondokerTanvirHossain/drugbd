import contextlib
import pathlib
from decimal import Decimal

import psycopg
import pytest
from testcontainers.postgres import PostgresContainer

from bddrug_etl.ddinter.client import DDInterPairRow, InteractWithList, InteractWithRow, severity
from bddrug_etl.ddinter.html import DDInterDrug, InteractionText
from bddrug_etl.parse.names import route_for_dosage_form
from bddrug_etl.jobs import link_pairs
from bddrug_etl.stages.ddinter import LinkStats, _mapped_chosen, link_empty_pairs, map_and_load_ddinter, plan_ddinter
from bddrug_etl.stages.results import SharedChanges, write_stage_results

ROOT = pathlib.Path(__file__).resolve().parents[2]
NONE_NOTE = "No interaction data in DDInter for this substance"

# bds_id, preferred, xm, [(name, name_type)], [drugbank]
SUBSTANCES = [
    ("BDS-000001", "Warfarin", "XM86W0", [("Warfarin", "icd11"), ("Warfarin", "dgda_content")], ["DB00682"]),
    ("BDS-000002", "Acetylsalicylic acid", "XM4G06",
     [("Acetylsalicylic acid", "icd11"), ("Aspirin", "dgda_content"), ("Aspirin", "rxnorm")], ["DB00945"]),
    ("BDS-000003", "Simvastatin", "XM7AU9", [("Simvastatin", "icd11")], ["DB00641"]),
    ("BDS-000004", "Chloramphenicol", "XM2TE7", [("Chloramphenicol", "icd11")], ["DB00446"]),
    ("BDS-000005", "Domperidone", "XM3GF5", [("Domperidone", "icd11")], ["DB01184"]),
    ("BDS-000006", "Clarithromycin", "XM1VG4", [("Clarithromycin", "icd11")], ["DB01211"]),
    ("BDS-000007", "Amlodipine", "XM68M5", [("Amlodipine", "icd11")], ["DB00381"]),  # DDInter says DB00382
    ("BDS-000008", "Metformin", "XM0JN5", [("Metformin", "icd11")], []),             # no DRUGBANK code at all
    ("BDS-000009", "Acetaminophen", "XM5DJ7",
     [("Acetaminophen", "icd11"), ("Paracetamol", "dgda_content"), ("Acetaminophen", "rxnorm")], ["DB00316"]),
    ("BDS-000010", "Amoxicillin", "XM7CM1", [("Amoxicillin", "icd11"), ("Amoxycillin", "dgda_content")], ["DB01060"]),
    ("BDS-000011", "Clavulanic acid", "XM2K88", [("Clavulanic acid", "icd11"), ("clavulanate", "rxnorm")], ["DB00766"]),
    # only a 'ddinter'-typed name equals a DDInter entry: that name type must not be used for matching
    ("BDS-000012", "Nomatchium", "XMNM1", [("Nomatchium", "icd11"), ("Warfarin", "ddinter")], []),
    # only the rxnorm name equals a DDInter entry
    ("BDS-000013", "Nomatchium two", "XMNM2", [("Nomatchium two", "icd11"), ("Simvastatin", "rxnorm")], ["DB00641"]),
    ("BDS-000014", "Ciprofloxacin", "XMCIP1", [("Ciprofloxacin", "icd11")], ["DB00537"]),
]
BDS = {s[1]: s[0] for s in SUBSTANCES}
WARF, ASA, SIMVA, CHLOR, DOMP, CLAR, AMLO, METF, NAPA, AMOX, CLAV = (
    BDS[n] for n in ("Warfarin", "Acetylsalicylic acid", "Simvastatin", "Chloramphenicol", "Domperidone",
                     "Clarithromycin", "Amlodipine", "Metformin", "Acetaminophen", "Amoxicillin", "Clavulanic acid"))

# concept_id, dosage form, [xm]
PRODUCTS = [
    ("warf", "Tablet", ["XM86W0"]),
    ("asa", "Tablet", ["XM4G06"]),
    ("simva", "Tablet", ["XM7AU9"]),
    ("clar", "Tablet", ["XM1VG4"]),
    ("chlor_eye", "Eye Drops", ["XM2TE7"]),
    ("chlor_cap", "Capsule", ["XM2TE7"]),
    ("domp", "Tablet", ["XM3GF5"]),
    ("amlo", "Tablet", ["XM68M5"]),
    ("metf", "Tablet", ["XM0JN5"]),
    ("napa", "Tablet", ["XM5DJ7"]),
    ("combo", "Tablet", ["XM2K88", "XM7CM1"]),
    ("mix", "Tablet", ["XM3GF5", "XM86W0"]),
    ("mix2", "Tablet", ["XM3GF5", "XM68M5"]),
    ("nm_ddinter", "Tablet", ["XMNM1"]),
    ("nm_rxnorm", "Tablet", ["XMNM2"]),
    ("noing", "Tablet", []),
    ("nosub", "Tablet", ["XMNONE"]),
    ("chlor_nocd", "Eye Drops", ["XM2TE7"]),   # no clinical drug: the route is unknown
    ("warf_eye", "Eye Drops", ["XM86W0"]),     # a route that has no warfarin entry of its own
    ("cipro_eye", "Eye Drops", ["XMCIP1"]),
    ("cipro_nocd", "Tablet", ["XMCIP1"]),      # no clinical drug
]
# Every other product gets a clinical drug whose route comes from its dosage form, as the clinical stage would set it.
NO_CLINICAL = {"chlor_nocd", "cipro_nocd"}
CIPRO = "BDS-000014"

# Real DDInter list rows (id, name); there is deliberately NO domperidone entry.
DRUG_LIST = [
    ("DDInter79", "Amlodipine"), ("DDInter20", "Acetylsalicylic acid"), ("DDInter1675", "Simvastatin"),
    ("DDInter351", "Chloramphenicol"), ("DDInter352", "Chloramphenicol (ophthalmic)"),
    ("DDInter353", "Chloramphenicol (otic)"), ("DDInter1951", "Warfarin"), ("DDInter1164", "Metformin"),
    ("DDInter14", "Acetaminophen"), ("DDInter393", "Clarithromycin"), ("DDInter394", "Clavulanic acid"),
    ("DDInter83", "Amoxicillin"),
]
# Warfarin / Acetaminophen DrugBank ids are real; the rest are realistic. DDInter79 deliberately mismatches
# the substance's DB00381 (name-only match). DDInter1164 has a DrugBank id but the substance has none.
DRUGBANK = {
    "DDInter1951": "DB00682", "DDInter14": "DB00316", "DDInter20": "DB00945", "DDInter1675": "DB00641",
    "DDInter351": "DB00446", "DDInter352": "DB00446", "DDInter353": "DB00446", "DDInter79": "DB00382",
    "DDInter1164": "DB00331", "DDInter393": "DB01211", "DDInter394": "DB00766", "DDInter83": "DB01060",
}
ATC = {"DDInter1951": ("B01AA03",), "DDInter14": ("N02BE01",), "DDInter20": ("A01AD05", "B01AC06", "N02BA01")}

S, M, N = "synergy", "metabolism", "increase"
GRAPH = {
    "DDInter1951": [("DDInter20", "Acetylsalicylic acid", "major", (S,)), ("DDInter393", "Clarithromycin", "major", ()),
                    ("DDInter14", "Acetaminophen", "moderate", (N,))],
    "DDInter20": [("DDInter1951", "Warfarin", "major", (S,))],
    "DDInter393": [("DDInter1951", "Warfarin", "major", ()), ("DDInter1675", "Simvastatin", "major", (M,))],
    "DDInter1675": [("DDInter393", "Clarithromycin", "major", (M,)), ("DDInter79", "Amlodipine", "moderate", (M,))],
    "DDInter79": [("DDInter1675", "Simvastatin", "moderate", (M,))],
    "DDInter14": [("DDInter1951", "Warfarin", "moderate", (N,))],
}
INTERACTION_ID = {  # unordered pair -> DDInter interaction id
    frozenset(("DDInter1951", "DDInter20")): "50001", frozenset(("DDInter1951", "DDInter393")): "50002",
    frozenset(("DDInter1951", "DDInter14")): "50003", frozenset(("DDInter1675", "DDInter393")): "50004",
    frozenset(("DDInter1675", "DDInter79")): "50005",
}
TEXTS = {
    "50001": InteractionText("Aspirin may increase the anticoagulant effect of warfarin.", "Monitor INR closely.", ("Ref A", "Ref B")),
    "50002": InteractionText("Clarithromycin may increase the INR.", "Reduce the warfarin dose.", ("Ref C",)),
    "50003": InteractionText("High-dose acetaminophen may increase the INR.", "Monitor INR.", ()),
    "50004": InteractionText("Clarithromycin increases simvastatin exposure.", "Avoid the combination.", ("Ref D",)),
    "50005": InteractionText("Amlodipine may increase simvastatin exposure.", "Limit simvastatin to 20 mg.", ("Ref E",)),
}
DISEASES = {"DDInter1951": [{"interaction_id": "8001", "severity": "major", "disease_name": "Peptic ulcer disease",
                             "references": ["Ref F"], "text": "Warfarin may worsen bleeding in peptic ulcer disease."}]}
FOODS = {"DDInter1951": [{"interaction_id": "9001", "severity": "moderate", "food_name": "Vitamin K-rich foods",
                          "references": [], "mechanism": "pharmacodynamic", "management": "Keep intake consistent.",
                          "interaction": "Large changes in vitamin K intake can alter the INR."}]}


class FakeDDInter:
    """Fake DDInterClient. Records every call; ``fail`` maps (method, key) to an exception to raise."""

    def __init__(self, extra_drugs=None, fail=None, one_sided=None, graph_extra=None, interact_extra=None,
                 incomplete=None):
        self.extra = extra_drugs or {}  # id -> (name, drugbank)
        self.fail = fail or {}
        # directed (ddinter_id, partner_id) lookups that find nothing: DDInter's per-drug interact-with
        # lists are not provably symmetric (warfarin: graph 934 rows, interact-with recordsTotal 936)
        self.one_sided = set(one_sided or ())
        self.graph_extra = graph_extra or {}  # id -> extra graph rows (partner_id, name, severity, actions)
        self.interact_extra = interact_extra or {}  # id -> rows only interact-with lists: (partner_id, name, level)
        self.incomplete = set(incomplete or ())     # ids whose interact-with list cannot be read in full
        self.interact_calls = []
        self.drug_list_calls = 0
        self.detail_calls, self.graph_calls, self.disease_calls, self.food_calls = [], [], [], []
        self.pair_calls, self.text_calls = [], []

    def _boom(self, method, key):
        if (method, key) in self.fail:
            raise self.fail[(method, key)]

    def drug_list(self):
        self.drug_list_calls += 1
        return DRUG_LIST + [(i, n) for i, (n, _) in self.extra.items()]

    def drug_detail(self, ddinter_id):
        self.detail_calls.append(ddinter_id)
        self._boom("drug_detail", ddinter_id)
        names = dict(DRUG_LIST) | {i: n for i, (n, _) in self.extra.items()}
        if ddinter_id not in names:
            raise ValueError(f"drug name not found for {ddinter_id}")
        dbid = DRUGBANK.get(ddinter_id) or self.extra.get(ddinter_id, (None, None))[1]
        return DDInterDrug(ddinter_id, names[ddinter_id], ATC.get(ddinter_id, ()), dbid)

    def graph(self, ddinter_id):
        self.graph_calls.append(ddinter_id)
        self._boom("graph", ddinter_id)
        return [DDInterPairRow(*r) for r in GRAPH.get(ddinter_id, []) + self.graph_extra.get(ddinter_id, [])]

    def interact_with(self, ddinter_id):
        """The graph's partners (same severity) plus ``interact_extra``; incomplete for ids in ``incomplete``."""
        self.interact_calls.append(ddinter_id)
        self._boom("interact_with", ddinter_id)
        if ddinter_id in self.incomplete:
            return InteractWithList((), False)
        rows = [InteractWithRow(p, n, INTERACTION_ID.get(frozenset((ddinter_id, p)), "0"), sev)
                for p, n, sev, _ in GRAPH.get(ddinter_id, []) + self.graph_extra.get(ddinter_id, [])]
        rows += [InteractWithRow(p, n, "0", severity(level)) for p, n, level in self.interact_extra.get(ddinter_id, [])]
        return InteractWithList(tuple(rows), True)

    def diseases(self, ddinter_id):
        self.disease_calls.append(ddinter_id)
        self._boom("diseases", ddinter_id)
        return list(DISEASES.get(ddinter_id, []))

    def foods(self, ddinter_id):
        self.food_calls.append(ddinter_id)
        self._boom("foods", ddinter_id)
        return list(FOODS.get(ddinter_id, []))

    def pair_interaction_id(self, ddinter_id, partner_id):
        self.pair_calls.append((ddinter_id, partner_id))
        self._boom("pair_interaction_id", (ddinter_id, partner_id))
        if (ddinter_id, partner_id) in self.one_sided:
            return None
        return INTERACTION_ID.get(frozenset((ddinter_id, partner_id)))

    def interaction(self, interaction_id):
        self.text_calls.append(interaction_id)
        self._boom("interaction", interaction_id)
        return TEXTS[interaction_id]


@pytest.fixture(scope="module")
def conn():
    with PostgresContainer("postgres:16", driver=None) as pg:
        with psycopg.connect(pg.get_connection_url()) as c:
            for f in sorted((ROOT / "db/migrations").glob("V*.sql"), key=lambda f: int(f.name[1:].split("__")[0])):
                c.execute(f.read_text())
            for bds, pref, xm, names, drugbank in SUBSTANCES:
                c.execute("INSERT INTO curated.substance (bds_id, preferred_name) VALUES (%s, %s)", (bds, pref))
                c.execute(
                    """INSERT INTO curated.substance_code (bds_id, system, code, source, method, confidence)
                       VALUES (%s, 'ICD11_XM', %s, 'dgda-ocl', 'xm', 1.0)""", (bds, xm))
                for name, typ in names:
                    c.execute("INSERT INTO curated.substance_name (bds_id, name, name_type, source) VALUES (%s, %s, %s, 'seed')",
                              (bds, name, typ))
                for db in drugbank:
                    c.execute(
                        """INSERT INTO curated.substance_code (bds_id, system, code, source, method, confidence)
                           VALUES (%s, 'DRUGBANK', %s, 'rxnav', 'rxnav-exact', 1.0)""", (bds, db))
            for cid, form, xms in PRODUCTS:
                c.execute(
                    """INSERT INTO curated.brand_product (concept_id, dar_number, trade_name, company, dosage_form, generic_content_raw)
                       VALUES (%s, 'D', %s, 'Co', %s, 'x')""", (cid, cid, form))
                for xm in xms:
                    c.execute("INSERT INTO curated.brand_product_ingredient VALUES (%s, %s, %s)", (cid, xm, xm))
                if cid not in NO_CLINICAL:
                    bdc = c.execute(
                        """INSERT INTO curated.clinical_drug (signature, display_name, dose_form, route)
                           VALUES (%s, %s, %s, %s) RETURNING bdc_id""",
                        (f"test|{cid}", cid, form, route_for_dosage_form(form))).fetchone()[0]
                    c.execute("UPDATE curated.brand_product SET bdc_id = %s WHERE concept_id = %s", (bdc, cid))
            c.commit()
            yield c


@pytest.fixture(autouse=True)
def clean(conn):
    conn.rollback()
    for t in ("ddinter_pair", "ddinter_interaction_text", "ddinter_disease", "ddinter_food", "ddinter_drug",
              "interaction_coverage"):
        conn.execute(f"DELETE FROM curated.{t}")
    conn.execute("DELETE FROM curated.substance_code WHERE system = 'DDINTER'")
    conn.execute("DELETE FROM curated.substance_name WHERE name_type = 'ddinter' AND source = 'ddinter2'")
    conn.commit()


def ddinter_codes(conn, bds):
    return conn.execute(
        "SELECT code, route_scope, method, confidence FROM curated.substance_code WHERE bds_id = %s AND system = 'DDINTER' ORDER BY code",
        (bds,)).fetchall()


def coverage(conn, bds):
    return conn.execute("SELECT coverage, note FROM curated.interaction_coverage WHERE bds_id = %s", (bds,)).fetchone()


def counts(conn):
    tables = ["curated.ddinter_drug", "curated.ddinter_pair", "curated.ddinter_interaction_text",
              "curated.ddinter_disease", "curated.ddinter_food", "curated.interaction_coverage",
              "curated.substance_code", "curated.substance_name", "curated.substance"]
    return {t: conn.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in tables}


EMPTY = {"mappings": [], "coverage": [], "pair_count": 0, "disease_count": 0, "food_count": 0, "text_fetch_count": 0,
         "text_missing": []}


# --- Review Focus 3: route-scoped entries ---------------------------------------------------------


def test_chloramphenicol_maps_all_three_route_scopes(conn):
    client = FakeDDInter()
    res = map_and_load_ddinter(conn, client, ["chlor_eye", "chlor_cap"])
    assert [r.status for r in res] == ["ok", "ok"], res
    one = Decimal("1.00")
    assert ddinter_codes(conn, CHLOR) == [
        ("DDInter351", "systemic", "drugbank", one),
        ("DDInter352", "ophthalmic", "drugbank", one),
        ("DDInter353", "otic", "drugbank", one),
    ]
    assert conn.execute("SELECT ddinter_id, name, route_scope, drugbank_id FROM curated.ddinter_drug ORDER BY ddinter_id").fetchall() == [
        ("DDInter351", "Chloramphenicol", "systemic", "DB00446"),
        ("DDInter352", "Chloramphenicol (ophthalmic)", "ophthalmic", "DB00446"),
        ("DDInter353", "Chloramphenicol (otic)", "otic", "DB00446"),
    ]
    assert {("Chloramphenicol", "ddinter"), ("Chloramphenicol (ophthalmic)", "ddinter"),
            ("Chloramphenicol (otic)", "ddinter")} <= set(
        conn.execute("SELECT name, name_type FROM curated.substance_name WHERE bds_id = %s", (CHLOR,)).fetchall())
    assert coverage(conn, CHLOR) == ("full", "DDInter DDInter351, DDInter352, DDInter353")
    assert [(m["ddinter_id"], m["route_scope"], m["method"], m["confidence"]) for m in res[0].evidence["mappings"]] == [
        ("DDInter351", "systemic", "drugbank", 1.0), ("DDInter352", "ophthalmic", "drugbank", 1.0),
        ("DDInter353", "otic", "drugbank", 1.0)]
    assert res[0].evidence["mappings"][1] == {"bds_id": CHLOR, "ddinter_id": "DDInter352",
                                              "name": "Chloramphenicol (ophthalmic)", "route_scope": "ophthalmic",
                                              "method": "drugbank", "confidence": 1.0}
    assert res[0].evidence["coverage"] == [{"bds_id": CHLOR, "coverage": "full"}]
    # batched per substance: two products share the substance, every client call is made once
    assert client.drug_list_calls == 1
    for calls in (client.detail_calls, client.graph_calls, client.disease_calls, client.food_calls):
        assert sorted(calls) == ["DDInter351", "DDInter352", "DDInter353"]
    shared = lambda ev: {k: v for k, v in ev.items() if k not in ("route", "chosen", "route_assumed")}
    assert shared(res[0].evidence) == shared(res[1].evidence)
    # each product is checked against the entry for its own route
    assert [c["ddinter_id"] for c in res[0].evidence["chosen"]] == ["DDInter352"]
    assert [c["ddinter_id"] for c in res[1].evidence["chosen"]] == ["DDInter351"]


def test_only_icd11_rxnorm_dgda_names_are_used_for_matching(conn):
    # BDS-000012 has the DDInter name only under name_type 'ddinter': no match. BDS-000013 matches via its rxnorm name.
    r_dd, r_rx = map_and_load_ddinter(conn, FakeDDInter(), ["nm_ddinter", "nm_rxnorm"])
    assert r_dd.status == "warn" and r_dd.note == NONE_NOTE and coverage(conn, "BDS-000012")[0] == "none"
    assert r_rx.status == "ok" and ddinter_codes(conn, "BDS-000013")[0][0] == "DDInter1675"


# --- Review Focus 4: not in DDInter -----------------------------------------------------------------


def test_domperidone_not_in_ddinter_is_none_and_warn(conn):
    client = FakeDDInter()
    [r] = map_and_load_ddinter(conn, client, ["domp"])
    assert r.status == "warn" and r.note == NONE_NOTE
    assert coverage(conn, DOMP) == ("none", NONE_NOTE)
    assert ddinter_codes(conn, DOMP) == []
    assert r.evidence == EMPTY | {"coverage": [{"bds_id": DOMP, "coverage": "none"}],
                                  "route": "systemic", "chosen": [], "route_assumed": False}
    assert client.detail_calls == [] and client.graph_calls == []


def test_notes_joined_for_mixed_substances(conn):
    r_mix, r_mix2 = map_and_load_ddinter(conn, FakeDDInter(), ["mix", "mix2"])
    # warfarin is mapped by DrugBank, domperidone has no entry: still a warn, with the none note
    assert r_mix.status == "warn" and r_mix.note == NONE_NOTE
    assert {c["bds_id"]: c["coverage"] for c in r_mix.evidence["coverage"]} == {DOMP: "none", WARF: "full"}
    assert [m["ddinter_id"] for m in r_mix.evidence["mappings"]] == ["DDInter1951"]
    # substances are processed in bds_id order: domperidone (none) then amlodipine (name-only)
    assert r_mix2.status == "warn"
    assert r_mix2.note == f"{NONE_NOTE}; DDInter DDInter79 matched by name only"


def test_coverage_none_flips_to_full_on_rerun_without_duplicates(conn):
    [r1] = map_and_load_ddinter(conn, FakeDDInter(), ["domp"])
    assert r1.status == "warn" and coverage(conn, DOMP)[0] == "none"
    client = FakeDDInter(extra_drugs={"DDInter9999": ("Domperidone", "DB01184")})  # synthetic id
    [r2] = map_and_load_ddinter(conn, client, ["domp"])
    assert r2.status == "ok", r2
    assert coverage(conn, DOMP) == ("full", "DDInter DDInter9999")
    assert conn.execute("SELECT count(*) FROM curated.interaction_coverage WHERE bds_id = %s", (DOMP,)).fetchone()[0] == 1


# --- name-only matches --------------------------------------------------------------------------------


def test_name_only_match_warns_with_lower_confidence(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(), ["amlo"])
    assert r.status == "warn" and r.note == "DDInter DDInter79 matched by name only"
    assert ddinter_codes(conn, AMLO) == [("DDInter79", "systemic", "name", Decimal("0.70"))]
    assert r.evidence["mappings"] == [{"bds_id": AMLO, "ddinter_id": "DDInter79", "name": "Amlodipine",
                                       "route_scope": "systemic", "method": "name", "confidence": 0.7}]
    assert coverage(conn, AMLO) == ("full", "DDInter DDInter79")  # still has interaction data
    assert conn.execute("SELECT drugbank_id FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter79'").fetchone() == ("DB00382",)


def test_substance_without_drugbank_code_is_name_only(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(), ["metf"])
    assert r.status == "warn" and r.note == "DDInter DDInter1164 matched by name only"
    assert ddinter_codes(conn, METF)[0][2:] == ("name", Decimal("0.70"))


def test_paracetamol_and_acetaminophen_one_substance_one_mapping(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(), ["napa"])
    assert r.status == "ok"
    assert [m["ddinter_id"] for m in r.evidence["mappings"]] == ["DDInter14"]
    assert ddinter_codes(conn, NAPA) == [("DDInter14", "systemic", "drugbank", Decimal("1.00"))]
    assert conn.execute("SELECT atc_codes FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter14'").fetchone() == (["N02BE01"],)


def test_combination_product_maps_each_substance(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(), ["combo"])
    assert r.status == "ok"
    assert {(m["bds_id"], m["ddinter_id"]) for m in r.evidence["mappings"]} == {(AMOX, "DDInter83"), (CLAV, "DDInter394")}
    assert coverage(conn, AMOX) == ("full", "DDInter DDInter83") and coverage(conn, CLAV) == ("full", "DDInter DDInter394")


# --- pairs, texts, diseases, foods -------------------------------------------------------------------


@pytest.mark.parametrize("batch", [["warf", "asa"], ["asa", "warf"]])
def test_warfarin_aspirin_text_fetched_exactly_once(conn, batch):
    client = FakeDDInter()
    res = dict(zip(batch, map_and_load_ddinter(conn, client, batch)))
    assert all(r.status == "ok" for r in res.values()), res
    # unordered pair, asked once, from the lower id side (text order: DDInter1951 < DDInter20)
    assert client.pair_calls == [("DDInter1951", "DDInter20")]
    assert client.text_calls == ["50001"]
    assert conn.execute(
        "SELECT severity, actions, partner_name_a, partner_name_b, interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
    ).fetchone() == ("major", ["synergy"], "Warfarin", "Acetylsalicylic acid", "50001")
    assert conn.execute("SELECT interaction, management, refs FROM curated.ddinter_interaction_text").fetchall() == [
        ("Aspirin may increase the anticoagulant effect of warfarin.", "Monitor INR closely.", ["Ref A", "Ref B"])]
    # the pair is stored once even though both sides' graphs list it
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair WHERE (ddinter_a, ddinter_b) = ('DDInter1951', 'DDInter20')").fetchone()[0] == 1
    # evidence counts cover each product's own DDInter ids
    assert res["warf"].evidence["pair_count"] == 3 and res["asa"].evidence["pair_count"] == 1
    assert res["warf"].evidence["text_fetch_count"] == 1 and res["asa"].evidence["text_fetch_count"] == 1
    assert (res["warf"].evidence["disease_count"], res["warf"].evidence["food_count"]) == (1, 1)
    assert (res["asa"].evidence["disease_count"], res["asa"].evidence["food_count"]) == (0, 0)


def test_pairs_outside_the_batch_keep_severity_and_actions_but_no_text(conn):
    client = FakeDDInter()
    map_and_load_ddinter(conn, client, ["warf", "asa"])
    rows = conn.execute(
        "SELECT ddinter_a, ddinter_b, severity, actions, partner_name_a, partner_name_b, interaction_id FROM curated.ddinter_pair ORDER BY ddinter_a, ddinter_b"
    ).fetchall()
    assert rows == [
        ("DDInter14", "DDInter1951", "moderate", ["increase"], "Acetaminophen", "Warfarin", None),
        ("DDInter1951", "DDInter20", "major", ["synergy"], "Warfarin", "Acetylsalicylic acid", "50001"),
        ("DDInter1951", "DDInter393", "major", [], "Warfarin", "Clarithromycin", None),
    ]
    assert client.text_calls == ["50001"]  # clarithromycin / acetaminophen are not in this batch
    # a later batch with the partner fetches the text
    client2 = FakeDDInter()
    map_and_load_ddinter(conn, client2, ["warf", "clar"])
    assert client2.pair_calls == [("DDInter1951", "DDInter393")] and client2.text_calls == ["50002"]
    assert conn.execute("SELECT interaction_id FROM curated.ddinter_pair WHERE ddinter_b = 'DDInter393' AND ddinter_a = 'DDInter1951'").fetchone() == ("50002",)


@pytest.mark.parametrize("first, second", [("warf", "clar"), ("clar", "warf")])
def test_later_batch_holding_only_the_partner_fetches_the_cross_batch_text(conn, first, second):
    # batch 0001 holds only one side; batch 0002 holds only the partner (the normal case: later batches
    # hold new products). The pair text must be fetched when the second side is mapped.
    c1 = FakeDDInter()
    [r1] = map_and_load_ddinter(conn, c1, [first])
    assert r1.status == "ok" and c1.pair_calls == [] and c1.text_calls == []
    conn.commit()
    c2 = FakeDDInter()
    [r2] = map_and_load_ddinter(conn, c2, [second])
    assert (r2.status, r2.note) == ("ok", ""), r2
    # only the pair whose both sides we have mapped; warfarin's other partners (aspirin, acetaminophen) and
    # clarithromycin's simvastatin are not mapped, so they are not asked for
    assert c2.pair_calls == [("DDInter1951", "DDInter393")] and c2.text_calls == ["50002"]
    assert r2.evidence["text_fetch_count"] == 1 and r2.evidence["text_missing"] == []
    assert conn.execute(
        "SELECT severity, interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter393'"
    ).fetchone() == ("major", "50002")
    assert conn.execute("SELECT interaction, management FROM curated.ddinter_interaction_text").fetchall() == [
        ("Clarithromycin may increase the INR.", "Reduce the warfarin dose.")]
    conn.commit()
    # a third run of either batch fetches nothing more
    c3 = FakeDDInter()
    map_and_load_ddinter(conn, c3, [first])
    assert c3.pair_calls == [] and c3.text_calls == []


def test_cross_batch_pair_without_text_warns_in_the_later_batch(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf"])
    conn.commit()
    client = FakeDDInter(one_sided={("DDInter1951", "DDInter20"), ("DDInter20", "DDInter1951")})
    [r] = map_and_load_ddinter(conn, client, ["asa"])
    assert (r.status, r.note) == ("warn", "DDInter text not found for DDInter1951/DDInter20"), r
    assert r.evidence["text_missing"] == [["DDInter1951", "DDInter20"]]
    assert sorted(client.pair_calls) == [("DDInter1951", "DDInter20"), ("DDInter20", "DDInter1951")]
    assert conn.execute(
        "SELECT severity, interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
    ).fetchone() == ("major", None)


def test_pair_order_is_text_order_and_asked_from_lower_side(conn):
    client = FakeDDInter()
    map_and_load_ddinter(conn, client, ["clar", "simva"])
    # numerically 393 < 1675, but ddinter_a < ddinter_b is text order
    assert client.pair_calls == [("DDInter1675", "DDInter393")] and client.text_calls == ["50004"]
    assert conn.execute(
        "SELECT ddinter_a, ddinter_b, partner_name_a, partner_name_b, interaction_id FROM curated.ddinter_pair WHERE interaction_id IS NOT NULL"
    ).fetchall() == [("DDInter1675", "DDInter393", "Simvastatin", "Clarithromycin", "50004")]


@pytest.mark.parametrize("batch", [["warf", "asa"], ["asa", "warf"]])
def test_text_missing_from_lower_side_is_found_from_the_other_side(conn, batch):
    client = FakeDDInter(one_sided={("DDInter1951", "DDInter20")})
    res = dict(zip(batch, map_and_load_ddinter(conn, client, batch)))
    assert all(r.status == "ok" and r.note == "" for r in res.values()), res
    assert client.pair_calls == [("DDInter1951", "DDInter20"), ("DDInter20", "DDInter1951")]
    assert client.text_calls == ["50001"]
    assert conn.execute(
        "SELECT severity, actions, interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
    ).fetchone() == ("major", ["synergy"], "50001")
    assert conn.execute("SELECT interaction_id, management FROM curated.ddinter_interaction_text").fetchall() == [
        ("50001", "Monitor INR closely.")]
    for r in res.values():
        assert r.evidence["text_missing"] == [] and r.evidence["text_fetch_count"] == 1


@pytest.mark.parametrize("batch", [["warf", "asa"], ["asa", "warf"]])
def test_text_missing_on_both_sides_warns_and_keeps_severity(conn, batch):
    client = FakeDDInter(one_sided={("DDInter1951", "DDInter20"), ("DDInter20", "DDInter1951")})
    res = dict(zip(batch, map_and_load_ddinter(conn, client, batch)))
    note = "DDInter text not found for DDInter1951/DDInter20"
    # BOTH products of the pair say so, not only the one that made the lookup
    for r in res.values():
        assert (r.status, r.note) == ("warn", note), r
        assert r.evidence["text_missing"] == [["DDInter1951", "DDInter20"]]  # pairs with an unmapped partner are not listed
        assert r.evidence["text_fetch_count"] == 0
    # each side asked once per run (negative result cached), no text fetched
    assert sorted(client.pair_calls) == [("DDInter1951", "DDInter20"), ("DDInter20", "DDInter1951")]
    assert client.text_calls == []
    # the Major severity and actions survive: a missing text is never shown as "no interaction"
    assert conn.execute(
        "SELECT severity, actions, interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
    ).fetchone() == ("major", ["synergy"], None)
    assert conn.execute("SELECT count(*) FROM curated.ddinter_interaction_text").fetchone()[0] == 0
    conn.commit()
    # a later run that finds the text fills it in and the warn clears
    c2 = FakeDDInter()
    r2 = map_and_load_ddinter(conn, c2, batch)
    assert all(r.status == "ok" and r.evidence["text_missing"] == [] for r in r2), r2
    assert c2.pair_calls == [("DDInter1951", "DDInter20")] and c2.text_calls == ["50001"]
    assert conn.execute(
        "SELECT interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
    ).fetchone() == ("50001",)


def test_text_missing_note_follows_mapping_notes(conn):
    client = FakeDDInter(one_sided={("DDInter1675", "DDInter79"), ("DDInter79", "DDInter1675")})
    r_simva, r_amlo = map_and_load_ddinter(conn, client, ["simva", "amlo"])
    assert (r_simva.status, r_simva.note) == ("warn", "DDInter text not found for DDInter1675/DDInter79")
    assert r_amlo.note == "DDInter DDInter79 matched by name only; DDInter text not found for DDInter1675/DDInter79"
    assert r_amlo.evidence["text_missing"] == [["DDInter1675", "DDInter79"]]


def test_diseases_and_foods_stored(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf"])
    assert conn.execute("SELECT ddinter_id, interaction_id, disease_name, severity, text, refs FROM curated.ddinter_disease").fetchall() == [
        ("DDInter1951", "8001", "Peptic ulcer disease", "major", "Warfarin may worsen bleeding in peptic ulcer disease.", ["Ref F"])]
    assert conn.execute("SELECT ddinter_id, interaction_id, food, severity, mechanism, description, management, refs FROM curated.ddinter_food").fetchall() == [
        ("DDInter1951", "9001", "Vitamin K-rich foods", "moderate", "pharmacodynamic",
         "Large changes in vitamin K intake can alter the INR.", "Keep intake consistent.", [])]


# --- idempotency -------------------------------------------------------------------------------------


def test_rerun_creates_no_duplicates_and_no_extra_fetches(conn):
    batch = ["warf", "asa", "chlor_eye", "chlor_cap", "domp", "clar", "simva", "combo", "napa", "amlo", "mix"]
    c1 = FakeDDInter()
    r1 = map_and_load_ddinter(conn, c1, batch)
    conn.commit()
    before = counts(conn)
    assert len(c1.text_calls) >= 4 and before["curated.ddinter_pair"] > 0
    assert sum(r.evidence["text_fetch_count"] for r in r1) > 0

    c2 = FakeDDInter()
    r2 = map_and_load_ddinter(conn, c2, batch)
    assert counts(conn) == before, "re-run changed row counts"
    assert c2.text_calls == [] and c2.pair_calls == [], "re-run fetched texts that were already stored"
    # still batched on the second run
    assert c2.drug_list_calls == 1 and len(c2.detail_calls) == len(set(c2.detail_calls))
    assert [(r.concept_id, r.status, r.note) for r in r1] == [(r.concept_id, r.status, r.note) for r in r2]
    for a, b in zip(r1, r2):
        assert a.evidence | {"text_fetch_count": 0} == b.evidence
        assert b.evidence["text_fetch_count"] == 0
    # stored interaction ids survive the second run's pair upserts
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair WHERE interaction_id IS NOT NULL").fetchone()[0] == len(c1.text_calls)


def test_rerun_refetches_only_missing_text(conn):
    c1 = FakeDDInter()
    map_and_load_ddinter(conn, c1, ["warf", "asa"])
    conn.execute("DELETE FROM curated.ddinter_interaction_text WHERE interaction_id = '50001'")
    c2 = FakeDDInter()
    map_and_load_ddinter(conn, c2, ["warf", "asa"])
    assert c2.text_calls == ["50001"] and c2.pair_calls == []  # interaction id known from the pair row
    assert conn.execute("SELECT count(*) FROM curated.ddinter_interaction_text").fetchone()[0] == 1


# --- isolation and failures ------------------------------------------------------------------------------


def test_per_product_isolation_on_client_error(conn):
    boom = RuntimeError("detail exploded " + "x" * 400)
    client = FakeDDInter(fail={("drug_detail", "DDInter1675"): boom})
    res = map_and_load_ddinter(conn, client, ["warf", "simva", "asa"])
    assert [r.status for r in res] == ["ok", "fail", "ok"]
    assert res[1].note.startswith("error: RuntimeError: detail exploded")
    assert len(res[1].note) <= len("error: RuntimeError: ") + 200
    assert res[1].evidence == EMPTY
    assert ddinter_codes(conn, SIMVA) == [] and coverage(conn, SIMVA) is None
    assert ddinter_codes(conn, WARF) and ddinter_codes(conn, ASA)
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1675'").fetchone()[0] == 0
    conn.commit()  # the connection is still usable after the rolled-back savepoint
    assert coverage(conn, WARF) == ("full", "DDInter DDInter1951")


def test_failed_product_rolls_back_everything_it_wrote(conn):
    # warfarin's mapping rows are written before its graph is read; the graph error must undo them
    client = FakeDDInter(fail={("graph", "DDInter1951"): ValueError("bad graph")})
    res = map_and_load_ddinter(conn, client, ["warf", "chlor_eye"])
    assert [r.status for r in res] == ["fail", "ok"]
    assert res[0].note == "error: ValueError: bad graph" and res[0].evidence == EMPTY
    assert ddinter_codes(conn, WARF) == [] and coverage(conn, WARF) is None
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1951'").fetchone()[0] == 0
    assert len(ddinter_codes(conn, CHLOR)) == 3


def test_text_fetch_error_fails_only_the_products_of_that_pair(conn):
    client = FakeDDInter(fail={("interaction", "50001"): RuntimeError("DDInter HTTP 500")})
    res = map_and_load_ddinter(conn, client, ["warf", "asa", "chlor_eye"])
    assert [r.status for r in res] == ["fail", "fail", "ok"]
    assert res[0].note == "error: RuntimeError: DDInter HTTP 500"
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair").fetchone()[0] == 0
    assert ddinter_codes(conn, WARF) == [] and ddinter_codes(conn, ASA) == []


def test_rolled_back_product_does_not_hide_a_fetched_text_from_its_partner(conn):
    # warfarin fetches the aspirin text (50001), then fails on its clarithromycin text (50002) and rolls back.
    # Aspirin must still get the text (reused from the run cache, not fetched again) and must not
    # believe it was already stored.
    client = FakeDDInter(fail={("interaction", "50002"): RuntimeError("DDInter HTTP 500")})
    res = map_and_load_ddinter(conn, client, ["warf", "asa", "clar"])
    assert [r.status for r in res] == ["fail", "ok", "fail"]
    assert client.text_calls.count("50001") == 1
    assert client.pair_calls.count(("DDInter1951", "DDInter20")) == 1
    assert conn.execute("SELECT interaction_id, interaction FROM curated.ddinter_interaction_text").fetchall() == [
        ("50001", "Aspirin may increase the anticoagulant effect of warfarin.")]
    assert conn.execute("SELECT interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'").fetchone() == ("50001",)
    assert ddinter_codes(conn, WARF) == [] and ddinter_codes(conn, CLAR) == [] and ddinter_codes(conn, ASA)


@pytest.mark.parametrize("exc", [psycopg.OperationalError("connection lost"), psycopg.InterfaceError("connection closed")])
def test_connection_errors_propagate(conn, exc):
    client = FakeDDInter(fail={("drug_detail", "DDInter1951"): exc})
    with pytest.raises(type(exc)):
        map_and_load_ddinter(conn, client, ["asa", "warf", "chlor_eye"])
    conn.rollback()


def test_substance_stage_gaps_fail_with_uniform_evidence(conn):
    res = map_and_load_ddinter(conn, FakeDDInter(), ["noing", "nosub", "ghost", "warf"])
    assert [r.status for r in res] == ["fail", "fail", "fail", "ok"]
    assert res[0].note == "no ICD-11 ingredient mapping from DGDA" == res[2].note
    assert res[1].note == "no substance for XMNONE; run the substances stage first"
    assert all(r.evidence == EMPTY for r in res[:3])


def test_no_products_makes_no_client_calls(conn):
    client = FakeDDInter()
    assert map_and_load_ddinter(conn, client, []) == []
    assert client.drug_list_calls == 0


def test_results_round_trip_through_write_stage_results(conn):
    res = map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa", "domp"])
    conn.execute("INSERT INTO ops.batch (batch_id, item_count) VALUES ('b7', 3) ON CONFLICT DO NOTHING")
    write_stage_results(conn, "b7", "ddinter", res)
    write_stage_results(conn, "b7", "ddinter", res)  # replaced, not appended
    rows = conn.execute("SELECT concept_id, status, note, evidence FROM ops.stage_result WHERE batch_id = 'b7' AND stage = 'ddinter' ORDER BY concept_id").fetchall()
    assert [(c, s) for c, s, _, _ in rows] == [("asa", "ok"), ("domp", "warn"), ("warf", "ok")]
    assert rows[2][3]["mappings"][0]["ddinter_id"] == "DDInter1951" and rows[2][3]["pair_count"] == 3
    assert rows[1][2] == NONE_NOTE
    conn.rollback()


# --- planned once, processed in separate transactions (Sprint 3 chunking) -------------------------


def test_a_plan_processes_products_across_separate_commits_with_one_set_of_caches(conn):
    client = FakeDDInter()
    plan = plan_ddinter(conn, client, ["warf", "asa", "domp", "noing"])
    conn.commit()
    res = []
    for chunk in (["warf"], ["asa", "domp"], ["noing"]):
        with conn.transaction():
            res += [plan.process(conn, cid) for cid in chunk]
    assert [r.status for r in res] == ["ok", "ok", "warn", "fail"]
    assert client.drug_list_calls == 1
    assert client.detail_calls.count("DDInter1951") == 1
    # warfarin (first commit) and aspirin (second commit) share one text, fetched once
    assert client.text_calls.count("50001") == 1
    assert conn.execute("SELECT interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' "
                        "AND ddinter_b = 'DDInter20'").fetchone() == ("50001",)
    fresh = map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa", "domp", "noing"])
    assert [(r.status, r.note) for r in res] == [(r.status, r.note) for r in fresh]


def test_a_plan_isolates_products_and_propagates_connection_errors(conn):
    client = FakeDDInter(fail={("drug_detail", "DDInter1675"): RuntimeError("boom"),
                               ("drug_detail", "DDInter1951"): psycopg.OperationalError("connection lost")})
    plan = plan_ddinter(conn, client, ["simva", "asa", "warf"])
    assert plan.process(conn, "simva").note == "error: RuntimeError: boom"
    assert plan.process(conn, "asa").status == "ok"
    with pytest.raises(psycopg.OperationalError):
        plan.process(conn, "warf")
    conn.rollback()


# --- shared-row changes (they re-open other products' approvals in the pipeline) ----------------


ALL_PRODUCTS = [p[0] for p in PRODUCTS]


def test_first_run_reports_every_shared_row_it_wrote(conn):
    changes = SharedChanges()
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa", "domp"], changes)
    assert changes.bds_ids == {WARF, ASA, DOMP}  # mapping + coverage for warfarin/aspirin, 'none' for domperidone
    # mapped drugs and every partner of a stored pair (warfarin's graph: aspirin, clarithromycin, acetaminophen)
    assert changes.ddinter_ids == {"DDInter1951", "DDInter20", "DDInter393", "DDInter14"}


def test_an_identical_rerun_reports_no_shared_change(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ALL_PRODUCTS, SharedChanges())
    changes = SharedChanges()
    map_and_load_ddinter(conn, FakeDDInter(), ALL_PRODUCTS, changes)  # codes, names, coverage, pairs, texts,
    assert changes == SharedChanges()                                # diseases and foods all unchanged


class _ChangedUpstream(FakeDDInter):
    def __init__(self, graph=None, diseases=None, foods=None, text=None, **kw):
        super().__init__(**kw)
        self._g, self._d, self._f, self._t = graph or {}, diseases or {}, foods or {}, text or {}

    def graph(self, ddinter_id):
        rows = super().graph(ddinter_id)
        return [DDInterPairRow(*self._g[(ddinter_id, r.partner_id)]) if (ddinter_id, r.partner_id) in self._g else r
                for r in rows]

    def diseases(self, ddinter_id):
        return self._d.get(ddinter_id, super().diseases(ddinter_id))

    def foods(self, ddinter_id):
        return self._f.get(ddinter_id, super().foods(ddinter_id))

    def interaction(self, interaction_id):
        if interaction_id in self._t:
            self.text_calls.append(interaction_id)
            return self._t[interaction_id]
        return super().interaction(interaction_id)


@pytest.mark.parametrize("upstream, expected", [
    (dict(graph={("DDInter1951", "DDInter14"): ("DDInter14", "Acetaminophen", "major", (N,))}),
     {"DDInter1951", "DDInter14"}),
    (dict(diseases={"DDInter1951": [dict(DISEASES["DDInter1951"][0], severity="minor")]}), {"DDInter1951"}),
    (dict(foods={"DDInter1951": [dict(FOODS["DDInter1951"][0], management="Avoid.")]}), {"DDInter1951"}),
], ids=["pair-severity", "disease", "food"])
def test_changed_upstream_ddinter_data_is_reported(conn, upstream, expected):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf"], SharedChanges())
    changes = SharedChanges()
    map_and_load_ddinter(conn, _ChangedUpstream(**upstream), ["warf"], changes)
    assert changes == SharedChanges(ddinter_ids=expected)


def test_a_changed_interaction_text_is_reported_for_both_sides(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa"], SharedChanges())
    conn.execute("UPDATE curated.ddinter_interaction_text SET management = 'old' WHERE interaction_id = '50001'")
    conn.execute("UPDATE curated.ddinter_pair SET interaction_id = NULL WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'")
    changes = SharedChanges()
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa"], changes)  # the text is fetched and stored again
    assert changes == SharedChanges(ddinter_ids={"DDInter1951", "DDInter20"})


def test_a_new_mapping_and_a_coverage_flip_are_reported(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["domp"], SharedChanges())
    assert coverage(conn, DOMP)[0] == "none"
    changes = SharedChanges()
    map_and_load_ddinter(conn, FakeDDInter(extra_drugs={"DDInter999": ("Domperidone", None)}), ["domp"], changes)
    assert changes == SharedChanges(bds_ids={DOMP}, ddinter_ids={"DDInter999"})


def test_a_changed_mapping_method_is_reported(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["amlo"], SharedChanges())
    conn.execute("UPDATE curated.substance_code SET method = 'drugbank', confidence = 1.0 WHERE system = 'DDINTER' AND bds_id = %s",
                 (AMLO,))
    changes = SharedChanges()
    map_and_load_ddinter(conn, FakeDDInter(), ["amlo"], changes)
    assert AMLO in changes.bds_ids
    assert ddinter_codes(conn, AMLO) == [("DDInter79", "systemic", "name", Decimal("0.70"))]


def test_a_failed_product_reports_nothing(conn):
    changes = SharedChanges()
    res = map_and_load_ddinter(conn, FakeDDInter(fail={("graph", "DDInter1951"): RuntimeError("down")}), ["warf"], changes)
    assert res[0].status == "fail"
    assert changes == SharedChanges()


# --- placeholders: DDInter's "None" / "-" / empty text is missing, never stored as text -----------------------

PAIR_SQL = "SELECT interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
TEXT_SQL = "SELECT interaction, management, refs FROM curated.ddinter_interaction_text WHERE interaction_id = '50001'"
TEXT_NOTE = "DDInter text not found for DDInter1951/DDInter20"


@pytest.mark.parametrize("interaction, management", [("None", "None"), ("None", "-"), (" n/a ", ""), ("NULL", "--")])
def test_placeholder_text_is_not_stored_and_the_pair_warns_text_missing(conn, interaction, management):
    client = _ChangedUpstream(text={"50001": InteractionText(interaction, management, ())})
    res = map_and_load_ddinter(conn, client, ["warf", "asa"])
    for r in res:
        assert (r.status, r.note) == ("warn", TEXT_NOTE), r
        assert r.evidence["text_missing"] == [["DDInter1951", "DDInter20"]]
    assert client.text_calls == ["50001"]  # fetched once per run, not again for the second product
    assert conn.execute("SELECT count(*) FROM curated.ddinter_interaction_text").fetchone()[0] == 0
    # the severity survives: missing text is never "no interaction"; DDInter lists the pair, so it keeps its link (D77)
    assert conn.execute(
        "SELECT severity, interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'"
    ).fetchone() == ("major", "50001")


def test_empty_page_keeps_its_link_and_a_rerun_reads_the_page_by_its_id(conn):
    """D77: a pair whose DDInter page is empty stores its interaction id; the next run re-reads that page directly
    (no interact-with lookup), changes nothing while it is still empty, and stores the text once DDInter has one."""
    empty = {"50001": InteractionText("None", "-", ())}
    changes = SharedChanges()
    map_and_load_ddinter(conn, _ChangedUpstream(text=empty), ["warf", "asa"], changes)
    assert conn.execute(PAIR_SQL).fetchone() == ("50001",)
    assert {"DDInter1951", "DDInter20"} <= changes.ddinter_ids  # the link is new
    conn.commit()
    client, changes = _ChangedUpstream(text=empty), SharedChanges()
    res = map_and_load_ddinter(conn, client, ["warf", "asa"], changes)
    assert changes == SharedChanges()
    assert client.text_calls == ["50001"] and client.pair_calls == []
    for r in res:
        assert (r.status, r.note) == ("warn", TEXT_NOTE), r
        assert r.evidence["text_missing"] == [["DDInter1951", "DDInter20"]] and r.evidence["text_fetch_count"] == 1
    conn.commit()
    client, changes = FakeDDInter(), SharedChanges()
    res = map_and_load_ddinter(conn, client, ["warf", "asa"], changes)
    assert all(r.status == "ok" and r.evidence["text_missing"] == [] for r in res), res
    assert client.pair_calls == [] and client.text_calls == ["50001"]
    assert conn.execute(TEXT_SQL).fetchone() == (
        "Aspirin may increase the anticoagulant effect of warfarin.", "Monitor INR closely.", ["Ref A", "Ref B"])
    assert changes == SharedChanges(ddinter_ids={"DDInter1951", "DDInter20"})


def test_one_placeholder_field_is_stored_as_null_and_the_other_kept(conn):
    client = _ChangedUpstream(text={"50001": InteractionText("None", "  Monitor INR closely. ", ("Ref A",))})
    res = map_and_load_ddinter(conn, client, ["warf", "asa"])
    assert all(r.status == "ok" and r.evidence["text_missing"] == [] for r in res), res
    assert conn.execute(TEXT_SQL).fetchone() == (None, "Monitor INR closely.", ["Ref A"])
    assert conn.execute(PAIR_SQL).fetchone() == ("50001",)


def test_existing_placeholder_text_row_is_refetched_and_replaced(conn):
    """One-off cleanup of rows stored before the fix: a placeholder row counts as absent, so the next run fixes it."""
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa"])
    conn.execute("UPDATE curated.ddinter_interaction_text SET interaction = 'None', management = 'None' WHERE interaction_id = '50001'")
    conn.commit()
    client = FakeDDInter()
    changes = SharedChanges()
    res = map_and_load_ddinter(conn, client, ["warf", "asa"], changes)
    assert all(r.status == "ok" for r in res), res
    assert client.text_calls == ["50001"] and client.pair_calls == []  # interaction id known from the pair row
    assert conn.execute(TEXT_SQL).fetchone() == (
        "Aspirin may increase the anticoagulant effect of warfarin.", "Monitor INR closely.", ["Ref A", "Ref B"])
    assert changes == SharedChanges(ddinter_ids={"DDInter1951", "DDInter20"})


def test_existing_placeholder_text_row_still_empty_upstream_is_deleted_and_warns(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa"])
    conn.execute("UPDATE curated.ddinter_interaction_text SET interaction = 'None', management = '-' WHERE interaction_id = '50001'")
    conn.commit()
    still_none = {"50001": InteractionText("None", "None", ())}
    changes = SharedChanges()
    res = map_and_load_ddinter(conn, _ChangedUpstream(text=still_none), ["warf", "asa"], changes)
    for r in res:
        assert (r.status, r.note) == ("warn", TEXT_NOTE), r
        assert r.evidence["text_missing"] == [["DDInter1951", "DDInter20"]]
    assert conn.execute(TEXT_SQL).fetchone() is None
    assert changes == SharedChanges(ddinter_ids={"DDInter1951", "DDInter20"})  # the shown text changed: re-open
    conn.commit()
    # idempotent: the next run with DDInter still empty changes nothing and still warns
    changes = SharedChanges()
    res = map_and_load_ddinter(conn, _ChangedUpstream(text=still_none), ["warf", "asa"], changes)
    assert changes == SharedChanges()
    assert all((r.status, r.note) == ("warn", TEXT_NOTE) for r in res), res
    assert conn.execute("SELECT count(*) FROM curated.ddinter_interaction_text").fetchone()[0] == 0


def test_existing_row_with_one_placeholder_field_is_refetched_and_cleaned(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa"])
    conn.execute("UPDATE curated.ddinter_interaction_text SET management = '' WHERE interaction_id = '50001'")
    conn.commit()
    client = _ChangedUpstream(text={"50001": InteractionText(TEXTS["50001"].interaction, "N/A", ())})
    map_and_load_ddinter(conn, client, ["warf", "asa"])
    assert client.text_calls == ["50001"]
    assert conn.execute(TEXT_SQL).fetchone() == (TEXTS["50001"].interaction, None, [])
    conn.commit()
    # a row with a NULL field and no placeholder is stored: no further fetch
    c2 = FakeDDInter()
    map_and_load_ddinter(conn, c2, ["warf", "asa"])
    assert c2.text_calls == []


def test_placeholder_disease_and_food_texts_are_stored_as_null(conn):
    diseases = {"DDInter1951": [dict(DISEASES["DDInter1951"][0], text="None")]}
    foods = {"DDInter1951": [dict(FOODS["DDInter1951"][0], interaction=" n/a ", management="-")]}
    map_and_load_ddinter(conn, _ChangedUpstream(diseases=diseases, foods=foods), ["warf"])
    assert conn.execute("SELECT text FROM curated.ddinter_disease").fetchall() == [(None,)]
    assert conn.execute("SELECT description, management FROM curated.ddinter_food").fetchall() == [(None, None)]


def test_existing_placeholder_disease_and_food_rows_are_cleaned_on_the_next_run(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf"])
    conn.execute("UPDATE curated.ddinter_disease SET text = 'None'")
    conn.execute("UPDATE curated.ddinter_food SET description = 'None', management = ''")
    conn.commit()
    diseases = {"DDInter1951": [dict(DISEASES["DDInter1951"][0], text="None")]}
    foods = {"DDInter1951": [dict(FOODS["DDInter1951"][0], interaction="None", management="None")]}
    changes = SharedChanges()
    map_and_load_ddinter(conn, _ChangedUpstream(diseases=diseases, foods=foods), ["warf"], changes)
    assert conn.execute("SELECT text FROM curated.ddinter_disease").fetchall() == [(None,)]
    assert conn.execute("SELECT description, management FROM curated.ddinter_food").fetchall() == [(None, None)]
    assert changes.ddinter_ids == {"DDInter1951"}


def test_a_product_error_note_is_one_line(conn):
    boom = RuntimeError("detail exploded\nCONTEXT:  while updating tuple (0,84) in relation \"batch_item\"")
    res = map_and_load_ddinter(conn, FakeDDInter(fail={("drug_detail", "DDInter1951"): boom}), ["warf"])
    assert (res[0].status, res[0].note) == ("fail", "error: RuntimeError: detail exploded")


# --- route-scoped selection (spec §8.1) ------------------------------------------------------------

# Real DDInter: warfarin has a pair with systemic chloramphenicol (DDInter351) only, and DDInter has no text for it here.
CHLOR_WARF = {
    "DDInter1951": [("DDInter351", "Chloramphenicol", "moderate", (M,))],
    "DDInter351": [("DDInter1951", "Warfarin", "moderate", (M,))],
}
NOTE_351 = "DDInter text not found for DDInter1951/DDInter351"


def test_eye_drop_note_uses_ophthalmic_entry(conn):
    r_eye, r_warf = map_and_load_ddinter(conn, FakeDDInter(graph_extra=CHLOR_WARF), ["chlor_eye", "warf"])
    assert (r_eye.status, r_eye.note) == ("ok", ""), r_eye
    assert r_eye.evidence["route"] == "ophthalmic" and r_eye.evidence["route_assumed"] is False
    assert r_eye.evidence["chosen"] == [
        {"bds_id": CHLOR, "ddinter_id": "DDInter352", "route_scope": "ophthalmic", "route_assumed": False}]
    assert r_eye.evidence["pair_count"] == 0 and r_eye.evidence["text_missing"] == []
    # warfarin's pair with DDInter351 has no text, but no product in scope chose DDInter351
    assert (r_warf.status, r_warf.note) == ("ok", ""), r_warf
    # shared facts stay complete: DDInter351 is mapped and its pair stored, for a future chloramphenicol capsule
    assert ("DDInter351", "systemic", "drugbank", Decimal("1.00")) in ddinter_codes(conn, CHLOR)
    assert conn.execute("SELECT severity FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' "
                        "AND ddinter_b = 'DDInter351'").fetchone() == ("moderate",)


def test_capsule_note_uses_systemic_entry(conn):
    r_cap, r_warf = map_and_load_ddinter(conn, FakeDDInter(graph_extra=CHLOR_WARF), ["chlor_cap", "warf"])
    assert (r_cap.status, r_cap.note) == ("warn", NOTE_351)
    assert (r_warf.status, r_warf.note) == ("warn", NOTE_351)
    assert r_cap.evidence["chosen"] == [
        {"bds_id": CHLOR, "ddinter_id": "DDInter351", "route_scope": "systemic", "route_assumed": False}]
    assert r_cap.evidence["pair_count"] == 1 and r_cap.evidence["text_missing"] == [["DDInter1951", "DDInter351"]]


def test_no_clinical_drug_falls_back_to_systemic_assumed(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(), ["chlor_nocd"])
    assert (r.status, r.note) == ("warn", "DDInter route assumed: DDInter351 (systemic) used for unknown route")
    assert r.evidence["route"] is None and r.evidence["route_assumed"] is True
    assert r.evidence["chosen"] == [
        {"bds_id": CHLOR, "ddinter_id": "DDInter351", "route_scope": "systemic", "route_assumed": True}]


def test_only_other_route_entry_notes_no_route_entry(conn):
    client = FakeDDInter(extra_drugs={"DDInter9300": ("Ciprofloxacin (otic)", "DB00537")})
    r_eye, r_nocd = map_and_load_ddinter(conn, client, ["cipro_eye", "cipro_nocd"])
    assert (r_eye.status, r_eye.note) == ("warn", "No DDInter entry for route ophthalmic")
    assert (r_nocd.status, r_nocd.note) == ("warn", "No DDInter entry for unknown route")
    for r in (r_eye, r_nocd):
        assert r.evidence["chosen"] == [] and r.evidence["route_assumed"] is False and r.evidence["pair_count"] == 0
    # the otic entry is still a shared fact of the substance
    assert coverage(conn, CIPRO) == ("full", "DDInter DDInter9300")


def test_note_formats(conn):
    r_warf_eye, r_chlor_nocd = map_and_load_ddinter(conn, FakeDDInter(), ["warf_eye", "chlor_nocd"])
    assert r_warf_eye.note == "DDInter route assumed: DDInter1951 (systemic) used for ophthalmic"
    assert r_chlor_nocd.note == "DDInter route assumed: DDInter351 (systemic) used for unknown route"
    client = FakeDDInter(extra_drugs={"DDInter9300": ("Ciprofloxacin (otic)", "DB00537")})
    r_eye, r_nocd = map_and_load_ddinter(conn, client, ["cipro_eye", "cipro_nocd"])
    assert r_eye.note == "No DDInter entry for route ophthalmic"
    assert r_nocd.note == "No DDInter entry for unknown route"
    for r in (r_warf_eye, r_chlor_nocd, r_eye, r_nocd):
        assert r.status == "warn" and "None" not in r.note and "; " not in r.note
        assert not r.note.startswith("DDInter text not found for ")


@pytest.mark.parametrize("batch, missing", [
    (["warf", "chlor_eye"], False),   # the eye drop chose DDInter352
    (["warf", "chlor_cap"], True),    # the capsule chose DDInter351
], ids=["eye", "capsule"])
def test_text_missing_requires_partner_chosen_in_scope(conn, batch, missing):
    res = dict(zip(batch, map_and_load_ddinter(conn, FakeDDInter(graph_extra=CHLOR_WARF), batch)))
    assert res["warf"].evidence["text_missing"] == ([["DDInter1951", "DDInter351"]] if missing else [])
    assert (NOTE_351 in res["warf"].note) is missing


def test_mapped_products_choose_by_their_own_route(conn):
    """Products mapped by earlier batches count with the entries THEIR route picks (every fixture product is loaded)."""
    map_and_load_ddinter(conn, FakeDDInter(), ["chlor_eye"])   # maps chloramphenicol's three entries
    chosen = _mapped_chosen(conn)
    assert {"DDInter351", "DDInter352"} <= chosen   # the capsule and the no-route product pick 351, the eye drop 352
    assert "DDInter353" not in chosen               # no otic product: the otic entry is never chosen


# --- pair-list reconciliation (spec §8.1 item 5) ----------------------------------------------------


def test_graph_and_interact_with_partner_sets_reconciled(conn):
    client = FakeDDInter(interact_extra={"DDInter1951": [("DDInter777", "Extradrug", 1), ("DDInter778", "Nolevel", None)]})
    [r] = map_and_load_ddinter(conn, client, ["warf"])
    assert r.status == "ok" and r.evidence["pair_count"] == 5   # 3 graph partners + 2 only in interact-with
    assert conn.execute(
        """SELECT ddinter_a, ddinter_b, severity, actions, partner_name_a, partner_name_b FROM curated.ddinter_pair
            WHERE ddinter_b IN ('DDInter777', 'DDInter778') ORDER BY ddinter_b""").fetchall() == [
        ("DDInter1951", "DDInter777", "minor", [], "Warfarin", "Extradrug"),
        ("DDInter1951", "DDInter778", "unknown", [], "Warfarin", "Nolevel")]
    # a partner the graph lists keeps the graph's severity and actions
    assert conn.execute("SELECT severity, actions FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' "
                        "AND ddinter_b = 'DDInter20'").fetchone() == ("major", ["synergy"])
    # spec §11.3: an incomplete interact-with read fails the stage and writes no ddinter_drug row
    [r_clar] = map_and_load_ddinter(conn, FakeDDInter(incomplete={"DDInter393"}), ["clar"])
    assert (r_clar.status, r_clar.note) == ("fail", "DDInter pair list incomplete for DDInter393")
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter393'").fetchone()[0] == 0


def test_an_interact_with_only_row_never_overwrites_a_graph_row(conn):
    """Warfarin's graph lists metformin with actions; metformin's graph does not list warfarin, but its interact-with
    does, at another level. The graph row wins whatever the order, and the extra row reports no change."""
    one_sided = {"DDInter1951": [("DDInter1164", "Metformin", "moderate", (S,))]}
    map_and_load_ddinter(conn, FakeDDInter(graph_extra=one_sided), ["warf"])
    stored = "SELECT severity, actions FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1164' AND ddinter_b = 'DDInter1951'"
    assert conn.execute(stored).fetchone() == ("moderate", ["synergy"])
    metf_only = FakeDDInter(interact_extra={"DDInter1164": [("DDInter1951", "Warfarin", 1)]})   # level 1 = minor
    changes = SharedChanges()
    [r] = map_and_load_ddinter(conn, metf_only, ["metf"], changes)
    assert r.status in ("ok", "warn")
    assert conn.execute(stored).fetchone() == ("moderate", ["synergy"])
    # the pair was not changed, so warfarin's products are not re-opened (no shared_change snapshot)
    assert "DDInter1951" not in changes.ddinter_ids
    again = SharedChanges()
    map_and_load_ddinter(conn, metf_only, ["metf"], again)
    assert again == SharedChanges()


def test_an_incomplete_entry_writes_no_pair_rows_even_from_a_complete_partner(conn):
    res = dict(zip(["warf", "asa"], map_and_load_ddinter(conn, FakeDDInter(incomplete={"DDInter1951"}), ["warf", "asa"])))
    assert res["warf"].status == "fail"
    # aspirin's list names warfarin, so aspirin's full list is not stored this run: no drug row, its product fails
    assert (res["asa"].status, res["asa"].note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter20'").fetchone()[0] == 0
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair "
                        "WHERE 'DDInter1951' IN (ddinter_a, ddinter_b)").fetchone()[0] == 0


def test_a_failing_lookup_on_an_incomplete_entry_does_not_fail_another_product(conn):
    """The interact-with read of an incomplete entry is not memoised by the client, so a text lookup through it would
    raise again; no product may look up a text through an entry that is incomplete in this run."""
    client = FakeDDInter(incomplete={"DDInter1951"},
                         fail={("pair_interaction_id", ("DDInter1951", "DDInter20")): RuntimeError("page 3 failed")})
    r_warf, r_asa = map_and_load_ddinter(conn, client, ["warf", "asa"])
    assert (r_warf.status, r_warf.note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    # aspirin fails for the pair it dropped, never with the failing lookup's error
    assert (r_asa.status, r_asa.note) == ("fail", "DDInter pair list incomplete for DDInter1951"), r_asa
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter20'").fetchone()[0] == 0
    assert ("DDInter1951", "DDInter20") not in client.pair_calls


def test_incomplete_interact_with_fails_the_products_that_chose_it(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(incomplete={"DDInter1951"}), ["warf"])
    assert (r.status, r.note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1951'").fetchone()[0] == 0
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair "
                        "WHERE 'DDInter1951' IN (ddinter_a, ddinter_b)").fetchone()[0] == 0
    # the substance mapping is still written (a shared fact); with no ddinter_drug row the API never counts it checked
    assert ddinter_codes(conn, WARF)[0][0] == "DDInter1951"


def test_an_earlier_complete_list_stays_when_a_later_read_is_incomplete(conn):
    map_and_load_ddinter(conn, FakeDDInter(), ["warf"])
    conn.commit()
    pairs_before = conn.execute("SELECT count(*) FROM curated.ddinter_pair").fetchone()[0]
    [r] = map_and_load_ddinter(conn, FakeDDInter(incomplete={"DDInter1951"}), ["warf"])
    assert r.status == "fail"
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1951'").fetchone()[0] == 1
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair").fetchone()[0] == pairs_before


def test_an_incomplete_entry_the_product_did_not_choose_does_not_fail_it(conn):
    [r] = map_and_load_ddinter(conn, FakeDDInter(incomplete={"DDInter351"}), ["chlor_eye"])
    assert (r.status, r.note) == ("ok", "")
    assert conn.execute("SELECT ddinter_id FROM curated.ddinter_drug ORDER BY ddinter_id").fetchall() == [
        ("DDInter352",), ("DDInter353",)]


def test_an_entry_whose_list_names_an_incomplete_partner_gets_no_drug_row(conn):
    """Reviewer's scenario (§7.4, D41): warfarin (B) has an earlier complete list without metformin (A). Metformin's
    complete list names warfarin; warfarin's read is incomplete this run. Metformin's full list is not stored, so it
    gets no drug row (the checker would otherwise say "No interaction listed" for A + B) and its product fails."""
    map_and_load_ddinter(conn, FakeDDInter(), ["warf"])
    conn.commit()
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1951'").fetchone()[0] == 1
    client = FakeDDInter(interact_extra={"DDInter1164": [("DDInter1951", "Warfarin", 3)]}, incomplete={"DDInter1951"})
    r_metf, r_warf = map_and_load_ddinter(conn, client, ["metf", "warf"])
    assert (r_metf.status, r_metf.note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    assert (r_warf.status, r_warf.note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1164'").fetchone()[0] == 0
    # warfarin's earlier row stays; no metformin/warfarin pair row is written
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1951'").fetchone()[0] == 1
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1164' "
                        "AND ddinter_b = 'DDInter1951'").fetchone()[0] == 0
    # the substance mapping is still written (a shared fact); with no ddinter_drug row the API never counts it checked
    assert ddinter_codes(conn, METF)[0][0] == "DDInter1164"


def test_dropped_partner_notes_are_one_per_partner_in_id_order(conn):
    """Warfarin's list drops three incomplete partners: one note each, numeric id order (79 before 393)."""
    client = FakeDDInter(graph_extra={"DDInter1951": [("DDInter79", "Amlodipine", "minor", ())]},
                         incomplete={"DDInter20", "DDInter393", "DDInter79"})
    [r_warf] = map_and_load_ddinter(conn, client, ["warf", "asa", "clar", "amlo"])[:1]
    assert (r_warf.status, r_warf.note) == ("fail", "; ".join(
        f"DDInter pair list incomplete for {i}" for i in ("DDInter20", "DDInter79", "DDInter393")))
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug WHERE ddinter_id = 'DDInter1951'").fetchone()[0] == 0
    # warfarin's pair with a complete partner is still stored
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter14' "
                        "AND ddinter_b = 'DDInter1951'").fetchone()[0] == 1


def test_one_note_per_dropped_partner_across_the_chosen_entries(conn):
    """Amoxicillin and clavulanic acid both list warfarin, which is incomplete: the combination fails with one note."""
    client = FakeDDInter(graph_extra={"DDInter83": [("DDInter1951", "Warfarin", "moderate", ())],
                                      "DDInter394": [("DDInter1951", "Warfarin", "moderate", ())]},
                         incomplete={"DDInter1951"})
    r_combo, r_warf = map_and_load_ddinter(conn, client, ["combo", "warf"])
    assert (r_combo.status, r_combo.note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    assert (r_warf.status, r_warf.note) == ("fail", "DDInter pair list incomplete for DDInter1951")
    assert conn.execute("SELECT count(*) FROM curated.ddinter_drug").fetchone()[0] == 0


def test_ddinter352_pair_list_is_stored_without_text_fetches(conn):
    """Regression fixture (spec §11.3): DDInter352 has 112 pairs (1 major, 111 moderate) and no pilot partner."""
    eye = [(f"DDInter{5000 + i}", f"Partner {i}", "major" if i == 0 else "moderate", ()) for i in range(112)]
    client = FakeDDInter(graph_extra={"DDInter352": eye})
    r_eye = map_and_load_ddinter(conn, client, ["chlor_eye", "warf", "asa"])[0]
    assert (r_eye.status, r_eye.note) == ("ok", "")
    assert r_eye.evidence["pair_count"] == 112 and r_eye.evidence["text_fetch_count"] == 0
    assert conn.execute("""SELECT count(*), count(*) FILTER (WHERE severity = 'major') FROM curated.ddinter_pair
                            WHERE 'DDInter352' IN (ddinter_a, ddinter_b)""").fetchone() == (112, 1)
    assert not any("DDInter352" in call for call in client.pair_calls)


# --- D77 backfill: link_empty_pairs ----------------------------------------------------------------------------------

LINK_SQL = "SELECT ddinter_a, ddinter_b, interaction_id FROM curated.ddinter_pair ORDER BY ddinter_a, ddinter_b"
EMPTY_50001 = {"50001": InteractionText("None", "-", ())}


def _legacy_pairs(conn):
    """Pairs as a run before D77 left them: three pairs between mapped entries without their id."""
    map_and_load_ddinter(conn, FakeDDInter(), ["warf", "asa", "clar", "simva"])
    conn.execute("UPDATE curated.ddinter_pair SET interaction_id = NULL")
    conn.commit()


def test_link_empty_pairs_links_only_listed_pairs_whose_page_is_empty(conn):
    _legacy_pairs(conn)
    texts_before = conn.execute("SELECT * FROM curated.ddinter_interaction_text ORDER BY interaction_id").fetchall()
    pairs_before = conn.execute(
        "SELECT ddinter_a, ddinter_b, severity, actions, partner_name_a, partner_name_b FROM curated.ddinter_pair "
        "ORDER BY ddinter_a, ddinter_b").fetchall()
    client = _ChangedUpstream(text=EMPTY_50001, one_sided={("DDInter1675", "DDInter393"), ("DDInter393", "DDInter1675")})
    stats = link_empty_pairs(conn, client)
    assert stats == LinkStats(linked=[("DDInter1951", "DDInter20")], has_text=[("DDInter1951", "DDInter393")],
                              not_listed=[("DDInter1675", "DDInter393")], failed=[])
    assert conn.execute(LINK_SQL).fetchall() == [
        ("DDInter14", "DDInter1951", None),    # DDInter14 is not mapped: not asked, as the stage fetches no text for it
        ("DDInter1675", "DDInter393", None),   # neither side lists it
        ("DDInter1675", "DDInter79", None),    # DDInter79 is not mapped
        ("DDInter1951", "DDInter20", "50001"),  # listed, page empty: linked
        ("DDInter1951", "DDInter393", None),   # its page has a text now: left for the next pipeline run
    ]
    assert all("DDInter14" not in c and "DDInter79" not in c for c in client.pair_calls), client.pair_calls
    assert client.text_calls == ["50001", "50002"]
    # nothing else written: texts, severities, actions and names as before
    assert conn.execute("SELECT * FROM curated.ddinter_interaction_text ORDER BY interaction_id").fetchall() == texts_before
    assert conn.execute(
        "SELECT ddinter_a, ddinter_b, severity, actions, partner_name_a, partner_name_b FROM curated.ddinter_pair "
        "ORDER BY ddinter_a, ddinter_b"
    ).fetchall() == pairs_before
    conn.commit()
    # idempotent: a second run links nothing new and never touches a linked pair
    again = link_empty_pairs(conn, _ChangedUpstream(text=EMPTY_50001))
    assert again.linked == [] and ("DDInter1951", "DDInter20") not in again.has_text + again.not_listed + again.failed


def test_link_empty_pairs_calls_after_pair_once_per_pair_after_its_write(conn):
    _legacy_pairs(conn)
    seen = []
    stats = link_empty_pairs(conn, _ChangedUpstream(text=EMPTY_50001),
                             lambda: seen.append(conn.execute(PAIR_SQL).fetchone()[0]))
    assert len(seen) == len(stats.linked) + len(stats.has_text) + len(stats.not_listed) + len(stats.failed) == 3
    # numeric id order: DDInter1675/DDInter393 first, then DDInter1951/DDInter20, written before its own hook runs
    assert seen == [None, "50001", "50001"]


def test_link_empty_pairs_asks_the_other_side_and_skips_an_unreadable_drug(conn):
    _legacy_pairs(conn)
    client = _ChangedUpstream(text=EMPTY_50001,
                              fail={("pair_interaction_id", ("DDInter1951", "DDInter20")): RuntimeError("DDInter HTTP 500")})
    stats = link_empty_pairs(conn, client)
    assert stats.linked == [("DDInter1951", "DDInter20")]          # found from DDInter20's list
    assert ("DDInter1951", "DDInter393") not in client.pair_calls  # DDInter1951's list is not read again
    assert sorted(stats.has_text) == [("DDInter1675", "DDInter393"), ("DDInter1951", "DDInter393")]
    assert stats.failed == [] and stats.not_listed == []


def test_link_empty_pairs_reports_failed_reads_and_writes_nothing_for_them(conn):
    _legacy_pairs(conn)
    both = {("pair_interaction_id", ("DDInter1951", "DDInter20")): RuntimeError("down"),
            ("pair_interaction_id", ("DDInter20", "DDInter1951")): RuntimeError("down"),
            ("interaction", "50004"): RuntimeError("down")}
    stats = link_empty_pairs(conn, _ChangedUpstream(text=EMPTY_50001, fail=both))
    assert sorted(stats.failed) == [("DDInter1675", "DDInter393"), ("DDInter1951", "DDInter20")]
    assert conn.execute("SELECT count(*) FROM curated.ddinter_pair WHERE interaction_id IS NOT NULL").fetchone()[0] == 0


class _Keep:
    """A connection the CLI's ``with connect()`` does not close."""
    def __init__(self, c):
        self.c = c

    def __enter__(self):
        return self.c

    def __exit__(self, *exc):
        return False


@pytest.mark.parametrize("dry_run", [True, False])
def test_link_pairs_cli_commits_or_rolls_back(conn, dry_run):
    _legacy_pairs(conn)
    client = _ChangedUpstream(text=EMPTY_50001)
    code = link_pairs.main(["--dry-run"] if dry_run else [], connect=lambda: _Keep(conn),
                           client_factory=lambda c: contextlib.nullcontext(client))
    assert code == 0
    conn.rollback()
    linked = conn.execute(
        "SELECT interaction_id FROM curated.ddinter_pair WHERE ddinter_a = 'DDInter1951' AND ddinter_b = 'DDInter20'").fetchone()
    assert linked == ((None,) if dry_run else ("50001",))


def test_link_pairs_cli_exits_1_when_a_read_failed(conn):
    _legacy_pairs(conn)
    client = _ChangedUpstream(text=EMPTY_50001, fail={("interaction", "50002"): RuntimeError("down")})
    assert link_pairs.main([], connect=lambda: _Keep(conn), client_factory=lambda c: contextlib.nullcontext(client)) == 1
