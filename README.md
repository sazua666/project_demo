# PMOS Wellness Companion

A self-management wellness app, PCOS/PMOS-first and usable by anyone. It is a BCA final-year prototype, not a medical product: it does not diagnose, name medicines or predict periods.

There are two tracks, chosen after sign-up: **PMOS** and **General wellness**. The frontend is plain HTML, CSS and JavaScript, served by FastAPI. Data is saved in SQLite. The app runs offline and loads nothing from other hosts.

## Run it

You need Python 3.11 or newer (tested on 3.14 only) and SQLite 3.38 or newer, which Python's installer normally includes. Open a terminal in the project folder. Installing needs an internet connection once.

**Windows (PowerShell)**

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\seed_demo.py
.\.venv\Scripts\python.exe -m uvicorn backend.main:app
```

**macOS or Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/seed_demo.py
.venv/bin/python -m uvicorn backend.main:app
```

Open <http://127.0.0.1:8000>. Add `--reload` to the last command while changing code. The database `data/pmos.sqlite3` is created on first use.

## Demo accounts

`scripts/seed_demo.py` creates two accounts with 30 days of made-up data ending today.

| Email | Password | Profile |
| --- | --- | --- |
| `demo.pmos@example.test` | `Demo-pass-123!` | PMOS track, vegetarian, peanut allergy |
| `demo.general@example.test` | `Demo-pass-123!` | General wellness, fat loss, non-vegetarian |

- Add `--reset` to recreate both so the data ends today again.
- The script refuses to touch the default database if it holds other accounts, unless you pass `--force`.
- All of this data is synthetic. The app's pages do not label it.
- These passwords are public. Do not seed a database that other people can reach.

For a guided walk-through, see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## What each page does

Every page ends with: "Self-management support, not medical advice. If something worries you, talk to a doctor."

| Page | What it does |
| --- | --- |
| Landing (`/`) | Introduces the app |
| Log in (`login.html`) | Sign in, or create an account with consent |
| Choose track (`track.html`) | PMOS or General wellness. Can be changed until the profile is saved |
| Set up (`onboarding.html`) | Four steps: about you, food, health or goal, review |
| Overview (`dashboard.html`) | Daily check-in (mood, habits, water, sleep, weight, fatigue), the last 7 days, patterns in your logs, and your profile with download and delete |
| Food log (`log.html`) | Search 36 Indian foods that fit your diet, log them by grams, see warnings for listed allergies and day totals. Also logs exercise |
| Trends (`trends.html`) | 28 days of weight, sleep, weekly exercise, daily energy and macro split. Days with nothing logged are left as gaps |
| Plans (`plans.html`) | A week of meals and exercise from fixed rules, with the reasons shown. Needs a logged weight |
| Chat (`chat.html`) | Keyword-based answers. No AI model is called |
| Cycle (`cycle.html`, PMOS only) | Period dates, flow and symptom scores; cycle lengths and a 28-day symptom grid. Flags patterns worth discussing with a doctor and never predicts a period |

**Patterns in your logs** compare sleep with fatigue and mood, and set water, exercise, protein and fibre beside targets. They need at least 14 logged days in the last 28, and each states how much data it rests on.

**Chat** checks for urgent warning signs first, then refuses diagnosis, medicine and extreme-diet questions, then answers from your last 7 days or from the draft notes in [knowledge_base/](knowledge_base/).

The rules behind the numbers: [plans](docs/plan_rules.md), [cycle](docs/cycle_rules.md), [food data and tags](docs/food_tagging.md). The database is drawn in [docs/ER.md](docs/ER.md).

## Checks

Run these with the virtual environment's Python (`.venv/bin/python`, or `.\.venv\Scripts\python.exe` on Windows).

| Command | What it does |
| --- | --- |
| `python -m unittest discover -s tests -v` | The test suite, on temporary databases |
| `python scripts/demo_check.py` | Requests every page and API endpoint against a copy of your seeded database and prints PASS or FAIL |
| `python scripts/run_chat_eval.py` | Scores the chat rules on `tests/chat_eval.json` |

## Project structure

```text
backend/
  main.py            app setup, account, profile and check-in routes, page routes
  deps.py            sessions, sign-in checks, same-origin check, rate limit
  models.py          request validation
  database.py        schema and connections
  routers/           API routes for each feature
  services/          rules and calculations (plans, insights, cycle, chat, trends)
  repos/             SQL, one module per feature
database/            demo food data (CSV) and its loader
frontend/            one HTML page per screen
  assets/            stylesheets, one JavaScript module per page, icons
knowledge_base/      draft notes the chat answers from
scripts/             demo seed, demo check, chat scorer
tests/               test suite and chat evaluation cases
docs/                rules, ER diagram, demo script
```

Python packages: FastAPI, Uvicorn, argon2-cffi and pandas (used only for the patterns in your logs).

## Settings and security

Settings are environment variables; see [.env.example](.env.example).

- `PMOS_DB_PATH` moves the database.
- `PMOS_SECURE_COOKIE=1` requires secure cookies, for use behind an HTTPS proxy.

Passwords are hashed with Argon2id. The session token is in an HttpOnly cookie and only its hash is saved. A session lasts 12 hours, or 30 days with **Remember me**. Sign-in is limited to 15 attempts and sign-up to 8 per 15 minutes from one address.

## Known limits

**Health content**

- Food values are **project demo estimates per 100 g**, not IFCT or INDB data. The app's pages do not say so.
- Only six allergens are checked: peanut, milk, wheat, soy, egg and fish. The app's pages do not say this either.
- The PCOS/PMOS food tags are a simple rule of this project, not a clinical classification.
- The helpline numbers in the chat (112 and Tele-MANAS 14416) **have not been verified**.
- The notes in `knowledge_base/` are drafts that nobody has medically reviewed.
- The chat matches keywords. It can miss urgent messages that are worded unexpectedly, misspelt or in Hindi or Hinglish.

**Accounts and data**

- The sign-up consent text mentions account details, onboarding answers and check-ins, but not the food, exercise, period, symptom and chat logs.
- A saved profile cannot be edited. There is no password change, password recovery or email verification.
- Everything is stored unencrypted in one SQLite file.

**Testing and deployment**

- Built for a local demo. It has not been deployed or load-tested.
- Tested on macOS with Python 3.14. Not run on Windows or Linux.
- Browser checks used automated Chromium and WebKit. Not checked: Firefox, real Safari, phones, screen readers or a printer.
- Some "today" checks use the server's date, so a server in another time zone could disagree with the browser.

## SQLite now, MySQL later

SQLite keeps the demo to one file with nothing to install. MySQL is planned for after the demo, when several people need to use one server. It is not started, and it is more than a change of connection string:

| Today | Needed for MySQL |
| --- | --- |
| `sqlite3` with `?` placeholders | A MySQL driver with its own placeholders and connection handling |
| `ON CONFLICT ...` | `ON DUPLICATE KEY UPDATE` or `INSERT IGNORE` |
| `RETURNING` | Read `lastrowid`, then select |
| `json_extract` on a TEXT column | A JSON column and MySQL's JSON functions |
| `PRAGMA`, `executescript`, WAL mode | Remove; manage the schema with migration scripts |
| TEXT dates with `CHECK (day IS date(day))` | `DATE` columns |
| TEXT primary and unique keys | `VARCHAR` with a length |
| `sqlite3.Row` and SQLite exceptions | The driver's row and error types |

The SQL for the newer features is already in `backend/repos/`. Account, profile and session SQL is still inside `backend/main.py` and `backend/deps.py` and should be moved out first. The demo food loader and the seed and check scripts also use SQLite directly. Existing data would need a one-off copy script.
