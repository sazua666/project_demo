"""Sleep, weight and fatigue on daily check-ins."""

from contextlib import closing
import json
import sqlite3
import unittest

from server_case import ServerTestCase

DAY = "2026-12-09"
PATH = f"/api/check-ins/{DAY}"


class DailyMetricTests(ServerTestCase):
    def entries(self, client):
        return json.loads(self.request(client, f"/api/check-ins?end_date={DAY}")[2])["entries"]

    def test_metrics_are_saved_and_blank_ones_are_left_out(self):
        owner, _ = self.register("owner@example.test")
        entry = {"water_glasses": 2, "mood": "good", "habits": [], "sleep_hours": 6.5, "weight_kg": 62, "fatigue": 3}
        self.assertEqual(self.request(owner, PATH, "PUT", entry)[0], 200)
        self.assertEqual(self.entries(owner), [{"day": DAY, **entry}])
        cleared = {**entry, "sleep_hours": 0, "weight_kg": None, "fatigue": 0}
        self.assertEqual(self.request(owner, PATH, "PUT", cleared)[0], 200)
        [saved] = self.entries(owner)
        self.assertNotIn("weight_kg", saved)
        self.assertEqual((saved["sleep_hours"], saved["fatigue"]), (0, 0))

    def test_limits_and_types(self):
        owner, _ = self.register("owner@example.test")
        for entry in (
            {"sleep_hours": -0.5}, {"sleep_hours": 24.5}, {"weight_kg": 19.9}, {"weight_kg": 301},
            {"fatigue": -1}, {"fatigue": 6}, {"fatigue": 2.5}, {"fatigue": True}, {"weight_kg": "62"},
        ):
            with self.subTest(entry=entry):
                self.assertEqual(self.request(owner, PATH, "PUT", entry)[0], 422)
        self.assertEqual(self.entries(owner), [])
        for entry in ({"sleep_hours": 24, "weight_kg": 20, "fatigue": 5}, {"weight_kg": 300}):
            self.assertEqual(self.request(owner, PATH, "PUT", entry)[0], 200)

    def test_an_entry_saved_before_the_new_fields_still_loads(self):
        owner, _ = self.register("owner@example.test")
        old = {"habits": ["pause"], "mood": "okay", "water_glasses": 4}
        with closing(sqlite3.connect(self.database)) as db, db:
            db.execute(
                "INSERT INTO daily_checkins (user_id, day, answers) SELECT id, ?, ? FROM users", (DAY, json.dumps(old)),
            )
        self.assertEqual(self.entries(owner), [{"day": DAY, **old}])
        self.assertEqual(self.request(owner, PATH, "PUT", {**old, "fatigue": 1})[0], 200)
        self.assertEqual(self.entries(owner), [{"day": DAY, **old, "fatigue": 1}])


if __name__ == "__main__":
    unittest.main()
