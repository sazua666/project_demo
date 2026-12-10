"""Load database/foods_demo.csv into the foods and food_allergens tables.

Every row is validated before anything is written. Rows are matched by name, so running
this again updates them in place and keeps the ids that logged meals point to.
"""

import csv
import math
from pathlib import Path

from backend.services.food_filters import ALLERGEN_WORDS
from backend.services.nutrition import NUTRIENTS, pmos_tag

CSV_PATH = Path(__file__).with_name("foods_demo.csv")
COLUMNS = ["name", "region", "category", "diet_type", "allergens", *NUTRIENTS]
CATEGORIES = ("breakfast", "grain", "protein", "vegetable", "snack")
DIET_TYPES = ("vegan", "veg", "egg", "nonveg")

# Assumed default serving in grams (the CSV has none). A food name overrides its category.
# Fruit is in the snack category. These are assumptions, not measured portions.
DEFAULT_SERVING_G = {
    "breakfast": 200,
    "protein": 150,
    "grain": 150,
    "vegetable": 100,
    "snack": 100,
    "Whole wheat roti": 70,
    "Ragi roti": 70,
    "Bajra roti": 70,
    "Peanuts": 25,
    "Roasted chana": 25,
}


def parse_row(row: dict) -> dict:
    if None in row or None in row.values():
        raise ValueError("wrong number of columns")
    food = {name: value.strip() for name, value in row.items()}
    for name in ("name", "region"):
        if not food[name]:
            raise ValueError(f"{name} is empty")
    if food["category"] not in CATEGORIES:
        raise ValueError(f"unknown category {food['category']!r}")
    if food["diet_type"] not in DIET_TYPES:
        raise ValueError(f"unknown diet_type {food['diet_type']!r}")

    allergens = sorted({item.strip().lower() for item in food["allergens"].split(",") if item.strip()})
    unknown = set(allergens) - set(ALLERGEN_WORDS)
    if unknown:
        raise ValueError(f"unknown allergens {sorted(unknown)}")
    food["allergens"] = allergens

    for name in NUTRIENTS:
        value = float(food[name])
        limit = 900 if name == "kcal" else 100
        if not math.isfinite(value) or not 0 <= value <= limit:
            raise ValueError(f"{name} must be between 0 and {limit}")
        food[name] = value
    if food["carbs_g"] + food["protein_g"] + food["fat_g"] > 100:
        raise ValueError("carbs, protein and fat add up to more than 100 g per 100 g")

    food["default_serving_g"] = DEFAULT_SERVING_G.get(food["name"], DEFAULT_SERVING_G[food["category"]])
    food["pmos_tag"] = pmos_tag(food)
    return food


def read_foods(path: Path = CSV_PATH) -> list[dict]:
    with open(path, newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != COLUMNS:
            raise ValueError(f"{path.name}: expected the columns {', '.join(COLUMNS)}")
        foods, names = [], set()
        for row in reader:
            try:
                food = parse_row(row)
                if food["name"].lower() in names:
                    raise ValueError(f"duplicate name {food['name']!r}")
            except ValueError as error:
                raise ValueError(f"{path.name} line {reader.line_num}: {error}") from None
            names.add(food["name"].lower())
            foods.append(food)
    return foods


def load_foods(db, path: Path = CSV_PATH) -> int:
    foods = read_foods(path)
    for food in foods:
        food_id = db.execute(
            """INSERT INTO foods (name, region, category, diet_type, kcal, carbs_g, protein_g, fat_g,
                                  fibre_g, default_serving_g, pmos_tag)
               VALUES (:name, :region, :category, :diet_type, :kcal, :carbs_g, :protein_g, :fat_g,
                       :fibre_g, :default_serving_g, :pmos_tag)
               ON CONFLICT(name) DO UPDATE SET
                   region = excluded.region, category = excluded.category, diet_type = excluded.diet_type,
                   kcal = excluded.kcal, carbs_g = excluded.carbs_g, protein_g = excluded.protein_g,
                   fat_g = excluded.fat_g, fibre_g = excluded.fibre_g,
                   default_serving_g = excluded.default_serving_g, pmos_tag = excluded.pmos_tag
               RETURNING id""",
            food,
        ).fetchone()[0]
        db.execute("DELETE FROM food_allergens WHERE food_id = ?", (food_id,))
        db.executemany(
            "INSERT INTO food_allergens (food_id, allergen) VALUES (?, ?)",
            [(food_id, allergen) for allergen in food["allergens"]],
        )
    return len(foods)
