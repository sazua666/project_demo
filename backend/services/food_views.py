"""Shape food and meal rows into API responses. Pure functions."""

from .nutrition import for_quantity, kcal_share, rounded, tag_reason, total


def describe_food(food, allergens: list[str], listed: set[str]) -> dict:
    matched = [allergen for allergen in allergens if allergen in listed]
    return {
        "id": food["id"],
        "name": food["name"],
        "region": food["region"],
        "category": food["category"],
        "diet_type": food["diet_type"],
        "per_100g": rounded(for_quantity(food, 100)),
        "default_serving_g": food["default_serving_g"],
        "per_serving": rounded(for_quantity(food, food["default_serving_g"])),
        "pmos_tag": food["pmos_tag"],
        "tag_reason": tag_reason(food),
        "allergens": allergens,
        "allergen_warning": bool(matched),
        "matched_allergens": matched,
    }


def describe_entry(entry) -> dict:
    return {
        "id": entry["id"],
        "day": entry["day"],
        "meal_type": entry["meal_type"],
        "food_id": entry["food_id"],
        "name": entry["name"],
        "quantity_g": entry["quantity_g"],
        "pmos_tag": entry["pmos_tag"],
        **rounded(for_quantity(entry, entry["quantity_g"])),
    }


def day_summary(day: str, entries) -> dict:
    # Totals are added up before rounding so they do not drift.
    totals = total([for_quantity(entry, entry["quantity_g"]) for entry in entries])
    return {
        "day": day,
        "entries": [describe_entry(entry) for entry in entries],
        "totals": rounded(totals),
        "kcal_share": kcal_share(totals),
    }
