"""Which foods a profile may see, and which ones to warn about. Pure functions."""

import re

DIET_TYPES_BY_DIET = {
    "veg": ("vegan", "veg"),
    "eggetarian": ("vegan", "veg", "egg"),
    "non-veg": ("vegan", "veg", "egg", "nonveg"),
}

# Allergen value stored with a food -> words a user might type for it.
ALLERGEN_WORDS = {
    "peanut": ("peanut", "groundnut", "ground nut", "nut"),  # "nuts" errs toward leaving peanut out
    "milk": ("milk", "dairy", "lactose"),
    "wheat": ("wheat", "gluten"),
    "soy": ("soy", "soya"),
    "egg": ("egg",),
    "fish": ("fish",),
    "coconut": ("coconut",),  # two recipes use it; no food in the demo list is marked with it
}


def allowed_diet_types(diet: str) -> tuple[str, ...]:
    return DIET_TYPES_BY_DIET[diet]


def listed_allergens(text: str) -> set[str]:
    """Allergen values mentioned in free text. Whole words only, so "eggplant" is not "egg".

    Negations are not interpreted: "no milk allergy" still matches milk, which errs toward warning.
    """
    text = " ".join(text.lower().split())
    return {
        allergen for allergen, words in ALLERGEN_WORDS.items()
        if any(re.search(rf"\b{re.escape(word)}s?\b", text) for word in words)
    }
