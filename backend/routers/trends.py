from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..database import connection
from ..deps import require_profile
from ..repos import checkins, exercise, meals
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
        return build_trends(
            period, checkins.between(db, *span), meals.between(db, *span), exercise.between(db, *span),
        )
