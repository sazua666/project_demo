from datetime import date
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from ..database import connection
from ..deps import require_profile, same_origin_json
from ..models import ExerciseEntry
from ..repos import exercise
from ..services.exercise import moderate_equivalent

router = APIRouter(prefix="/api/exercise")


@router.get("")
def list_exercise(day: date, user: Annotated[sqlite3.Row, Depends(require_profile)]):
    with connection() as db:
        entries = [dict(row) for row in exercise.between(db, user["id"], day.isoformat(), day.isoformat())]
    return {
        "day": day.isoformat(),
        "entries": entries,
        "total_minutes": sum(entry["minutes"] for entry in entries),
        "moderate_equivalent_minutes": moderate_equivalent(entries),
    }


@router.post("", status_code=201, dependencies=[Depends(same_origin_json)])
def add_exercise(data: ExerciseEntry, user: Annotated[sqlite3.Row, Depends(require_profile)]):
    with connection() as db:
        exercise_id = exercise.add(
            db, user["id"], data.day.isoformat(), data.activity, data.minutes, data.intensity,
        )
    return {"id": exercise_id, **data.model_dump(mode="json")}


@router.delete("/{exercise_id}", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_exercise(
    exercise_id: Annotated[int, Path(ge=1, le=2**63 - 1)],
    user: Annotated[sqlite3.Row, Depends(require_profile)],
):
    with connection() as db:
        if not exercise.delete(db, user["id"], exercise_id):
            raise HTTPException(404, "Exercise entry not found.")
