from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..database import connection
from ..deps import require_profile
from ..repos import checkins, entries, exercise, meals
from ..services.entries import merge_checkins, merge_exercise
from ..services.trends import build_trends, period_days

router = APIRouter(prefix="/api/trends")


@router.get("")
def get_trends(
    end_date: date,
    user: Annotated[sqlite3.Row, Depends(require_profile)],
    days: Annotated[int, Query(ge=7, le=90)] = 28,
):
    period = period_days(end_date, days)
    span = (user["id"], period[0], period[-1])
    with connection() as db:
        logged = entries.between(db, *span)
        return build_trends(
            period, merge_checkins(checkins.between(db, *span), logged), meals.between(db, *span),
            merge_exercise(exercise.between(db, *span), logged),
        )
