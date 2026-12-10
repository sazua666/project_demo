"""Patterns in one user's own logs. Pure functions; pandas does the grouping and averages.

Every insight says how much data it rests on. None of them claims a cause.
"""

from datetime import date

import pandas as pd

from .exercise import MODERATE_EQUIVALENT, WEEKLY_TARGET_MINUTES
from .nutrition import for_quantity
from .plan_engine import ADULT_AGE, PMOS_FIBRE_G, age_on, energy_target
from .trends import period_days

# Thresholds, in one place so they can be reviewed.
WINDOW_DAYS = 28          # only the most recent days are looked at
MIN_LOGGED_DAYS = 14      # nothing is shown with fewer days of logs than this
MIN_GROUP_DAYS = 4        # smallest group an average or comparison is made from
SHORT_SLEEP_HOURS = 6     # under this counts as a short night
WATER_GLASSES = 8         # a common target, not a medical one
GOOD_MOODS = ("good", "great")
CAVEAT = "A pattern in your own logs, not proof of a cause."

CHECKIN_COLUMNS = ("day", "sleep_hours", "fatigue", "mood", "water_glasses")


def insight(key: str, title: str, text: str, sample: str) -> dict:
    return {"id": key, "title": title, "text": text, "sample": sample, "caveat": CAVEAT}


def checkin_frame(checkins) -> pd.DataFrame:
    frame = pd.DataFrame([{name: entry.get(name) for name in CHECKIN_COLUMNS} for entry in checkins],
                         columns=list(CHECKIN_COLUMNS))
    for name in ("sleep_hours", "fatigue", "water_glasses"):
        frame[name] = pd.to_numeric(frame[name])
    return frame


def sleep_groups(frame: pd.DataFrame, measure: str):
    """The measure on short nights and on the others, using days that have both values."""
    known = frame.dropna(subset=["sleep_hours", measure])
    short = known["sleep_hours"] < SHORT_SLEEP_HOURS
    groups = known.loc[short, measure], known.loc[~short, measure]
    return groups if min(len(group) for group in groups) >= MIN_GROUP_DAYS else None


def sleep_insights(frame: pd.DataFrame) -> list[dict]:
    found = []
    sample = "{} days under {} hours, {} days with more"
    if groups := sleep_groups(frame, "fatigue"):
        short, other = groups
        found.append(insight(
            "sleep_fatigue", "Sleep and fatigue",
            f"Fatigue averaged {short.mean():.1f} out of 5 on days with under {SHORT_SLEEP_HOURS} hours of sleep, "
            f"and {other.mean():.1f} on days with {SHORT_SLEEP_HOURS} hours or more.",
            sample.format(len(short), SHORT_SLEEP_HOURS, len(other)),
        ))
    if groups := sleep_groups(frame, "mood"):
        short, other = groups
        found.append(insight(
            "sleep_mood", "Sleep and mood",
            f"Your mood was good or great on {int(short.isin(GOOD_MOODS).sum())} of {len(short)} days with under "
            f"{SHORT_SLEEP_HOURS} hours of sleep, and on {int(other.isin(GOOD_MOODS).sum())} of {len(other)} days "
            f"with {SHORT_SLEEP_HOURS} hours or more.",
            sample.format(len(short), SHORT_SLEEP_HOURS, len(other)),
        ))
    return found


def water_insight(frame: pd.DataFrame) -> list[dict]:
    # 0 glasses is the default on any saved check-in, so it does not mean water was logged.
    logged = frame.loc[frame["water_glasses"] > 0, "water_glasses"]
    if len(logged) < MIN_GROUP_DAYS:
        return []
    return [insight(
        "water", "Water",
        f"You averaged {logged.mean():.1f} glasses of water a day. {WATER_GLASSES} glasses is a common target.",
        f"{len(logged)} days with water logged",
    )]


def exercise_insight(sessions: list, first_day: str, today: date) -> list[dict]:
    if not sessions:
        return []
    frame = pd.DataFrame([{"minutes": item["minutes"], "intensity": item["intensity"]} for item in sessions])
    minutes = (frame["minutes"] * frame["intensity"].map(MODERATE_EQUIVALENT)).sum()
    # Averaged from the first day anything was logged, so a new user is not marked down for earlier days.
    days = (today - date.fromisoformat(first_day)).days + 1
    count = len(frame)
    return [insight(
        "exercise", "Exercise",
        f"You averaged {round(float(minutes) * 7 / days)} moderate-equivalent minutes of exercise a week. "
        f"A common target is at least {WEEKLY_TARGET_MINUTES}.",
        f"{count} {'session' if count == 1 else 'sessions'} over {days} days",
    )]


def nutrition_insights(profile: dict, weight_kg: float | None, today: date, meals: list) -> list[dict]:
    if not meals:
        return []
    portions = pd.DataFrame([{"day": meal["day"], **for_quantity(meal, meal["quantity_g"])} for meal in meals])
    daily = portions.groupby("day")[["protein_g", "fibre_g"]].sum()
    if len(daily) < MIN_GROUP_DAYS:
        return []
    sample = f"{len(daily)} days with meals logged"
    found = []
    if weight_kg is not None:
        target = energy_target(profile, weight_kg, today)["protein_g"]
        found.append(insight(
            "protein", "Protein",
            f"Protein averaged {round(float(daily['protein_g'].mean()))} g a day on the days you logged meals. "
            f"Your plan aims for about {target} g.", sample,
        ))
    if profile["track"] == "pmos":
        found.append(insight(
            "fibre", "Fibre",
            f"Fibre averaged {round(float(daily['fibre_g'].mean()))} g a day on the days you logged meals. "
            f"Your plan aims for at least {PMOS_FIBRE_G} g.", sample,
        ))
    return found


def build_insights(profile: dict, weight_kg: float | None, today: date, checkins, meals, exercise) -> dict:
    window = set(period_days(today, WINDOW_DAYS))
    checkins, meals, exercise = ([entry for entry in logs if entry["day"] in window]
                                 for logs in (checkins, meals, exercise))
    logged = {entry["day"] for logs in (checkins, meals, exercise) for entry in logs}
    result = {
        "window_days": WINDOW_DAYS, "logged_days": len(logged), "needed_days": MIN_LOGGED_DAYS,
        "ready": len(logged) >= MIN_LOGGED_DAYS, "insights": [],
    }
    if not result["ready"]:
        return result

    frame = checkin_frame(checkins)
    found = sleep_insights(frame) + water_insight(frame)
    # The exercise, protein and fibre targets are adult ones.
    if age_on(profile["date_of_birth"], today) >= ADULT_AGE:
        found += exercise_insight(exercise, min(logged), today)
        found += nutrition_insights(profile, weight_kg, today, meals)
    result["insights"] = found
    return result
