# PMOS-SAKHI

A cycle and wellness self-management app, PCOS/PMOS-first and usable by anyone. It is a BCA final-year prototype, not a medical product: it does not diagnose, name medicines or predict periods.

The interface is one page with a sidebar: **Overview, Cycle tracker, Daily check-in, Your insights, Food guide, Trends** and **Ask Sakhi** under *Workspace*, and **Evidence library** and **Data & privacy** under *Resources*. Check-ins can stay in the browser or sync to an account on the server. The frontend is plain HTML, CSS and JavaScript, served by FastAPI. Data is saved in SQLite. The app runs offline and loads nothing from other hosts.

## Run it

You need Python 3.11 or newer (tested on 3.12 and 3.14) and SQLite 3.38 or newer, which Python's installer normally includes. Open a terminal in the project folder. Installing needs an internet connection once.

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

## Seeded accounts

`scripts/seed_demo.py` creates 32 accounts with 30 days of made-up data ending today. All of them use the password `Demo-pass-123!`.

| Email | Profile |
| --- | --- |
| `demo.pmos@example.test` | PMOS track, vegetarian, peanut allergy, six irregular periods |
| `demo.general@example.test` | General wellness, fat loss, non-vegetarian |
| The 30 emails in `database/pmos_users_synthetic.csv` | PMOS track, one per row, e.g. `diya.nair@example.test` |

Each account gets app check-ins, daily metrics, meals chosen from `database/foods_demo.csv` (respecting diet and listed allergies), exercise and, on the PMOS track, periods and daily symptom scores.

- **The dataset accounts** take their profile, last period, usual cycle length, symptoms, sleep and fatigue from their CSV row. The CSV is treated as a snapshot taken on 2026-12-10: its dates move forward by the days since then, so the data always ends on the day you seed.
- Add `--reset` to recreate them all so the data ends today again.
- The script refuses to touch the default database if it holds other accounts, unless you pass `--force`.
- All of this data is synthetic. The app's pages do not label it.
- These passwords are public. Do not seed a database that other people can reach.

For a guided walk-through, see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## What each section does

Each section is a `#hash` of the one page at `/`. Old addresses such as `/dashboard.html` or `/chat.html` redirect to their section.

| Section | What it does |
| --- | --- |
| Overview (`#dashboard`) | Today's snapshot (sleep, stress, water, steps), a 7- or 14-day trend chart, cycle day at a glance and the latest guidance |
| Cycle tracker (`#cycle`) | Month calendar of recorded periods and check-ins, day details and the check-in history. Never predicts a period |
| Daily check-in (`#check-in`) | Three optional steps: daily wellbeing, cycle and symptoms, movement and food. A panel for symptoms that need medical care is always available |
| Your insights (`#insights`) | Care level (emergency, same day, book a clinician visit, routine), what prompted it, cycle interval and BMI, everyday next steps and a downloadable clinician visit summary |
| Food guide (`#food`) | Indian meal ideas that follow the diet and food preferences in the check-in |
| Trends (`#trends`) | 14, 28 or 90 days of sleep and weight lines, daily water and weekly exercise bars, a symptom donut and, for signed-in accounts with meal logs, the carbs, protein and fat split. Missing days stay as gaps |
| Ask Sakhi (`#chat`) | The offline chatbot. Needs a signed-in account |
| Evidence library (`#evidence`) | PCOS/PMOS guidelines and research, and how PCOS/PMOS is diagnosed |
| Data & privacy (`#privacy`) | Sign in or create an account for server sync, download and import logs as JSON, switch to the sample dashboard, delete personal logs, delete the account (password required) |

**Storage.** Without an account, check-ins stay in the browser (`localStorage`) and a sample dashboard is shown until the first one is saved. A signed-in browser opens straight into its account's database. **Use this browser only** signs out. **Delete personal logs** removes every log in the account (check-ins, meals, exercise, periods, symptoms and chat), but keeps the account.

**Guidance and cautions** come from fixed rules in `frontend/assets/guidance.js`: urgent signs first (emergency or same-day care), then reasons to book a clinician visit (for example more than 90 days since a period, an irregular pattern, bleeding over 7 days, pain that disrupts daily life), then everyday suggestions. The rules have not been clinically validated.

**Ask Sakhi** checks for urgent warning signs first, then refuses diagnosis, medicine and extreme-diet questions, then answers from your last 7 days of logs or from the draft notes in [knowledge_base/](knowledge_base/). App check-ins count toward the last 7 days; their exercise minutes are counted as moderate activity. Accounts created in the app chat on the PMOS track.

The rules behind the older API features: [plans](docs/plan_rules.md), [cycle](docs/cycle_rules.md), [food data and tags](docs/food_tagging.md). The database is drawn in [docs/ER.md](docs/ER.md).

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
  main.py            app setup, account, profile and check-in routes, the app page
  deps.py            sessions, sign-in checks, same-origin check, rate limit
  models.py          request validation
  database.py        schema and connections
  routers/           API routes for each feature (entries.py: session status and app check-ins)
  services/          rules and calculations (plans, insights, cycle, chat, trends, entries)
  repos/             SQL, one module per feature
database/            demo food data and synthetic users (CSV) and the food loader
frontend/
  index.html         the one app page
  assets/            app.js (shell and routing), one module per section, stylesheets, fonts, images
knowledge_base/      draft notes the chat answers from
scripts/             seed, demo check, chat scorer
tests/               test suite and chat evaluation cases
docs/                rules, ER diagram, demo script
```

Python packages: FastAPI, Uvicorn, argon2-cffi and pandas (used only for the patterns in the insights API). The fonts (DM Sans, Instrument Serif) are bundled with their OFL licences in `frontend/assets/`.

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

- Profiles cannot be completed or edited from the app: accounts created there have no profile, so the energy split in Trends stays hidden for them. The older profile, plan, food-log and cycle APIs still work and are tested.
- There is no password change, password recovery or email verification.
- Browser-only check-ins are not encrypted and can be lost when site data is cleared.
- Everything is stored unencrypted in one SQLite file.

**Testing and deployment**

- Built for a local demo. It has not been deployed or load-tested.
- Tested on macOS with Python 3.14 and on Windows 11 with Python 3.12. Not run on Linux.
- The PMOS-SAKHI interface was checked in headless Chrome at desktop and phone widths. Not checked: Firefox, Safari, real phones, screen readers or a printer.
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
