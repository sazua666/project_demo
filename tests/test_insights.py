"""Insight rules on fixed, made-up data."""

from datetime import date, timedelta
import json
import unittest

from backend.services.insights import CAVEAT, build_insights
from server_case import ServerTestCase

TODAY = date(2026, 12, 10)
PROFILE = {"track": "pmos", "date_of_birth": "1995-06-15", "height_cm": 165, "gender": "female",
           "activity": "light"}
GENERAL = {**PROFILE, "track": "general", "goal": "maintain"}


def day(days_ago: int) -> str:
    return (TODAY - timedelta(days=days_ago)).isoformat()


def checkins(count: int, **values) -> list[dict]:
    return [{"day": day(index), **values} for index in range(count)]


def nights(short: int, other: int) -> list[dict]:
    """Short nights with high fatigue and low mood, then longer nights with the opposite."""
    entries = [{"sleep_hours": 5.0, "fatigue": 4, "mood": "low"} for _ in range(short)]
    entries += [{"sleep_hours": 8.0, "fatigue": 1, "mood": "good"} for _ in range(other)]
    return [{"day": day(index), **entry} for index, entry in enumerate(entries)]


def meal(days_ago: int, protein: float = 10, fibre: float = 5, grams: float = 200) -> dict:
    return {"day": day(days_ago), "quantity_g": grams, "kcal": 100, "carbs_g": 10, "protein_g": protein,
            "fat_g": 2, "fibre_g": fibre}


def run(profile=PROFILE, weight=60, logs=(), meals=(), exercise=()) -> dict:
    result = build_insights(profile, weight, TODAY, list(logs), list(meals), list(exercise))
    result["by_id"] = {item["id"]: item for item in result["insights"]}
    return result


class InsightRuleTests(unittest.TestCase):
    def test_nothing_under_14_logged_days(self):
        few = run(logs=nights(6, 7), meals=[meal(0)], exercise=[{"day": day(1), "minutes": 30, "intensity": "moderate"}])
        self.assertEqual((few["logged_days"], few["ready"], few["insights"]), (13, False, []))
        enough = run(logs=nights(7, 7))
        self.assertEqual((enough["logged_days"], enough["ready"]), (14, True))
        self.assertTrue(enough["insights"])

    def test_a_logged_day_can_be_any_kind_of_log_and_old_days_do_not_count(self):
        mixed = run(logs=checkins(5), meals=[meal(index) for index in range(5, 10)],
                    exercise=[{"day": day(index), "minutes": 20, "intensity": "light"} for index in range(10, 14)])
        self.assertEqual(mixed["logged_days"], 14)
        old = run(logs=[{"day": day(index)} for index in range(28, 50)])
        self.assertEqual((old["logged_days"], old["ready"]), (0, False))

    def test_short_sleep_comparison(self):
        result = run(logs=nights(5, 12))
        self.assertIn("averaged 4.0 out of 5", result["by_id"]["sleep_fatigue"]["text"])
        self.assertIn("and 1.0 on days", result["by_id"]["sleep_fatigue"]["text"])
        self.assertIn("on 0 of 5 days", result["by_id"]["sleep_mood"]["text"])
        self.assertIn("on 12 of 12 days", result["by_id"]["sleep_mood"]["text"])
        self.assertEqual(result["by_id"]["sleep_fatigue"]["sample"], "5 days under 6 hours, 12 days with more")

    def test_each_sleep_group_needs_four_days(self):
        for short, other, shown in ((3, 12, False), (4, 12, True), (12, 3, False), (12, 4, True)):
            with self.subTest(short=short, other=other):
                self.assertEqual("sleep_fatigue" in run(logs=nights(short, other))["by_id"], shown)

    def test_six_hours_is_not_a_short_night(self):
        logs = [{"day": day(index), "sleep_hours": 5.9 if index < 4 else 6.0, "fatigue": 2} for index in range(14)]
        self.assertEqual(run(logs=logs)["by_id"]["sleep_fatigue"]["sample"], "4 days under 6 hours, 10 days with more")

    def test_water_ignores_days_without_a_count(self):
        logs = checkins(6, water_glasses=6) + [{"day": day(index), "water_glasses": 0} for index in range(6, 14)]
        water = run(logs=logs)["by_id"]["water"]
        self.assertIn("averaged 6.0 glasses", water["text"])
        self.assertIn("common target", water["text"])
        self.assertEqual(water["sample"], "6 days with water logged")
        self.assertNotIn("water", run(logs=checkins(14, water_glasses=0))["by_id"])

    def test_exercise_is_a_weekly_average_since_the_first_log(self):
        sessions = [{"day": day(1), "minutes": 100, "intensity": "moderate"},
                    {"day": day(2), "minutes": 50, "intensity": "vigorous"},
                    {"day": day(3), "minutes": 60, "intensity": "light"}]
        found = run(logs=checkins(14), exercise=sessions)["by_id"]["exercise"]
        self.assertIn("averaged 100 moderate-equivalent minutes", found["text"])  # 200 over 14 days
        self.assertEqual(found["sample"], "3 sessions over 14 days")
        self.assertNotIn("exercise", run(logs=checkins(14))["by_id"])

    def test_protein_and_fibre_against_plan_targets(self):
        meals = [meal(index, protein=15, fibre=6) for index in range(5) for _ in range(2)]
        result = run(logs=checkins(14), meals=meals)["by_id"]
        # 200 g of each food twice a day: 60 g protein and 24 g fibre.
        self.assertIn("averaged 60 g", result["protein"]["text"])
        self.assertIn("about 50 g", result["protein"]["text"])  # 0.83 g per kg of 60 kg
        self.assertIn("averaged 24 g", result["fibre"]["text"])
        self.assertEqual(result["fibre"]["sample"], "5 days with meals logged")
        self.assertNotIn("fibre", run(GENERAL, logs=checkins(14), meals=meals)["by_id"])
        no_weight = run(weight=None, logs=checkins(14), meals=meals)["by_id"]
        self.assertEqual(set(no_weight) & {"protein", "fibre"}, {"fibre"})
        three_days = run(logs=checkins(14), meals=[meal(index) for index in range(3)])["by_id"]
        self.assertFalse(set(three_days) & {"protein", "fibre"})

    def test_adult_targets_are_not_applied_to_children(self):
        child = {**PROFILE, "date_of_birth": "2012-01-01"}
        result = run(child, logs=nights(6, 8), meals=[meal(index) for index in range(6)],
                     exercise=[{"day": day(1), "minutes": 30, "intensity": "moderate"}])
        self.assertEqual(set(result["by_id"]), {"sleep_fatigue", "sleep_mood"})

    def test_every_insight_has_a_sample_and_a_caveat_and_is_plain_json(self):
        result = run(logs=checkins(14, sleep_hours=7.0, water_glasses=5, fatigue=2, mood="good") + nights(0, 0),
                     meals=[meal(index) for index in range(6)],
                     exercise=[{"day": day(1), "minutes": 30, "intensity": "moderate"}])
        self.assertTrue(result["insights"])
        for item in result["insights"]:
            self.assertTrue(item["sample"])
            self.assertEqual(item["caveat"], CAVEAT)
        json.dumps(result)

    def test_missing_values_do_not_break_it(self):
        self.assertEqual(run(logs=checkins(14))["insights"], [])


class InsightApiTests(ServerTestCase):
    def test_own_logs_only_and_hidden_until_14_days(self):
        owner, _ = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test", "pmos")
        for index in range(14):
            entry = {"water_glasses": 4, "sleep_hours": 7.0, "weight_kg": 60.0}
            path = f"/api/check-ins/{(date.today() - timedelta(days=index)).isoformat()}"
            self.assertEqual(self.request(owner, path, "PUT", entry)[0], 200)
        result = json.loads(self.request(owner, "/api/insights")[2])
        self.assertTrue(result["ready"])
        self.assertEqual([item["id"] for item in result["insights"]], ["water"])
        theirs = json.loads(self.request(other, "/api/insights")[2])
        self.assertEqual((theirs["logged_days"], theirs["insights"]), (0, []))
        earlier = (date.today() - timedelta(days=1)).isoformat()
        self.assertFalse(json.loads(self.request(owner, f"/api/insights?end_date={earlier}")[2])["ready"])

    def test_needs_a_signed_in_user_with_a_profile(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        self.assertEqual(self.request(anonymous, "/api/insights")[0], 401)
        self.assertEqual(self.request(unfinished, "/api/insights")[0], 409)
        owner, _ = self.register("owner@example.test")
        self.assertEqual(self.request(owner, "/api/insights?end_date=nonsense")[0], 422)


if __name__ == "__main__":
    unittest.main()
