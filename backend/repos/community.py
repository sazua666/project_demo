"""SQL for Bloom Circle. `viewer` is the signed-in user's id, or 0 for a visitor; it only marks
which posts the viewer wrote or hearted. No query returns a user id, name or email."""

POST_COLUMNS = """p.id, p.topic, p.title, p.body, p.created_at, m.nickname,
    (SELECT COUNT(*) FROM community_hearts h WHERE h.post_id = p.id) AS hearts,
    (SELECT COUNT(*) FROM community_replies r WHERE r.post_id = p.id AND r.hidden = 0) AS replies,
    EXISTS (SELECT 1 FROM community_hearts h WHERE h.post_id = p.id AND h.user_id = :viewer) AS hearted,
    p.user_id = :viewer AS mine"""
POSTS = f"SELECT {POST_COLUMNS} FROM community_posts p JOIN community_members m ON m.user_id = p.user_id"


def nickname(db, user_id: int) -> str | None:
    row = db.execute("SELECT nickname FROM community_members WHERE user_id = ?", (user_id,)).fetchone()
    return row["nickname"] if row else None


def add_member(db, user_id: int, name: str) -> bool:
    """False if the nickname is taken (or the person already has one)."""
    return db.execute(
        "INSERT INTO community_members (user_id, nickname) VALUES (?, ?) ON CONFLICT DO NOTHING", (user_id, name),
    ).rowcount == 1


def list_posts(db, viewer: int, topic: str | None, before: int | None, limit: int):
    return db.execute(
        f"""{POSTS} WHERE p.hidden = 0 AND (:topic IS NULL OR p.topic = :topic) AND (:before IS NULL OR p.id < :before)
            ORDER BY p.id DESC LIMIT :limit""",
        {"viewer": viewer, "topic": topic, "before": before, "limit": limit},
    ).fetchall()


def get_post(db, viewer: int, post_id: int):
    return db.execute(f"{POSTS} WHERE p.id = :id AND p.hidden = 0", {"viewer": viewer, "id": post_id}).fetchone()


def replies(db, viewer: int, post_id: int):
    return db.execute(
        """SELECT r.id, r.body, r.created_at, m.nickname, r.user_id = :viewer AS mine
           FROM community_replies r JOIN community_members m ON m.user_id = r.user_id
           WHERE r.post_id = :post AND r.hidden = 0 ORDER BY r.id""",
        {"viewer": viewer, "post": post_id},
    ).fetchall()


def get_reply(db, viewer: int, reply_id: int):
    return db.execute(
        """SELECT r.id, r.body, r.created_at, m.nickname, r.user_id = :viewer AS mine
           FROM community_replies r JOIN community_members m ON m.user_id = r.user_id WHERE r.id = :id""",
        {"viewer": viewer, "id": reply_id},
    ).fetchone()


def add_post(db, user_id: int, topic: str, title: str, body: str, created_at: str | None = None) -> int:
    return db.execute(
        """INSERT INTO community_posts (user_id, topic, title, body, created_at)
           VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP)) RETURNING id""",
        (user_id, topic, title, body, created_at),
    ).fetchone()["id"]


def add_reply(db, post_id: int, user_id: int, body: str, created_at: str | None = None) -> int:
    return db.execute(
        """INSERT INTO community_replies (post_id, user_id, body, created_at)
           VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP)) RETURNING id""",
        (post_id, user_id, body, created_at),
    ).fetchone()["id"]


def delete_post(db, user_id: int, post_id: int) -> bool:
    return db.execute("DELETE FROM community_posts WHERE id = ? AND user_id = ?", (post_id, user_id)).rowcount == 1


def delete_reply(db, user_id: int, reply_id: int) -> bool:
    return db.execute("DELETE FROM community_replies WHERE id = ? AND user_id = ?", (reply_id, user_id)).rowcount == 1


def set_heart(db, user_id: int, post_id: int, on: bool) -> int:
    if on:
        db.execute("INSERT INTO community_hearts (post_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING", (post_id, user_id))
    else:
        db.execute("DELETE FROM community_hearts WHERE post_id = ? AND user_id = ?", (post_id, user_id))
    return db.execute("SELECT COUNT(*) FROM community_hearts WHERE post_id = ?", (post_id,)).fetchone()[0]


def author(db, table: str, target_id: int) -> int | None:
    """The author of a visible post or reply. `table` is a fixed name chosen by the router."""
    assert table in ("community_posts", "community_replies")
    row = db.execute(f"SELECT user_id FROM {table} WHERE id = ? AND hidden = 0", (target_id,)).fetchone()
    return row["user_id"] if row else None


def report(db, user_id: int, column: str, target_id: int, reason: str) -> int:
    """Save one report and return how many people have reported the target."""
    assert column in ("post_id", "reply_id")
    db.execute(
        f"INSERT INTO community_reports ({column}, user_id, reason) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
        (target_id, user_id, reason),
    )
    return db.execute(f"SELECT COUNT(*) FROM community_reports WHERE {column} = ?", (target_id,)).fetchone()[0]


def hide(db, table: str, target_id: int):
    assert table in ("community_posts", "community_replies")
    db.execute(f"UPDATE {table} SET hidden = 1 WHERE id = ?", (target_id,))
