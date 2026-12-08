"""Substance stage: mint BDS- IDs per ICD-11 XM code, record names, add RxNav codes.

Substances, their names and codes are shared by every product with that substance. A product's run
reports each substance whose rows it really added (``SharedChanges.bds_ids``; the inserts are
``ON CONFLICT DO NOTHING``, so an unchanged re-run reports nothing), merged into the caller's
``changes`` only when the product's savepoint commits. The pipeline then re-checks the review of the
other products that show them (``load.batches.settle``, which re-opens one only when its approval view changed).
"""
from __future__ import annotations

import psycopg

from bddrug_etl.parse.content import ParsedIngredient, parse_generic_content
from bddrug_etl.parse.names import carries_strength, normalize_name, strip_salt
from bddrug_etl.rxnav.client import RxNavClient
from bddrug_etl.stages.results import SharedChanges, StageResult, error_note

SOURCE = "dgda-ocl"


class _LostRace(Exception):
    """Another transaction created the XM code first; our substance insert is rolled back."""


def _find_by_xm(conn: psycopg.Connection, xm_code: str) -> str | None:
    row = conn.execute(
        "SELECT bds_id FROM curated.substance_code WHERE system = 'ICD11_XM' AND code = %s", (xm_code,)
    ).fetchone()
    return row[0] if row else None


def _get_or_create_substance(conn: psycopg.Connection, xm_code: str, name: str, changed: set[str]) -> str:
    """The substance of ``xm_code``; a newly minted one is added to ``changed``."""
    for _ in range(3):
        found = _find_by_xm(conn, xm_code)
        if found:
            return found
        try:
            with conn.transaction():  # savepoint: substance + XM code are atomic
                bds_id = conn.execute(
                    "INSERT INTO curated.substance (preferred_name) VALUES (%s) RETURNING bds_id", (name,)
                ).fetchone()[0]
                won = conn.execute(
                    """INSERT INTO curated.substance_code (bds_id, system, code, source, method, confidence)
                       VALUES (%s, 'ICD11_XM', %s, %s, 'xm', 1.0)
                       ON CONFLICT (code) WHERE system = 'ICD11_XM' DO NOTHING RETURNING bds_id""",
                    (bds_id, xm_code, SOURCE),
                ).fetchone()
                if won is None:
                    raise _LostRace
            changed.add(bds_id)  # after the savepoint: a lost race adds nothing
            return bds_id
        except _LostRace:
            continue
    raise RuntimeError(f"could not resolve substance for {xm_code}")


def _add_name(conn, bds_id: str, name: str, name_type: str, source: str) -> bool:
    """True when the name was new."""
    return conn.execute(
        """INSERT INTO curated.substance_name (bds_id, name, name_type, source) VALUES (%s, %s, %s, %s)
           ON CONFLICT DO NOTHING RETURNING 1""",
        (bds_id, name, name_type, source),
    ).fetchone() is not None


def _add_code(conn, bds_id: str, system: str, code: str, method: str, confidence: float) -> bool:
    """True when the code was new."""
    return conn.execute(
        """INSERT INTO curated.substance_code (bds_id, system, code, source, method, confidence)
           VALUES (%s, %s, %s, 'rxnav', %s, %s) ON CONFLICT DO NOTHING RETURNING 1""",
        (bds_id, system, code, method, confidence),
    ).fetchone() is not None


def _rxcui_of(conn, bds_id: str) -> str | None:
    row = conn.execute(
        "SELECT code FROM curated.substance_code WHERE bds_id = %s AND system = 'RXCUI' ORDER BY code LIMIT 1", (bds_id,)
    ).fetchone()
    return row[0] if row else None


def _ensure_rxnav(conn, rxnav: RxNavClient, bds_id: str, name: str, fallback: str | None, changed: set[str]) -> None:
    if _rxcui_of(conn, bds_id):
        return
    hit = rxnav.rxcui_for_name(name)
    if hit is None and fallback and fallback != name:
        hit = rxnav.rxcui_for_name(fallback)
    if hit is None:
        return
    rxcui, method = hit
    added = _add_code(conn, bds_id, "RXCUI", rxcui, method, 1.0 if method == "rxnav-exact" else 0.8)
    codes = rxnav.codes_for_rxcui(rxcui)
    for system, values in (("ATC", codes.atc), ("DRUGBANK", codes.drugbank), ("SNOMEDCT", codes.snomedct)):
        for v in values:
            added |= _add_code(conn, bds_id, system, v, method, 1.0 if method == "rxnav-exact" else 0.8)
    if codes.name:
        added |= _add_name(conn, bds_id, codes.name, "rxnorm", "rxnav")
    if added:
        changed.add(bds_id)


def _align(parsed: list[ParsedIngredient], subs: list[dict], rxnav: RxNavClient, use_rxcui: bool, early: dict | None = None) -> dict[int, ParsedIngredient]:
    """Map substance index -> parsed ingredient (each parsed used once).

    With ``early`` set, only that one substance is aligned (index 0 in the result), by rules 1-2.
    """
    if early is not None:
        total = len(subs)
        if total == 1 and len(parsed) == 1:
            return {0: parsed[0]}
        key = normalize_name(early["xm_name"])
        for p in parsed:
            if normalize_name(strip_salt(p.name)) == key:
                return {0: p}
        return {}
    if len(parsed) == 1 and len(subs) == 1:
        return {0: parsed[0]}
    out: dict[int, ParsedIngredient] = {}
    used: set[int] = set()
    for i, s in enumerate(subs):
        targets = {normalize_name(s["xm_name"])}
        if s.get("rxnorm_name"):
            targets.add(normalize_name(s["rxnorm_name"]))
        for j, p in enumerate(parsed):
            if j not in used and normalize_name(strip_salt(p.name)) in targets:
                out[i] = p
                used.add(j)
                break
    if use_rxcui:
        for i, s in enumerate(subs):
            if i in out or not s.get("rxcui"):
                continue
            for j, p in enumerate(parsed):
                if j in used:
                    continue
                hit = rxnav.rxcui_for_name(strip_salt(p.name))
                if hit and hit[0] == s["rxcui"]:
                    out[i] = p
                    used.add(j)
                    break
    return out


def _evidence_for(conn, bds_id: str, xm: str, name: str) -> dict:
    rows = conn.execute(
        "SELECT system, code, method FROM curated.substance_code WHERE bds_id = %s ORDER BY system, code", (bds_id,)
    ).fetchall()
    by = lambda sysname: [c for s, c, _ in rows if s == sysname]  # noqa: E731
    rx = by("RXCUI")
    method = next((m for s, _, m in rows if s == "RXCUI"), None)
    return {"bds_id": bds_id, "name": name, "xm": xm, "rxcui": rx[0] if rx else None,
            "atc": by("ATC"), "drugbank": by("DRUGBANK"), "method": method}


def _plain(name: str) -> str:
    return " ".join(name.casefold().split())


def _local_name_undecided(conn, xm_code: str, dgda_name: str, names: tuple[str | None, ...]) -> bool:
    """D82: the DGDA name differs from the ICD-11 and RxNorm names (case and spacing aside; no synonym or spelling map,
    so every difference is seen) and curated.local_name has no row, a local name or a "none", for the XM code."""
    if _plain(dgda_name) in {_plain(n) for n in names if n}:
        return False
    return conn.execute("SELECT 1 FROM curated.local_name WHERE xm_code = %s", (xm_code,)).fetchone() is None


def _rxnorm_name(conn, bds_id: str) -> str | None:
    row = conn.execute(
        "SELECT name FROM curated.substance_name WHERE bds_id = %s AND name_type = 'rxnorm' ORDER BY name LIMIT 1", (bds_id,)
    ).fetchone()
    return row[0] if row else None


class _CachedRxNav:
    """Per-run memo of rxcui_for_name (including misses); other calls pass through."""

    def __init__(self, inner: RxNavClient):
        self._inner = inner
        self._names: dict[str, tuple[str, str] | None] = {}

    def rxcui_for_name(self, name: str):
        if name not in self._names:
            self._names[name] = self._inner.rxcui_for_name(name)
        return self._names[name]

    def codes_for_rxcui(self, rxcui: str):
        return self._inner.codes_for_rxcui(rxcui)


def build_substances(conn: psycopg.Connection, rxnav: RxNavClient, concept_ids: list[str],
                     changes: SharedChanges | None = None) -> list[StageResult]:
    """One result per product; ``changes`` (if given) collects the substances whose shared rows were added."""
    rxnav = _CachedRxNav(rxnav)
    results: list[StageResult] = []
    for cid in concept_ids:
        try:
            changed: set[str] = set()
            results.append(_build_one(conn, rxnav, cid, changed))
            if changes is not None:
                changes.bds_ids |= changed  # only once the product's savepoint has committed
        except (psycopg.OperationalError, psycopg.InterfaceError):
            raise  # connection-level failure: abort the whole run
        except Exception as e:  # per-product isolation; the product's savepoint is already rolled back
            results.append(StageResult(cid, "fail", error_note(e), {}))
    return results


def _build_one(conn: psycopg.Connection, rxnav, cid: str, changed: set[str]) -> StageResult:
    with conn.transaction():
        return _build_one_in_savepoint(conn, rxnav, cid, changed)


def _build_one_in_savepoint(conn: psycopg.Connection, rxnav, cid: str, changed: set[str]) -> StageResult:
    prod = conn.execute(
        "SELECT generic_content_raw FROM curated.brand_product WHERE concept_id = %s", (cid,)
    ).fetchone()
    ings = conn.execute(
        "SELECT xm_code, ingredient_name FROM curated.brand_product_ingredient WHERE concept_id = %s ORDER BY xm_code",
        (cid,),
    ).fetchall()
    if not ings:
        return StageResult(cid, "fail", "no ICD-11 ingredient mapping from DGDA", {"substances": []})
    parsed = list(parse_generic_content(prod[0]).ingredients) if prod else []

    subs = [
        {"bds_id": _get_or_create_substance(conn, xm, name, changed), "xm": xm, "xm_name": name}
        for xm, name in ings
    ]
    for s in subs:
        if _add_name(conn, s["bds_id"], s["xm_name"], "icd11", SOURCE):
            changed.add(s["bds_id"])
        fb = None
        if parsed:
            # Early alignment (rules 1-2 on the XM name only); RxNorm name is not known yet.
            m = _align(parsed, subs, rxnav, False, early=s)
            fb = strip_salt(m[0].name) if m else None
        _ensure_rxnav(conn, rxnav, s["bds_id"], s["xm_name"], fb, changed)
        s["rxcui"] = _rxcui_of(conn, s["bds_id"])
        s["rxnorm_name"] = _rxnorm_name(conn, s["bds_id"])

    notes: list[str] = []
    if parsed:
        aligned = _align(parsed, subs, rxnav, True)
        for i, s in enumerate(subs):
            p = aligned.get(i)
            if p is None:
                notes.append(f"no dgda_content name aligned for {s['xm_name']}")
            elif carries_strength(dgda := strip_salt(p.name)):
                # a strength the parser missed: never a name the site shows as "Also listed as"
                notes.append(f"no dgda_content name aligned for {s['xm_name']}: DGDA name '{dgda}' carries a strength")
            else:
                if _add_name(conn, s["bds_id"], dgda, "dgda_content", SOURCE):
                    changed.add(s["bds_id"])
                if _local_name_undecided(conn, s["xm"], dgda, (s["xm_name"], s["rxnorm_name"])):
                    notes.append(f"local name not decided for {s['xm_name']}: DGDA name {dgda}")
    else:
        notes.append("no parsed content to align names")
    missing = [f"no RxCUI for {s['xm_name']}" for s in subs if not s["rxcui"]]
    evidence = {"substances": [_evidence_for(conn, s["bds_id"], s["xm"], s["xm_name"]) for s in subs]}
    if missing or notes:
        return StageResult(cid, "warn", "; ".join(missing + notes), evidence)
    return StageResult(cid, "ok", "", evidence)
