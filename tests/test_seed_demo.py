"""The synthetic demo data script."""

from contextlib import closing
from datetime import date, timedelta
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

from backend.database import SCHEMA
from backend.deps import PASSWORDS
from scripts.seed_demo import DATASET_TAKEN, DEMO_EMAILS, PASSWORD, SEEDED_EMAILS, read_dataset, refusal

ROOT = Path(__file__).resolve().parents[1]
PMOS, GENERAL = DEMO_EMAILS

# Everything seeded, without ids or timestamps.
SNAPSHOT = (
    "SELECT email, full_name, track, answers FROM users JOIN profiles ON user_id = users.id ORDER BY email",
    "SELECT email, day, answers FROM daily_checkins JOIN users ON users.id = user_id ORDER BY email, day",
    """SELECT email, day, meal_type, name, quantity_g FROM meal_logs JOIN users ON users.id = user_id
       JOIN foods ON foods.id = food_id ORDER BY email, day, meal_logs.id""",
    """SELECT email, day, activity, minutes, intensity FROM exercise_logs JOIN users ON users.id = user_id
       ORDER BY email, day, exercise_logs.id""",
    """SELECT email, start_date, end_date, flow FROM cycle_logs JOIN users ON users.id = user_id
       ORDER BY email, start_date""",
    """SELECT email, day, symptom, severity FROM symptom_logs JOIN users ON users.id = user_id
       ORDER BY email, day, symptom""",
    "SELECT email, day, payload FROM wellness_entries JOIN users ON users.id = user_id ORDER BY email, day",
)


class SeedScriptTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.database = Path(cls.folder.name, "demo.sqlite3")
        cls.run_script("--reset")

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    @classmethod
    def run_script(cls, *arguments):
        subprocess.run(
            [sys.executable, "scripts/seed_demo.py", *arguments], cwd=ROOT, check=True, capture_output=True,
            env={**os.environ, "DATABASE_URL": "", "PMOS_DB_PATH": str(cls.database)},
        )

    def query(self, sql, *values):
        with closing(sqlite3.connect(self.database)) as db:
            return db.execute(sql, values).fetchall()

    def snapshot(self):
        return [self.query(sql) for sql in SNAPSHOT]

    def test_running_again_gives_the_same_data(self):
        first = self.snapshot()
        self.run_script("--reset")
        self.assertEqual(self.snapshot(), first)
        self.run_script()
        self.assertEqual(self.snapshot(), first)

    def test_accounts_can_sign_in(self):
        rows = self.query("SELECT email, password_hash, track FROM users ORDER BY email")
        self.assertEqual(len(rows), 32)
        self.assertEqual(sorted(row[0] for row in rows), sorted(SEEDED_EMAILS))
        self.assertEqual({row[0]: row[2] for row in rows if row[2] == "general"}, {GENERAL: "general"})
        for password_hash in {row[1] for row in rows}:
            self.assertTrue(PASSWORDS.verify(password_hash, PASSWORD))

    def test_every_person_in_the_dataset_gets_their_profile(self):
        shift = date.today() - DATASET_TAKEN
        for row in read_dataset():
            with self.subTest(row["user_id"]):
                name, answers = self.query(
                    "SELECT full_name, answers FROM users JOIN profiles ON user_id = users.id WHERE email = ?", row["email"],
                )[0]
                profile = json.loads(answers)
                self.assertEqual(name, row["name"])
                self.assertEqual((profile["track"], profile["diet"], profile["activity"], profile["cycle_pattern"]),
                                 ("pmos", row["diet"], row["activity"], row["cycle_pattern"]))
                self.assertEqual(profile["date_of_birth"], row["date_of_birth"])
                self.assertEqual(sorted(profile["symptoms"]), sorted(s.strip() for s in row["symptoms"].split(";") if s.strip()))
                expected = (date.fromisoformat(row["last_period"]) + shift).isoformat() if row["last_period"] else None
                self.assertEqual(profile.get("last_period"), expected)
                latest = self.query("""SELECT MAX(start_date) FROM cycle_logs JOIN users ON users.id = user_id
                                       WHERE email = ?""", row["email"])[0][0]
                self.assertEqual(latest, expected)

    def test_app_check_ins_match_the_other_logs_for_every_day(self):
        rows = self.query(
            """SELECT email, c.day, c.answers, w.payload FROM daily_checkins c
               JOIN users ON users.id = c.user_id
               LEFT JOIN wellness_entries w ON w.user_id = c.user_id AND w.day = c.day""",
        )
        self.assertEqual(len(rows), 31 * 26 + 105)
        for email, day, answers, payload in rows:
            self.assertIsNotNone(payload, (email, day))
            checkin, entry = json.loads(answers), json.loads(payload)
            self.assertEqual((entry["date"], entry["sleep"], entry["weight"]), (day, checkin["sleep_hours"], checkin["weight_kg"]))
            self.assertEqual(entry["water"], checkin["water_glasses"] * 0.25)
            if entry["periodDate"]:
                self.assertLessEqual(entry["periodDate"], day)
        general = self.query("""SELECT payload FROM wellness_entries JOIN users ON users.id = user_id
                                WHERE email = ? LIMIT 1""", GENERAL)[0][0]
        self.assertIsNone(json.loads(general).get("periodDate"))

    def test_the_demo_account_has_every_day_and_the_others_thirty_with_four_gaps(self):
        for email, count, span in ((PMOS, 105, 104), (GENERAL, 26, 29)):
            days = {row[0] for row in self.query(
                "SELECT day FROM daily_checkins JOIN users ON users.id = user_id WHERE email = ?", email,
            )}
            self.assertEqual(len(days), count)
            self.assertEqual(max(days), date.today().isoformat())
            self.assertEqual(min(days), (date.today() - timedelta(days=span)).isoformat())
            for table in ("meal_logs", "exercise_logs"):
                logged = {row[0] for row in self.query(
                    f"SELECT day FROM {table} JOIN users ON users.id = user_id WHERE email = ?", email,
                )}
                self.assertTrue(logged and logged <= days, table)

    def test_short_sleep_goes_with_more_fatigue(self):
        average = """SELECT AVG(json_extract(answers, '$.fatigue')) FROM daily_checkins
                     JOIN users ON users.id = user_id WHERE email IN ('demo.pmos@example.test', 'demo.general@example.test')
                     AND json_extract(answers, '$.sleep_hours')"""
        self.assertGreater(self.query(f"{average} < 6")[0][0], self.query(f"{average} >= 7")[0][0] + 1)

    def test_cycles_and_symptoms_for_pmos_accounts_only(self):
        starts = [date.fromisoformat(row[0]) for row in self.query(
            "SELECT start_date FROM cycle_logs JOIN users ON users.id = user_id WHERE email = ? ORDER BY start_date", PMOS,
        )]
        self.assertEqual([(second - first).days for first, second in zip(starts, starts[1:])], [29, 31, 29])
        self.assertEqual(starts[-1], date.today() - timedelta(days=15))
        logged = self.query("""SELECT COUNT(DISTINCT day), COUNT(*), MIN(day), MAX(day) FROM symptom_logs
                               JOIN users ON users.id = user_id WHERE email = ?""", PMOS)[0]
        self.assertEqual(logged, (105, 105 * 6, (date.today() - timedelta(days=104)).isoformat(), date.today().isoformat()))
        for table in ("cycle_logs", "symptom_logs"):
            owners = {row[0] for row in self.query(f"SELECT DISTINCT email FROM {table} JOIN users ON users.id = user_id")}
            self.assertIn(PMOS, owners, table)
            self.assertNotIn(GENERAL, owners, table)
        differing = self.query(
            """SELECT COUNT(*) FROM symptom_logs s JOIN daily_checkins c ON c.user_id = s.user_id AND c.day = s.day
               WHERE symptom = 'fatigue' AND severity != json_extract(c.answers, '$.fatigue')""",
        )
        self.assertEqual(differing, [(0,)])

    def test_bloom_circle_has_synthetic_posts_once(self):
        posts, replies, members = self.query("""SELECT (SELECT COUNT(*) FROM community_posts),
            (SELECT COUNT(*) FROM community_replies), (SELECT COUNT(*) FROM community_members)""")[0]
        self.assertEqual((posts, members), (10, 32))
        self.assertGreater(replies, 10)
        demo = self.query("""SELECT COUNT(*) FROM community_posts JOIN users ON users.id = user_id WHERE email = ?""", PMOS)
        self.assertEqual(demo, [(1,)])
        nicknames = [row[0] for row in self.query("SELECT nickname FROM community_members")]
        self.assertEqual(len(set(nicknames)), 32)
        self.run_script()
        self.assertEqual(self.query("SELECT COUNT(*) FROM community_posts"), [(10,)])

    def test_meals_respect_diet_and_allergy(self):
        eaten = self.query(
            """SELECT DISTINCT diet_type, allergen FROM meal_logs JOIN users ON users.id = user_id
               JOIN foods ON foods.id = meal_logs.food_id
               LEFT JOIN food_allergens ON food_allergens.food_id = foods.id WHERE email = ?""", PMOS,
        )
        self.assertLessEqual({row[0] for row in eaten}, {"vegan", "veg"})
        self.assertNotIn("peanut", {row[1] for row in eaten})


class RefusalTests(unittest.TestCase):
    def test_only_the_default_database_with_real_accounts_is_protected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "pmos.sqlite3")
            self.assertFalse(refusal(path, None, False))  # no database yet
            self.assertFalse(path.exists())

            def add(email):
                with closing(sqlite3.connect(path)) as db, db:
                    db.executescript(SCHEMA)
                    db.execute(
                        "INSERT INTO users (full_name, email, phone, password_hash) VALUES ('A', ?, '1', 'x')", (email,),
                    )

            add(PMOS)
            self.assertFalse(refusal(path, None, False))
            add("someone@example.com")
            self.assertTrue(refusal(path, None, False))
            self.assertFalse(refusal(path, str(path), False))
            self.assertFalse(refusal(path, None, True))


if __name__ == "__main__":
    unittest.main()
