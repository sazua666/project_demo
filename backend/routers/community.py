"""Bloom Circle: an anonymous, moderated community.

Reading is open to everyone and shows nicknames only. Posting, replying, hearts and reports need a
signed-in account and a same-origin JSON request.
"""

import random
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response

from ..database import connection
from ..deps import current_user, limit_auth, require_user, same_origin_json
from ..models import CommunityTopic, NewPost, NewReply, Report
from ..repos import community
from ..services.community import PAGE_SIZE, TOPICS, check_message, nickname, should_hide

router = APIRouter(prefix="/api/community")
Viewer = Annotated[sqlite3.Row | None, Depends(current_user)]
User = Annotated[sqlite3.Row, Depends(require_user)]
Id = Annotated[int, Path(ge=1, le=2**63 - 1)]


def post_out(row) -> dict:
    return {
        "id": row["id"], "topic": row["topic"], "title": row["title"], "body": row["body"],
        "nickname": row["nickname"], "created_at": row["created_at"], "hearts": row["hearts"],
        "replies": row["replies"], "hearted": bool(row["hearted"]), "mine": bool(row["mine"]),
    }


def reply_out(row) -> dict:
    return {"id": row["id"], "body": row["body"], "nickname": row["nickname"], "created_at": row["created_at"], "mine": bool(row["mine"])}


def ensure_member(db, user_id: int) -> str:
    """Give the person a nickname the first time they use Bloom Circle."""
    rng = random.SystemRandom()
    for _ in range(50):
        existing = community.nickname(db, user_id)
        if existing:
            return existing
        community.add_member(db, user_id, nickname(rng))
    raise HTTPException(503, "Could not pick a nickname. Please try again.")


def moderate(text: str, response: Response) -> dict | None:
    """None to go ahead; otherwise the answer to send instead of saving."""
    verdict = check_message(text)
    if verdict is None or verdict[0] == "care":
        return None
    kind, message = verdict
    if kind == "unkind":
        raise HTTPException(422, message)
    response.status_code = 200
    return {"held": True, "message": message}


@router.get("/posts")
def list_posts(viewer: Viewer, topic: CommunityTopic | None = None, before: Annotated[int | None, Query(ge=1, le=2**63 - 1)] = None):
    viewer_id = viewer["id"] if viewer else 0
    with connection() as db:
        rows = community.list_posts(db, viewer_id, topic, before, PAGE_SIZE + 1)
    posts = [post_out(row) for row in rows[:PAGE_SIZE]]
    return {
        "posts": posts,
        "next_before": posts[-1]["id"] if len(rows) > PAGE_SIZE else None,
        "topics": [{"id": key, "label": label} for key, label in TOPICS.items()],
    }


@router.get("/posts/{post_id}")
def get_post(post_id: Id, viewer: Viewer):
    viewer_id = viewer["id"] if viewer else 0
    with connection() as db:
        row = community.get_post(db, viewer_id, post_id)
        if row is None:
            raise HTTPException(404, "This post is not available.")
        return {"post": post_out(row), "replies": [reply_out(reply) for reply in community.replies(db, viewer_id, post_id)]}


@router.get("/me")
def me(user: User):
    with connection() as db:
        return {"nickname": ensure_member(db, user["id"])}


@router.post("/posts", status_code=201, dependencies=[Depends(same_origin_json)])
def create_post(data: NewPost, request: Request, response: Response, user: User):
    limit_auth(request, "community-post", 10)
    held = moderate(f"{data.title}\n{data.body}", response)
    if held:
        return held
    verdict = check_message(f"{data.title}\n{data.body}")
    with connection() as db:
        ensure_member(db, user["id"])
        post_id = community.add_post(db, user["id"], data.topic, data.title, data.body)
        result = {"held": False, "post": post_out(community.get_post(db, user["id"], post_id))}
    if verdict:
        result["care"] = verdict[1]
    return result


@router.delete("/posts/{post_id}", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_post(post_id: Id, user: User):
    with connection() as db:
        if not community.delete_post(db, user["id"], post_id):
            raise HTTPException(404, "You can only delete your own posts.")


@router.post("/posts/{post_id}/replies", status_code=201, dependencies=[Depends(same_origin_json)])
def create_reply(post_id: Id, data: NewReply, request: Request, response: Response, user: User):
    limit_auth(request, "community-reply", 30)
    with connection() as db:
        if community.author(db, "community_posts", post_id) is None:
            raise HTTPException(404, "This post is not available.")
    held = moderate(data.body, response)
    if held:
        return held
    verdict = check_message(data.body)
    with connection() as db:
        ensure_member(db, user["id"])
        reply_id = community.add_reply(db, post_id, user["id"], data.body)
        result = {"held": False, "reply": reply_out(community.get_reply(db, user["id"], reply_id))}
    if verdict:
        result["care"] = verdict[1]
    return result


@router.delete("/replies/{reply_id}", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_reply(reply_id: Id, user: User):
    with connection() as db:
        if not community.delete_reply(db, user["id"], reply_id):
            raise HTTPException(404, "You can only delete your own replies.")


def heart(post_id: int, user, on: bool) -> dict:
    with connection() as db:
        if community.author(db, "community_posts", post_id) is None:
            raise HTTPException(404, "This post is not available.")
        return {"hearts": community.set_heart(db, user["id"], post_id, on), "hearted": on}


@router.put("/posts/{post_id}/heart", dependencies=[Depends(same_origin_json)])
def add_heart(post_id: Id, user: User):
    return heart(post_id, user, True)


@router.delete("/posts/{post_id}/heart", dependencies=[Depends(same_origin_json)])
def remove_heart(post_id: Id, user: User):
    return heart(post_id, user, False)


@router.post("/reports", dependencies=[Depends(same_origin_json)])
def report(data: Report, request: Request, user: User):
    limit_auth(request, "community-report", 20)
    table, column, target = (
        ("community_posts", "post_id", data.post_id) if data.post_id else ("community_replies", "reply_id", data.reply_id)
    )
    with connection() as db:
        owner = community.author(db, table, target)
        if owner is None:
            raise HTTPException(404, "This post is not available.")
        if owner == user["id"]:
            raise HTTPException(422, "You cannot report your own words. You can delete them instead.")
        if should_hide(community.report(db, user["id"], column, target, data.reason)):
            community.hide(db, table, target)
    return {"reported": True}
