import pytest

from bddrug_etl.parse.names import carries_strength, normalize_name, route_for_dosage_form, strip_salt


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("Warfarin Sodium", "Warfarin"),
        ("Metformin Hydrochloride", "Metformin"),
        ("Amlodipine Besilate", "Amlodipine"),
        ("Sodium Chloride", "Sodium Chloride"),
        ("Sodium", "Sodium"),
        ("Diclofenac Sodium", "Diclofenac"),
        ("Paracetamol", "Paracetamol"),
    ],
)
def test_strip_salt(raw, expected):
    assert strip_salt(raw) == expected


def test_normalize_name():
    assert normalize_name("Amoxycillin") == "amoxicillin"
    assert normalize_name("  Warfarin   Sodium. ") == "warfarin sodium"
    assert normalize_name("(Aspirin)") == "aspirin"


@pytest.mark.parametrize(
    "form,route",
    [
        ("Eye Drops", "ophthalmic"),
        ("eye drops", "ophthalmic"),
        ("Eye Ointment", "ophthalmic"),
        ("Eye/Ear Drops", "ophthalmic"),
        ("Ear Drops", "otic"),
        ("Nasal Spray", "nasal"),
        ("Nasal Drops", "nasal"),
        ("Cream", "topical"),
        ("Ointment", "topical"),
        ("Gel", "topical"),
        ("Lotion", "topical"),
        ("Tablet", "systemic"),
        ("Capsule", "systemic"),
        ("Syrup", "systemic"),
        ("Injection", "systemic"),
        ("", "systemic"),
    ],
)
def test_route(form, route):
    assert route_for_dosage_form(form) == route


@pytest.mark.parametrize(
    "name",
    [
        "Magnesium Sulfate", "Sodium Citrate", "Calcium Acetate", "Potassium Phosphate",
        "Ferrous Sulfate", "Sodium Valproate", "Potassium Chloride", "Calcium Carbonate",
    ],
)
def test_strip_salt_keeps_cation_names(name):
    assert strip_salt(name) == name


@pytest.mark.parametrize(
    "form,route",
    [
        # Inhaled forms are not "systemic": their DDInter entry is assumed (flagged) unless DDInter has an inhaled one.
        ("Aerosol Inhalation", "inhalation"), ("Inhalation Capsule", "inhalation"), ("Nebuliser Solution", "inhalation"),
        ("Inhalation Aerosol", "inhalation"), ("Dry Powder Inhaler", "inhalation"), ("Inhaler", "inhalation"),
        ("Inhalation Solution", "inhalation"), ("Resperitory Solution", "inhalation"), ("Respirator Solution", "inhalation"),
        ("Gas", "inhalation"),
        ("Topical Solution", "topical"), ("Hand Rub", "topical"), ("Shampoo", "topical"), ("Scalp Lotion", "topical"),
        ("Dusting Powder", "topical"), ("Skin Paint", "topical"),
        ("Suppository", "rectal"), ("Rectal Enema", "rectal"),
        ("Vaginal Tablet", "vaginal"), ("Vaginal Pessary", "vaginal"), ("Vaginal Cream", "vaginal"),
        ("Mouth Wash", "oromucosal"), ("Gargle & Mouth Wash", "oromucosal"), ("Oral Gel", "oromucosal"),
        ("Oral Paste", "oromucosal"),
        # Forms that do not say where they go are not guessed as systemic.
        ("Spray", "unspecified"), ("Emulsion", "unspecified"), ("Dialysis Solution", "unspecified"),
        ("Irrigation Solution", "unspecified"),
        # Site words still win, and ordinary oral and injected forms stay systemic.
        ("Eye Gel", "ophthalmic"), ("Eye, Ear & Nasal Drops", "ophthalmic"), ("Nasal Spray", "nasal"),
        ("Oral Solution", "systemic"), ("Soft Gelatin Capsule", "systemic"), ("IV/IM Injection", "systemic"),
        ("Paediatric Drops", "systemic"), ("Powder For Suspension", "systemic"), ("Bolus", "systemic"),
    ],
)
def test_route_for_every_register_form(form, route):
    assert route_for_dosage_form(form) == route


@pytest.mark.parametrize(
    "raw,expected",
    [
        # Vitamin names that are exactly one molecule align with that molecule.
        ("Vitamin D3", "cholecalciferol"), ("Vitamin D2", "ergocalciferol"), ("Vitamin B1", "thiamine"),
        ("Vitamin B2", "riboflavin"), ("Vitamin B6", "pyridoxine"), ("Vitamin B12", "cyanocobalamin"),
        ("Vitamin C", "ascorbic acid"), ("Vitamin K1", "phytomenadione"), ("vitamin  d3", "cholecalciferol"),
        # Ambiguous vitamin names (several molecules or esters) are never mapped.
        ("Vitamin A", "vitamin a"), ("Vitamin E", "vitamin e"), ("Vitamin B3", "vitamin b3"), ("Vitamin D", "vitamin d"),
    ],
)
def test_normalize_name_vitamin_synonyms(raw, expected):
    assert normalize_name(raw) == expected


@pytest.mark.parametrize(
    "name",
    # The three names an earlier parser stored on production (before #15 it knew neither ".5" nor "gm"), and others
    ["Clonazepam .5 mg", "Ceftriaxone 1 gm", "Diclofenac Sodium 1 gm/100 gm", "Paracetamol 500mg", "Insulin 100 IU",
     "Chlorhexidine 0.05%", "Vitamin A 2 Lac Unit", "Potassium 20 mmol", "Amoxicillin 250 MG"],
)
def test_carries_strength(name):
    assert carries_strength(name)


@pytest.mark.parametrize(
    "name",
    # A number is part of some real names; only a number followed by a unit is a strength
    ["Vitamin B1", "Cholecalciferol (Vit. D3)", "Vitamin B12", "Omega-3 fatty acids", "Macrogol 4000",
     "Polyethylene glycol 3350", "Paracetamol", "Mg Gluconate", "Calcium + Vitamin D3"],
)
def test_carries_no_strength(name):
    assert not carries_strength(name)
