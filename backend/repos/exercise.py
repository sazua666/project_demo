"""SQL for the exercise log. Every query is limited to one user."""

COLUMNS = "id, day, activity, minutes, intensity"


def between(db, user_id: int, start: str, end: str):
    return db.execute(
        f"SELECT {COLUMNS} FROM exercise_logs WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day, id",
        (user_id, start, end),
    ).fetchall()


def add(db, user_id: int, day: str, activity: str, minutes: int, intensity: str) -> int:
    return db.execute(
        "INSERT INTO exercise_logs (user_id, day, activity, minutes, intensity) VALUES (?, ?, ?, ?, ?) RETURNING id",
        (user_id, day, activity, minutes, intensity),
    ).fetchone()["id"]


def delete(db, user_id: int, exercise_id: int) -> bool:
    return db.execute("DELETE FROM exercise_logs WHERE id = ? AND user_id = ?", (exercise_id, user_id)).rowcount > 0
