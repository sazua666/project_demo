"""SQL for daily check-ins. Every query is limited to one user."""

import json


def between(db, user_id: int, start: str, end: str) -> list[dict]:
    rows = db.execute(
        "SELECT day, answers FROM daily_checkins WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day",
        (user_id, start, end),
    ).fetchall()
    return [{"day": row["day"], **json.loads(row["answers"])} for row in rows]


def save(db, user_id: int, day: str, answers: dict):
    db.execute(
        """INSERT INTO daily_checkins (user_id, day, answers) VALUES (?, ?, ?)
           ON CONFLICT(user_id, day) DO UPDATE SET answers = excluded.answers, updated_at = CURRENT_TIMESTAMP""",
        (user_id, day, json.dumps(answers, sort_keys=True)),
    )


def latest_weight(db, user_id: int) -> float | None:
    """The newest weight from either kind of check-in. On the same day the app's check-in wins, as in services/entries.py."""
    row = db.execute(
        """SELECT weight FROM (
               SELECT day, json_extract(payload, '$.weight') AS weight, 1 AS from_app FROM wellness_entries WHERE user_id = ?
               UNION ALL
               SELECT day, json_extract(answers, '$.weight_kg'), 0 FROM daily_checkins WHERE user_id = ?
           ) WHERE weight IS NOT NULL ORDER BY day DESC, from_app DESC LIMIT 1""",
        (user_id, user_id),
    ).fetchone()
    return row["weight"] if row else None
