"""Read the app's check-ins (wellness entries) as the daily metrics and exercise rows the older features use.

Pure functions. A day with a wellness entry takes its values from that entry; anything the entry leaves
blank falls back to the older daily check-in for the same day, so nothing is counted twice.
"""

GLASS_LITRES = 0.25


def checkin_values(entry: dict) -> dict:
    """The daily metrics found in one wellness entry, in daily_checkins' field names. Blanks are left out."""
    values = {}
    if entry.get("sleep") is not None:
        values["sleep_hours"] = entry["sleep"]
    if entry.get("weight") is not None:
        values["weight_kg"] = entry["weight"]
    if entry.get("water") is not None:
        values["water_glasses"] = round(entry["water"] / GLASS_LITRES)
    return values


def merge_checkins(checkins: list[dict], entries: list[dict]) -> list[dict]:
    by_day = {checkin["day"]: dict(checkin) for checkin in checkins}
    for entry in entries:
        values = checkin_values(entry)
        if values:
            by_day[entry["date"]] = {**by_day.get(entry["date"], {"day": entry["date"]}), **values}
    return [by_day[day] for day in sorted(by_day)]


def merge_exercise(sessions: list, entries: list[dict]) -> list[dict]:
    """Exercise minutes from wellness entries replace the logged sessions for that day.

    The app asks for minutes and a type but not for intensity, so entry minutes count as moderate.
    """
    entry_days = {entry["date"]: entry["exerciseMinutes"] for entry in entries if entry.get("exerciseMinutes") is not None}
    merged = [dict(session) for session in sessions if session["day"] not in entry_days]
    merged += [{"day": day, "minutes": minutes, "intensity": "moderate"} for day, minutes in entry_days.items() if minutes > 0]
    return sorted(merged, key=lambda session: session["day"])
