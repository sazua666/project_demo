"""Changing the signed-in account's name, phone and email, against a real server and database."""

import json
import unittest

from server_case import PASSWORD, ServerTestCase

from backend.services.demo_data import EMAIL as DEMO_EMAIL

NEW = {"full_name": "  Asha Rao ", "phone": "+91 98765 43211", "email": "Asha@Example.test"}
SAVED = {"full_name": "Asha Rao", "phone": "+919876543211", "email": "asha@example.test"}
WRONG = "Wrong-password-1!"
CHANGED = "Changed-password-9!"
ABOUT = {"date_of_birth": "1995-06-15", "height_cm": 165.5, "gender": "female", "diet": "veg", "allergies": "Peanuts",
         "food_preferences": ["pulses"], "activity": "moderate"}
PMOS = {**ABOUT, "track": "pmos", "diagnosis": "suspected", "cycle_pattern": "irregular", "last_period": "2026-01-10",
        "symptoms": ["fatigue", "acne"]}
GENERAL = {**ABOUT, "track": "general", "goal": "maintain"}


class AccountUpdateTests(ServerTestCase):
    def session_user(self, client):
        return json.loads(self.request(client, "/api/session")[2])["user"]

    def test_owner_changes_name_phone_and_email_with_the_password(self):
        owner, _ = self.register("owner@example.test", complete=False)
        other, _ = self.register("other@example.test", complete=False)
        status, _, body, _ = self.request(owner, "/api/account", "PUT", {**NEW, "password": PASSWORD})
        self.assertEqual(status, 200, body)
        self.assertEqual(json.loads(body), SAVED)
        self.assertEqual(self.session_user(owner), {**SAVED, "track": "pmos"})
        self.assertEqual(self.session_user(other)["email"], "other@example.test")
        fresh, _ = self.client()
        login = {"email": "owner@example.test", "password": PASSWORD}
        self.assertEqual(self.request(fresh, "/api/auth/login", "POST", login)[0], 401)
        self.assertEqual(self.request(fresh, "/api/auth/login", "POST", {**login, "email": SAVED["email"]})[0], 200)

    def test_refusals_leave_the_account_unchanged(self):
        owner, _ = self.register("owner@example.test", complete=False)
        self.register("taken@example.test", complete=False)
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/account", "PUT", {**NEW, "password": PASSWORD})[0], 401)
        for headers in ({"Origin": "https://another.example"}, {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.request(owner, "/api/account", "PUT", {**NEW, "password": PASSWORD}, headers)[0], 403)
        self.assertEqual(self.request(owner, "/api/account", "PUT")[0], 415)
        for data, status in (
            ({**NEW, "password": WRONG}, 403),
            ({**NEW, "email": "taken@example.test", "password": PASSWORD}, 409),
            (NEW, 422),
            ({**NEW, "phone": "12", "password": PASSWORD}, 422),
            ({**NEW, "password": PASSWORD, "track": "general"}, 422),
        ):
            with self.subTest(data=data):
                self.assertEqual(self.request(owner, "/api/account", "PUT", data)[0], status)
        self.assertEqual(self.session_user(owner)["email"], "owner@example.test")
        # The wrong password and the taken email counted; ten tries in all, then a wait.
        for _ in range(8):
            self.assertEqual(self.request(owner, "/api/account", "PUT", {**NEW, "password": WRONG})[0], 403)
        self.assertEqual(self.request(owner, "/api/account", "PUT", {**NEW, "password": PASSWORD})[0], 429)
        self.assertEqual(self.session_user(owner)["full_name"], "Example User")


    def test_demo_account_keeps_its_email_but_can_change_its_name(self):
        demo, _ = self.register(DEMO_EMAIL, complete=False)
        self.assertEqual(self.request(demo, "/api/account", "PUT", {**NEW, "password": PASSWORD})[0], 403)
        self.assertEqual(self.session_user(demo)["email"], DEMO_EMAIL)
        same = {**NEW, "email": DEMO_EMAIL.upper(), "password": PASSWORD}
        self.assertEqual(self.request(demo, "/api/account", "PUT", same)[0], 200)
        self.assertEqual(self.session_user(demo)["full_name"], "Asha Rao")
        change = {"password": PASSWORD, "new_password": CHANGED}
        self.assertEqual(self.request(demo, "/api/account/password", "PUT", change)[0], 403)


class ProfileEditTests(ServerTestCase):
    def saved(self, client):
        return json.loads(self.request(client, "/api/me")[2])

    def test_new_account_saves_its_answers_in_one_step_and_edits_them(self):
        owner, _ = self.register("owner@example.test", complete=False)
        other, _ = self.register("other@example.test")
        before = self.saved(other)
        self.assertIsNone(self.saved(owner)["profile"])
        self.assertEqual(self.saved(owner)["allergens"], [])
        self.assertEqual(self.request(owner, "/api/profile", "PUT", PMOS)[0], 200)
        self.assertEqual((self.saved(owner)["track"], self.saved(owner)["profile"]), ("pmos", PMOS))
        self.assertEqual(self.saved(owner)["allergens"], ["peanut"])
        edited = {**PMOS, "diet": "non-veg", "food_preferences": ["meat"], "height_cm": 170, "last_period": None, "symptoms": []}
        self.assertEqual(self.request(owner, "/api/profile", "PUT", edited)[0], 200)
        self.assertEqual(self.saved(owner)["profile"], edited)
        self.assertEqual(self.saved(other), before)

    def test_changing_track_replaces_the_track_answers_and_keeps_logs(self):
        owner, _ = self.register("owner@example.test", "pmos")
        self.assertEqual(self.request(owner, "/api/entries/2026-12-09", "PUT", {"date": "2026-12-09", "sleep": 7})[0], 200)
        self.assertEqual(self.request(owner, "/api/profile", "PUT", GENERAL)[0], 200)
        self.assertEqual((self.saved(owner)["track"], self.saved(owner)["profile"]), ("general", GENERAL))
        self.assertEqual(json.loads(self.request(owner, "/api/session")[2])["user"]["track"], "general")
        self.assertEqual(len(json.loads(self.request(owner, "/api/entries")[2])["entries"]), 1)

    def test_refused_edits_leave_the_profile_unchanged(self):
        owner, _ = self.register("owner@example.test", "pmos")
        before = self.saved(owner)
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/profile", "PUT", PMOS)[0], 401)
        self.assertEqual(self.request(owner, "/api/profile", "PUT", PMOS, {"Origin": "https://another.example"})[0], 403)
        for change in ({"height_cm": 20}, {"food_preferences": ["meat"]}, {"gender": "male"}, {"goal": "maintain"},
                       {"last_period": "1990-01-01"}, {"track": "general"}, {"track": "other"}, {"user_id": 1}):
            with self.subTest(change=change):
                self.assertEqual(self.request(owner, "/api/profile", "PUT", {**PMOS, **change})[0], 422)
        self.assertEqual(self.saved(owner), before)


class PasswordChangeTests(ServerTestCase):
    PATH = "/api/account/password"

    def sign_in(self, email, password):
        client, _ = self.client()
        return client, self.request(client, "/api/auth/login", "POST", {"email": email, "password": password})[0]

    def test_new_password_works_and_other_sessions_are_signed_out(self):
        owner, _ = self.register("owner@example.test")
        bystander, _ = self.register("other@example.test")
        second, status = self.sign_in("owner@example.test", PASSWORD)
        self.assertEqual(status, 200)
        result = self.request(owner, self.PATH, "PUT", {"password": PASSWORD, "new_password": CHANGED})
        self.assertEqual(result[0], 204, result[2])
        self.assertEqual(self.request(owner, "/api/me")[0], 200)
        self.assertEqual(self.request(second, "/api/me")[0], 401)
        self.assertEqual(self.request(bystander, "/api/me")[0], 200)
        self.assertEqual(self.sign_in("owner@example.test", PASSWORD)[1], 401)
        self.assertEqual(self.sign_in("owner@example.test", CHANGED)[1], 200)
        self.assertEqual(self.sign_in("other@example.test", PASSWORD)[1], 200)

    def test_refusals_keep_the_old_password(self):
        owner, _ = self.register("owner@example.test")
        demo, _ = self.register(DEMO_EMAIL)
        anonymous, _ = self.client()
        change = {"password": PASSWORD, "new_password": CHANGED}
        self.assertEqual(self.request(anonymous, self.PATH, "PUT", change)[0], 401)
        self.assertEqual(self.request(demo, self.PATH, "PUT", change)[0], 403)
        self.assertEqual(self.request(owner, self.PATH, "PUT", change, {"Sec-Fetch-Site": "cross-site"})[0], 403)
        self.assertEqual(self.request(owner, self.PATH, "PUT")[0], 415)
        for data in ({"password": PASSWORD}, {**change, "new_password": "weak"}, {**change, "new_password": PASSWORD}, {**change, "email": "x@y.test"}):
            with self.subTest(data=data):
                self.assertEqual(self.request(owner, self.PATH, "PUT", data)[0], 422)
        for _ in range(5):
            self.assertEqual(self.request(owner, self.PATH, "PUT", {**change, "password": WRONG})[0], 403)
        self.assertEqual(self.request(owner, self.PATH, "PUT", change)[0], 429)
        self.assertEqual(self.sign_in("owner@example.test", PASSWORD)[1], 200)


if __name__ == "__main__":
    unittest.main()
