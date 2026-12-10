"""Period and symptom endpoints: PMOS only, per user, and never a prediction."""

from contextlib import closing
from datetime import date, timedelta
import json
import sqlite3
from typing import get_args
import unittest

from backend.database import SCHEMA
from backend.models import Symptom
from server_case import ServerTestCase


def day(days_ago: int) -> str:
    return (date.today() - timedelta(days=days_ago)).isoformat()


ROUTES = (
    ("/api/cycles", "GET", None),
    ("/api/cycles", "POST", {"start_date": day(3)}),
    ("/api/cycles/1", "DELETE", {}),
    (f"/api/symptoms/{day(1)}", "PUT", {"symptoms": {"acne": 1}}),
    (f"/api/symptoms?start={day(7)}&end={day(0)}", "GET", None),
    ("/api/cycle-insights", "GET", None),
)


class CycleApiTests(ServerTestCase):
    def json(self, client, path, method="GET", data=None, status=200):
        result = self.request(client, path, method, data)
        self.assertEqual(result[0], status, result[2])
        return json.loads(result[2]) if result[2] else None

    def count(self, table):
        with closing(sqlite3.connect(self.database)) as db:
            return db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]

    def test_only_pmos_users_get_in(self):
        general, _ = self.register("general@example.test", "general")
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        for path, method, data in ROUTES:
            with self.subTest(path=path, method=method):
                self.assertEqual(self.request(general, path, method, data)[0], 403)
                self.assertEqual(self.request(anonymous, path, method, data)[0], 401)
                self.assertEqual(self.request(unfinished, path, method, data)[0], 409)
        self.assertEqual((self.count("cycle_logs"), self.count("symptom_logs")), (0, 0))

    def test_page_is_for_pmos_users(self):
        general, _ = self.register("general@example.test", "general")
        owner, _ = self.register("owner@example.test", "pmos")
        anonymous, _ = self.client()
        self.assertTrue(self.request(general, "/cycle.html")[3].endswith("/dashboard.html"))
        self.assertTrue(self.request(owner, "/cycle.html")[3].endswith("/cycle.html"))
        self.assertTrue(self.request(anonymous, "/cycle.html")[3].endswith("/login.html"))

    def test_log_a_period_then_add_its_end(self):
        owner, _ = self.register("owner@example.test", "pmos")
        created = self.json(owner, "/api/cycles", "POST", {"start_date": day(6)}, 201)
        self.assertIsNone(created["days"])
        ended = {"start_date": day(6), "end_date": day(2), "flow": "heavy"}
        updated = self.json(owner, "/api/cycles", "POST", ended)
        self.assertEqual((updated["id"], updated["days"]), (created["id"], 5))
        self.assertEqual(self.json(owner, "/api/cycles")["periods"], [{"id": created["id"], **ended, "days": 5}])
        self.assertTrue(self.json(owner, "/api/cycle-insights")["bleeding"]["show"])
        self.assertEqual(self.request(owner, f"/api/cycles/{created['id']}", "DELETE", {})[0], 204)
        self.assertEqual(self.json(owner, "/api/cycles")["periods"], [])

    def test_bad_periods_are_refused(self):
        owner, _ = self.register("owner@example.test", "pmos")
        self.json(owner, "/api/cycles", "POST", {"start_date": day(40), "end_date": day(35)}, 201)
        for data in (
            {"start_date": day(-1)}, {"start_date": "1999-12-31"}, {"start_date": "2026-02-30"},
            {"start_date": day(5), "end_date": day(6)}, {"start_date": day(5), "end_date": day(-1)},
            {"start_date": day(200), "end_date": day(100)}, {"start_date": day(5), "flow": "very"},
            {"start_date": day(5), "note": "x"}, {"start_date": day(37)},
            {"start_date": day(45), "end_date": day(40)}, {},
        ):
            with self.subTest(data=data):
                self.assertEqual(self.request(owner, "/api/cycles", "POST", data)[0], 422)
        self.assertEqual(self.count("cycle_logs"), 1)

    def test_symptoms_replace_the_day(self):
        owner, _ = self.register("owner@example.test", "pmos")
        self.json(owner, f"/api/symptoms/{day(1)}", "PUT", {"symptoms": {"acne": 2, "cramps": 4}})
        self.json(owner, f"/api/symptoms/{day(2)}", "PUT", {"symptoms": {"bloating": 1}})
        self.json(owner, f"/api/symptoms/{day(1)}", "PUT", {"symptoms": {"cramps": 0}})
        path = f"/api/symptoms?start={day(7)}&end={day(0)}"
        self.assertEqual(self.json(owner, path)["days"], [
            {"day": day(2), "symptoms": {"bloating": 1}}, {"day": day(1), "symptoms": {"cramps": 0}},
        ])
        self.json(owner, f"/api/symptoms/{day(1)}", "PUT", {"symptoms": {}})
        self.assertEqual([entry["day"] for entry in self.json(owner, path)["days"]], [day(2)])

    def test_bad_symptoms_and_ranges_are_refused(self):
        owner, _ = self.register("owner@example.test", "pmos")
        path = f"/api/symptoms/{day(1)}"
        for data in (
            {"symptoms": {"acne": 6}}, {"symptoms": {"acne": -1}}, {"symptoms": {"acne": 1.5}},
            {"symptoms": {"acne": "2"}}, {"symptoms": {"headache": 1}}, {"symptoms": {}, "note": "x"}, {},
        ):
            with self.subTest(data=data):
                self.assertEqual(self.request(owner, path, "PUT", data)[0], 422)
        self.assertEqual(self.request(owner, f"/api/symptoms/{day(-1)}", "PUT", {"symptoms": {}})[0], 422)
        for query in (f"start={day(0)}&end={day(1)}", f"start={day(400)}&end={day(0)}", f"start={day(1)}"):
            self.assertEqual(self.request(owner, f"/api/symptoms?{query}")[0], 422, query)

    def test_writes_must_come_from_the_site(self):
        owner, _ = self.register("owner@example.test", "pmos")
        for path, method, data in ROUTES:
            if method == "GET":
                continue
            with self.subTest(path=path, method=method):
                self.assertEqual(self.request(owner, path, method, data, {"Origin": "https://another.example"})[0], 403)
                self.assertEqual(self.request(owner, path, method)[0], 415)

    def test_users_only_see_their_own_logs(self):
        owner, _ = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test", "pmos")
        created = self.json(owner, "/api/cycles", "POST", {"start_date": day(3)}, 201)
        self.json(owner, f"/api/symptoms/{day(1)}", "PUT", {"symptoms": {"acne": 2}})
        self.assertEqual(self.json(other, "/api/cycles")["periods"], [])
        self.assertEqual(self.json(other, f"/api/symptoms?start={day(7)}&end={day(0)}")["days"], [])
        self.assertEqual(self.json(other, "/api/cycle-insights")["period_count"], 0)
        self.assertEqual(self.request(other, f"/api/cycles/{created['id']}", "DELETE", {})[0], 404)
        # The same dates in another account neither clash with nor replace the owner's.
        self.json(other, "/api/cycles", "POST", {"start_date": day(3), "flow": "light"}, 201)
        self.json(other, f"/api/symptoms/{day(1)}", "PUT", {"symptoms": {}})
        self.assertIsNone(self.json(owner, "/api/cycles")["periods"][0]["flow"])
        self.assertEqual(len(self.json(owner, f"/api/symptoms?start={day(7)}&end={day(0)}")["days"]), 1)

    def test_insights_have_no_prediction(self):
        owner, _ = self.register("owner@example.test", "pmos")
        for days_ago in (190, 150, 120, 60, 10):
            self.json(owner, "/api/cycles", "POST", {"start_date": day(days_ago)}, 201)
        result = self.json(owner, "/api/cycle-insights")
        self.assertEqual(result["stats"]["count"], 4)
        self.assertEqual([flag["code"] for flag in result["flags"]], ["cycle_range"])
        for word in ("predict", "next", "expected", "ovulat", "fertil"):
            self.assertNotIn(word, json.dumps(result).lower())


class SchemaTests(unittest.TestCase):
    def test_database_accepts_the_same_symptoms_as_the_forms(self):
        with closing(sqlite3.connect(":memory:")) as db:
            db.executescript(SCHEMA)
            db.execute("INSERT INTO users (id, full_name, email, phone, password_hash) VALUES (1, 'A', 'a', '1', 'x')")
            for symptom in get_args(Symptom):
                db.execute("INSERT INTO symptom_logs VALUES (1, '2026-01-01', ?, 5)", (symptom,))
            for symptom, severity in (("headache", 1), ("acne", 6)):
                with self.assertRaises(sqlite3.IntegrityError):
                    db.execute("INSERT INTO symptom_logs VALUES (1, '2026-01-02', ?, ?)", (symptom, severity))


if __name__ == "__main__":
    unittest.main()
