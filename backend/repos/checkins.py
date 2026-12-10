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
    row = db.execute(
        """SELECT json_extract(answers, '$.weight_kg') AS weight FROM daily_checkins
           WHERE user_id = ? AND json_extract(answers, '$.weight_kg') IS NOT NULL ORDER BY day DESC LIMIT 1""",
        (user_id,),
    ).fetchone()
    return row["weight"] if row else None
