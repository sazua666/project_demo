"""Exercise maths. Pure functions."""

# WHO guidance: one vigorous minute counts about the same as two moderate ones.
# Light activity does not count toward the weekly 150-minute target.
MODERATE_EQUIVALENT = {"light": 0, "moderate": 1, "vigorous": 2}
WEEKLY_TARGET_MINUTES = 150


def moderate_equivalent(entries) -> int:
    return sum(entry["minutes"] * MODERATE_EQUIVALENT[entry["intensity"]] for entry in entries)
