from datetime import date, timedelta
import json
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..database import connection
from ..deps import require_profile
from ..repos import checkins, entries, exercise, foods
from ..services.entries import merge_exercise
from ..services.plan_engine import build_plan, monday_of

router = APIRouter(prefix="/api/plan")


@router.get("")
def get_plan(
    user: Annotated[sqlite3.Row, Depends(require_profile)],
    week_start: Annotated[date, Query(ge=date(2000, 1, 1), le=date(2100, 12, 31))],
    variant: Annotated[int, Query(ge=0, le=1000)] = 0,
):
    monday = monday_of(week_start)
    week_before = (monday - timedelta(days=7)).isoformat(), (monday - timedelta(days=1)).isoformat()
    with connection() as db:
        weight = checkins.latest_weight(db, user["id"])
        catalogue = foods.catalogue(db)
        recent = merge_exercise(
            exercise.between(db, user["id"], *week_before), entries.between(db, user["id"], *week_before),
        )
    return build_plan(json.loads(user["answers"]), weight, monday, variant, catalogue, recent)
