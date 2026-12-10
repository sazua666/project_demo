"""scripts/demo_check.py passes on a freshly seeded database and says what to do without one."""

from contextlib import closing
import hashlib
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

from tests.server_case import ROOT


def run(script: str, database: Path, *arguments):
    return subprocess.run(
        [sys.executable, f"scripts/{script}", *arguments], cwd=ROOT, capture_output=True, text=True, timeout=180,
        env={**os.environ, "PMOS_DB_PATH": str(database)},
    )


def contents(database: Path) -> str:
    with closing(sqlite3.connect(database)) as db:
        return hashlib.sha256("\n".join(db.iterdump()).encode()).hexdigest()


class DemoCheckTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.database = Path(folder.name, "demo.sqlite3")

    def test_passes_on_a_seeded_database_without_changing_it(self):
        self.assertEqual(run("seed_demo.py", self.database).returncode, 0)
        before = contents(self.database)
        result = run("demo_check.py", self.database)
        self.assertEqual(result.returncode, 0, result.stdout[-3000:] + result.stderr)
        self.assertNotIn("FAIL", result.stdout)
        self.assertIn("0 failed", result.stdout)
        self.assertEqual(contents(self.database), before)

    def test_without_a_seeded_database_it_says_how_to_make_one(self):
        result = run("demo_check.py", self.database)
        self.assertEqual(result.returncode, 1)
        self.assertIn("scripts/seed_demo.py", result.stderr)
        self.assertFalse(self.database.exists())


if __name__ == "__main__":
    unittest.main()
