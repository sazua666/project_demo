"""Wrong passwords are limited per account, even when every try claims another address."""

import unittest

from server_case import PASSWORD, ServerTestCase

EMAIL = "owner@example.test"


class AccountLimitTests(ServerTestCase):
    server_options = ("--proxy-headers", "--forwarded-allow-ips", "*")  # as in render.yaml

    def login(self, number, password, email=EMAIL):
        return self.request(self.client()[0], "/api/auth/login", "POST", {"email": email, "password": password},
                            {"X-Forwarded-For": f"198.51.100.{number}"})[0]

    def test_wrong_passwords_from_many_addresses(self):
        self.register(EMAIL)
        self.register("other@example.test")
        self.assertEqual([self.login(n, "Wrong-password-1!") for n in range(30)], [401] * 30)
        self.assertEqual(self.login(31, "Wrong-password-1!"), 429)
        self.assertEqual(self.login(32, PASSWORD, EMAIL.upper()), 429)
        self.assertEqual(self.login(33, PASSWORD, "other@example.test"), 200)

    def test_right_passwords_are_not_counted(self):
        self.register(EMAIL)
        self.assertEqual([self.login(n, PASSWORD) for n in range(35)], [200] * 35)

    def test_an_unknown_email_is_limited_the_same_way(self):
        codes = [self.login(n, "Wrong-password-1!", "nobody@example.test") for n in range(31)]
        self.assertEqual(codes, [401] * 30 + [429])

    def test_confirming_a_password_counts_too(self):
        owner, _ = self.register(EMAIL)
        for n in range(30):
            self.login(n, "Wrong-password-1!")
        self.assertEqual(self.request(owner, "/api/account", "DELETE", {"password": PASSWORD})[0], 429)


if __name__ == "__main__":
    unittest.main()
