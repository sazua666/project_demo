from datetime import date
import json
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from ..database import connection
from ..deps import require_profile, same_origin_json
from ..models import MealEntry
from ..repos import foods, meals
from ..services.food_filters import allowed_diet_types
from ..services.food_views import day_summary, describe_entry

router = APIRouter(prefix="/api/meals")


@router.get("")
def list_meals(day: date, user: Annotated[sqlite3.Row, Depends(require_profile)]):
    with connection() as db:
        rows = meals.for_day(db, user["id"], day.isoformat())
    return day_summary(day.isoformat(), rows)


@router.post("", status_code=201, dependencies=[Depends(same_origin_json)])
def add_meal(data: MealEntry, user: Annotated[sqlite3.Row, Depends(require_profile)]):
    diet_types = allowed_diet_types(json.loads(user["answers"])["diet"])
    with connection() as db:
        if foods.find(db, data.food_id, diet_types) is None:
            raise HTTPException(404, "Food not found.")
        meal_id = meals.add(db, user["id"], data.day.isoformat(), data.meal_type, data.food_id, data.quantity_g)
        entry = meals.find(db, user["id"], meal_id)
    return describe_entry(entry)


@router.delete("/{meal_id}", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_meal(
    meal_id: Annotated[int, Path(ge=1, le=2**63 - 1)],
    user: Annotated[sqlite3.Row, Depends(require_profile)],
):
    with connection() as db:
        if not meals.delete(db, user["id"], meal_id):
            raise HTTPException(404, "Meal entry not found.")
