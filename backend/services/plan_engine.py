"""Weekly meal and exercise plan from fixed rules. Pure and deterministic: no database or web code.

The same inputs always give the same plan. Rules and sources: docs/plan_rules.md.
"""

from datetime import date, timedelta
import random

from .exercise import moderate_equivalent
from .food_filters import allowed_diet_types, listed_allergens
from .nutrition import for_quantity, rounded, tag_reason, total

# ---------------------------------------------------------------------------------------------
# Constants. Everything the plan depends on is here; docs/plan_rules.md says where each comes from.
# ---------------------------------------------------------------------------------------------

# Mifflin-St Jeor (1990): BMR = 10*kg + 6.25*cm - 5*years + offset.
BMR_PER_KG, BMR_PER_CM, BMR_PER_YEAR = 10, 6.25, 5
# Non-binary, or no gender saved, uses the midpoint of the two published offsets (our choice).
BMR_GENDER_OFFSET = {"male": 5, "female": -161, "non-binary": -78}
# Conventional multipliers for daily energy use.
ACTIVITY_FACTOR = {"mostly-seated": 1.2, "light": 1.375, "moderate": 1.55, "very-active": 1.725}
# General track only. The PMOS track always plans at maintenance.
GOAL_ADJUSTMENT = {"fat-loss": -0.15, "maintain": 0.0, "eat-healthier": 0.0, "muscle-gain": 0.10}
MIN_KCAL = 1200
ADULT_AGE = 18
UNDERWEIGHT_BMI = 18.5  # below this, no calorie reduction

PROTEIN_G_PER_KG = {"fat-loss": 1.2, "muscle-gain": 1.4, "maintain": 0.83, "eat-healthier": 0.83}
PMOS_PROTEIN_G_PER_KG = 0.83
PMOS_FIBRE_G = 25
PMOS_FRIENDLY_PER_DAY = 6  # of 8 items, so at least 70%
KCAL_TOLERANCE = 0.10
PORTION_MIN, PORTION_MAX, PORTION_STEP = 0.75, 1.5, 0.25
CANDIDATES_PER_DAY = 150

# One day: (meal, food category). 8 items.
SLOTS = (
    ("breakfast", "breakfast"),
    ("lunch", "grain"), ("lunch", "protein"), ("lunch", "vegetable"),
    ("dinner", "grain"), ("dinner", "protein"), ("dinner", "vegetable"),
    ("snack", "snack"),
)

# Weekly aerobic target in moderate-equivalent minutes. Strength sessions are extra.
PMOS_MINUTES_BY_ACTIVITY = {"mostly-seated": 150, "light": 150, "moderate": 180, "very-active": 210}
GENERAL_MINUTES_BY_GOAL = {"fat-loss": 250, "maintain": 150, "eat-healthier": 150, "muscle-gain": 150}
GENERAL_MINUTES_BY_ACTIVITY = {"moderate": 180, "very-active": 210}  # used if higher than the goal's
BUILD_UP_LADDER = (90, 120, 150, 180, 210, 250)  # for people who are mostly seated
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
STRENGTH_DAYS = {2: (1, 4), 3: (0, 2, 4)}  # never two days running
DOCTOR_LINE = "Check with a doctor before starting if you have a heart or joint condition."


def monday_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def age_on(date_of_birth: str, day: date) -> int:
    born = date.fromisoformat(date_of_birth)
    return day.year - born.year - ((day.month, day.day) < (born.month, born.day))


# Energy --------------------------------------------------------------------------------------

def energy_target(profile: dict, weight_kg: float, on: date) -> dict:
    offset = BMR_GENDER_OFFSET[profile.get("gender") or "non-binary"]
    bmr = (BMR_PER_KG * weight_kg + BMR_PER_CM * profile["height_cm"]
           - BMR_PER_YEAR * age_on(profile["date_of_birth"], on) + offset)
    tdee = bmr * ACTIVITY_FACTOR[profile["activity"]]
    underweight = weight_kg / (profile["height_cm"] / 100) ** 2 < UNDERWEIGHT_BMI
    adjustment = 0.0 if profile["track"] == "pmos" else GOAL_ADJUSTMENT[profile["goal"]]
    if underweight:
        adjustment = max(adjustment, 0.0)
    wanted = round(tdee * (1 + adjustment) / 10) * 10
    per_kg = PMOS_PROTEIN_G_PER_KG if profile["track"] == "pmos" else PROTEIN_G_PER_KG[profile["goal"]]
    return {
        "kcal": max(MIN_KCAL, wanted),
        "bmr": round(bmr),
        "tdee": round(tdee),
        "adjustment_percent": round(adjustment * 100),
        "floor_applied": wanted < MIN_KCAL,
        "underweight": underweight,
        "weight_kg": weight_kg,
        "protein_g": round(per_kg * weight_kg),
        "fibre_g": PMOS_FIBRE_G if profile["track"] == "pmos" else None,
    }


# Meals ---------------------------------------------------------------------------------------

def eligible_foods(profile: dict, foods: list[dict]) -> dict[str, list[dict]]:
    """Foods allowed by diet and allergies, by category. Later steps only ever pick from these."""
    diet_types = allowed_diet_types(profile["diet"])
    avoid = listed_allergens(profile["allergies"])
    by_category = {category: [] for _, category in SLOTS}
    for food in sorted(foods, key=lambda food: food["name"]):
        if food["diet_type"] in diet_types and not avoid & set(food["allergens"]):
            by_category[food["category"]].append(food)
    return by_category


def draw_menu(rng, by_category: dict, yesterday: set) -> list[dict]:
    """One random day, in SLOTS order. Yesterday's mains are skipped when there is enough choice."""
    def pick(category: str, count: int) -> list[dict]:
        options = by_category[category]
        if category in ("breakfast", "protein"):
            fresh = [food for food in options if food["id"] not in yesterday]
            options = fresh if len(fresh) >= count else options
        return rng.sample(options, count) if len(options) >= count else [rng.choice(options) for _ in range(count)]

    grains, proteins, vegetables = pick("grain", 2), pick("protein", 2), pick("vegetable", 2)
    return [
        *pick("breakfast", 1),
        grains[0], proteins[0], vegetables[0],
        grains[1], proteins[1], vegetables[1],
        *pick("snack", 1),
    ]


def friendly_count(menu) -> int:
    return sum(food["pmos_tag"] == "friendly" for food in menu)


def fit_portions(menu: list[dict], target: float) -> list[float]:
    """Start every item at one serving, then move one portion by 0.25 at a time toward the target."""
    serving_kcal = [food["kcal"] * food["default_serving_g"] / 100 for food in menu]
    portions = [1.0] * len(menu)
    energy = sum(serving_kcal)
    while True:
        best = None
        for index, portion in enumerate(portions):
            for step in (PORTION_STEP, -PORTION_STEP):
                if not PORTION_MIN <= portion + step <= PORTION_MAX:
                    continue
                moved = energy + serving_kcal[index] * step
                if abs(moved - target) < abs((best[0] if best else energy) - target):
                    best = (moved, index, portion + step)
        if best is None:
            return portions
        energy, index, portions[index] = best


def measure(menu: list[dict], portions: list[float]) -> tuple[list[int], dict]:
    grams = [round(food["default_serving_g"] * portion) for food, portion in zip(menu, portions)]
    return grams, total([for_quantity(food, amount) for food, amount in zip(menu, grams)])


def best_day(rng, by_category: dict, targets: dict, pmos: bool, yesterday: set, used: dict):
    """The best of many random menus: energy first, then fibre or protein, then variety."""
    best, tried = None, 0
    for attempt in range(CANDIDATES_PER_DAY * 10):
        menu = draw_menu(rng, by_category, yesterday)
        # Give up on the friendly rule only if the food list cannot satisfy it at all.
        if pmos and friendly_count(menu) < PMOS_FRIENDLY_PER_DAY and (best or attempt < CANDIDATES_PER_DAY * 5):
            continue
        portions = fit_portions(menu, targets["kcal"])
        grams, nutrients = measure(menu, portions)
        error = abs(nutrients["kcal"] - targets["kcal"]) / targets["kcal"]
        if pmos:
            shortfall = max(0, targets["fibre_g"] - nutrients["fibre_g"])
        else:
            shortfall = max(0, targets["protein_g"] - nutrients["protein_g"])
        # Shortfalls are compared in steps of 5 g so that small differences do not crowd out variety.
        score = (max(0, error - KCAL_TOLERANCE), -(-shortfall // 5), sum(used.get(food["id"], 0) for food in menu), error)
        if best is None or score < best[0]:
            best = (score, menu, grams, nutrients)
        tried += 1
        if tried == CANDIDATES_PER_DAY:
            break
    return best[1:]


def describe_item(food: dict, grams: int) -> dict:
    return {
        "food_id": food["id"],
        "name": food["name"],
        "grams": grams,
        "kcal": round(for_quantity(food, grams)["kcal"]),
        "pmos_tag": food["pmos_tag"],
        "tag_reason": tag_reason(food),
    }


def meal_plan(rng, profile: dict, targets: dict, foods: list[dict], monday: date) -> list[dict]:
    by_category = eligible_foods(profile, foods)
    if not all(by_category.values()):
        return []
    pmos = profile["track"] == "pmos"
    days, used, yesterday = [], {}, set()
    for offset, weekday in enumerate(WEEKDAYS):
        menu, grams, nutrients = best_day(rng, by_category, targets, pmos, yesterday, used)
        meals = {}
        for (meal, _), food, amount in zip(SLOTS, menu, grams):
            meals.setdefault(meal, []).append(describe_item(food, amount))
            used[food["id"]] = used.get(food["id"], 0) + 1
        yesterday = {food["id"] for (_, category), food in zip(SLOTS, menu) if category in ("breakfast", "protein")}
        days.append({
            "date": (monday + timedelta(days=offset)).isoformat(),
            "weekday": weekday,
            "meals": meals,
            "totals": rounded(nutrients),
            "within_target": abs(nutrients["kcal"] - targets["kcal"]) <= KCAL_TOLERANCE * targets["kcal"],
            "friendly_items": friendly_count(menu),
            "items": len(menu),
        })
    return days


# Exercise ------------------------------------------------------------------------------------

def weekly_minutes(profile: dict, recent_minutes: int) -> tuple[int, int]:
    """(this week's target, the goal it builds toward), in moderate-equivalent minutes."""
    activity = profile["activity"]
    if profile["track"] == "pmos":
        goal = PMOS_MINUTES_BY_ACTIVITY[activity]
    else:
        goal = max(GENERAL_MINUTES_BY_GOAL[profile["goal"]], GENERAL_MINUTES_BY_ACTIVITY.get(activity, 0))
    if activity != "mostly-seated":
        return goal, goal
    step = next((step for step in BUILD_UP_LADDER if step > recent_minutes), goal)
    return min(step, goal), goal


def split_minutes(total_minutes: int, sessions: int) -> list[int]:
    """Whole multiples of 5 that add up to the total."""
    base, extra = divmod(total_minutes // 5, sessions)
    return [5 * (base + (index < extra)) for index in range(sessions)]


def exercise_plan(rng, profile: dict, recent_sessions, monday: date) -> dict:
    recent = moderate_equivalent(recent_sessions)
    target, goal = weekly_minutes(profile, recent)
    beginner = profile["activity"] == "mostly-seated"
    strength_count = 3 if profile["track"] == "general" and profile["goal"] == "muscle-gain" else 2
    aerobic_days = [0, 2, 3, 5] if target < 180 else [0, 1, 2, 3, 5]
    activities = ["walking", "cycling"] if beginner else ["walking", "cycling", "dance", "swimming"]

    sessions = {offset: [] for offset in range(7)}
    previous = None
    for offset, minutes in zip(aerobic_days, split_minutes(target, len(aerobic_days))):
        activity = rng.choice([name for name in activities if name != previous])
        previous = activity
        intensity = "moderate"
        if profile["activity"] == "very-active" and offset == aerobic_days[-1]:
            # One harder session; a vigorous minute counts as two.
            intensity, minutes = "vigorous", -(-minutes // 10) * 5
        sessions[offset].append({"kind": "aerobic", "activity": activity, "minutes": minutes, "intensity": intensity})
    for offset in STRENGTH_DAYS[strength_count]:
        sessions[offset].append(
            {"kind": "strength", "activity": "strength", "minutes": 15 if beginner else 20, "intensity": "moderate"},
        )

    days = [
        {"date": (monday + timedelta(days=offset)).isoformat(), "weekday": weekday, "sessions": sessions[offset]}
        for offset, weekday in enumerate(WEEKDAYS)
    ]
    return {
        "target_minutes": target,
        "goal_minutes": goal,
        "aerobic_minutes": moderate_equivalent(
            [session for day in sessions.values() for session in day if session["kind"] == "aerobic"]
        ),
        "recent_minutes": recent,
        "strength_sessions": strength_count,
        "days": days,
        "safety": DOCTOR_LINE,
    }


# The plan ------------------------------------------------------------------------------------

DIET_LINES = {
    "veg": "Only vegetarian foods",
    "eggetarian": "Only vegetarian and egg foods",
    "non-veg": "Vegetarian, egg and non-vegetarian foods",
}
ACTIVITY_NAMES = {
    "mostly-seated": "mostly seated", "light": "lightly active",
    "moderate": "moderately active", "very-active": "very active",
}


def reasons(profile: dict, targets: dict, exercise: dict) -> list[str]:
    pmos = profile["track"] == "pmos"
    energy = (f"Energy target {targets['kcal']} kcal: resting energy {targets['bmr']} kcal "
              f"(Mifflin-St Jeor, from your age, height, gender and {targets['weight_kg']:g} kg) x "
              f"{ACTIVITY_FACTOR[profile['activity']]} for a {ACTIVITY_NAMES[profile['activity']]} routine")
    if pmos:
        energy += ", kept at maintenance because this app does not prescribe weight loss."
    elif targets["adjustment_percent"]:
        energy += f", then {targets['adjustment_percent']:+d}% for your goal."
    else:
        energy += "."
    listed = [energy]
    if targets["floor_applied"]:
        listed.append(f"Raised to the {MIN_KCAL} kcal minimum. This plan never goes lower.")
    if targets["underweight"]:
        listed.append("Your height and weight give a BMI under 18.5, so no calorie reduction is applied. "
                      "Please speak with a doctor.")
    avoid = sorted(listed_allergens(profile["allergies"]))
    listed.append(DIET_LINES[profile["diet"]]
                  + (f", with everything containing {', '.join(avoid)} removed." if avoid else "."))
    if pmos:
        listed.append(f"At least {PMOS_FRIENDLY_PER_DAY} of the 8 items each day are tagged friendly, "
                      f"aiming for {PMOS_FIBRE_G} g of fibre.")
    else:
        listed.append(f"Protein aim of about {targets['protein_g']} g a day "
                      f"({PROTEIN_G_PER_KG[profile['goal']]} g per kg of body weight).")
    listed.append("Each day has breakfast, lunch and dinner of grain + protein + vegetable, and one snack. "
                  f"Portions are {PORTION_MIN} to {PORTION_MAX} of a standard serving, and breakfast and "
                  "protein dishes are not repeated two days running.")
    movement = (f"Exercise: {exercise['target_minutes']} moderate-equivalent minutes this week, plus "
                f"{exercise['strength_sessions']} strength sessions on separate days.")
    if exercise["target_minutes"] < exercise["goal_minutes"]:
        movement += (f" You are building up toward {exercise['goal_minutes']} minutes, based on the "
                     f"{exercise['recent_minutes']} you logged last week.")
    listed.append(movement)
    return listed


def shortfalls(days: list[dict], targets: dict, pmos: bool) -> list[str]:
    """Say plainly where the food list could not meet an aim."""
    if not days:
        return ["The food list has nothing left in at least one food group after your diet and allergies, "
                "so no meal plan could be made."]
    found = []
    missed = sum(not day["within_target"] for day in days)
    if missed:
        found.append(f"The available foods cannot reach {targets['kcal']} kcal within 10% on {missed} of 7 days. "
                     "The closest menus are shown; do not treat them as meeting the target.")
    name, key = ("fibre", "fibre_g") if pmos else ("protein", "protein_g")
    low = sum(day["totals"][key] < targets[key] for day in days)
    if low:
        found.append(f"{low} of 7 days fall short of the {targets[key]} g {name} aim.")
    if pmos and any(day["friendly_items"] < PMOS_FRIENDLY_PER_DAY for day in days):
        found.append("There were not enough friendly foods to reach the usual share on every day.")
    return found


def build_plan(profile: dict, weight_kg: float | None, week_start: date, variant: int,
               foods: list[dict], recent_sessions=()) -> dict:
    """recent_sessions: exercise logged in the 7 days before the week starts."""
    monday = monday_of(week_start)
    plan = {"week_start": monday.isoformat(), "variant": variant, "needs_weight": False}
    if age_on(profile["date_of_birth"], monday) < ADULT_AGE:
        return {**plan, "status": "adults_only",
                "message": "These plans are worked out for adults. Please ask a doctor about food and "
                           "activity that suit your age."}
    if weight_kg is None:
        return {**plan, "status": "needs_weight", "needs_weight": True}

    targets = energy_target(profile, weight_kg, monday)
    avoid = sorted(listed_allergens(profile["allergies"]))
    # A string seed gives the same sequence in every Python process.
    seed = "|".join(str(part) for part in (monday, profile["track"], profile.get("goal"), profile["activity"]))
    menu_seed = f"{variant}|{profile['diet']}|{avoid}|{targets['kcal']}"
    meals = meal_plan(random.Random(f"meals|{seed}|{menu_seed}"), profile, targets, foods, monday)
    # Asking for other meals, or logging a new weight, leaves the week's exercise as it was.
    exercise = exercise_plan(random.Random(f"exercise|{seed}"), profile, recent_sessions, monday)
    return {
        **plan,
        "status": "ok",
        "targets": targets,
        "allergies": {"entered": profile["allergies"], "removed": avoid},
        "meals": meals,
        "exercise": exercise,
        "why": reasons(profile, targets, exercise),
        "warnings": shortfalls(meals, targets, profile["track"] == "pmos"),
    }
