"""Create the synthetic accounts for PMOSathi, with 30 days of data ending today.

Two demo accounts (one PMOS, one General wellness) plus one account for each of the 30 people in
database/pmos_users_synthetic.csv. Every account gets daily check-ins, meals from database/foods_demo.csv,
exercise and, on the PMOS track, periods and daily symptom scores. Some of them also write the
synthetic Bloom Circle posts, replies and hearts.

    .venv/bin/python scripts/seed_demo.py            # create any seeded account that is missing
    .venv/bin/python scripts/seed_demo.py --reset    # delete the seeded accounts and recreate them

All values are made up. The same day and fixed random seed give the same data.
"""

import argparse
import csv
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
import random
import sqlite3
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.database import DATABASE, ROOT, connection, init_database  # noqa: E402
from backend.deps import PASSWORDS  # noqa: E402
from backend.models import (  # noqa: E402
    DailyCheckIn, ExerciseEntry, GeneralProfile, MealEntry, NewPost, NewReply, PeriodEntry, PMOSProfile, Registration,
    SymptomDay, WellnessEntry,
)
from backend.services.community import nickname  # noqa: E402
from backend.repos import checkins, community, cycles, entries, exercise, foods, meals  # noqa: E402
from backend.services.food_filters import allowed_diet_types, listed_allergens  # noqa: E402

PASSWORD = "Demo-pass-123!"
SEED = 2026
DAYS = 30
MISSING_DAYS = 4
LAST_PERIOD_DAYS_AGO = 24
CYCLE_LENGTHS = (28, 41, 35, 52, 33)  # six period starts, oldest cycle first
FLOWS = ("medium", "medium", "heavy", "light", "medium", "medium")
SYMPTOM_DAYS = 28

DATASET = ROOT / "database" / "pmos_users_synthetic.csv"
# The CSV is a snapshot taken on this day. Its dates move forward by the days since then, so the
# people in it stay at the same point in their cycles relative to the data, which always ends today.
DATASET_TAKEN = date(2026, 12, 10)
EXERCISE_CHANCE = {"mostly-seated": 0.3, "light": 0.45, "moderate": 0.6, "very-active": 0.8}
STEP_RANGE = {"mostly-seated": (2500, 5000), "light": (4000, 7000), "moderate": (6000, 9500), "very-active": (8000, 12500)}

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

# How the app's check-in names things, from the profile's names.
ENTRY_DIET = {"veg": "vegetarian", "eggetarian": "eggetarian", "non-veg": "non-vegetarian"}
ENTRY_CYCLE = {"regular": "regular", "irregular": "irregular", "absent": "irregular", "unsure": "unsure",
               "prefer-not-to-say": "unsure"}
ENTRY_SYMPTOM = {"acne": "acne", "hair-changes": "hair-fall", "cramps": "cramps", "fatigue": "fatigue",
                 "mood-changes": "mood-changes", "bloating": "bloating"}
ENTRY_EXERCISE = {"walking": "Walking", "yoga": "Yoga", "cycling": "Cycling", "running": "Running",
                  "strength": "Strength training", "swimming": "Swimming", "dance": "Dance", "other": "Other"}
MOOD_STRESS = {"low": (4, 5), "okay": (3, 3), "good": (2, 3), "great": (1, 2)}
NOTES = ("Felt tired after a long day.", "Walked after dinner.", "Busy day at work.", "Slept better with less screen time.",
         "Drank more water today.", "Cramps eased by the evening.", "Tried a new dal recipe.", "Felt calmer after yoga.")
STYLE_PREFERENCES = ("quick-meals", "budget-friendly", "north-indian", "south-indian", "high-protein")


def read_dataset(path: Path = DATASET) -> list[dict]:
    with open(path, newline="", encoding="utf-8-sig") as file:
        return list(csv.DictReader(file))


def dataset_accounts(today: date, path: Path = DATASET) -> list[dict]:
    """One account per CSV row. Profiles are validated by the same models as sign-up."""
    shift = today - DATASET_TAKEN
    accounts = []
    for number, row in enumerate(read_dataset(path), start=1):
        last_period = date.fromisoformat(row["last_period"]) + shift if row["last_period"] else None
        accounts.append({
            "email": row["email"], "full_name": row["name"], "phone": f"91000{number:05d}",
            "weight_kg": float(row["weight_kg"]), "weight_change": 0.0, "portion": 1.0,
            "sleep_mean": float(row["sleep_hours"]), "fatigue_base": int(row["fatigue_0_to_5"]),
            "exercise_chance": EXERCISE_CHANCE[row["activity"]],
            "cycle_length": int(row["usual_cycle_length_days"]) if row["usual_cycle_length_days"] else None,
            "last_period": last_period,
            "profile": {
                "track": "pmos", "date_of_birth": row["date_of_birth"], "height_cm": float(row["height_cm"]),
                "gender": row["gender"], "diet": row["diet"], "allergies": row["allergies"],
                "food_preferences": [item.strip() for item in row["food_preferences"].split(";") if item.strip()],
                "activity": row["activity"], "diagnosis": row["diagnosis"], "cycle_pattern": row["cycle_pattern"],
                "symptoms": [item.strip() for item in row["symptoms"].split(";") if item.strip()],
            },
        })
    return accounts


def dataset_emails(path: Path = DATASET) -> tuple[str, ...]:
    return tuple(row["email"] for row in read_dataset(path))


SEEDED_EMAILS = DEMO_EMAILS + dataset_emails()


def has_other_users(path: Path) -> bool:
    if not path.exists():
        return False
    db = sqlite3.connect(path, timeout=5)
    try:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'").fetchone():
            return False
        marks = ", ".join("?" * len(SEEDED_EMAILS))
        return db.execute(f"SELECT 1 FROM users WHERE email NOT IN ({marks}) LIMIT 1", SEEDED_EMAILS).fetchone() is not None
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


def period_starts(account: dict, today: date, rng: random.Random) -> list[date]:
    """Period start dates, oldest first."""
    if "last_period" not in account:  # the demo PMOS account: six starts with known irregular gaps
        start = today - timedelta(days=LAST_PERIOD_DAYS_AGO + sum(CYCLE_LENGTHS))
        starts = [start]
        for length in CYCLE_LENGTHS:
            start += timedelta(days=length)
            starts.append(start)
        return starts
    last, length = account["last_period"], account["cycle_length"]
    if last is None:
        return []
    pattern = account["profile"]["cycle_pattern"]
    if length is None or pattern == "absent":
        return [last]
    spread = {"regular": 2, "irregular": 9}.get(pattern, 4)
    starts = [last]
    for _ in range(3):
        starts.insert(0, starts[0] - timedelta(days=max(15, length + rng.randint(-spread, spread))))
    return starts


def seed_cycles(db, user_id: int, account: dict, today: date, fatigue: dict[date, int]) -> tuple[list, dict]:
    """Periods and daily symptom scores. Its own generator leaves the other data unchanged.

    Returns the periods as (start, length) and the symptom scores by day, for the app's check-ins.
    """
    rng = random.Random(f"{SEED}:cycles:{account['email']}")
    listed = set(account["profile"].get("symptoms", ()))
    bleeding_days, periods = set(), []
    for index, start in enumerate(period_starts(account, today, rng)):
        length = rng.randint(4, 6)
        end = min(start + timedelta(days=length - 1), today)
        flow = FLOWS[index] if "last_period" not in account else rng.choice(("light", "medium", "medium", "heavy"))
        period = PeriodEntry(start_date=start, end_date=end, flow=flow)
        cycles.save_period(db, user_id, start.isoformat(), period.end_date.isoformat(), period.flow)
        bleeding_days.update(start + timedelta(days=offset) for offset in range((end - start).days + 1))
        periods.append((start, (end - start).days + 1))

    scores_by_day = {}
    for days_ago in range(SYMPTOM_DAYS - 1, -1, -1):
        day = today - timedelta(days=days_ago)
        bleeding = day in bleeding_days
        raw = {
            "acne": rng.randint(1, 3),
            "hair-changes": rng.randint(1, 2),
            "cramps": rng.randint(3, 5) if bleeding else rng.choice([0, 0, 0, 1]),
            # The same score as that day's check-in, where there is one.
            "fatigue": fatigue.get(day, rng.randint(1, 3)),
            "mood-changes": rng.randint(0, 3),
            "bloating": rng.randint(2, 4) if bleeding else rng.randint(0, 2),
        }
        # Symptoms named in the profile show up a little more strongly.
        scores = SymptomDay(symptoms={
            name: min(5, value + 1) if name in listed and name != "fatigue" else value for name, value in raw.items()
        })
        cycles.replace_symptoms(db, user_id, day.isoformat(), scores.symptoms)
        scores_by_day[day] = scores.symptoms
    return periods, scores_by_day


def age_on(birth: date, day: date) -> int:
    return day.year - birth.year - ((day.month, day.day) < (birth.month, birth.day))


def food_preferences(profile, rng: random.Random) -> list[str]:
    chosen = rng.sample(STYLE_PREFERENCES, rng.randint(1, 2))
    avoid = listed_allergens(profile.allergies)
    if "milk" in avoid:
        chosen.append("dairy-free")
    if "wheat" in avoid:
        chosen.append("gluten-free")
    return chosen


def wellness_entry(day: date, log: dict, profile, periods: list, symptom_scores: dict, preferences: list,
                   rng: random.Random) -> dict:
    """One day in the app's check-in shape, from the same made-up values as that day's other logs."""
    session = log["session"]
    low, high = STEP_RANGE[profile.activity]
    steps = rng.randint(low, high) + (session.minutes * 90 if session and session.activity in ("walking", "running") else 0)
    sleep = log["sleep"]
    entry = {
        "date": day.isoformat(),
        "age": age_on(profile.date_of_birth, day),
        "stress": rng.randint(*MOOD_STRESS[log["mood"]]),
        "sleep": sleep,
        "sleepQuality": "poor" if sleep < 5.5 else "fair" if sleep < 6.5 else "good" if sleep < 7.5 else "great",
        "water": log["water_glasses"] * 0.25,
        "steps": steps,
        "activity": "low" if steps < 5000 else "moderate" if steps < 9000 else "high",
        "exerciseType": ENTRY_EXERCISE[session.activity] if session else "",
        "exerciseMinutes": session.minutes if session else None,
        "weight": log["weight"],
        "height": float(profile.height_cm),
        "diet": ENTRY_DIET[profile.diet],
        "foodPreferences": preferences,
        "notes": rng.choice(NOTES) if rng.random() < 0.12 else "",
    }
    if profile.track == "pmos":
        started = [(start, length) for start, length in periods if start <= day]
        scores = symptom_scores.get(day, {})
        entry.update({
            "cycleRegularity": ENTRY_CYCLE[profile.cycle_pattern],
            "pregnancy": "no",
            "symptoms": [ENTRY_SYMPTOM[name] for name, score in scores.items() if score >= 3],
            "periodDate": started[-1][0].isoformat() if started else None,
            "previousPeriodDate": started[-2][0].isoformat() if len(started) > 1 else None,
            "periodLength": started[-1][1] if started else None,
        })
    else:
        entry["symptoms"] = ["fatigue"] if log["fatigue"] >= 4 else []
    return WellnessEntry(**entry).stored()


def seed_user(db, account: dict, today: date, password_hash: str):
    rng = random.Random(f"{SEED}:{account['email']}")
    registration = Registration(
        full_name=account["full_name"], email=account["email"], phone=account["phone"],
        password=PASSWORD, consent=True,
    )
    answers = dict(account["profile"])
    if answers["track"] == "pmos":
        last = account.get("last_period", today - timedelta(days=LAST_PERIOD_DAYS_AGO))
        if last is not None:
            answers["last_period"] = last.isoformat()
        profile = PMOSProfile(**answers)
    else:
        profile = GeneralProfile(**answers)

    user_id = db.execute(
        "INSERT INTO users (full_name, email, phone, password_hash, track) VALUES (?, ?, ?, ?, ?) RETURNING id",
        (registration.full_name, registration.email, registration.phone, password_hash, profile.track),
    ).fetchone()["id"]
    db.execute(
        "INSERT INTO profiles (user_id, answers) VALUES (?, ?)",
        (user_id, json.dumps(profile.model_dump(mode="json"), sort_keys=True)),
    )

    choices = food_choices(db, profile)
    # Gaps fall between the first two days and today, so they show on the 28-day Trends page.
    missing = set(rng.sample(range(2, DAYS - 1), MISSING_DAYS))
    weight = account["weight_kg"]
    logs = {}
    for index in range(DAYS):
        day = today - timedelta(days=DAYS - 1 - index)
        weight += account["weight_change"] + rng.gauss(0, 0.12)
        if index in missing:
            continue

        # Shorter sleep goes with higher fatigue, and high fatigue with a lower mood.
        if "sleep_mean" in account:
            sleep = round(min(9.5, max(4.0, rng.gauss(account["sleep_mean"], 0.8))) * 2) / 2
            fatigue = min(5, max(0, round(account["fatigue_base"] + (account["sleep_mean"] - sleep) * 1.2
                                          + rng.uniform(-0.6, 0.6))))
        else:
            sleep = round(min(9.0, max(4.0, rng.gauss(6.7, 1.1))) * 2) / 2
            fatigue = min(5, max(0, round((8.5 - sleep) * 1.4 + rng.uniform(-0.6, 0.6))))
        checkin = DailyCheckIn(
            water_glasses=rng.randint(3, 9),
            mood=rng.choice(["low", "okay"] if fatigue >= 4 else ["okay", "good", "great"]),
            habits=[habit for habit in ("movement", "nutrition", "pause") if rng.random() < 0.55],
            sleep_hours=sleep, weight_kg=round(weight, 1), fatigue=fatigue,
        )
        checkins.save(db, user_id, day.isoformat(), checkin.stored())

        for meal_type, plate in PLATES.items():
            if meal_type == "snack" and rng.random() < 0.3:
                continue
            for category in plate:
                if not choices[category]:
                    continue
                food = rng.choice(choices[category])
                grams = food["default_serving_g"] * account["portion"] * rng.uniform(0.85, 1.15)
                meal = MealEntry(day=day, meal_type=meal_type, food_id=food["id"], quantity_g=max(5, round(grams / 5) * 5))
                meals.add(db, user_id, meal.day.isoformat(), meal.meal_type, meal.food_id, meal.quantity_g)

        session = None
        if rng.random() < account.get("exercise_chance", 0.55):
            activity = rng.choice(["walking", "walking", "walking", "yoga", "cycling", "strength", "dance"])
            session = ExerciseEntry(
                day=day, activity=activity, minutes=rng.choice([20, 25, 30, 35, 40, 45]),
                intensity="light" if activity == "yoga" else rng.choice(["moderate"] * 4 + ["vigorous"]),
            )
            exercise.add(db, user_id, session.day.isoformat(), session.activity, session.minutes, session.intensity)
        logs[day] = {"sleep": sleep, "fatigue": fatigue, "mood": checkin.mood, "water_glasses": checkin.water_glasses,
                     "weight": checkin.weight_kg, "session": session}

    periods, symptom_scores = [], {}
    if profile.track == "pmos":
        periods, symptom_scores = seed_cycles(
            db, user_id, account, today, {day: log["fatigue"] for day, log in logs.items()},
        )

    # The app's own check-ins, built from the same values. A separate generator keeps the logs above unchanged.
    entry_rng = random.Random(f"{SEED}:entries:{account['email']}")
    preferences = food_preferences(profile, entry_rng)
    for day, log in logs.items():
        entries.save(db, user_id, wellness_entry(day, log, profile, periods, symptom_scores, preferences, entry_rng))


# Bloom Circle: synthetic posts by seeded people. (author, topic, title, body, hours ago, replies)
# Replies are (author, text). Authors are row numbers in the dataset (1 = first person), or "demo".
COMMUNITY = (
    (1, "mind-wellbeing", "Can we talk about PMOS fatigue for a minute?",
     "Does anyone else wake up feeling tired even after 7 to 8 hours of sleep? Some days it is hard to explain to people at work.",
     5, ((3, "Yes! The afternoon slump is real for me. A short walk in the sun helps a little."),
         (8, "You are not alone. Tracking sleep and stress helped me explain it to my doctor."),
         (12, "Sending you a hug. Rest is productive too."))),
    (4, "general", "Doing everything right but symptoms won't budge?",
     "Eating better, walking most days, trying to sleep on time, and still dealing with irregular periods and acne. How do you stay patient?",
     26, ((2, "Patience is so hard. I remind myself these habits help my long-term health even when I cannot see it yet."),
          (9, "Same here. Writing down small changes helped: my energy improved before anything else did."),
          ("demo", "This circle makes me feel less alone, honestly. Cheering for you."))),
    (6, "small-wins", "Small win: three walks this week!",
     "Nothing big, but I walked after dinner three times this week and my mood felt lighter. Cheering for anyone starting small.",
     30, ((5, "That's a great win! Three walks is three more than zero."),
          (14, "Love this. Starting small is how it sticks."))),
    (10, "diet-nutrition", "Easy high-protein breakfast ideas?",
     "I am vegetarian and mornings are rushed. What do you eat? I have been making besan chilla but need more ideas.",
     47, ((7, "Moong dal chilla with curd, or poha with roasted chana, are my go-to."),
          (15, "Paneer bhurji wraps! I prep the filling the night before."))),
    (11, "fertility-ttc", "Feeling nervous about planning a pregnancy",
     "We are starting to think about it next year. Did talking to a gynecologist early help you? What did you ask?",
     70, ((13, "Talking early really helped me. I asked which check-ups to do first and how to track my cycles."),)),
    (16, "skin-hair", "Chin hair is wrecking my confidence",
     "I know it is common with PMOS but it still gets to me. What helped you feel better about it? Did you see a dermatologist?",
     95, ((18, "It got to me too. A dermatologist walked me through the options and that alone eased my mind."),
          (20, "You are so much more than one symptom. Sending kindness."))),
    ("demo", "general", "Just heard PCOS is now called PMOS",
     "My doctor mentioned the new name. The old one confused my family: they thought it was only about cysts. Does the new name help you explain it?",
     120, ((17, "Yes! 'Metabolic' finally explains the tiredness and weight changes to my family."),)),
    (19, "movement", "Yoga or strength training?",
     "Trying to build a routine I can stick to. Which one do you enjoy more, and why?",
     150, ()),
    (21, "mind-wellbeing", "Explaining PMOS to my parents",
     "They think I just need to eat less. How did you help your family understand?",
     190, ((22, "I showed my mom the lifestyle page here. It helped that it says PMOS happens at every body size."),)),
    (23, "small-wins", "Logged my cycle for three months straight",
     "Finally I have dates to show my doctor instead of just saying it is irregular. Feels good to be prepared.",
     240, ((24, "This is amazing. Proud of you!"), (25, "Goals! Starting my own log today."))),
)


def seed_community(db, accounts: list[dict], now: datetime | None = None) -> int:
    """Synthetic Bloom Circle posts, replies and hearts. Skipped when seeded people have posted already."""
    emails = [account["email"] for account in accounts]
    marks = ", ".join("?" * len(emails))
    ids = {row["email"]: row["id"] for row in db.execute(f"SELECT id, email FROM users WHERE email IN ({marks})", emails)}
    if db.execute(f"SELECT 1 FROM community_posts WHERE user_id IN ({', '.join('?' * len(ids))}) LIMIT 1", list(ids.values())).fetchone():
        return 0
    people = [account["email"] for account in accounts if account["email"] not in DEMO_EMAILS]

    def user(author) -> int:
        return ids[DEMO_EMAILS[0] if author == "demo" else people[author - 1]]

    for email, user_id in ids.items():
        rng = random.Random(f"{SEED}:nickname:{email}")
        while not community.add_member(db, user_id, nickname(rng)) and community.nickname(db, user_id) is None:
            pass
    now = now or datetime.now(timezone.utc).replace(microsecond=0)
    stamp = lambda hours: (now - timedelta(hours=hours)).strftime("%Y-%m-%d %H:%M:%S")  # noqa: E731
    rng = random.Random(f"{SEED}:hearts")
    count = 0
    # Oldest first, so newer posts get higher ids, as they would in real use.
    for author, topic, title, body, hours, replies in sorted(COMMUNITY, key=lambda post: -post[4]):
        post = NewPost(topic=topic, title=title, body=body)
        post_id = community.add_post(db, user(author), post.topic, post.title, post.body, stamp(hours))
        for index, (replier, text) in enumerate(replies):
            community.add_reply(db, post_id, user(replier), NewReply(body=text).body, stamp(hours - 1 - index * 2))
        for hearter in rng.sample(list(ids.values()), rng.randint(2, 9)):
            community.set_heart(db, hearter, post_id, True)
        count += 1
    return count


def seed(db, today: date, reset: bool = False) -> list[str]:
    accounts = [*ACCOUNTS, *dataset_accounts(today)]
    emails = [account["email"] for account in accounts]
    if reset:
        marks = ", ".join("?" * len(emails))
        db.execute(f"DELETE FROM users WHERE email IN ({marks})", emails)  # cascades to all their data
    password_hash = None
    created = []
    for account in accounts:
        if db.execute("SELECT 1 FROM users WHERE email = ?", (account["email"],)).fetchone() is None:
            # Every seeded account shares the public demo password, so one hash serves them all.
            password_hash = password_hash or PASSWORDS.hash(PASSWORD)
            seed_user(db, account, today, password_hash)
            created.append(account["email"])
    seed_community(db, accounts)
    return created


def main() -> int:
    parser = argparse.ArgumentParser(description="Create the synthetic demo accounts.")
    parser.add_argument("--reset", action="store_true", help="delete and recreate the seeded accounts")
    parser.add_argument("--force", action="store_true", help="seed even if the database holds other accounts")
    options = parser.parse_args()

    if refusal(DATABASE, os.getenv("PMOS_DB_PATH"), options.force):
        print(f"Not seeding: {DATABASE} holds accounts other than the seeded ones. "
              "Nothing was changed. Pass --force to add the seeded accounts anyway.", file=sys.stderr)
        return 1
    init_database()
    with connection() as db:
        created = seed(db, date.today(), options.reset)

    if created:
        print(f"Created synthetic data for {len(created)} accounts in {DATABASE}")
    else:
        print("The seeded accounts already exist. Use --reset to recreate them with data ending today.")
    print(f"Every seeded account uses the password: {PASSWORD}")
    for email in DEMO_EMAILS:
        print(f"  {email}")
    print(f"  ...and {len(SEEDED_EMAILS) - len(DEMO_EMAILS)} people from {DATASET.name}, e.g. {SEEDED_EMAILS[len(DEMO_EMAILS)]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
