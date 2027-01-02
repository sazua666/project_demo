"""SQL for daily check-ins. Every query is limited to one user."""

import json

from ..database import utc_now


def between(db, user_id: int, start: str, end: str) -> list[dict]:
    rows = db.execute(
        "SELECT day, answers FROM daily_checkins WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day",
        (user_id, start, end),
    ).fetchall()
    return [{"day": row["day"], **json.loads(row["answers"])} for row in rows]


def save(db, user_id: int, day: str, answers: dict):
    db.execute(
        """INSERT INTO daily_checkins (user_id, day, answers) VALUES (?, ?, ?)
           ON CONFLICT(user_id, day) DO UPDATE SET answers = excluded.answers, updated_at = ?""",
        (user_id, day, json.dumps(answers, sort_keys=True), utc_now()),
    )


def latest_weight(db, user_id: int) -> float | None:
    """The newest weight from either kind of check-in. On the same day the app's check-in wins, as in services/entries.py."""
    rows = db.execute(
        """SELECT day, payload AS answers, 1 AS from_app FROM wellness_entries WHERE user_id = ?
           UNION ALL
           SELECT day, answers, 0 FROM daily_checkins WHERE user_id = ?
           ORDER BY day DESC, from_app DESC""",
        (user_id, user_id),
    )
    for row in rows:
        weight = json.loads(row["answers"]).get("weight" if row["from_app"] else "weight_kg")
        if weight is not None:
            return weight
    return None
