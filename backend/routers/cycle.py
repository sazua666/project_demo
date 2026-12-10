"""Period and symptom logging for the PMOS track."""

from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response

from ..database import connection
from ..deps import require_pmos, same_origin_json
from ..models import PeriodEntry, SymptomDay
from ..repos import cycles
from ..services.cycle import insights, overlaps, period_days

router = APIRouter(prefix="/api")
PMOSUser = Annotated[sqlite3.Row, Depends(require_pmos)]
EARLIEST = date(2000, 1, 1)
MAX_RANGE_DAYS = 366


def with_days(row) -> dict:
    start, end = (date.fromisoformat(value) if value else None for value in (row["start_date"], row["end_date"]))
    return {**dict(row), "days": period_days(start, end)}


@router.get("/cycles")
def list_periods(user: PMOSUser):
    with connection() as db:
        return {"periods": [with_days(row) for row in cycles.periods(db, user["id"])]}


@router.post("/cycles", status_code=201, dependencies=[Depends(same_origin_json)])
def save_period(data: PeriodEntry, response: Response, user: PMOSUser):
    saved = data.model_dump(mode="json")
    with connection() as db:
        logged = cycles.periods(db, user["id"])
        if overlaps(data.start_date, data.end_date, logged):
            raise HTTPException(422, "These dates overlap a period you already logged.")
        if any(row["start_date"] == saved["start_date"] for row in logged):
            response.status_code = 200
        period_id = cycles.save_period(db, user["id"], saved["start_date"], saved["end_date"], saved["flow"])
    return {"id": period_id, **saved, "days": period_days(data.start_date, data.end_date)}


@router.delete("/cycles/{period_id}", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_period(period_id: Annotated[int, Path(ge=1, le=2**63 - 1)], user: PMOSUser):
    with connection() as db:
        if not cycles.delete_period(db, user["id"], period_id):
            raise HTTPException(404, "Period entry not found.")


@router.put("/symptoms/{day}", dependencies=[Depends(same_origin_json)])
def save_symptoms(day: date, data: SymptomDay, user: PMOSUser):
    if not EARLIEST <= day <= date.today():
        raise HTTPException(422, "Symptoms can be logged for days between 2000 and today.")
    with connection() as db:
        cycles.replace_symptoms(db, user["id"], day.isoformat(), data.symptoms)
    return {"day": day.isoformat(), "symptoms": data.symptoms}


@router.get("/symptoms")
def list_symptoms(
    user: PMOSUser,
    start: Annotated[date, Query(ge=EARLIEST, le=date(2100, 12, 31))],
    end: Annotated[date, Query(ge=EARLIEST, le=date(2100, 12, 31))],
):
    if end < start or (end - start).days >= MAX_RANGE_DAYS:
        raise HTTPException(422, f"Ask for 1 to {MAX_RANGE_DAYS} days, with the end on or after the start.")
    with connection() as db:
        rows = cycles.symptoms(db, user["id"], start.isoformat(), end.isoformat())
    days: dict[str, dict] = {}
    for row in rows:
        days.setdefault(row["day"], {})[row["symptom"]] = row["severity"]
    return {
        "start": start.isoformat(), "end": end.isoformat(),
        "days": [{"day": day, "symptoms": logged} for day, logged in days.items()],
    }


@router.get("/cycle-insights")
def cycle_insights(user: PMOSUser):
    with connection() as db:
        logged = cycles.periods(db, user["id"])
    return insights(logged, date.today())
