"""The app's session status and daily check-ins (server sync)."""

from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from ..database import connection
from ..deps import current_user, require_user, same_origin_json
from ..models import EntryImport, WellnessEntry
from ..repos import entries
from ..services.demo_data import EMAIL as DEMO_EMAIL

router = APIRouter(prefix="/api")
User = Annotated[sqlite3.Row, Depends(require_user)]


@router.get("/session")
def session(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    """Open to everyone: tells the app whether this browser is signed in. Only the owner's details are returned."""
    if user is None:
        return {"enabled": True, "authenticated": False, "user": None}
    return {
        "enabled": True, "authenticated": True,
        "user": {"full_name": user["full_name"], "email": user["email"], "phone": user["phone"], "track": user["track"] or "pmos"},
        **({"demo": True} if user["email"] == DEMO_EMAIL else {}),
    }


@router.get("/entries")
def list_entries(user: User):
    with connection() as db:
        return {"entries": entries.all_for(db, user["id"])}


@router.put("/entries/{day}", dependencies=[Depends(same_origin_json)])
def save_entry(day: date, data: WellnessEntry, user: User):
    if data.date != day:
        raise HTTPException(422, "The check-in date must match the address.")
    saved = data.stored()
    with connection() as db:
        entries.save(db, user["id"], saved)
    return saved


@router.post("/entries/import", dependencies=[Depends(same_origin_json)])
def import_entries(data: EntryImport, user: User):
    with connection() as db:
        entries.add_missing(db, user["id"], [entry.stored() for entry in data.entries])
        return {"entries": entries.all_for(db, user["id"])}


@router.delete("/entries", status_code=204, dependencies=[Depends(same_origin_json)])
def clear_entries(user: User):
    with connection() as db:
        entries.clear_logs(db, user["id"])
