"""Macro maths and the PMOS tag rule. Pure functions: no database or web imports.

All food values are per 100 g. The tag rule is explained in docs/food_tagging.md.
"""

NUTRIENTS = ("kcal", "carbs_g", "protein_g", "fat_g", "fibre_g")

HIGH_FIBRE_G = 3
HIGH_PROTEIN_G = 7
LOW_CARB_G = 10
MAX_CARB_TO_FIBRE = 17

FLAG_LABELS = {
    "high_fibre": "high fibre",
    "high_protein": "high protein",
    "low_refined_carb": "low refined carbs",
}

# Energy per gram, used for the carbs/protein/fat share.
KCAL_PER_GRAM = {"carbs": 4, "protein": 4, "fat": 9}


def pmos_flags(food) -> dict[str, bool]:
    carbs, fibre = food["carbs_g"], food["fibre_g"]
    return {
        "high_fibre": fibre >= HIGH_FIBRE_G,
        "high_protein": food["protein_g"] >= HIGH_PROTEIN_G,
        "low_refined_carb": carbs <= LOW_CARB_G or (fibre > 0 and carbs / fibre <= MAX_CARB_TO_FIBRE),
    }


def pmos_tag(food) -> str:
    met = sum(pmos_flags(food).values())
    return "friendly" if met >= 2 else "moderate" if met == 1 else "limit"


def tag_reason(food) -> str:
    met = [FLAG_LABELS[name] for name, passed in pmos_flags(food).items() if passed]
    if not met:
        return f"Meets none of: {', '.join(FLAG_LABELS.values())}"
    return f"Meets {len(met)} of 3: {', '.join(met)}"


def for_quantity(food, grams: float) -> dict[str, float]:
    return {name: food[name] * grams / 100 for name in NUTRIENTS}


def total(portions) -> dict[str, float]:
    return {name: sum(portion[name] for portion in portions) for name in NUTRIENTS}


def rounded(values: dict[str, float]) -> dict[str, float]:
    return {name: round(value, 1) for name, value in values.items()}


def kcal_share(totals) -> dict[str, int]:
    """Whole percentages of energy from carbs, protein and fat that add up to 100."""
    energy = {name: totals[f"{name}_g"] * factor for name, factor in KCAL_PER_GRAM.items()}
    whole = sum(energy.values())
    if whole <= 0:
        return dict.fromkeys(energy, 0)
    exact = {name: value * 100 / whole for name, value in energy.items()}
    share = {name: int(value) for name, value in exact.items()}
    # Hand the percent lost to truncation to the largest remainders.
    by_remainder = sorted(exact, key=lambda name: exact[name] - share[name], reverse=True)
    for name in by_remainder[:100 - sum(share.values())]:
        share[name] += 1
    return share
