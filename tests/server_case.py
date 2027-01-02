"""Shared helpers: run the app on a real HTTP server with an isolated database."""

from contextlib import closing
import http.cookiejar
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
from uuid import uuid4


ROOT = Path(__file__).resolve().parents[1]
PASSWORD = "Test-password-123!"

# These tests empty their database, so they must never reach a hosted one.
os.environ.pop("DATABASE_URL", None)


class ServerTestCase(unittest.TestCase):
    """Base class: one real server and database per test class, emptied before each test."""

    server_env: dict[str, str] = {}
    server_options: tuple[str, ...] = ()

    @classmethod
    def setUpClass(cls):
        cls.database = ROOT / "tests" / f".test-{uuid4().hex}.sqlite3"
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            port = listener.getsockname()[1]
        cls.base = f"http://127.0.0.1:{port}"
        cls.server = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "backend.main:app", "--port", str(port), *cls.server_options],
            cwd=ROOT,
            env={**os.environ, "DATABASE_URL": "", "PMOS_DB_PATH": str(cls.database), "PMOS_SECURE_COOKIE": "0", **cls.server_env},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        try:
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            for _ in range(200):
                try:
                    with opener.open(cls.base, timeout=1):
                        return
                except urllib.error.URLError:
                    if cls.server.poll() is not None:
                        raise RuntimeError(cls.server.stderr.read().decode())
                    time.sleep(.05)
            raise RuntimeError("Test server did not become ready.")
        except BaseException:
            cls.tearDownClass()
            raise

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)
        cls.server.stderr.close()
        for suffix in ("", "-wal", "-shm"):
            Path(str(cls.database) + suffix).unlink(missing_ok=True)

    def setUp(self):
        with closing(sqlite3.connect(self.database)) as db, db:
            db.execute("PRAGMA foreign_keys = ON")
            db.execute("DELETE FROM users")
            db.execute("DELETE FROM auth_limits")

    def client(self):
        cookies = http.cookiejar.CookieJar()
        return urllib.request.build_opener(
            urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(cookies),
        ), cookies

    def request(self, client, path, method="GET", data=None, headers=None):
        request_headers = {"Origin": self.base}
        if data is not None:
            request_headers["Content-Type"] = "application/json"
        request_headers.update(headers or {})
        request = urllib.request.Request(
            self.base + path,
            data=json.dumps(data).encode() if data is not None else None,
            headers=request_headers,
            method=method,
        )
        try:
            response = client.open(request, timeout=10)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            body = response.read()
            return response.status, response.headers, body, response.geturl()

    def register(self, email, track="general", complete=True, diet="veg", allergies="Peanuts"):
        client, cookies = self.client()
        result = self.request(client, "/api/auth/register", "POST", {
            "full_name": "Example User", "email": email, "phone": "9876543210",
            "password": PASSWORD, "consent": True,
        })
        self.assertEqual(result[0], 201, result[2])
        if complete:
            self.assertEqual(self.request(client, "/api/track", "PUT", {"track": track})[0], 200)
            profile = {
                "track": track, "date_of_birth": "1995-06-15", "height_cm": 165,
                "gender": "female", "diet": diet, "allergies": allergies,
                "food_preferences": ["vegetables", "pulses"], "activity": "moderate",
            }
            if track == "pmos":
                profile.update(diagnosis="suspected", cycle_pattern="irregular", symptoms=["fatigue"])
            else:
                profile["goal"] = "maintain"
            result = self.request(client, "/api/profile", "PUT", profile)
            self.assertEqual(result[0], 200, result[2])
        return client, cookies
