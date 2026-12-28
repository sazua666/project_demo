"""The demo account's data: 105 days of made-up logs ending today. Pure functions, no SQL.

The same day and fixed seed always give the same data. Every value is synthetic.
"""

from datetime import date, timedelta
import json
import random

from ..models import DailyCheckIn, PMOSProfile, WellnessEntry

EMAIL = "demo.pmos@example.test"
SEED = 2026
FIRST_DAY = 104  # days ago
PERIOD_STARTS = (104, 75, 44, 15)  # days ago: cycles of 29, 31 and 29 days
FLOW = ("medium", "heavy", "medium", "light", "light")  # one per day of a period
PROFILE = {
    "track": "pmos", "date_of_birth": "1999-04-12", "height_cm": 162, "gender": "female", "diet": "veg",
    "allergies": "Peanuts", "food_preferences": ["vegetables", "pulses", "grains", "dairy"],
    "activity": "light", "diagnosis": "diagnosed", "cycle_pattern": "regular", "symptoms": ["fatigue", "acne"],
}
START_WEIGHT = 69.2

# What each meal is made of, by food category.
PLATES = {
    "breakfast": ("breakfast",),
    "lunch": ("grain", "protein", "vegetable"),
    "dinner": ("grain", "protein", "vegetable"),
    "snack": ("snack",),
}

# The days the demo script talks about: sleep hours, glasses, minutes moved and stress, by days ago.
FIXED = {
    7: (7.25, 6, 24, 3), 6: (6.5, 6, 18, 3), 5: (7.5, 8, 26, 2), 4: (7.75, 7, 30, 2), 3: (6.42, 5, 20, 4),
    2: (7.0, 6, 35, 3), 1: (7.58, 7, 28, 2), 0: (7.33, 6, 32, 2),
}
MOODS = {1: "great", 2: "good", 3: "okay", 4: "low", 5: "low"}
EXERCISE = {"walking": "Walking", "yoga": "Yoga", "cycling": "Cycling", "dance": "Dance"}
ENTRY_SYMPTOMS = {"acne": "acne", "hair-changes": "hair-fall", "cramps": "cramps", "fatigue": "fatigue",
                  "mood-changes": "mood-changes", "bloating": "bloating"}


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def ends_on(answers: str | None, today: date) -> bool:
    """Whether the saved demo profile was written for this day. The app never edits that date."""
    return bool(answers) and json.loads(answers).get("last_period") == (today - timedelta(days=PERIOD_STARTS[-1])).isoformat()


def profile(today: date) -> PMOSProfile:
    return PMOSProfile(**PROFILE, last_period=today - timedelta(days=PERIOD_STARTS[-1]))


def periods(today: date) -> list[dict]:
    starts = [today - timedelta(days=days) for days in PERIOD_STARTS]
    return [{"start": start, "end": start + timedelta(days=len(FLOW) - 1), "flow": "medium"} for start in starts]


def note(rng: random.Random, bleeding: bool, sleep: float, glasses: int, stress: int, activity: str | None) -> str:
    """An occasional short note that fits the day's other values."""
    fitting = [text for matches, text in (
        (bleeding, "Cramps eased by the evening."),
        (sleep < 6.3, "Short night, felt tired most of the day."),
        (stress >= 4, "Busy day at work."),
        (glasses >= 8, "Kept a water bottle on my desk today."),
        (activity == "walking", "Walked after dinner."),
        (activity == "yoga", "Felt calmer after yoga."),
    ) if matches]
    return rng.choice(fitting) if fitting and rng.random() < 0.16 else ""


def meals(rng: random.Random, foods: dict[str, list]) -> list[tuple]:
    """(meal type, food id, grams) for one day, from the foods this profile can eat, by category."""
    chosen = []
    for meal_type, plate in PLATES.items():
        for category in plate:
            food = rng.choice(foods[category])
            chosen.append((meal_type, food["id"], round(food["default_serving_g"] * rng.uniform(1.2, 1.6) / 5) * 5))
    return chosen


def build(today: date, foods: dict[str, list]) -> list[dict]:
    """One item per day, oldest first: the app check-in and the logs that go with it."""
    rng = random.Random(SEED)
    born = date.fromisoformat(PROFILE["date_of_birth"])
    weight, days = START_WEIGHT, []
    for ago in range(FIRST_DAY, -1, -1):
        day = today - timedelta(days=ago)
        started = [start for start in PERIOD_STARTS if start >= ago]
        period_day = started[-1] - ago  # 0 on the first day of a period
        bleeding = period_day < len(FLOW)
        # The two days before a period and its first three days are harder than the rest of the cycle.
        hard = period_day < 3 or any(0 < ago - start <= 2 for start in PERIOD_STARTS)

        sleep = round(clamp(rng.gauss(6.5 if hard else 7.3, 0.55), 5, 9) * 12) / 12
        glasses = rng.randint(4, 7) if hard else rng.randint(5, 9)
        minutes = 0 if rng.random() < (0.4 if hard else 0.12) else rng.randrange(10, 26 if hard else 46)
        stress = int(clamp(rng.choice((1, 2, 2, 2, 3, 3, 4)) + hard + (sleep < 6), 1, 5))
        sleep, glasses, minutes, stress = FIXED.get(ago, (sleep, glasses, minutes, stress))
        sleep = round(sleep, 2)
        activity = rng.choice(("walking", "walking", "yoga", "cycling", "dance")) if minutes else None
        steps = rng.randint(3500, 6500) + (minutes * 90 if activity == "walking" else 0)
        weight += rng.gauss(-0.008, 0.1)

        fatigue = int(clamp(round((8.4 - sleep) * 1.4 + hard + rng.uniform(-0.6, 0.6)), 0, 5))
        symptoms = {
            "acne": rng.randint(1, 3) + (hard and rng.random() < 0.5),
            "hair-changes": rng.choice((0, 1, 1, 2, 3)),
            "cramps": rng.randint(3, 4) if period_day < 3 else rng.randint(1, 3) if bleeding or hard else 0,
            "fatigue": fatigue,
            "mood-changes": rng.randint(2, 4) if hard else rng.randint(0, 2),
            "bloating": rng.randint(2, 4) if hard else rng.choice((0, 0, 1, 1, 2, 3)),
        }
        entry = WellnessEntry(
            date=day, age=day.year - born.year - ((day.month, day.day) < (born.month, born.day)),
            stress=stress, sleep=sleep,
            sleepQuality="poor" if sleep < 5.75 else "fair" if sleep < 6.75 else "good" if sleep < 7.9 else "great",
            water=glasses * 0.25, steps=steps, activity="low" if steps < 5000 else "moderate" if steps < 9000 else "high",
            exerciseType=EXERCISE.get(activity, ""), exerciseMinutes=minutes,
            weight=round(weight, 1), height=PROFILE["height_cm"], diet="vegetarian",
            foodPreferences=["quick-meals", "north-indian"], pregnancy="no", cycleRegularity="regular",
            periodDate=today - timedelta(days=started[-1]),
            previousPeriodDate=today - timedelta(days=started[-2]) if len(started) > 1 else None,
            periodLength=min(period_day + 1, len(FLOW)), flow=FLOW[period_day] if bleeding else None,
            symptoms=[ENTRY_SYMPTOMS[name] for name, score in symptoms.items() if score >= 3],
            notes=note(rng, bleeding, sleep, glasses, stress, activity),
        )
        checkin = DailyCheckIn(
            water_glasses=glasses, mood=MOODS[stress], sleep_hours=sleep, weight_kg=entry.weight, fatigue=fatigue,
            habits=[habit for habit, done in (("movement", minutes >= 20), ("nutrition", rng.random() < 0.6),
                                              ("pause", stress <= 2)) if done],
        )
        days.append({
            "day": day.isoformat(), "entry": entry.stored(), "checkin": checkin.stored(), "symptoms": symptoms,
            "exercise": (activity, minutes, "light" if activity == "yoga" else "moderate") if activity else None,
            "meals": meals(rng, foods),
        })
    return days
