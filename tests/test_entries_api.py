"""The app's session status and daily check-ins (server sync), against a real server and database."""

from contextlib import closing
from datetime import date, timedelta
import json
import sqlite3
import unittest

from server_case import ServerTestCase

TODAY = date.today()
DAY = (TODAY - timedelta(days=1)).isoformat()


def entry(day=DAY, **values):
    return {"date": day, **values}


class EntriesApiTests(ServerTestCase):
    def entries(self, client):
        status, _, body, _ = self.request(client, "/api/entries")
        self.assertEqual(status, 200, body)
        return json.loads(body)["entries"]

    def put(self, client, data, day=None, status=200):
        result = self.request(client, f"/api/entries/{day or data['date']}", "PUT", data)
        self.assertEqual(result[0], status, result[2])
        return json.loads(result[2]) if result[2] else None

    def test_session_says_who_is_signed_in_and_nothing_else(self):
        anonymous, _ = self.client()
        self.assertEqual(json.loads(self.request(anonymous, "/api/session")[2]),
                         {"enabled": True, "authenticated": False, "user": None})
        owner, _ = self.register("owner@example.test", "pmos")
        session = json.loads(self.request(owner, "/api/session")[2])
        self.assertEqual(session["user"], {"full_name": "Example User", "email": "owner@example.test", "phone": "9876543210", "track": "pmos"})
        unfinished, _ = self.register("new@example.test", complete=False)
        self.assertEqual(json.loads(self.request(unfinished, "/api/session")[2])["user"]["track"], "pmos")
        self.assertEqual(self.request(owner, "/api/auth/logout", "POST", {})[0], 204)
        self.assertFalse(json.loads(self.request(owner, "/api/session")[2])["authenticated"])

    def test_save_edit_and_list_check_ins_for_one_account_only(self):
        owner, _ = self.register("owner@example.test", complete=False)
        other, _ = self.register("other@example.test")
        saved = self.put(owner, entry(sleep=7.5, stress=3, symptoms=["acne", "acne", "cramps"], notes="  calm day  "))
        self.assertEqual(saved["symptoms"], ["acne", "cramps"])
        self.assertEqual(saved["notes"], "calm day")
        self.assertIsNone(saved["water"])
        self.put(owner, entry(TODAY.isoformat(), water=1.5, periodDate=DAY, previousPeriodDate="2026-01-01"))
        self.put(owner, entry(sleep=6, stress=4))  # editing a day replaces it
        listed = self.entries(owner)
        self.assertEqual([item["date"] for item in listed], [TODAY.isoformat(), DAY])
        self.assertEqual((listed[1]["sleep"], listed[1]["stress"], listed[1]["symptoms"]), (6, 4, []))
        self.assertEqual(self.entries(other), [])

    def test_invalid_check_ins_are_refused_and_not_saved(self):
        owner, _ = self.register("owner@example.test")
        future = (TODAY + timedelta(days=3)).isoformat()
        for data in (
            entry(stress=6), entry(stress=2.5), entry(sleep=25), entry(water=-1), entry(steps=1.5),
            entry(age="28"), entry(sleepQuality="amazing"), entry(symptoms=["sneezing"]), entry(redFlags="fainting"),
            entry(notes="x" * 601), entry(exerciseType="y" * 81), entry(periodDate=future),
            entry(periodDate="2026-01-10", previousPeriodDate="2026-01-10"), entry(colour="blue"),
            entry(future), entry("1999-12-31"), {"sleep": 7},
        ):
            with self.subTest(data=str(data)[:70]):
                self.put(owner, data, day=data.get("date", DAY), status=422)
        self.put(owner, entry(sleep=7), day=TODAY.isoformat(), status=422)  # the date must match the address
        self.assertEqual(self.entries(owner), [])

    def test_import_keeps_existing_days_and_refuses_bad_files(self):
        owner, _ = self.register("owner@example.test")
        self.put(owner, entry(sleep=8))
        older = (TODAY - timedelta(days=5)).isoformat()
        status, _, body, _ = self.request(owner, "/api/entries/import", "POST", {"entries": [entry(sleep=4), entry(older, water=2)]})
        self.assertEqual(status, 200, body)
        merged = json.loads(body)["entries"]
        self.assertEqual([(item["date"], item["sleep"]) for item in merged], [(DAY, 8), (older, None)])
        for data in ({"entries": [entry(), entry()]}, {"entries": [entry(stress=9)]}, {"entries": "nope"},
                     {"entries": [entry()] * 501}, {}):
            with self.subTest(data=str(data)[:50]):
                self.assertEqual(self.request(owner, "/api/entries/import", "POST", data)[0], 422)
        self.assertEqual(len(self.entries(owner)), 2)

    def test_delete_clears_every_log_but_keeps_the_account_and_other_people(self):
        owner, _ = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test", "pmos")
        for client in (owner, other):
            self.put(client, entry(sleep=7))
            self.assertEqual(self.request(client, f"/api/check-ins/{DAY}", "PUT", {"water_glasses": 4})[0], 200)
            self.assertEqual(self.request(client, "/api/chat", "POST", {"message": "How was my week?"})[0], 200)
        self.assertEqual(self.request(owner, "/api/entries", "DELETE", {})[0], 204)
        self.assertEqual(self.entries(owner), [])
        with closing(sqlite3.connect(self.database)) as db:
            owner_id = db.execute("SELECT id FROM users WHERE email = 'owner@example.test'").fetchone()[0]
            for table in ("wellness_entries", "daily_checkins", "chat_history"):
                self.assertEqual(db.execute(f"SELECT COUNT(*) FROM {table} WHERE user_id = ?", (owner_id,)).fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM profiles WHERE user_id = ?", (owner_id,)).fetchone()[0], 1)
        self.assertEqual(self.request(owner, "/api/me")[0], 200)
        self.assertEqual(len(self.entries(other)), 1)

    def test_needs_a_session_and_the_same_origin(self):
        anonymous, _ = self.client()
        owner, _ = self.register("owner@example.test")
        self.assertEqual(self.request(anonymous, "/api/entries")[0], 401)
        self.assertEqual(self.request(anonymous, f"/api/entries/{DAY}", "PUT", entry(sleep=7))[0], 401)
        self.assertEqual(self.request(anonymous, "/api/entries", "DELETE", {})[0], 401)
        self.assertEqual(self.request(anonymous, "/api/entries/import", "POST", {"entries": []})[0], 401)
        cross = {"Origin": "https://another.example"}
        self.assertEqual(self.request(owner, f"/api/entries/{DAY}", "PUT", entry(sleep=7), cross)[0], 403)
        self.assertEqual(self.request(owner, "/api/entries", "DELETE", {}, {"Sec-Fetch-Site": "cross-site"})[0], 403)
        self.assertEqual(self.request(owner, "/api/entries", "DELETE")[0], 415)
        self.assertEqual(self.entries(owner), [])


if __name__ == "__main__":
    unittest.main()
