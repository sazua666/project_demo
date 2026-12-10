"""SQL for the food database."""


def search(db, diet_types, query: str, category: str | None, limit: int):
    marks = ", ".join("?" * len(diet_types))
    return db.execute(
        f"""SELECT * FROM foods
            WHERE diet_type IN ({marks}) AND instr(lower(name), lower(?)) > 0 AND (? IS NULL OR category = ?)
            ORDER BY instr(lower(name), lower(?)), name
            LIMIT ?""",
        (*diet_types, query, category, category, query, limit),
    ).fetchall()


def find(db, food_id: int, diet_types):
    marks = ", ".join("?" * len(diet_types))
    return db.execute(
        f"SELECT * FROM foods WHERE id = ? AND diet_type IN ({marks})", (food_id, *diet_types),
    ).fetchone()


def allergens(db, food_ids) -> dict[int, list[str]]:
    found = {food_id: [] for food_id in food_ids}
    if found:
        marks = ", ".join("?" * len(found))
        for row in db.execute(
            f"SELECT food_id, allergen FROM food_allergens WHERE food_id IN ({marks}) ORDER BY allergen",
            tuple(found),
        ):
            found[row["food_id"]].append(row["allergen"])
    return found


def catalogue(db) -> list[dict]:
    """Every food with its allergens, for the planner to filter."""
    rows = db.execute("SELECT * FROM foods ORDER BY name").fetchall()
    found = allergens(db, [row["id"] for row in rows])
    return [{**dict(row), "allergens": found[row["id"]]} for row in rows]
