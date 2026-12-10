"""Create two synthetic demo accounts with 30 days of data ending today.

The PMOS account also gets six irregular periods and 28 days of symptom scores.

    .venv/bin/python scripts/seed_demo.py            # create any demo account that is missing
    .venv/bin/python scripts/seed_demo.py --reset    # delete the two demo accounts and recreate them

All values are made up. The same day and fixed random seed give the same data.
"""

import argparse
from datetime import date, timedelta
import json
import os
from pathlib import Path
import random
import sqlite3
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.database import DATABASE, connection, init_database  # noqa: E402
from backend.deps import PASSWORDS  # noqa: E402
from backend.models import (  # noqa: E402
    DailyCheckIn, ExerciseEntry, GeneralProfile, MealEntry, PeriodEntry, PMOSProfile, Registration, SymptomDay,
)
from backend.repos import checkins, cycles, exercise, foods, meals  # noqa: E402
from backend.services.food_filters import allowed_diet_types, listed_allergens  # noqa: E402

PASSWORD = "Demo-pass-123!"
SEED = 2026
DAYS = 30
MISSING_DAYS = 4
LAST_PERIOD_DAYS_AGO = 24
CYCLE_LENGTHS = (28, 41, 35, 52, 33)  # six period starts, oldest cycle first
FLOWS = ("medium", "medium", "heavy", "light", "medium", "medium")
SYMPTOM_DAYS = 28

# What each meal is made of, by food category.
PLATES = {
    "breakfast": ("breakfast",),
    "lunch": ("grain", "protein", "vegetable"),
    "dinner": ("grain", "protein", "vegetable"),
    "snack": ("snack",),
}

ACCOUNTS = (
    {
        "email": "demo.pmos@example.test", "full_name": "Demo PMOS User", "phone": "9000000001",
        "weight_kg": 68.4, "weight_change": 0.0, "portion": 1.1,
        "profile": {
            "track": "pmos", "date_of_birth": "1999-04-12", "height_cm": 162, "gender": "female", "diet": "veg",
            "allergies": "Peanuts", "food_preferences": ["vegetables", "pulses", "grains", "dairy"],
            "activity": "light", "diagnosis": "diagnosed", "cycle_pattern": "irregular",
            "symptoms": ["fatigue", "acne"],
        },
    },
    {
        "email": "demo.general@example.test", "full_name": "Demo General User", "phone": "9000000002",
        "weight_kg": 84.0, "weight_change": -0.05, "portion": 1.35,
        "profile": {
            "track": "general", "date_of_birth": "1994-09-30", "height_cm": 175, "gender": "male", "diet": "non-veg",
            "allergies": "", "food_preferences": ["vegetables", "pulses", "grains", "eggs", "meat"],
            "activity": "mostly-seated", "goal": "fat-loss",
        },
    },
)
DEMO_EMAILS = tuple(account["email"] for account in ACCOUNTS)


def has_other_users(path: Path) -> bool:
    if not path.exists():
        return False
    db = sqlite3.connect(path, timeout=5)
    try:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'").fetchone():
            return False
        return db.execute("SELECT 1 FROM users WHERE email NOT IN (?, ?) LIMIT 1", DEMO_EMAILS).fetchone() is not None
    finally:
        db.close()


def refusal(path: Path, chosen_path: str | None, force: bool) -> bool:
    """Protect the default database when it already holds somebody's real account."""
    return not chosen_path and not force and has_other_users(path)


def food_choices(db, profile) -> dict[str, list]:
    """Foods this profile can eat, by category, leaving out anything they are allergic to."""
    diet_types = allowed_diet_types(profile.diet)
    avoid = listed_allergens(profile.allergies)
    choices = {}
    for category in {category for plate in PLATES.values() for category in plate}:
        rows = foods.search(db, diet_types, "", category, 100)
        allergens = foods.allergens(db, [row["id"] for row in rows])
        choices[category] = [row for row in rows if not avoid & set(allergens[row["id"]])]
    return choices


def seed_cycles(db, user_id: int, email: str, today: date, fatigue: dict[date, int]):
    """Irregular periods and daily symptom scores. Its own generator leaves the other data unchanged."""
    rng = random.Random(f"{SEED}:cycles:{email}")
    start = today - timedelta(days=LAST_PERIOD_DAYS_AGO + sum(CYCLE_LENGTHS))
    bleeding_days = set()
    for index, flow in enumerate(FLOWS):
        length = rng.randint(4, 6)
        period = PeriodEntry(start_date=start, end_date=start + timedelta(days=length - 1), flow=flow)
        cycles.save_period(db, user_id, start.isoformat(), period.end_date.isoformat(), period.flow)
        bleeding_days.update(start + timedelta(days=offset) for offset in range(length))
        if index < len(CYCLE_LENGTHS):
            start += timedelta(days=CYCLE_LENGTHS[index])

    for days_ago in range(SYMPTOM_DAYS - 1, -1, -1):
        day = today - timedelta(days=days_ago)
        bleeding = day in bleeding_days
        scores = SymptomDay(symptoms={
            "acne": rng.randint(1, 3),
            "hair-changes": rng.randint(1, 2),
            "cramps": rng.randint(3, 5) if bleeding else rng.choice([0, 0, 0, 1]),
            # The same score as that day's check-in, where there is one.
            "fatigue": fatigue.get(day, rng.randint(1, 3)),
            "mood-changes": rng.randint(0, 3),
            "bloating": rng.randint(2, 4) if bleeding else rng.randint(0, 2),
        })
        cycles.replace_symptoms(db, user_id, day.isoformat(), scores.symptoms)


def seed_user(db, account: dict, today: date):
    rng = random.Random(f"{SEED}:{account['email']}")
    registration = Registration(
        full_name=account["full_name"], email=account["email"], phone=account["phone"],
        password=PASSWORD, consent=True,
    )
    answers = dict(account["profile"])
    if answers["track"] == "pmos":
        answers["last_period"] = (today - timedelta(days=LAST_PERIOD_DAYS_AGO)).isoformat()
        profile = PMOSProfile(**answers)
    else:
        profile = GeneralProfile(**answers)

    user_id = db.execute(
        "INSERT INTO users (full_name, email, phone, password_hash, track) VALUES (?, ?, ?, ?, ?) RETURNING id",
        (registration.full_name, registration.email, registration.phone,
         PASSWORDS.hash(registration.password), profile.track),
    ).fetchone()["id"]
    db.execute(
        "INSERT INTO profiles (user_id, answers) VALUES (?, ?)",
        (user_id, json.dumps(profile.model_dump(mode="json"), sort_keys=True)),
    )

    choices = food_choices(db, profile)
    # Gaps fall between the first two days and today, so they show on the 28-day Trends page.
    missing = set(rng.sample(range(2, DAYS - 1), MISSING_DAYS))
    weight = account["weight_kg"]
    fatigue_by_day = {}
    for index in range(DAYS):
        day = today - timedelta(days=DAYS - 1 - index)
        weight += account["weight_change"] + rng.gauss(0, 0.12)
        if index in missing:
            continue

        # Shorter sleep goes with higher fatigue, and high fatigue with a lower mood.
        sleep = round(min(9.0, max(4.0, rng.gauss(6.7, 1.1))) * 2) / 2
        fatigue = min(5, max(0, round((8.5 - sleep) * 1.4 + rng.uniform(-0.6, 0.6))))
        checkin = DailyCheckIn(
            water_glasses=rng.randint(3, 9),
            mood=rng.choice(["low", "okay"] if fatigue >= 4 else ["okay", "good", "great"]),
            habits=[habit for habit in ("movement", "nutrition", "pause") if rng.random() < 0.55],
            sleep_hours=sleep, weight_kg=round(weight, 1), fatigue=fatigue,
        )
        checkins.save(db, user_id, day.isoformat(), checkin.stored())
        fatigue_by_day[day] = fatigue

        for meal_type, plate in PLATES.items():
            if meal_type == "snack" and rng.random() < 0.3:
                continue
            for category in plate:
                food = rng.choice(choices[category])
                grams = food["default_serving_g"] * account["portion"] * rng.uniform(0.85, 1.15)
                meal = MealEntry(day=day, meal_type=meal_type, food_id=food["id"], quantity_g=max(5, round(grams / 5) * 5))
                meals.add(db, user_id, meal.day.isoformat(), meal.meal_type, meal.food_id, meal.quantity_g)

        if rng.random() < 0.55:
            activity = rng.choice(["walking", "walking", "walking", "yoga", "cycling", "strength", "dance"])
            session = ExerciseEntry(
                day=day, activity=activity, minutes=rng.choice([20, 25, 30, 35, 40, 45]),
                intensity="light" if activity == "yoga" else rng.choice(["moderate"] * 4 + ["vigorous"]),
            )
            exercise.add(db, user_id, session.day.isoformat(), session.activity, session.minutes, session.intensity)

    if profile.track == "pmos":
        seed_cycles(db, user_id, account["email"], today, fatigue_by_day)


def seed(db, today: date, reset: bool = False) -> list[str]:
    if reset:
        db.execute("DELETE FROM users WHERE email IN (?, ?)", DEMO_EMAILS)  # cascades to all their data
    created = []
    for account in ACCOUNTS:
        if db.execute("SELECT 1 FROM users WHERE email = ?", (account["email"],)).fetchone() is None:
            seed_user(db, account, today)
            created.append(account["email"])
    return created


def main() -> int:
    parser = argparse.ArgumentParser(description="Create the synthetic demo accounts.")
    parser.add_argument("--reset", action="store_true", help="delete and recreate the two demo accounts")
    parser.add_argument("--force", action="store_true", help="seed even if the database holds other accounts")
    options = parser.parse_args()

    if refusal(DATABASE, os.getenv("PMOS_DB_PATH"), options.force):
        print(f"Not seeding: {DATABASE} holds accounts other than the demo ones. "
              "Nothing was changed. Pass --force to add the demo accounts anyway.", file=sys.stderr)
        return 1
    init_database()
    with connection() as db:
        created = seed(db, date.today(), options.reset)

    if created:
        print(f"Created synthetic demo data in {DATABASE}")
    else:
        print("Demo accounts already exist. Use --reset to recreate them with data ending today.")
    for email in DEMO_EMAILS:
        print(f"  {email}  password: {PASSWORD}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
