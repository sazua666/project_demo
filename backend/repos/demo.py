"""Rewrites the demo account's data. Every statement is limited to that one user."""

from datetime import date
import json

from ..services import demo_data
from ..services.food_filters import allowed_diet_types, listed_allergens
from . import checkins, cycles, entries, exercise, foods, meals


def food_choices(db, profile) -> dict[str, list]:
    """Foods this profile can eat, by category, leaving out anything they are allergic to."""
    diet_types, avoid = allowed_diet_types(profile.diet), listed_allergens(profile.allergies)
    choices = {}
    for category in {category for plate in demo_data.PLATES.values() for category in plate}:
        rows = foods.search(db, diet_types, "", category, 100)
        allergens = foods.allergens(db, [row["id"] for row in rows])
        choices[category] = [row for row in rows if not avoid & set(allergens[row["id"]])]
    return choices


def written_for(db, user_id: int) -> str | None:
    """The day the demo data was last written for. Editing the profile does not change it."""
    row = db.execute("SELECT completed_at FROM profiles WHERE user_id = ?", (user_id,)).fetchone()
    return row["completed_at"] if row else None


def rewrite(db, user_id: int, today: date):
    """Replace the profile and every log. The account, its sessions and its community posts stay."""
    profile = demo_data.profile(today)
    # First, so that two resets at once take turns: on PostgreSQL this locks the account's row.
    db.execute("UPDATE users SET track = ? WHERE id = ?", (profile.track, user_id))
    entries.clear_logs(db, user_id)
    db.execute(
        """INSERT INTO profiles (user_id, answers, completed_at) VALUES (?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET answers = excluded.answers, completed_at = excluded.completed_at""",
        (user_id, json.dumps(profile.model_dump(mode="json"), sort_keys=True), today.isoformat()),
    )
    for period in demo_data.periods(today):
        cycles.save_period(db, user_id, period["start"].isoformat(), period["end"].isoformat(), period["flow"])
    for item in demo_data.build(today, food_choices(db, profile)):
        day = item["day"]
        entries.save(db, user_id, item["entry"])
        checkins.save(db, user_id, day, item["checkin"])
        cycles.replace_symptoms(db, user_id, day, item["symptoms"])
        if item["exercise"]:
            exercise.add(db, user_id, day, *item["exercise"])
        for meal in item["meals"]:
            meals.add(db, user_id, day, *meal)
