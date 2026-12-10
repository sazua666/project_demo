"""SQL for the meal log. Every query is limited to one user."""

ENTRY_COLUMNS = """meal_logs.id, day, meal_type, food_id, quantity_g,
                   name, kcal, carbs_g, protein_g, fat_g, fibre_g, pmos_tag"""


def for_day(db, user_id: int, day: str):
    return db.execute(
        f"""SELECT {ENTRY_COLUMNS} FROM meal_logs JOIN foods ON foods.id = meal_logs.food_id
            WHERE user_id = ? AND day = ? ORDER BY meal_logs.id""",
        (user_id, day),
    ).fetchall()


def between(db, user_id: int, start: str, end: str):
    return db.execute(
        f"""SELECT {ENTRY_COLUMNS} FROM meal_logs JOIN foods ON foods.id = meal_logs.food_id
            WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day, meal_logs.id""",
        (user_id, start, end),
    ).fetchall()


def find(db, user_id: int, meal_id: int):
    return db.execute(
        f"""SELECT {ENTRY_COLUMNS} FROM meal_logs JOIN foods ON foods.id = meal_logs.food_id
            WHERE user_id = ? AND meal_logs.id = ?""",
        (user_id, meal_id),
    ).fetchone()


def add(db, user_id: int, day: str, meal_type: str, food_id: int, quantity_g: float) -> int:
    return db.execute(
        "INSERT INTO meal_logs (user_id, day, meal_type, food_id, quantity_g) VALUES (?, ?, ?, ?, ?) RETURNING id",
        (user_id, day, meal_type, food_id, quantity_g),
    ).fetchone()["id"]


def delete(db, user_id: int, meal_id: int) -> bool:
    return db.execute("DELETE FROM meal_logs WHERE id = ? AND user_id = ?", (meal_id, user_id)).rowcount > 0
