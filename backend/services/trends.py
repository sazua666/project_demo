"""Shape a period of logs into chart data. Pure functions: missing data stays None, never 0."""

from collections import defaultdict
from datetime import date

from .exercise import WEEKLY_TARGET_MINUTES, moderate_equivalent
from .nutrition import for_quantity, kcal_share, total


def period_days(end_date: date, days: int) -> list[str]:
    last = end_date.toordinal()
    return [date.fromordinal(number).isoformat() for number in range(max(1, last - days + 1), last + 1)]


def week_blocks(days: list[str]) -> list[list[str]]:
    """7-day blocks counted back from the last day; only the oldest can be shorter."""
    return [days[max(0, stop - 7):stop] for stop in range(len(days), 0, -7)][::-1]


def build_trends(days: list[str], checkins, meals, exercise) -> dict:
    checkin_by_day = {entry["day"]: entry for entry in checkins}
    portions = defaultdict(list)
    for meal in meals:
        portions[meal["day"]].append(for_quantity(meal, meal["quantity_g"]))

    daily = []
    for day in days:
        entry = checkin_by_day.get(day, {})
        daily.append({
            "day": day,
            "weight_kg": entry.get("weight_kg"),
            "sleep_hours": entry.get("sleep_hours"),
            # 0 glasses is the default on any saved check-in, so it does not mean water was logged.
            "water_glasses": entry.get("water_glasses") or None,
            "mood": entry.get("mood"),
            "kcal": round(total(portions[day])["kcal"], 1) if day in portions else None,
        })

    weeks = []
    for block in week_blocks(days):
        sessions = [session for session in exercise if session["day"] in block]
        weeks.append({
            "start": block[0],
            "end": block[-1],
            "minutes": moderate_equivalent(sessions) if sessions else None,
        })

    return {
        "start_date": days[0],
        "end_date": days[-1],
        "days": daily,
        "macro_split": kcal_share(total([portion for day in portions.values() for portion in day])),
        "meal_days": len(portions),
        "weeks": weeks,
        "exercise_target_minutes": WEEKLY_TARGET_MINUTES,
    }
