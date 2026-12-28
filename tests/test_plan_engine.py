"""The plan rules, tested against the real food CSV without a server or database."""

from datetime import date
import unittest

from backend.services.plan_engine import (
    PORTION_MAX, PORTION_MIN, build_plan, energy_target,
)
from database.load_foods import read_foods

MONDAY = date(2026, 12, 7)
FOODS = [{**food, "id": number} for number, food in enumerate(read_foods(), start=1)]
BY_NAME = {food["name"]: food for food in FOODS}


def profile(track="pmos", **changes):
    base = {
        "track": track, "date_of_birth": "1999-04-12", "height_cm": 162, "gender": "female", "diet": "veg",
        "allergies": "", "activity": "light",
    }
    if track == "general":
        base["goal"] = "maintain"
    return {**base, **changes}


def plan_for(person, weight=68, variant=0, recent=(), foods=FOODS):
    return build_plan(person, weight, MONDAY, variant, foods, recent)


def items(plan):
    return [item for day in plan["meals"] for meal in day["meals"].values() for item in meal]


class EnergyTests(unittest.TestCase):
    def test_mifflin_st_jeor_with_activity_and_goal(self):
        # 10*68 + 6.25*162 - 5*27 - 161 = 1396.5, then x 1.375
        targets = energy_target(profile(), 68, MONDAY)
        self.assertEqual((targets["bmr"], targets["tdee"], targets["kcal"]), (1396, 1920, 1920))
        male = profile("general", gender="male", height_cm=175, date_of_birth="1994-09-30",
                       activity="mostly-seated", goal="fat-loss")
        self.assertEqual(energy_target(male, 84, MONDAY)["kcal"], 1810)  # 1778.75 x 1.2 x 0.85 = 1814
        self.assertEqual(energy_target({**male, "goal": "muscle-gain"}, 84, MONDAY)["kcal"], 2350)
        offsets = [energy_target(profile(gender=gender), 68, MONDAY)["bmr"] for gender in ("male", "non-binary")]
        self.assertEqual(offsets, [1562, 1480])
        self.assertEqual(energy_target({k: v for k, v in profile().items() if k != "gender"}, 68, MONDAY)["bmr"], 1480)

    def test_pmos_is_always_maintenance(self):
        self.assertEqual(energy_target(profile(), 95, MONDAY)["adjustment_percent"], 0)

    def test_never_below_1200_kcal(self):
        small = profile("general", date_of_birth="1950-01-01", height_cm=148, activity="mostly-seated", goal="fat-loss")
        targets = energy_target(small, 42, MONDAY)
        self.assertEqual((targets["kcal"], targets["floor_applied"]), (1200, True))
        plan = plan_for(small, weight=42)
        self.assertEqual(plan["targets"]["kcal"], 1200)
        self.assertIn("1200 kcal minimum", " ".join(plan["why"]))

    def test_no_calorie_cut_when_underweight(self):
        thin = profile("general", height_cm=175, goal="fat-loss")
        targets = energy_target(thin, 52, MONDAY)
        self.assertEqual((targets["underweight"], targets["adjustment_percent"]), (True, 0))
        self.assertIn("speak with a doctor", " ".join(plan_for(thin, weight=52)["why"]))

    def test_no_plan_under_18(self):
        plan = plan_for(profile(date_of_birth="2009-01-01"))
        self.assertEqual(plan["status"], "adults_only")
        self.assertNotIn("meals", plan)
        self.assertNotIn("targets", plan)
        self.assertNotIn("exercise", plan)

    def test_no_weight_asks_for_it(self):
        plan = plan_for(profile(), weight=None)
        self.assertTrue(plan["needs_weight"])
        self.assertNotIn("meals", plan)


class MealTests(unittest.TestCase):
    def test_vegetarian_plan_has_no_egg_chicken_or_fish(self):
        for variant in range(3):
            plan = plan_for(profile(), variant=variant)
            self.assertEqual(len(plan["meals"]), 7)
            for item in items(plan):
                self.assertIn(BY_NAME[item["name"]]["diet_type"], ("vegan", "veg"), item["name"])

    def test_why_box_names_the_diet(self):
        for diet, line in (("veg", "Only vegetarian foods"), ("eggetarian", "Only vegetarian and egg foods"),
                           ("non-veg", "Vegetarian, egg and non-vegetarian foods")):
            why = plan_for(profile(diet=diet, allergies=""))["why"]
            self.assertIn(f"{line}.", why)

    def test_listed_allergies_are_removed(self):
        for text in ("Peanuts", "groundnut", "tree nuts"):
            plan = plan_for(profile(allergies=text))
            self.assertNotIn("Peanuts", {item["name"] for item in items(plan)}, text)
        plan = plan_for(profile(diet="non-veg", allergies="milk, wheat, soy, egg, fish"))
        for item in items(plan):
            self.assertFalse(set(BY_NAME[item["name"]]["allergens"]) - {"peanut"}, item["name"])

    def test_same_inputs_same_plan_and_a_variant_changes_it(self):
        self.assertEqual(plan_for(profile()), plan_for(profile()))
        self.assertEqual(plan_for(profile()), plan_for(profile(), foods=list(reversed(FOODS))))
        self.assertNotEqual(plan_for(profile())["meals"], plan_for(profile(), variant=1)["meals"])
        self.assertEqual(plan_for(profile())["exercise"], plan_for(profile(), variant=1, weight=70)["exercise"])

    def test_normal_case_is_within_10_percent_every_day(self):
        for person, weight in ((profile(), 68), (profile("general", diet="non-veg", gender="male"), 70)):
            plan = plan_for(person, weight)
            target = plan["targets"]["kcal"]
            for day in plan["meals"]:
                self.assertTrue(day["within_target"], day["totals"])
                self.assertLessEqual(abs(day["totals"]["kcal"] - target), target * 0.1)

    def test_pmos_plan_is_mostly_friendly_with_enough_fibre(self):
        for variant in range(3):
            plan = plan_for(profile(allergies="peanut"), variant=variant)
            tags = [item["pmos_tag"] for item in items(plan)]
            self.assertGreaterEqual(tags.count("friendly") / len(tags), 0.7)
            for day in plan["meals"]:
                self.assertGreaterEqual(day["friendly_items"] / day["items"], 0.7)
                self.assertGreaterEqual(day["totals"]["fibre_g"], 25)

    def test_portions_and_variety(self):
        plan = plan_for(profile())
        for item in items(plan):
            serving = BY_NAME[item["name"]]["default_serving_g"]
            self.assertGreaterEqual(item["grams"], serving * PORTION_MIN - 0.5)
            self.assertLessEqual(item["grams"], serving * PORTION_MAX + 0.5)
        mains = []
        for day in plan["meals"]:
            self.assertEqual({meal: len(found) for meal, found in day["meals"].items()},
                             {"breakfast": 1, "lunch": 3, "dinner": 3, "snack": 1})
            lunch, dinner = day["meals"]["lunch"][1]["name"], day["meals"]["dinner"][1]["name"]
            self.assertNotEqual(lunch, dinner)
            mains.append({day["meals"]["breakfast"][0]["name"], lunch, dinner})
        for yesterday, today in zip(mains, mains[1:]):
            self.assertFalse(yesterday & today, (yesterday, today))

    def test_an_unreachable_target_is_reported(self):
        large = profile("general", gender="male", diet="non-veg", height_cm=192, date_of_birth="2004-01-01",
                        activity="very-active", goal="muscle-gain")
        plan = plan_for(large, weight=105)
        self.assertGreater(plan["targets"]["kcal"], 3500)
        self.assertFalse(any(day["within_target"] for day in plan["meals"]))
        self.assertIn("cannot reach", plan["warnings"][0])

    def test_properties_hold_across_diets_allergies_and_sizes(self):
        for diet in ("veg", "eggetarian", "non-veg"):
            for allergies in ("", "milk wheat soy peanut egg fish"):
                for track, weight in (("pmos", 55), ("general", 90)):
                    with self.subTest(diet=diet, allergies=allergies, track=track):
                        plan = plan_for(profile(track, diet=diet, allergies=allergies), weight)
                        self.assertEqual(len(plan["meals"]), 7)
                        missed = [day for day in plan["meals"] if not day["within_target"]]
                        if allergies:  # a much smaller food list may fall short, but must say so
                            self.assertEqual(bool(missed), "cannot reach" in " ".join(plan["warnings"]))
                        else:
                            self.assertEqual(missed, [])


class ExerciseTests(unittest.TestCase):
    def check(self, person, recent=()):
        exercise = plan_for(person, recent=recent)["exercise"]
        self.assertGreaterEqual(exercise["aerobic_minutes"], exercise["target_minutes"])
        self.assertLessEqual(exercise["aerobic_minutes"], 300)
        strength = [index for index, day in enumerate(exercise["days"])
                    if any(session["kind"] == "strength" for session in day["sessions"])]
        self.assertEqual(len(strength), exercise["strength_sessions"])
        self.assertGreaterEqual(len(strength), 2)
        self.assertTrue(all(later - earlier > 1 for earlier, later in zip(strength, strength[1:])))
        self.assertTrue(all(session["minutes"] >= 10 for day in exercise["days"] for session in day["sessions"]))
        self.assertEqual([day["weekday"] for day in exercise["days"]][::6], ["Monday", "Sunday"])
        self.assertIn("heart or joint", exercise["safety"])
        return exercise

    def test_weekly_targets_are_met(self):
        for activity in ("light", "moderate", "very-active"):
            exercise = self.check(profile(activity=activity))
            self.assertGreaterEqual(exercise["target_minutes"], 150)
            for goal in ("fat-loss", "maintain", "eat-healthier", "muscle-gain"):
                self.check(profile("general", activity=activity, goal=goal))
        self.assertEqual(self.check(profile("general", goal="muscle-gain"))["strength_sessions"], 3)
        self.assertEqual(self.check(profile("general", goal="fat-loss"))["target_minutes"], 250)

    def test_mostly_seated_builds_up_from_what_was_logged(self):
        seated = profile(activity="mostly-seated")

        def target(minutes):
            sessions = [{"minutes": minutes, "intensity": "moderate"}] if minutes else []
            return self.check(seated, sessions)["target_minutes"]

        self.assertEqual([target(minutes) for minutes in (0, 80, 95, 130, 400)], [90, 90, 120, 150, 150])
        self.assertLess(target(0), self.check(profile())["target_minutes"])


if __name__ == "__main__":
    unittest.main()
