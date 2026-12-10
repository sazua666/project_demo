"""The offline chatbot. Nothing here calls out to another service."""

from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends

from ..database import ROOT, connection
from ..deps import require_profile, same_origin_json
from ..models import ChatMessage
from ..repos import chat, checkins, exercise, meals
from ..services.chatbot import load_chunks, respond
from ..services.trends import build_trends, period_days

router = APIRouter(prefix="/api/chat")
KNOWLEDGE_BASE = ROOT / "knowledge_base"


def last_week(user_id: int) -> dict:
    """Log values only: no name, email or other account details."""
    days = period_days(date.today(), 7)
    span = (user_id, days[0], days[-1])
    with connection() as db:
        return build_trends(
            days, checkins.between(db, *span), meals.between(db, *span), exercise.between(db, *span),
        )


@router.post("", dependencies=[Depends(same_origin_json)])
def send_message(data: ChatMessage, user: Annotated[sqlite3.Row, Depends(require_profile)]):
    answer = respond(data.message, user["track"], lambda: last_week(user["id"]), load_chunks(KNOWLEDGE_BASE))
    with connection() as db:
        asked = chat.add(db, user["id"], "user", data.message)
        reply = chat.add(db, user["id"], "assistant", answer["reply"], answer["outcome"])
    return {"message": asked, "reply": reply}


@router.get("/history")
def history(user: Annotated[sqlite3.Row, Depends(require_profile)]):
    with connection() as db:
        return {"messages": chat.latest(db, user["id"])}
