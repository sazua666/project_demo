"""SQL for period and symptom logs. Every query is limited to one user."""

PERIOD_COLUMNS = "id, start_date, end_date, flow"


def periods(db, user_id: int):
    return db.execute(
        f"SELECT {PERIOD_COLUMNS} FROM cycle_logs WHERE user_id = ? ORDER BY start_date", (user_id,),
    ).fetchall()


def save_period(db, user_id: int, start: str, end: str | None, flow: str | None) -> int:
    """Add a period, or replace the one already logged with this start date."""
    return db.execute(
        """INSERT INTO cycle_logs (user_id, start_date, end_date, flow) VALUES (?, ?, ?, ?)
           ON CONFLICT(user_id, start_date) DO UPDATE SET end_date = excluded.end_date, flow = excluded.flow
           RETURNING id""",
        (user_id, start, end, flow),
    ).fetchone()["id"]


def delete_period(db, user_id: int, period_id: int) -> bool:
    return db.execute("DELETE FROM cycle_logs WHERE id = ? AND user_id = ?", (period_id, user_id)).rowcount > 0


def symptoms(db, user_id: int, start: str, end: str):
    return db.execute(
        """SELECT day, symptom, severity FROM symptom_logs
           WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day, symptom""",
        (user_id, start, end),
    ).fetchall()


def replace_symptoms(db, user_id: int, day: str, severities: dict[str, int]):
    db.execute("DELETE FROM symptom_logs WHERE user_id = ? AND day = ?", (user_id, day))
    db.executemany(
        "INSERT INTO symptom_logs (user_id, day, symptom, severity) VALUES (?, ?, ?, ?)",
        [(user_id, day, symptom, severity) for symptom, severity in severities.items()],
    )
