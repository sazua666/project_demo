"""The demo account's generated data and POST /api/demo/reset."""

from contextlib import closing
from datetime import date, timedelta
import json
import sqlite3
from statistics import mean
import unittest

from backend.models import ExerciseEntry, MealEntry, PeriodEntry, SymptomDay
from backend.services.demo_data import EMAIL, FLOW, PERIOD_STARTS, PLATES, build, periods, profile
from server_case import ServerTestCase

FOODS = {category: [{"id": 1, "default_serving_g": 150}, {"id": 2, "default_serving_g": 60}]
         for plate in PLATES.values() for category in plate}


class DemoDataTests(unittest.TestCase):
    def setUp(self):
        self.today = date.today()
        self.days = build(self.today, FOODS)
        self.entries = [item["entry"] for item in self.days]

    def ago(self, days):
        return self.entries[-1 - days]

    def test_every_day_is_logged_whatever_today_is(self):
        for today in (self.today, self.today + timedelta(days=1), date(2025, 3, 1), date(2024, 2, 29), date(2026, 1, 1)):
            days = [item["day"] for item in build(today, FOODS)]
            self.assertEqual(days, [(today - timedelta(days=ago)).isoformat() for ago in range(104, -1, -1)])

    def test_the_seed_is_fixed(self):
        self.assertEqual(build(self.today, FOODS), self.days)

    def test_pinned_values(self):
        today, yesterday, last_week = self.ago(0), self.ago(1), self.ago(7)
        self.assertEqual((round(today["sleep"] * 60), today["water"], today["exerciseMinutes"], today["stress"]), (440, 1.5, 32, 2))
        self.assertEqual(self.days[-1]["checkin"]["water_glasses"], 6)
        self.assertEqual(yesterday["water"], 1.75)
        self.assertEqual((last_week["sleep"], last_week["exerciseMinutes"]), (7.25, 24))

    def test_periods_and_flow(self):
        starts = [self.today - timedelta(days=ago) for ago in PERIOD_STARTS]
        self.assertEqual([(second - first).days for first, second in zip(starts, starts[1:])], [29, 31, 29])
        self.assertEqual([period["start"] for period in periods(self.today)], starts)
        bleeding = {(start + timedelta(days=offset)).isoformat(): flow for start in starts for offset, flow in enumerate(FLOW)}
        self.assertEqual({entry["date"]: entry["flow"] for entry in self.entries if entry["flow"]}, bleeding)
        self.assertEqual(self.ago(0)["periodDate"], starts[-1].isoformat())
        self.assertEqual(self.ago(0)["previousPeriodDate"], starts[-2].isoformat())
        self.assertEqual(profile(self.today).last_period, starts[-1])

    def test_days_around_periods_are_a_little_harder(self):
        near = [entry for entry in self.entries if any(-2 <= start - (self.today - date.fromisoformat(entry["date"])).days < 3
                                                       for start in PERIOD_STARTS)]
        rest = [entry for entry in self.entries if entry not in near]
        self.assertLess(mean(entry["sleep"] for entry in near), mean(entry["sleep"] for entry in rest))
        self.assertGreater(mean(entry["stress"] for entry in near), mean(entry["stress"] for entry in rest))
        self.assertGreater(mean("cramps" in entry["symptoms"] for entry in near), 0.4)
        self.assertLess(mean("cramps" in entry["symptoms"] for entry in rest), 0.1)

    def test_values_are_valid_agree_with_each_other_and_raise_no_warning(self):
        self.assertEqual({entry["stress"] for entry in self.entries}, {1, 2, 3, 4, 5})
        self.assertTrue(5 <= sum(bool(entry["notes"]) for entry in self.entries) <= 25)
        for item in self.days:
            entry, checkin = item["entry"], item["checkin"]
            self.assertEqual((entry["sleep"], entry["water"], entry["weight"]),
                             (checkin["sleep_hours"], checkin["water_glasses"] * 0.25, checkin["weight_kg"]))
            self.assertEqual((entry["redFlags"], entry["pregnancy"]), ([], "no"))
            self.assertFalse({"spotting", "painful-periods"} & set(entry["symptoms"]))
            SymptomDay(symptoms=item["symptoms"])
            for meal_type, food_id, grams in item["meals"]:
                MealEntry(day=item["day"], meal_type=meal_type, food_id=food_id, quantity_g=grams)
            if item["exercise"]:
                activity, minutes, intensity = item["exercise"]
                ExerciseEntry(day=item["day"], activity=activity, minutes=minutes, intensity=intensity)
            self.assertEqual(entry["exerciseMinutes"], item["exercise"][1] if item["exercise"] else 0)
        for period in periods(self.today):
            PeriodEntry(start_date=period["start"], end_date=period["end"], flow=period["flow"])


class DemoResetTests(ServerTestCase):
    def reset(self, client, day=None, status=200, **options):
        result = self.request(client, "/api/demo/reset", "POST", {"today": day or date.today().isoformat(), **options})
        self.assertEqual(result[0], status, result[2])
        return json.loads(result[2])

    def rows(self, sql, *values):
        with closing(sqlite3.connect(self.database)) as db:
            return db.execute(sql, values).fetchall()

    def test_reset_rewrites_only_the_demo_account(self):
        today = date.today().isoformat()
        other, _ = self.register("other@example.test", "pmos")
        self.assertEqual(self.request(other, f"/api/entries/{today}", "PUT", {"date": today, "sleep": 5})[0], 200)
        self.reset(other, status=403)

        demo, _ = self.register(EMAIL, "pmos")
        self.assertTrue(json.loads(self.request(demo, "/api/session")[2])["demo"])
        entries = self.reset(demo)["entries"]
        self.assertEqual((len(entries), entries[0]["date"]), (105, today))
        self.assertEqual(self.request(demo, f"/api/entries/{today}", "PUT", {"date": today, "sleep": 4})[0], 200)
        self.assertEqual(self.reset(demo)["entries"], entries)

        # Opening the dashboard keeps today's changes, even cleared logs, and refreshes only data written on another day.
        self.assertEqual(self.request(demo, "/api/entries", "DELETE", {})[0], 204)
        self.assertEqual(self.reset(demo, only_if_old=True)["entries"], [])
        # So does an edited profile, whichever answer changed.
        answers = {**json.loads(self.request(demo, "/api/me")[2])["profile"], "last_period": today, "diet": "eggetarian"}
        self.assertEqual(self.request(demo, "/api/profile", "PUT", answers)[0], 200)
        self.assertEqual(self.reset(demo, only_if_old=True)["entries"], [])
        self.assertEqual(json.loads(self.request(demo, "/api/me")[2])["profile"], answers)
        yesterday = (date.today() - timedelta(days=1)).isoformat()
        self.assertEqual(self.reset(demo, yesterday, only_if_old=True)["entries"][0]["date"], yesterday)
        self.assertEqual(self.reset(demo, only_if_old=True)["entries"], entries)

        own = "SELECT COUNT(*) FROM {} WHERE user_id = (SELECT id FROM users WHERE email = ?)"
        for table, count in (("cycle_logs", 4), ("daily_checkins", 105), ("symptom_logs", 630), ("wellness_entries", 105)):
            self.assertEqual(self.rows(own.format(table), EMAIL), [(count,)], table)
        self.assertEqual(self.rows(own.format("wellness_entries"), "other@example.test"), [(1,)])
        self.assertEqual(self.rows(own.format("meal_logs"), "other@example.test"), [(0,)])

    def test_the_date_may_be_one_day_off_for_time_zones(self):
        demo, _ = self.register(EMAIL, "pmos")
        for offset, status in ((-2, 422), (-1, 200), (1, 200), (2, 422)):
            self.reset(demo, (date.today() + timedelta(days=offset)).isoformat(), status)

    def test_signed_out_visitors_and_other_sites_are_refused(self):
        visitor, _ = self.client()
        self.reset(visitor, status=401)
        self.assertNotIn("demo", json.loads(self.request(visitor, "/api/session")[2]))


if __name__ == "__main__":
    unittest.main()
