"""Insights from the signed-in user's own logs."""

from datetime import date
import json
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..database import connection
from ..deps import require_profile
from ..repos import checkins, exercise, meals
from ..services.insights import WINDOW_DAYS, build_insights
from ..services.trends import period_days

router = APIRouter(prefix="/api/insights")


@router.get("")
def get_insights(
    user: Annotated[sqlite3.Row, Depends(require_profile)],
    end_date: Annotated[date | None, Query(ge=date(2000, 1, 1), le=date(2100, 12, 31))] = None,
):
    today = end_date or date.today()
    period = period_days(today, WINDOW_DAYS)
    span = (user["id"], period[0], period[-1])
    with connection() as db:
        return build_insights(
            json.loads(user["answers"]), checkins.latest_weight(db, user["id"]), today,
            checkins.between(db, *span), meals.between(db, *span), exercise.between(db, *span),
        )
