"""Reset the demo account's data, so it always ends today."""

from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from ..database import connection
from ..deps import require_user, same_origin_json
from ..models import DemoReset
from ..repos import demo, entries
from ..services.demo_data import EMAIL

router = APIRouter(prefix="/api/demo")


@router.post("/reset", dependencies=[Depends(same_origin_json)])
def reset(data: DemoReset, user: Annotated[sqlite3.Row, Depends(require_user)]):
    if user["email"] != EMAIL:
        raise HTTPException(403, "Only the demo account can be reset.")
    # The browser's day can differ from the server's by one in another time zone.
    if abs((data.today - date.today()).days) > 1:
        raise HTTPException(422, "Check the date on this device, then try again.")
    with connection() as db:
        if not (data.only_if_old and demo.written_for(db, user["id"]) == data.today.isoformat()):
            demo.rewrite(db, user["id"], data.today)
        return {"entries": entries.all_for(db, user["id"])}
