"""Changing the signed-in account's name, phone and email, against a real server and database."""

import json
import unittest

from server_case import PASSWORD, ServerTestCase

NEW = {"full_name": "  Asha Rao ", "phone": "+91 98765 43211", "email": "Asha@Example.test"}
SAVED = {"full_name": "Asha Rao", "phone": "+919876543211", "email": "asha@example.test"}
WRONG = "Wrong-password-1!"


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


if __name__ == "__main__":
    unittest.main()
