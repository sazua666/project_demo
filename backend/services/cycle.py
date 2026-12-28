"""Cycle statistics and safety flags. Pure functions: no database, no web code, no prediction (the dashboard's estimate is in frontend/src/lib/prediction.ts)."""

from datetime import date
from statistics import mean, stdev

# Thresholds, for review. The reasoning is in docs/cycle_rules.md.
TYPICAL_MIN_DAYS = 21      # a cycle of 21 to 35 days, both included, is inside the commonly cited range
TYPICAL_MAX_DAYS = 35
LONG_GAP_DAYS = 90         # flag when the last period started more than this many days ago
MIN_CYCLES = 3             # statistics are shown from this many cycles (4 period starts)
LONG_BLEEDING_DAYS = 7     # a period longer than this gets the doctor note
MAX_PERIOD_DAYS = 90       # a longer entry is treated as a typing mistake and refused

FEW_CYCLES_MESSAGE = f"Log at least {MIN_CYCLES} cycles for insights."
RANGE_PHRASE = (f"outside the commonly cited {TYPICAL_MIN_DAYS} to {TYPICAL_MAX_DAYS} day range, "
                "worth discussing with a doctor.")
BLEEDING_NOTE = (f"Soaking through a pad or tampon every hour, or bleeding longer than {LONG_BLEEDING_DAYS} days, "
                 "means you should contact a doctor.")


def period_days(start: date, end: date | None) -> int | None:
    """Days of bleeding counting both ends, or None while the end is not logged."""
    return None if end is None else (end - start).days + 1


def overlaps(start: date, end: date | None, periods) -> bool:
    """Whether a period shares a day with a logged one. Without an end date it counts as one day.

    A logged period with the same start date is the entry being replaced, so it is skipped.
    """
    end = end or start
    for period in periods:
        other_start = date.fromisoformat(period["start_date"])
        other_end = date.fromisoformat(period["end_date"] or period["start_date"])
        if other_start != start and start <= other_end and other_start <= end:
            return True
    return False


def position(days: int) -> str:
    if days < TYPICAL_MIN_DAYS:
        return "short"
    return "long" if days > TYPICAL_MAX_DAYS else "typical"


def cycle_lengths(starts: list[date]) -> list[dict]:
    """Days from each period start to the one after it, oldest first."""
    ordered = sorted(starts)
    return [
        {"start_date": first.isoformat(), "days": (second - first).days, "position": position((second - first).days)}
        for first, second in zip(ordered, ordered[1:])
    ]


def statistics(lengths: list[int]) -> dict | None:
    if len(lengths) < MIN_CYCLES:
        return None
    return {
        "count": len(lengths),
        "mean": round(mean(lengths), 1),
        "sd": round(stdev(lengths), 1),  # sample standard deviation
        "min": min(lengths),
        "max": max(lengths),
    }


def insights(periods, today: date) -> dict:
    """Summarise logged periods. Each one has start_date, end_date (or None) and flow (or None).

    Flags are shown from the first cycle, so a warning is never held back for lack of statistics.
    """
    ordered = sorted(periods, key=lambda item: item["start_date"])
    starts = [date.fromisoformat(item["start_date"]) for item in ordered]
    cycles = cycle_lengths(starts)
    outside = sum(cycle["position"] != "typical" for cycle in cycles)
    since = (today - starts[-1]).days if starts else None

    flags = []
    if outside:
        subject = "A logged cycle was" if outside == 1 else f"{outside} logged cycles were"
        flags.append({"code": "cycle_range", "message": f"{subject} {RANGE_PHRASE}"})
    if since is not None and since > LONG_GAP_DAYS:
        flags.append({"code": "long_gap", "message": (
            f"Your last logged period started {since} days ago, more than {LONG_GAP_DAYS}. "
            "This is worth discussing with a doctor.")})

    bleeding = False
    if ordered:
        last = ordered[-1]
        end = date.fromisoformat(last["end_date"]) if last["end_date"] else None
        days = period_days(starts[-1], end)
        bleeding = last["flow"] == "heavy" or (days is not None and days > LONG_BLEEDING_DAYS)

    stats = statistics([cycle["days"] for cycle in cycles])
    return {
        "period_count": len(ordered),
        "cycle_count": len(cycles),
        "cycles": cycles,
        "stats": stats,
        "message": None if stats else FEW_CYCLES_MESSAGE,
        "last_start": starts[-1].isoformat() if starts else None,
        "days_since_last": since,
        "flags": flags,
        "bleeding": {"show": bleeding, "note": BLEEDING_NOTE},
        "typical_range": {"min_days": TYPICAL_MIN_DAYS, "max_days": TYPICAL_MAX_DAYS},
    }
