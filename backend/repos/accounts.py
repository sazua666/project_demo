"""SQL for changing an account's saved profile and password. Every statement is limited to one user."""

import json


def save_profile(db, user_id: int, answers: dict):
    """Create or replace the onboarding answers. The account's track always matches them."""
    db.execute("UPDATE users SET track = ? WHERE id = ?", (answers["track"], user_id))
    # completed_at keeps the first save: the demo account's daily refresh reads it.
    db.execute(
        """INSERT INTO profiles (user_id, answers) VALUES (?, ?)
           ON CONFLICT(user_id) DO UPDATE SET answers = excluded.answers""",
        (user_id, json.dumps(answers, sort_keys=True)),
    )


def set_password(db, user_id: int, password_hash: str, keep_session: str):
    """Save the new hash and sign the account out everywhere except the session that made the change."""
    db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user_id))
    db.execute("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", (user_id, keep_session))
