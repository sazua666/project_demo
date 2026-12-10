import json
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..database import connection
from ..deps import require_profile
from ..models import FoodCategory
from ..repos import foods
from ..services.food_filters import allowed_diet_types, listed_allergens
from ..services.food_views import describe_food

router = APIRouter(prefix="/api/foods")


@router.get("")
def search_foods(
    user: Annotated[sqlite3.Row, Depends(require_profile)],
    q: Annotated[str, Query(max_length=60)] = "",
    category: FoodCategory | None = None,
    limit: Annotated[int, Query(ge=1, le=20)] = 20,
):
    profile = json.loads(user["answers"])
    listed = listed_allergens(profile["allergies"])
    with connection() as db:
        rows = foods.search(db, allowed_diet_types(profile["diet"]), q.strip(), category, limit)
        allergens = foods.allergens(db, [row["id"] for row in rows])
    return {"foods": [describe_food(row, allergens[row["id"]], listed) for row in rows]}
