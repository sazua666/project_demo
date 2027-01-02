"""Check the whole app before a demo: every page, asset and API endpoint.

    .venv/bin/python scripts/demo_check.py

It copies the seeded database (PMOS_DB_PATH, or data/pmos.sqlite3) to a temporary
folder, starts the app on a free port against the copy, logs in as the demo users
and prints PASS or FAIL for each request. The original database is only read.
The exit code is 0 only when everything passed.
"""

from contextlib import closing
from datetime import date
import http.cookiejar
import json
import os
from pathlib import Path
import re
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.database import DATABASE  # noqa: E402
from scripts.seed_demo import DEMO_EMAILS, PASSWORD  # noqa: E402

PMOS_EMAIL, GENERAL_EMAIL = DEMO_EMAILS
APP_NAME = "PMOSathi"
# The React app answers every one of these addresses with the same built page.
PUBLIC_PAGES = ("/", "/index.html", "/lifestyle", "/dashboard", "/dashboard/overview", "/dashboard/chat", "/dashboard/bloom-circle")
# Addresses of the earlier builds, which now open a screen of the app.
OLD_PAGES = {"/login.html": "/dashboard", "/track.html": "/dashboard", "/onboarding.html": "/dashboard",
             "/dashboard.html": "/dashboard/overview", "/log.html": "/dashboard/food", "/plans.html": "/dashboard/food",
             "/trends.html": "/dashboard/trends", "/chat.html": "/dashboard/chat", "/cycle.html": "/dashboard/cycle",
             "/bloom-circle": "/dashboard/bloom-circle"}
OPEN_ENDPOINTS = {("POST", "/api/auth/register"), ("POST", "/api/auth/login"), ("POST", "/api/auth/logout"),
                  ("GET", "/api/session"), ("GET", "/api/research/pcos-sample")}
COMMUNITY_POST = {"topic": "small-wins", "title": "Demo check post", "body": "Three walks this week."}
PMOS_ONLY = ("/api/cycles", "/api/symptoms", "/api/cycle-insights")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Checker:
    def __init__(self, base: str):
        self.base = base
        self.passed = self.failed = 0
        self.succeeded: set[tuple[str, str]] = set()

    def client(self):
        return urllib.request.build_opener(
            urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()), NoRedirect,
        )

    def result(self, ok: bool, text: str):
        self.passed, self.failed = self.passed + ok, self.failed + (not ok)
        print(f"{'PASS' if ok else 'FAIL'}  {text}")

    def check(self, who, client, method, path, expect=200, data=None, contains=None, goes_to=None, origin=None):
        """Make one request, print the outcome and return the parsed JSON body (or None)."""
        headers = {"Origin": origin or self.base}
        if method != "GET":
            headers["Content-Type"] = "application/json"
            data = {} if data is None else data
        request = urllib.request.Request(
            self.base + path, method=method, headers=headers,
            data=None if data is None else json.dumps(data).encode(),
        )
        try:
            try:
                response = client.open(request, timeout=20)
            except urllib.error.HTTPError as error:
                response = error
            with response:
                status, body = response.status, response.read()
                location = response.headers.get("Location")
        except OSError as error:
            self.result(False, f"{who:<8} {method:<6} {path}  no response: {error}")
            return None

        problems = []
        if goes_to:
            if status not in (302, 303, 307) or location != goes_to:
                problems.append(f"expected a redirect to {goes_to}, got {status} {location or ''}")
        elif status != expect:
            problems.append(f"expected {expect}, got {status} {body[:120]!r}")
        if contains and not problems and contains.encode() not in body:
            problems.append(f"the response does not contain {contains!r}")
        if not problems and 200 <= status < 300:
            self.succeeded.add((method, path.split("?")[0]))
        note = f"-> {goes_to}" if goes_to else str(expect)
        self.result(not problems, f"{who:<8} {method:<6} {path}  {problems[0] if problems else note}")
        try:
            return None if problems else json.loads(body)
        except ValueError:
            return None


def signed_out(check: Checker, spec: dict):
    client, today = check.client(), date.today().isoformat()
    for path in PUBLIC_PAGES:
        check.check("anon", client, "GET", path, contains=APP_NAME)
    for path, target in OLD_PAGES.items():
        check.check("anon", client, "GET", path, goes_to=target)
    check.check("anon", client, "GET", "/api/session", contains='"authenticated":false')
    check.check("anon", client, "GET", "/api/research/pcos-sample", contains='"with_pcos":177')
    built = ROOT / "frontend" / "dist" / "assets"
    check.result(built.is_dir(), "anon     the frontend is built (frontend/dist)")
    for asset in sorted(built.iterdir()) if built.is_dir() else []:
        if asset.is_file() and not asset.name.startswith("."):
            check.check("anon", client, "GET", f"/assets/{asset.name}")
    check.check("anon", client, "GET", "/openapi.json")
    for path in ("/docs", "/redoc"):
        check.check("anon", client, "GET", path, expect=404)
    # Every endpoint that is not for signing in or out must refuse a visitor.
    for path, operations in spec["paths"].items():
        for method in (name.upper() for name in operations):
            if (method, path) not in OPEN_ENDPOINTS:
                url = path.replace("{day}", today).replace("{meal_id}", "1")
                url = re.sub(r"\{\w+\}", "1", url)
                check.check("anon", client, method, url, expect=401)


def sign_in(check: Checker, who: str, email: str):
    client = check.client()
    check.check(who, client, "POST", "/api/auth/login", data={"email": email, "password": PASSWORD},
                contains="/dashboard.html")
    check.check(who, client, "GET", "/api/session", contains=email)
    check.check(who, client, "GET", "/", contains=APP_NAME)
    return client


def shared_endpoints(check: Checker, who: str, client, email: str):
    today = date.today().isoformat()
    check.check(who, client, "GET", "/api/me", contains=email)
    check.check(who, client, "GET", "/api/entries", contains=f'"date":"{today}"')
    check.check(who, client, "PUT", f"/api/entries/{today}", data={"date": today, "sleep": 7.5, "stress": 2, "water": 1.75})
    check.check(who, client, "PUT", f"/api/check-ins/{today}", data={"water_glasses": 3, "habits": ["pause"]})
    check.check(who, client, "GET", f"/api/check-ins?end_date={today}", contains="entries")
    found = check.check(who, client, "GET", "/api/foods?q=dal", contains="per_100g")
    if found and found["foods"]:
        meal = check.check(who, client, "POST", "/api/meals", expect=201, data={
            "day": today, "meal_type": "snack", "food_id": found["foods"][0]["id"], "quantity_g": 100,
        })
        check.check(who, client, "GET", f"/api/meals?day={today}", contains="totals")
        if meal:
            check.check(who, client, "DELETE", f"/api/meals/{meal['id']}", expect=204)
    entry = check.check(who, client, "POST", "/api/exercise", expect=201, data={
        "day": today, "activity": "walking", "minutes": 20, "intensity": "moderate",
    })
    check.check(who, client, "GET", f"/api/exercise?day={today}", contains="total_minutes")
    if entry:
        check.check(who, client, "DELETE", f"/api/exercise/{entry['id']}", expect=204)
    check.check(who, client, "GET", f"/api/trends?end_date={today}&days=28", contains="weeks")
    check.check(who, client, "GET", f"/api/plan?week_start={today}&variant=0", contains="status")
    check.check(who, client, "GET", f"/api/insights?end_date={today}", contains="insights")
    check.check(who, client, "POST", "/api/chat", data={"message": "how much water did I drink?"}, contains="reply")
    check.check(who, client, "GET", "/api/chat/history", contains="messages")


def community(check: Checker, who: str, client) -> None:
    """Post in Bloom Circle, reply, heart and take it back. The post stays for the general user to report."""
    check.check(who, client, "GET", "/api/community/me", contains="nickname")
    created = check.check(who, client, "POST", "/api/community/posts", expect=201, data=COMMUNITY_POST)
    if not created:
        return
    post_id = created["post"]["id"]
    check.check(who, client, "GET", f"/api/community/posts/{post_id}", contains='"mine":true')
    reply = check.check(who, client, "POST", f"/api/community/posts/{post_id}/replies", expect=201, data={"body": "Proud of this."})
    check.check(who, client, "PUT", f"/api/community/posts/{post_id}/heart", contains='"hearted":true')
    check.check(who, client, "DELETE", f"/api/community/posts/{post_id}/heart", contains='"hearted":false')
    if reply:
        check.check(who, client, "DELETE", f"/api/community/replies/{reply['reply']['id']}", expect=204)
    check.check(who, client, "POST", "/api/community/posts", expect=200, contains='"held":true',
                data={**COMMUNITY_POST, "body": "I want to end my life"})


def pmos_user(check: Checker):
    who, today = "pmos", date.today().isoformat()
    client = sign_in(check, who, PMOS_EMAIL)
    shared_endpoints(check, who, client, PMOS_EMAIL)
    check.check(who, client, "GET", "/api/cycles", contains="periods")
    period = check.check(who, client, "POST", "/api/cycles", expect=201, data={
        "start_date": "2000-01-03", "end_date": "2000-01-07", "flow": "medium",
    })
    if period:
        check.check(who, client, "DELETE", f"/api/cycles/{period['id']}", expect=204)
    check.check(who, client, "PUT", f"/api/symptoms/{today}", data={"symptoms": {"cramps": 1}})
    check.check(who, client, "GET", f"/api/symptoms?start={today}&end={today}", contains="cramps")
    check.check(who, client, "GET", "/api/cycle-insights", contains="cycles")
    community(check, who, client)
    check.check(who, client, "POST", "/api/demo/reset", data={"today": today}, contains=f'"date":"{today}"')
    check.check(who, client, "POST", "/api/exercise", expect=403, origin="http://example.invalid")
    check.check(who, client, "POST", "/api/auth/logout", expect=204)
    check.check(who, client, "GET", "/api/me", expect=401)


def general_user(check: Checker, spec: dict):
    who, today = "general", date.today().isoformat()
    client = sign_in(check, who, GENERAL_EMAIL)
    shared_endpoints(check, who, client, GENERAL_EMAIL)
    mine = check.check(who, client, "GET", "/api/community/posts?topic=small-wins", contains=COMMUNITY_POST["title"])
    target = next((post for post in (mine or {}).get("posts", []) if post["title"] == COMMUNITY_POST["title"]), None)
    if target:
        check.check(who, client, "POST", "/api/community/reports", data={"post_id": target["id"], "reason": "other"})
    check.check(who, client, "POST", "/api/demo/reset", expect=403, data={"today": today})
    for path, operations in spec["paths"].items():
        if path.startswith(PMOS_ONLY):
            for method in (name.upper() for name in operations):
                url = path.replace("{day}", today)
                check.check(who, client, method, re.sub(r"\{\w+\}", "1", url), expect=403)


def new_account(check: Checker):
    """Sign up from the app, use check-ins and chat, delete a profile and an account, in the temporary copy only."""
    who, client, today = "new", check.client(), date.today().isoformat()
    check.check(who, client, "POST", "/api/auth/register", expect=201, data={
        "full_name": "Demo Check", "email": f"check-{uuid4().hex[:12]}@example.test",
        "phone": "9876543210", "password": PASSWORD, "consent": True,
    })
    check.check(who, client, "PUT", f"/api/entries/{today}", data={"date": today, "sleep": 6.5, "symptoms": ["cramps"]})
    check.check(who, client, "POST", "/api/entries/import", data={"entries": [{"date": today, "sleep": 9}]}, contains='"sleep":6.5')
    check.check(who, client, "POST", "/api/chat", data={"message": "How much did I sleep?"}, contains="6.5 hours")
    check.check(who, client, "DELETE", "/api/entries", expect=204)
    check.check(who, client, "GET", "/api/entries", contains='"entries":[]')
    check.check(who, client, "PUT", "/api/track", data={"track": "general"})
    check.check(who, client, "PUT", "/api/profile", data={
        "track": "general", "date_of_birth": "1995-06-15", "height_cm": 165, "gender": "female", "diet": "veg",
        "allergies": "", "food_preferences": [], "activity": "moderate", "goal": "maintain",
    })
    check.check(who, client, "DELETE", "/api/profile", expect=204)
    check.check(who, client, "GET", "/api/me", expect=401)
    # A second sign-up, deleted from Data & privacy with its password, as the app does.
    client = check.client()
    check.check(who, client, "POST", "/api/auth/register", expect=201, data={
        "full_name": "Demo Check", "email": f"check-{uuid4().hex[:12]}@example.test",
        "phone": "9876543210", "password": PASSWORD, "consent": True,
    })
    created = check.check(who, client, "POST", "/api/community/posts", expect=201, data=COMMUNITY_POST)
    if created:
        check.check(who, client, "DELETE", f"/api/community/posts/{created['post']['id']}", expect=204)
    details = {"full_name": "Demo Check Two", "phone": "9876543211", "email": f"check-{uuid4().hex[:12]}@example.test"}
    check.check(who, client, "PUT", "/api/account", expect=403, data={**details, "password": "Wrong-password-1!"})
    check.check(who, client, "PUT", "/api/account", data={**details, "password": PASSWORD}, contains="Demo Check Two")
    changed = "Changed-password-9!"
    check.check(who, client, "PUT", "/api/account/password", expect=204, data={"password": PASSWORD, "new_password": changed})
    check.check(who, client, "DELETE", "/api/account", expect=403, data={"password": PASSWORD})
    check.check(who, client, "DELETE", "/api/account", expect=204, data={"password": changed})
    check.check(who, client, "GET", "/api/session", contains='"authenticated":false')


def coverage(check: Checker, spec: dict):
    """Anything that exists but never answered successfully is a failure."""
    wanted = {("GET", f"/{page.name}") for page in (ROOT / "frontend").glob("*.html")}
    wanted |= {(method.upper(), path) for path, operations in spec["paths"].items() for method in operations}
    for method, path in sorted(wanted, key=lambda item: item[::-1]):
        pattern = re.compile(re.sub(r"\\\{\w+\\\}", "[^/]+", re.escape(path)))
        if not any(done == method and pattern.fullmatch(url) for done, url in check.succeeded):
            check.result(False, f"never answered successfully: {method} {path}")
    print(f"Covered {len(wanted)} pages and endpoints.")


def copy_database(source: Path, target: Path) -> str | None:
    """Copy the seeded database. Returns a message when it cannot be used."""
    hint = "Create it with: python scripts/seed_demo.py"
    if not source.is_file():
        return f"There is no database at {source}.\n{hint}"
    with closing(sqlite3.connect(source)) as original, closing(sqlite3.connect(target)) as copy:
        original.backup(copy)
        try:
            found = copy.execute("SELECT COUNT(*) FROM users WHERE email IN (?, ?)", DEMO_EMAILS).fetchone()[0]
        except sqlite3.OperationalError:
            found = 0
        if found != len(DEMO_EMAILS):
            return f"{source} does not hold both demo accounts.\n{hint}"
        with copy:
            # Earlier sign-in attempts must not make this run hit the rate limit.
            copy.execute("DELETE FROM auth_limits")
    return None


def start_server(database: Path, log):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    server = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.main:app", "--port", str(port)],
        cwd=ROOT, env={**os.environ, "DATABASE_URL": "", "PMOS_DB_PATH": str(database), "PMOS_SECURE_COOKIE": "0"},
        stdout=subprocess.DEVNULL, stderr=log,
    )
    base = f"http://127.0.0.1:{port}"
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(300):
        if server.poll() is not None:
            break
        try:
            with opener.open(base, timeout=1):
                return server, base
        except OSError:
            time.sleep(.05)
    server.terminate()
    return server, None


def main() -> int:
    with tempfile.TemporaryDirectory() as folder:
        database, log_path = Path(folder, "demo_check.sqlite3"), Path(folder, "server.log")
        problem = copy_database(DATABASE, database)
        if problem:
            print(problem, file=sys.stderr)
            return 1
        with log_path.open("w", encoding="utf-8") as log:
            server, base = start_server(database, log)
            if base is None:
                server.wait(timeout=10)
                print("The app did not start:\n" + log_path.read_text(encoding="utf-8"), file=sys.stderr)
                return 1
            try:
                check = Checker(base)
                spec = check.check("anon", check.client(), "GET", "/openapi.json")
                if spec:
                    signed_out(check, spec)
                    pmos_user(check)
                    general_user(check, spec)
                    new_account(check)
                    coverage(check, spec)
            finally:
                server.terminate()
                server.wait(timeout=10)
        errors = log_path.read_text(encoding="utf-8")
        check.result("Traceback" not in errors, "server   no errors in the server log")
        if "Traceback" in errors:
            print(errors, file=sys.stderr)
    print(f"\n{check.passed} passed, {check.failed} failed")
    return 1 if check.failed else 0


if __name__ == "__main__":
    sys.exit(main())
