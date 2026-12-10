"""The Trends data and page."""

from datetime import date
import json
import unittest

from backend.services.exercise import moderate_equivalent
from backend.services.trends import build_trends, period_days
from server_case import ServerTestCase

END = date(2026, 12, 9)
FOOD = {"kcal": 100, "carbs_g": 10, "protein_g": 10, "fat_g": 0, "fibre_g": 0}


class TrendMathsTests(unittest.TestCase):
    def test_missing_days_stay_empty_instead_of_zero(self):
        days = period_days(END, 28)
        self.assertEqual((len(days), days[0], days[-1]), (28, "2026-11-12", "2026-12-09"))
        checkins = [
            {"day": "2026-12-08", "water_glasses": 0, "mood": None, "sleep_hours": 0},
            {"day": "2026-12-09", "water_glasses": 3, "mood": "good", "weight_kg": 62.5},
        ]
        trends = build_trends(days, checkins, [{**FOOD, "day": "2026-12-09", "quantity_g": 150}], [])
        empty = {"weight_kg": None, "sleep_hours": None, "water_glasses": None, "mood": None, "kcal": None}
        self.assertEqual(trends["days"][0], {"day": "2026-11-12", **empty})
        self.assertEqual(trends["days"][-2], {"day": "2026-12-08", **empty, "sleep_hours": 0})
        self.assertEqual(trends["days"][-1], {
            "day": "2026-12-09", **empty, "weight_kg": 62.5, "water_glasses": 3, "mood": "good", "kcal": 150,
        })
        self.assertEqual([week["minutes"] for week in trends["weeks"]], [None] * 4)
        self.assertEqual((trends["meal_days"], trends["macro_split"]), (1, {"carbs": 50, "protein": 50, "fat": 0}))

    def test_moderate_equivalent_minutes_by_week(self):
        def session(day, minutes, intensity):
            return {"day": day, "minutes": minutes, "intensity": intensity}

        sessions = [
            session("2026-12-02", 40, "moderate"),  # last day of the previous block
            session("2026-12-03", 30, "moderate"), session("2026-12-09", 20, "vigorous"),
            session("2026-12-05", 60, "light"), session("2026-11-12", 45, "light"),
        ]
        self.assertEqual(moderate_equivalent(sessions), 30 + 40 + 40)
        weeks = build_trends(period_days(END, 28), [], [], sessions)["weeks"]
        self.assertEqual([week["minutes"] for week in weeks], [0, None, 40, 70])
        self.assertEqual((weeks[-1]["start"], weeks[-1]["end"]), ("2026-12-03", "2026-12-09"))

    def test_a_period_that_is_not_whole_weeks_has_a_short_first_block(self):
        weeks = build_trends(period_days(END, 10), [], [], [])["weeks"]
        self.assertEqual([(week["start"], week["end"]) for week in weeks],
                         [("2026-11-30", "2026-12-02"), ("2026-12-03", "2026-12-09")])


class TrendApiTests(ServerTestCase):
    def trends(self, client, query=f"end_date={END}"):
        status, _, body, _ = self.request(client, f"/api/trends?{query}")
        return status, json.loads(body)

    def test_returns_only_the_signed_in_users_data(self):
        owner, _ = self.register("owner@example.test")
        other, _ = self.register("other@example.test")
        self.request(owner, f"/api/check-ins/{END}", "PUT", {"sleep_hours": 6.5, "weight_kg": 61})
        self.request(owner, "/api/meals", "POST", {
            "day": str(END), "meal_type": "lunch", "food_id": 1, "quantity_g": 100,
        })
        self.request(owner, "/api/exercise", "POST", {
            "day": str(END), "activity": "dance", "minutes": 25, "intensity": "vigorous",
        })
        mine = self.trends(owner)[1]
        self.assertEqual((mine["days"][-1]["sleep_hours"], mine["days"][-1]["weight_kg"]), (6.5, 61))
        self.assertGreater(mine["days"][-1]["kcal"], 0)
        self.assertEqual(mine["weeks"][-1]["minutes"], 50)
        theirs = self.trends(other)[1]
        self.assertEqual(theirs["meal_days"], 0)
        self.assertEqual([week["minutes"] for week in theirs["weeks"]], [None] * 4)
        for key in ("weight_kg", "sleep_hours", "kcal"):
            self.assertEqual({item[key] for item in theirs["days"]}, {None}, key)

    def test_access_and_limits(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        owner, _ = self.register("owner@example.test")
        self.assertEqual(self.trends(anonymous)[0], 401)
        self.assertEqual(self.trends(unfinished)[0], 409)
        for query in ("", "end_date=2026-02-30", f"end_date={END}&days=6", f"end_date={END}&days=91"):
            self.assertEqual(self.trends(owner, query)[0], 422, query)
        self.assertEqual(len(self.trends(owner, f"end_date={END}&days=90")[1]["days"]), 90)
        for client, expected in ((anonymous, "/login.html"), (unfinished, "/track.html"), (owner, "/trends.html")):
            self.assertTrue(self.request(client, "/trends.html")[3].endswith(expected), expected)


if __name__ == "__main__":
    unittest.main()
