"""The PostgreSQL side of the database layer.

The API tests run only when TEST_DATABASE_URL points to a PostgreSQL database. They work in a
temporary schema, so nothing else in that database is read or changed.
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
import json
import os
import unittest
from urllib.parse import quote
from uuid import uuid4

import psycopg

from backend import postgres
from backend.database import SCHEMA
from backend.services.demo_data import EMAIL
from server_case import PASSWORD, ServerTestCase

TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL", "")


class TranslateTests(unittest.TestCase):
    def test_placeholders(self):
        for sqlite, expected in (
            ("SELECT ? , ?", "SELECT %s , %s"),
            ("WHERE a = :name AND b < :before", "WHERE a = %(name)s AND b < %(before)s"),
            ("SELECT '?:x', 'it''s ?', ?", "SELECT '?:x', 'it''s ?', %s"),
            ("WHERE name LIKE '5%' AND 7 % 2 = ?", "WHERE name LIKE '5%%' AND 7 %% 2 = %s"),
            ("SELECT day::date, ?", "SELECT day::date, %s"),
            ("instr(lower(name), ?)", "strpos(lower(name), %s)"),
        ):
            with self.subTest(sqlite=sqlite):
                self.assertEqual(postgres.translate(sqlite), expected)

    def test_schema_has_no_sqlite_only_parts_left(self):
        converted = postgres.schema(SCHEMA)
        for part in ("INTEGER", "REAL", "CURRENT_TIMESTAMP", " IS date(", "json_valid", "json_extract"):
            self.assertNotIn(part, converted)
        self.assertEqual(converted.count("CREATE TABLE"), SCHEMA.count("CREATE TABLE"))

    def test_outside_databases_must_be_encrypted(self):
        for url in ("postgresql://u:p@localhost/d", "postgresql://u:p@127.0.0.1:5432/d", "postgresql://u:p@dpg-abc-a/d",
                    "postgresql://u:p@db.example.com/d?sslmode=verify-full"):
            self.assertEqual(postgres.secured(url), url)
        self.assertIn("sslmode=require", postgres.secured("postgresql://u:p@db.example.com/d"))
        self.assertIn("sslmode=require", postgres.secured("postgresql://u:p@[2001:db8::1]/d"))
        for mode in ("disable", "allow", "prefer"):
            with self.assertRaises(ValueError) as caught:
                postgres.secured(f"postgresql://u:secret@db.example.com/d?sslmode={mode}")
            self.assertNotIn("secret", str(caught.exception))

    def test_row_reads_by_name_and_position(self):
        row = postgres.Row(("id", "name"), (3, "Guava"))
        self.assertEqual((row["name"], row[0], dict(row), tuple(row)), ("Guava", 3, {"id": 3, "name": "Guava"}, (3, "Guava")))
        with self.assertRaises(IndexError):
            row["missing"]


@unittest.skipUnless(TEST_DATABASE_URL, "TEST_DATABASE_URL is not set")
class PostgresApiTests(ServerTestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = f"pmos_test_{uuid4().hex}"
        with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as db:
            db.execute(f"CREATE SCHEMA {cls.schema}")
        joiner = "&" if "?" in TEST_DATABASE_URL else "?"
        cls.url = f"{TEST_DATABASE_URL}{joiner}options={quote(f'-csearch_path={cls.schema}')}"
        cls.server_env = {"DATABASE_URL": cls.url}
        try:
            super().setUpClass()
        except BaseException:
            cls.drop_schema()
            raise

    @classmethod
    def drop_schema(cls):
        with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as db:
            db.execute(f"DROP SCHEMA IF EXISTS {cls.schema} CASCADE")

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        cls.drop_schema()

    def setUp(self):
        with psycopg.connect(self.url) as db:
            db.execute("DELETE FROM users")
            db.execute("DELETE FROM auth_limits")

    def count(self, table):
        with psycopg.connect(self.url) as db:
            return db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]

    def json(self, client, path, method="GET", data=None, status=200):
        result = self.request(client, path, method, data)
        self.assertEqual(result[0], status, result[2])
        return json.loads(result[2]) if result[2] else None

    def test_the_server_uses_postgres_and_not_a_file(self):
        self.assertFalse(self.database.exists())
        self.assertEqual(self.count("foods"), 36)

    def test_accounts(self):
        owner, _ = self.register("owner@example.test")
        self.register("other@example.test")
        again = {"full_name": "Example User", "email": "owner@example.test", "phone": "9876543210", "password": PASSWORD, "consent": True}
        self.json(self.client()[0], "/api/auth/register", "POST", again, 409)
        details = {"full_name": "New Name", "phone": "9876543210", "password": PASSWORD}
        self.json(owner, "/api/account", "PUT", {**details, "email": "other@example.test"}, 409)
        self.json(owner, "/api/account", "PUT", {**details, "email": "new@example.test"})
        self.assertEqual(self.json(owner, "/api/me")["full_name"], "New Name")
        self.json(self.client()[0], "/api/auth/login", "POST", {"email": "new@example.test", "password": PASSWORD})

    def test_sign_in_attempts_are_limited(self):
        client, _ = self.client()
        attempt = {"email": "nobody@example.test", "password": PASSWORD}
        codes = [self.request(client, "/api/auth/login", "POST", attempt)[0] for _ in range(16)]
        self.assertEqual(codes, [401] * 15 + [429])

    def test_logs_and_deleting_the_account(self):
        owner, _ = self.register("owner@example.test", "pmos")
        today = date.today()
        foods = self.json(owner, "/api/foods?q=rice")["foods"]
        self.assertTrue(foods)
        meal = {"day": today.isoformat(), "meal_type": "lunch", "food_id": foods[0]["id"], "quantity_g": 150}
        self.json(owner, "/api/meals", "POST", meal, 201)
        start = (today - timedelta(days=5)).isoformat()
        first = self.json(owner, "/api/cycles", "POST", {"start_date": start}, 201)
        ended = self.json(owner, "/api/cycles", "POST", {"start_date": start, "end_date": today.isoformat()})
        self.assertEqual(first["id"], ended["id"])
        self.json(owner, f"/api/symptoms/{today}", "PUT", {"symptoms": {"acne": 2}})
        self.json(owner, "/api/account", "DELETE", {"password": PASSWORD}, 204)
        for table in ("users", "profiles", "sessions", "meal_logs", "cycle_logs", "symptom_logs"):
            self.assertEqual(self.count(table), 0, table)

    def test_bloom_circle(self):
        owner, _ = self.register("owner@example.test")
        reader, _ = self.register("reader@example.test")
        post = {"topic": "small-wins", "title": "A 20% longer walk?", "body": "It's done: 20% more, isn't it nice?"}
        created = self.json(owner, "/api/community/posts", "POST", post, 201)["post"]
        self.assertEqual((created["title"], created["body"], created["mine"]), (post["title"], post["body"], True))
        self.assertRegex(created["created_at"], r"^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$")
        seen = self.json(reader, "/api/community/posts?topic=small-wins")["posts"]
        self.assertEqual([(item["id"], item["mine"], item["hearted"]) for item in seen], [(created["id"], False, False)])
        self.json(reader, f"/api/community/posts/{created['id']}/replies", "POST", {"body": "Well done"}, 201)
        self.assertEqual(self.json(owner, "/api/community/posts")["posts"][0]["replies"], 1)

    def test_text_postgres_cannot_store_is_refused(self):
        owner, _ = self.register("owner@example.test")
        result = self.request(owner, "/api/community/posts", "POST", {
            "topic": "general", "title": "Hello there", "body": "one\x00two"})
        self.assertEqual(result[0], 422, result[2])

    def test_two_demo_resets_at_once(self):
        demo, _ = self.register(EMAIL, "pmos")
        with ThreadPoolExecutor(4) as pool:
            results = list(pool.map(lambda _: self.request(
                demo, "/api/demo/reset", "POST", {"today": date.today().isoformat()})[0], range(4)))
        self.assertEqual(results, [200] * 4)
        self.assertEqual(self.count("wellness_entries"), len(self.json(demo, "/api/entries")["entries"]))


if __name__ == "__main__":
    unittest.main()
