"""SQL for the app's daily check-ins (wellness_entries). Every query is limited to one user."""

import json

from ..database import utc_now

# Everything "Delete personal logs" clears. The account, its profile and its sessions stay.
LOG_TABLES = ("wellness_entries", "daily_checkins", "meal_logs", "exercise_logs", "cycle_logs", "symptom_logs", "chat_history")


def all_for(db, user_id: int) -> list[dict]:
    rows = db.execute(
        "SELECT payload FROM wellness_entries WHERE user_id = ? ORDER BY day DESC", (user_id,),
    ).fetchall()
    return [json.loads(row["payload"]) for row in rows]


def between(db, user_id: int, start: str, end: str) -> list[dict]:
    rows = db.execute(
        "SELECT payload FROM wellness_entries WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day",
        (user_id, start, end),
    ).fetchall()
    return [json.loads(row["payload"]) for row in rows]


def save(db, user_id: int, entry: dict):
    db.execute(
        """INSERT INTO wellness_entries (user_id, day, payload) VALUES (?, ?, ?)
           ON CONFLICT(user_id, day) DO UPDATE SET payload = excluded.payload, updated_at = ?""",
        (user_id, entry["date"], json.dumps(entry, sort_keys=True), utc_now()),
    )


def add_missing(db, user_id: int, entries: list[dict]):
    """Import: a day that already has a check-in keeps it."""
    db.executemany(
        "INSERT INTO wellness_entries (user_id, day, payload) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO NOTHING",
        [(user_id, entry["date"], json.dumps(entry, sort_keys=True)) for entry in entries],
    )


def clear_logs(db, user_id: int):
    for table in LOG_TABLES:
        db.execute(f"DELETE FROM {table} WHERE user_id = ?", (user_id,))
