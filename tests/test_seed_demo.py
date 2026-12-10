"""The synthetic demo data script."""

from contextlib import closing
from datetime import date, timedelta
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

from backend.database import SCHEMA
from backend.deps import PASSWORDS
from scripts.seed_demo import DEMO_EMAILS, PASSWORD, refusal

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
            env={**os.environ, "PMOS_DB_PATH": str(cls.database)},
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
        self.assertEqual([(row[0], row[2]) for row in rows], [(GENERAL, "general"), (PMOS, "pmos")])
        for row in rows:
            self.assertTrue(PASSWORDS.verify(row[1], PASSWORD))

    def test_thirty_days_with_four_gaps(self):
        for email in DEMO_EMAILS:
            days = {row[0] for row in self.query(
                "SELECT day FROM daily_checkins JOIN users ON users.id = user_id WHERE email = ?", email,
            )}
            self.assertEqual(len(days), 26)
            self.assertEqual(max(days), date.today().isoformat())
            self.assertEqual(min(days), (date.today() - timedelta(days=29)).isoformat())
            for table in ("meal_logs", "exercise_logs"):
                logged = {row[0] for row in self.query(
                    f"SELECT day FROM {table} JOIN users ON users.id = user_id WHERE email = ?", email,
                )}
                self.assertTrue(logged and logged <= days, table)

    def test_short_sleep_goes_with_more_fatigue(self):
        average = """SELECT AVG(json_extract(answers, '$.fatigue')) FROM daily_checkins
                     WHERE json_extract(answers, '$.sleep_hours')"""
        self.assertGreater(self.query(f"{average} < 6")[0][0], self.query(f"{average} >= 7")[0][0] + 1)

    def test_irregular_cycles_and_symptoms_for_the_pmos_account_only(self):
        starts = [date.fromisoformat(row[0]) for row in self.query(
            "SELECT start_date FROM cycle_logs JOIN users ON users.id = user_id WHERE email = ? ORDER BY start_date", PMOS,
        )]
        self.assertEqual([(second - first).days for first, second in zip(starts, starts[1:])], [28, 41, 35, 52, 33])
        self.assertEqual(starts[-1], date.today() - timedelta(days=24))
        logged = self.query("SELECT COUNT(DISTINCT day), COUNT(*), MIN(day), MAX(day) FROM symptom_logs")[0]
        self.assertEqual(logged, (28, 28 * 6, (date.today() - timedelta(days=27)).isoformat(), date.today().isoformat()))
        for table in ("cycle_logs", "symptom_logs"):
            owners = self.query(f"SELECT DISTINCT email FROM {table} JOIN users ON users.id = user_id")
            self.assertEqual(owners, [(PMOS,)], table)
        differing = self.query(
            """SELECT COUNT(*) FROM symptom_logs s JOIN daily_checkins c ON c.user_id = s.user_id AND c.day = s.day
               WHERE symptom = 'fatigue' AND severity != json_extract(c.answers, '$.fatigue')""",
        )
        self.assertEqual(differing, [(0,)])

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
