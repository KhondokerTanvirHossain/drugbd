"""V11 (spec D83): DGDA names an earlier parser stored with their strength are replaced by today's parser's name."""
import pathlib

import psycopg
import pytest
from testcontainers.postgres import PostgresContainer

from bddrug_etl.parse.content import parse_generic_content
from bddrug_etl.parse.names import carries_strength, strip_salt

ROOT = pathlib.Path(__file__).resolve().parents[2]
MIGRATIONS = sorted((ROOT / "db/migrations").glob("V*.sql"), key=lambda f: int(f.name[1:].split("__")[0]))
STALE = {"Clonazepam .5 mg": "BDS-000044", "Ceftriaxone 1 gm": "BDS-000013", "Diclofenac Sodium 1 gm/100 gm": "BDS-000016"}
KEPT = [("BDS-000020", "Vitamin B1", "dgda_content"), ("BDS-000032", "Cholecalciferol (Vit. D3)", "dgda_content"),
        ("BDS-000044", "Clonazepam", "icd11"), ("BDS-000099", "Clonazepam .5 mg", "ddinter")]


@pytest.fixture(scope="module")
def conn():
    """Migrated up to V10 with production's stale names, then V11 and later applied on top of them."""
    with PostgresContainer("postgres:16", driver=None) as pg:
        with psycopg.connect(pg.get_connection_url()) as c:
            before = [f for f in MIGRATIONS if int(f.name[1:].split("__")[0]) < 11]
            for f in before:
                c.execute(f.read_text())
            for bds in {*STALE.values(), *(k[0] for k in KEPT)}:
                c.execute("INSERT INTO curated.substance (bds_id, preferred_name) VALUES (%s, %s)", (bds, bds))
            for name, bds in STALE.items():
                c.execute("INSERT INTO curated.substance_name VALUES (%s, %s, 'dgda_content', 'dgda-ocl')", (bds, name))
            # Ceftriaxone already holds its clean name too (a later run stored it): no duplicate, no conflict error
            c.execute("INSERT INTO curated.substance_name VALUES ('BDS-000013', 'Ceftriaxone', 'dgda_content', 'dgda-ocl')")
            for bds, name, kind in KEPT:
                c.execute("INSERT INTO curated.substance_name VALUES (%s, %s, %s, 'x')", (bds, name, kind))
            c.commit()
            for f in MIGRATIONS[len(before):]:
                c.execute(f.read_text())
            c.commit()
            yield c


def dgda(conn, bds):
    return conn.execute("SELECT name, source FROM curated.substance_name WHERE bds_id = %s AND name_type = 'dgda_content'"
                        " ORDER BY name", (bds,)).fetchall()


def test_each_stale_name_becomes_todays_parser_name(conn):
    for raw, bds in STALE.items():
        [parsed] = parse_generic_content(raw).ingredients  # the product's content text is the stale name itself
        assert dgda(conn, bds) == [(strip_salt(parsed.name), "dgda-ocl")]


def test_no_dgda_name_carries_a_strength(conn):
    names = [n for (n,) in conn.execute("SELECT name FROM curated.substance_name WHERE name_type = 'dgda_content'")]
    assert names and not [n for n in names if carries_strength(n)]


def test_other_names_are_untouched(conn):
    for bds, name, kind in KEPT:
        assert conn.execute("SELECT 1 FROM curated.substance_name WHERE bds_id = %s AND name = %s AND name_type = %s",
                            (bds, name, kind)).fetchone(), (bds, name, kind)
