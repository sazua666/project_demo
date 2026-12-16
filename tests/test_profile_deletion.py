"""Exercise account deletion against an isolated database and a real HTTP server."""

from contextlib import closing
import json
import sqlite3
import unittest

from server_case import PASSWORD, ServerTestCase


class ProfileDeletionTests(ServerTestCase):
    def test_deletion_removes_all_account_data_and_sessions_only_for_owner(self):
        owner, cookies = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test")
        checkin = {"water_glasses": 3, "mood": "good", "habits": ["movement"]}
        self.assertEqual(self.request(owner, "/api/check-ins/2026-12-09", "PUT", checkin)[0], 200)
        self.assertEqual(self.request(other, "/api/check-ins/2026-12-09", "PUT", checkin)[0], 200)
        entry = {"date": "2026-12-09", "sleep": 7, "symptoms": ["acne"]}
        for client in (owner, other):
            self.assertEqual(self.request(client, "/api/entries/2026-12-09", "PUT", entry)[0], 200)
        for client in (owner, other):
            self.assertEqual(self.request(client, "/api/meals", "POST", {
                "day": "2026-12-09", "meal_type": "lunch", "food_id": 1, "quantity_g": 100,
            })[0], 201)
            self.assertEqual(self.request(client, "/api/exercise", "POST", {
                "day": "2026-12-09", "activity": "walking", "minutes": 30, "intensity": "light",
            })[0], 201)
        pmos_other, _ = self.register("pmos-other@example.test", "pmos")
        for client in (owner, pmos_other):
            self.assertEqual(self.request(client, "/api/cycles", "POST", {
                "start_date": "2026-11-01", "end_date": "2026-11-05", "flow": "medium",
            })[0], 201)
            self.assertEqual(self.request(client, "/api/symptoms/2026-11-01", "PUT", {
                "symptoms": {"cramps": 3},
            })[0], 200)
        for client in (owner, pmos_other):
            self.assertEqual(self.request(client, "/api/chat", "POST", {"message": "How was my week?"})[0], 200)
        post = {"topic": "general", "title": "Hello circle", "body": "Glad to be here."}
        owner_post = json.loads(self.request(owner, "/api/community/posts", "POST", post)[2])["post"]["id"]
        other_post = json.loads(self.request(pmos_other, "/api/community/posts", "POST", post)[2])["post"]["id"]
        self.assertEqual(self.request(owner, f"/api/community/posts/{other_post}/replies", "POST", {"body": "Welcome!"})[0], 201)
        self.assertEqual(self.request(pmos_other, f"/api/community/posts/{owner_post}/replies", "POST", {"body": "Hi!"})[0], 201)
        self.assertEqual(self.request(owner, f"/api/community/posts/{other_post}/heart", "PUT", {})[0], 200)
        self.assertEqual(self.request(owner, "/api/community/reports", "POST", {"post_id": other_post, "reason": "other"})[0], 200)
        second, _ = self.client()
        self.assertEqual(self.request(second, "/api/auth/login", "POST", {
            "email": "owner@example.test", "password": PASSWORD, "remember": True,
        })[0], 200)
        stale_cookie = "; ".join(f"{cookie.name}={cookie.value}" for cookie in cookies)
        with closing(sqlite3.connect(self.database)) as db:
            owner_id = db.execute("SELECT id FROM users WHERE email = 'owner@example.test'").fetchone()[0]
            self.assertEqual(db.execute("SELECT COUNT(*) FROM sessions WHERE user_id = ?", (owner_id,)).fetchone()[0], 2)

        status, headers, body, _ = self.request(owner, "/api/profile", "DELETE", {})
        self.assertEqual(status, 204, body)
        self.assertEqual(body, b"")
        self.assertIn("Max-Age=0", headers["Set-Cookie"])
        self.assertFalse(list(cookies))
        with closing(sqlite3.connect(self.database)) as db:
            self.assertIsNone(db.execute("SELECT id FROM users WHERE id = ?", (owner_id,)).fetchone())
            for table in ("profiles", "sessions", "daily_checkins", "meal_logs", "exercise_logs",
                          "cycle_logs", "symptom_logs", "chat_history", "wellness_entries", "community_members",
                          "community_posts", "community_replies", "community_hearts", "community_reports"):
                self.assertEqual(db.execute(f"SELECT COUNT(*) FROM {table} WHERE user_id = ?", (owner_id,)).fetchone()[0], 0)
            # Replies others wrote under the deleted person's post go with it; their own post stays.
            self.assertEqual(db.execute("SELECT COUNT(*) FROM community_replies WHERE post_id = ?", (owner_post,)).fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM community_posts WHERE id = ?", (other_post,)).fetchone()[0], 1)
        self.assertEqual(self.request(owner, "/api/me")[0], 401)
        self.assertEqual(self.request(second, "/api/me")[0], 401)
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/me", headers={"Cookie": stale_cookie})[0], 401)
        self.assertEqual(json.loads(self.request(owner, "/api/session")[2])["authenticated"], False)
        self.assertEqual(self.request(other, "/api/me")[0], 200)
        self.assertEqual(len(json.loads(self.request(other, "/api/meals?day=2026-12-09")[2])["entries"]), 1)
        self.assertEqual(len(json.loads(self.request(other, "/api/exercise?day=2026-12-09")[2])["entries"]), 1)
        self.assertEqual(len(json.loads(self.request(other, "/api/check-ins?end_date=2026-12-09")[2])["entries"]), 1)
        self.assertEqual(len(json.loads(self.request(other, "/api/entries")[2])["entries"]), 1)
        self.assertEqual(self.request(owner, "/api/auth/login", "POST", {
            "email": "owner@example.test", "password": PASSWORD,
        })[0], 401)
        self.assertEqual(len(json.loads(self.request(pmos_other, "/api/cycles")[2])["periods"]), 1)
        self.assertEqual(len(json.loads(self.request(
            pmos_other, "/api/symptoms?start=2026-11-01&end=2026-11-01")[2])["days"]), 1)
        self.assertEqual(len(json.loads(self.request(pmos_other, "/api/chat/history")[2])["messages"]), 2)
        self.register("owner@example.test", complete=False)

    def test_deletion_requires_a_session(self):
        owner, _ = self.register("owner@example.test")
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/profile", "DELETE", {})[0], 401)
        self.assertEqual(self.request(owner, "/api/me")[0], 200)

    def test_cross_site_and_non_json_requests_cannot_delete(self):
        owner, _ = self.register("owner@example.test")
        for headers in ({"Origin": "https://another.example"}, {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.request(owner, "/api/profile", "DELETE", {}, headers)[0], 403)
        self.assertEqual(self.request(owner, "/api/profile", "DELETE")[0], 415)
        self.assertEqual(self.request(owner, "/api/me")[0], 200)

    def test_unfinished_profile_is_not_deleted(self):
        owner, _ = self.register("unfinished@example.test", complete=False)
        self.assertEqual(self.request(owner, "/api/profile", "DELETE", {})[0], 409)
        self.assertEqual(self.request(owner, "/api/me")[0], 200)

    def test_account_deletion_with_password_removes_everything_for_owner_only(self):
        # Accounts made in the app have no profile, so they cannot use DELETE /api/profile.
        owner, cookies = self.register("owner@example.test", complete=False)
        other, _ = self.register("other@example.test", complete=False)
        for client in (owner, other):
            self.assertEqual(self.request(client, "/api/entries/2026-12-09", "PUT", {"date": "2026-12-09", "sleep": 7})[0], 200)
            self.assertEqual(self.request(client, "/api/chat", "POST", {"message": "How was my week?"})[0], 200)
        with closing(sqlite3.connect(self.database)) as db:
            owner_id = db.execute("SELECT id FROM users WHERE email = 'owner@example.test'").fetchone()[0]

        status, headers, body, _ = self.request(owner, "/api/account", "DELETE", {"password": PASSWORD})
        self.assertEqual(status, 204, body)
        self.assertIn("Max-Age=0", headers["Set-Cookie"])
        self.assertFalse(list(cookies))
        with closing(sqlite3.connect(self.database)) as db:
            self.assertIsNone(db.execute("SELECT id FROM users WHERE id = ?", (owner_id,)).fetchone())
            for table in ("sessions", "wellness_entries", "chat_history"):
                self.assertEqual(db.execute(f"SELECT COUNT(*) FROM {table} WHERE user_id = ?", (owner_id,)).fetchone()[0], 0)
        self.assertEqual(json.loads(self.request(owner, "/api/session")[2])["authenticated"], False)
        self.assertEqual(self.request(owner, "/api/auth/login", "POST", {
            "email": "owner@example.test", "password": PASSWORD,
        })[0], 401)
        self.assertEqual(len(json.loads(self.request(other, "/api/entries")[2])["entries"]), 1)
        self.assertEqual(len(json.loads(self.request(other, "/api/chat/history")[2])["messages"]), 2)

    def test_account_deletion_refuses_a_wrong_or_missing_password(self):
        owner, _ = self.register("owner@example.test")
        self.assertEqual(self.request(owner, "/api/account", "DELETE", {"password": "Wrong-password-1!"})[0], 403)
        self.assertEqual(self.request(owner, "/api/account", "DELETE", {})[0], 422)
        self.assertEqual(self.request(owner, "/api/account", "DELETE", {"password": PASSWORD, "email": "x@example.test"})[0], 422)
        self.assertEqual(self.request(owner, "/api/me")[0], 200)

    def test_account_deletion_needs_a_session_the_same_origin_and_has_a_limit(self):
        owner, _ = self.register("owner@example.test")
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/account", "DELETE", {"password": PASSWORD})[0], 401)
        for headers in ({"Origin": "https://another.example"}, {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.request(owner, "/api/account", "DELETE", {"password": PASSWORD}, headers)[0], 403)
        self.assertEqual(self.request(owner, "/api/account", "DELETE")[0], 415)
        for _ in range(5):
            self.assertEqual(self.request(owner, "/api/account", "DELETE", {"password": "Wrong-password-1!"})[0], 403)
        self.assertEqual(self.request(owner, "/api/account", "DELETE", {"password": PASSWORD})[0], 429)
        self.assertEqual(self.request(owner, "/api/me")[0], 200)

    def test_checkins_persist_and_filter_by_day_and_account(self):
        owner, _ = self.register("owner@example.test")
        other, _ = self.register("other@example.test")
        entry = {"water_glasses": 4, "mood": "good", "habits": ["movement", "pause"]}
        for day in ("2026-12-02", "2026-12-03", "2026-12-09"):
            self.assertEqual(self.request(owner, f"/api/check-ins/{day}", "PUT", entry)[0], 200)
        updated = {"water_glasses": 2, "mood": None, "habits": ["nutrition"]}
        self.assertEqual(self.request(owner, "/api/check-ins/2026-12-09", "PUT", updated)[0], 200)
        entries = json.loads(self.request(owner, "/api/check-ins?end_date=2026-12-09")[2])["entries"]
        self.assertEqual([item["day"] for item in entries], ["2026-12-03", "2026-12-09"])
        self.assertEqual(entries[-1], {"day": "2026-12-09", **updated})
        self.assertEqual(json.loads(self.request(other, "/api/check-ins?end_date=2026-12-09")[2]), {"entries": []})
        second, _ = self.client()
        self.assertEqual(self.request(second, "/api/auth/login", "POST", {"email": "owner@example.test", "password": PASSWORD})[0], 200)
        self.assertEqual(json.loads(self.request(second, "/api/check-ins?end_date=2026-12-09")[2])["entries"], entries)

    def test_invalid_checkins_do_not_create_saved_data(self):
        owner, _ = self.register("owner@example.test")
        for entry in (
            {"water_glasses": -1}, {"water_glasses": 31}, {"water_glasses": 1.5},
            {"water_glasses": True}, {"water_glasses": "3"}, {"mood": "unknown"},
            {"habits": ["unknown"]}, {"extra": "value"},
        ):
            with self.subTest(entry=entry):
                self.assertEqual(self.request(owner, "/api/check-ins/2026-12-09", "PUT", entry)[0], 422)
        self.assertEqual(self.request(owner, "/api/check-ins/not-a-date", "PUT", {})[0], 422)
        self.assertEqual(self.request(owner, "/api/check-ins?end_date=2026-02-30")[0], 422)
        self.assertEqual(json.loads(self.request(owner, "/api/check-ins?end_date=2026-12-09")[2]), {"entries": []})

    def test_checkins_require_completed_profile_and_same_origin(self):
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/check-ins?end_date=2026-12-09")[0], 401)
        self.assertEqual(self.request(anonymous, "/api/check-ins/2026-12-09", "PUT", {})[0], 401)
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        self.assertEqual(self.request(unfinished, "/api/check-ins?end_date=2026-12-09")[0], 409)
        self.assertEqual(self.request(unfinished, "/api/check-ins/2026-12-09", "PUT", {})[0], 409)
        owner, _ = self.register("owner@example.test")
        self.assertEqual(self.request(owner, "/api/check-ins/2026-12-09", "PUT", {}, {"Origin": "https://another.example"})[0], 403)
        self.assertEqual(self.request(owner, "/api/check-ins/2026-12-09", "PUT")[0], 415)
        self.assertEqual(self.request(owner, "/api/check-ins?end_date=0001-01-01")[0], 200)


if __name__ == "__main__":
    unittest.main()
