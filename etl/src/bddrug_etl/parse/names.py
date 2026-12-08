"""Pure helpers for ingredient names and dose-form routes."""

from __future__ import annotations

import re

_SPELLING = {"amoxycillin": "amoxicillin"}

_SALT_WORDS = frozenset(
    "sodium potassium calcium hydrochloride hcl besilate besylate maleate mesylate "
    "mesilate tartrate succinate fumarate citrate sulfate sulphate phosphate acetate "
    "bromide dihydrate trihydrate monohydrate".split()
)

_BARE_CATIONS = frozenset(
    "sodium potassium calcium magnesium ferrous ferric iron zinc lithium "
    "aluminium aluminum copper manganese".split()
)

_PUNCT_EDGE = re.compile(r"^[^\w]+|[^\w]+$")


# Vitamin names that are exactly one molecule. Ambiguous ones (A, E, B3, plain D: several molecules or esters) are
# deliberately absent, so they never align by synonym.
_SYNONYMS = {
    "vitamin d3": "cholecalciferol", "vitamin d2": "ergocalciferol", "vitamin b1": "thiamine",
    "vitamin b2": "riboflavin", "vitamin b6": "pyridoxine", "vitamin b12": "cyanocobalamin",
    "vitamin c": "ascorbic acid", "vitamin k1": "phytomenadione",
}


# A number followed by a unit. Deliberately its own pattern, broader than the content parser's: it guards against
# that parser missing a strength (before #15 it knew neither ".5 mg" nor "1 gm" and stored the whole text as a name).
# A number alone is not a strength: "Macrogol 4000", "Omega-3 fatty acids", "Vitamin B1".
_STRENGTH_IN_NAME = re.compile(
    r"(?<![\w.])(?:\d+(?:\.\d+)?|\.\d+)\s*(?:mg|mcg|µg|ug|gm?|grams?|kg|ml|l|miu|iu|units?|lac|lakh|mmol|meq|%)"
    r"(?![a-z])",
    re.IGNORECASE,
)


def carries_strength(name: str) -> bool:
    """True when the name still holds a strength ("Clonazepam .5 mg"): never a substance name."""
    return _STRENGTH_IN_NAME.search(name) is not None


def normalize_name(name: str) -> str:
    text = _PUNCT_EDGE.sub("", " ".join(name.casefold().split()))
    text = " ".join(_SPELLING.get(w, w) for w in text.split())
    return _SYNONYMS.get(text, text)


def is_bare_element(name: str) -> bool:
    """'Zinc', 'Calcium', 'Iron': an elemental amount, never the same strength as a salt of it."""
    return normalize_name(name) in _BARE_CATIONS


def strip_salt(name: str) -> str:
    """Drop trailing salt/hydrate words; never the first word."""
    words = name.split()
    while len(words) > 1 and words[-1].casefold() in _SALT_WORDS:
        words.pop()
    if len(words) == 1 and words[0].casefold() in _BARE_CATIONS:
        return name
    return " ".join(words)


def route_for_dosage_form(dosage_form: str) -> str:
    form = " ".join((dosage_form or "").casefold().split())
    # Order matters: site words beat base words ("Eye Ointment" is not topical).
    # Ambiguous multi-site forms such as "Eye/Ear Drops" default to ophthalmic.
    if re.search(r"\beye\b", form):
        return "ophthalmic"
    if re.search(r"\bear\b", form):
        return "otic"
    if re.search(r"\bnasal\b", form):
        return "nasal"
    # Not swallowed or injected: these never read as "systemic". With no DDInter entry for the route, the DDInter
    # stage falls back to the general entry and flags it as assumed, so a reviewer sees it (§8.1 item 3).
    if re.search(r"\binhal|\bnebuli|\bresp[ie]r|\bgas\b", form):
        return "inhalation"
    if re.search(r"\bvagin|\bpessar", form):
        return "vaginal"
    if re.search(r"\bsuppositor|\brectal\b|\benema\b", form):
        return "rectal"
    if re.search(r"\bmouth ?wash|\bgargle|\boral (gel|paste)\b|\blozenge", form):
        return "oromucosal"
    if re.search(r"\b(cream|ointment|gel|lotion|shampoo|hand rub|topical|dusting powder|paint)\b", form):
        return "topical"
    # Forms that do not say where they go are not guessed: the general DDInter entry is then flagged as assumed.
    if form in ("spray", "emulsion") or re.search(r"\b(dialysis|irrigation)\b", form):
        return "unspecified"
    return "systemic"
