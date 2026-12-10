"""SQL for the chat history. Every query is limited to one user."""

COLUMNS = "id, role, message, outcome, created_at"
HISTORY_LIMIT = 30


def add(db, user_id: int, role: str, message: str, outcome: str | None = None) -> dict:
    row = db.execute(
        f"INSERT INTO chat_history (user_id, role, message, outcome) VALUES (?, ?, ?, ?) RETURNING {COLUMNS}",
        (user_id, role, message, outcome),
    ).fetchone()
    return dict(row)


def latest(db, user_id: int, limit: int = HISTORY_LIMIT) -> list[dict]:
    """The most recent messages, oldest first."""
    rows = db.execute(
        f"SELECT {COLUMNS} FROM chat_history WHERE user_id = ? ORDER BY id DESC LIMIT ?", (user_id, limit),
    ).fetchall()
    return [dict(row) for row in reversed(rows)]
