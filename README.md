# PMOSathi

A companion app for PMOS (polyendocrine metabolic ovarian syndrome, formerly PCOS), usable by anyone for everyday wellness. *Sathi* means companion. It is a BCA final-year prototype, not a medical product: it does not diagnose or name medicines. Its estimate of the next period is not medical advice or contraception.

The site has four parts, in the top navigation:

- **Home**: a landing page about the PMOS rename, with an intro animation, a feature strip, topic cards with photos, Bloom Circle and the daily check-in.
- **Lifestyle**: a plain-language, guideline-informed guide (diagnosis, cycles, skin and hair, the Indian plate, movement, sleep and mood, weight without stigma, long-term health).
- **Bloom Circle**: an anonymous, moderated community for questions, small wins and support. It lives inside the dashboard and needs an account.
- **My Dashboard**: sign in or create an account, then the workspace: **Overview, Cycle tracker, Daily check-in, Your insights** (with **Trends** inside), **Food guide, Ask Petal, Bloom Circle, Evidence library** and **Data & privacy**. Links to dashboard sections on the public pages open the sign-in page first, then the chosen section. "Continue without an account" keeps check-ins in the browser.

The frontend is **React 19, TypeScript, Vite and Tailwind CSS**, built to static files that FastAPI serves. The backend is **FastAPI** with **SQLite**, or **PostgreSQL** when hosted. It runs offline on your computer, and its pages load nothing from other hosts.

## Run it

You need Python 3.11 or newer (tested on 3.12 and 3.14), SQLite 3.38 or newer, and Node.js 22 or newer with npm (tested on Node 24). Installing needs an internet connection once.

**Windows (PowerShell)**

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\seed_demo.py
cd frontend; npm install; npm run build; cd ..
.\.venv\Scripts\python.exe -m uvicorn backend.main:app
```

**macOS or Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/seed_demo.py
(cd frontend && npm install && npm run build)
.venv/bin/python -m uvicorn backend.main:app
```

Open <http://127.0.0.1:8000>. The database `data/pmos.sqlite3` is created on first use. Run `npm run build` again after changing anything in `frontend/`; until the first build, the server shows a page saying so.

**While developing the frontend**, run the backend (`uvicorn backend.main:app --reload`) and, in a second terminal, `npm run dev` in `frontend/`. Open <http://127.0.0.1:5173>: Vite reloads the page on every change and forwards `/api` to the backend on port 8000.

## Seeded accounts

`scripts/seed_demo.py` creates 32 accounts with made-up data ending today (105 days for the demo account, 30 days for the others), plus 10 Bloom Circle posts with replies and hearts. All accounts use the password `Demo-pass-123!`.

| Email | Profile |
| --- | --- |
| `demo.pmos@example.test` | Aanya Sharma, the demo account. PMOS track, vegetarian, peanut allergy, 105 days of logs, four periods 29, 31 and 29 days apart, one Bloom Circle post |
| `demo.general@example.test` | Riya Mehta. General wellness, fat loss, non-vegetarian |
| The 30 emails in `database/pmos_users_synthetic.csv` | PMOS track, one per row, e.g. `diya.nair@example.test` |

**My Dashboard** has a **Use demo account** button that fills in `demo.pmos@example.test` and its password.

- **Its data never goes stale.** `backend/services/demo_data.py` builds it from a fixed seed with dates relative to today. When the dashboard opens, the server rebuilds it if it was written on another day (`POST /api/demo/reset`, which refuses every other account). Changes made during a demo last until the next day.
- **Dark mode** is the sun and moon switch in the top bar. On phones it is in the profile menu instead. It covers every dashboard section; the home page, Lifestyle guide and sign-in page stay light. Until you use the switch, the dashboard follows your system's setting. The choice is kept in this browser.
- **Reset demo**, in the profile menu and on Data & privacy, rebuilds it at any time. It keeps the account and its Bloom Circle posts.

- Each account gets app check-ins, daily metrics, meals chosen from `database/foods_demo.csv` (respecting diet and listed allergies), exercise and, on the PMOS track, periods and daily symptom scores.
- The dataset accounts take their profile, last period, usual cycle length, symptoms, sleep and fatigue from their CSV row. The CSV is a snapshot taken on 2026-12-10: its dates move forward by the days since then, so the data always ends on the day you seed.
- Add `--reset` to recreate them all so the data ends today again. This also recreates the Bloom Circle posts.
- The script refuses to touch the default database if it holds other accounts, unless you pass `--force`.
- **All of this data is synthetic**, including the Bloom Circle posts, nicknames and replies. The app's pages do not label it.
- These passwords are public. Do not seed a database that other people can reach.

For a guided walk-through, see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## Pages

| Address | What it shows |
| --- | --- |
| `/` | Home. The intro animation plays when a visit opens on the home page and whenever the PMOSathi logo is clicked (Skip or Escape ends it), never when the system asks for reduced motion |
| `/lifestyle` | The lifestyle guide, with sections such as `/lifestyle#plate` |
| `/dashboard` | My Dashboard: sign in, create an account, use the demo account or continue without an account |
| `/dashboard/<section>` | The workspace sections below |
| `/dashboard/bloom-circle/<id>` | One Bloom Circle post with its replies. The old `/bloom-circle` addresses redirect here |

Old addresses such as `/dashboard.html` or `/chat.html` redirect to their screen.

| Section | What it does |
| --- | --- |
| Overview (`overview`) | A greeting, then what to do today: the check-in banner with the date of the last check-in, and the care flag right under it when there is one. Then four cards for the latest day: sleep, water (250 ml glasses against a guide of 8), movement (exercise minutes, or steps) and mood (a word for the logged stress level); **Today's plan** in short; a chart of sleep, water, stress or movement over 7 days, 4 weeks or 3 months; a cycle snapshot (cycle day, last recorded period, last cycle length, the range of logged cycles and an estimate of the next period); and a note for the day |
| Cycle tracker (`cycle`) | Month calendar of recorded periods and check-ins, day details and the check-in history. **Period started** and **Period ended** record the selected day with one tap, as an ordinary check-in (Period ended is offered up to 14 days after a start). Tap a day to see or add its check-in. Small drops show the logged flow, and dashed days show when the next period may start |
| Daily check-in (`check-in`) | Three optional steps with a progress bar: daily wellbeing, cycle and symptoms, movement and food. Age, height, weight and food preferences carry over from the last check-in, and it can be saved from any step. A panel for symptoms that need medical care is always available |
| Your insights (`insights`) | Two tabs, **Insights** and **Trends**; saving a check-in opens Insights. **Insights**: anything that needs care first (emergency, same day, or book a clinician visit) with what prompted it; **Your plan for today**, a breakfast, lunch and dinner with macros and recipes, and two or three activities; **Your week**, seven days of meals and exercise with a daily calorie aim (signed-in accounts with a profile and a weight); the last 7 days of sleep, water, movement and stress compared with the 7 before; cycle facts and a timeline of period starts; weight, BMI and the most frequent symptoms; everyday next steps one topic at a time; and questions for a doctor to tick, which go into the downloadable visit summary. **Trends** (`?view=trends`; the old `/dashboard/trends` address goes there): 14, 28 or 90 days of sleep, water, stress, weekly exercise and weight lines, a symptom donut and, for signed-in accounts with meal logs, the carbs, protein and fat split. Missing days stay as gaps |
| Food guide (`food`) | Today's three meal ideas, then all 17 home-style recipes under **All**, **Veg**, **Egg** and **Non-veg** tabs that never overlap, grouped into breakfast, lunch and dinner. It opens on Veg for vegetarians and vegans and on All for everyone else; vegan dishes sit under Veg with a Vegan label. Each card shows protein, carbs, fat, calories and the glycemic index (GI) level, and opens the recipe |
| Ask Petal (`chat`) | The offline chatbot. Needs a signed-in account; you can sign in on the page |
| Bloom Circle (`bloom-circle`) | The community. Needs a signed-in account: signed-out visitors are sent to sign in and then brought back. The home page only shows two made-up example posts |
| Evidence library (`evidence`) | PCOS/PMOS guidelines and research, and how PCOS/PMOS is diagnosed. Source numbers on Your insights open the matching source here |
| Set up your profile (`onboarding`) | Opens once after creating an account: three short steps about you, your health, and food and activity. It can be skipped and finished later from the profile |
| Your profile (`profile`) | Opened with **View profile** in the profile menu. Shows the account details and every setup answer. **Edit profile** changes any of them: name, phone and email need the current password, setup answers (track included) do not, and a new password signs out other devices |
| Data & privacy (`privacy`) | Download and import logs as JSON, delete personal logs, delete the account (password required) |

**Storage.** Without an account, check-ins stay in the browser (`localStorage`) and the dashboard starts empty. A signed-in browser opens straight into its account's database. The profile button at the foot of the sidebar shows who is signed in and has **View profile** and **Log out**. **Delete personal logs** removes every log in the account (check-ins, meals, exercise, periods, symptoms and chat) but keeps the account and its Bloom Circle posts. Deleting the account removes everything, Bloom Circle posts included.

**Next-period estimate** (`frontend/src/lib/prediction.ts`): the last start plus the average of the last three cycle lengths, shown as a window from the shortest to the longest of them. It needs two complete cycles, and it is hidden for the rest of a cycle in which a possible pregnancy or an urgent symptom is logged. It is labelled an estimate and says nothing about ovulation or fertility.

**Guidance and cautions** come from fixed rules in `frontend/src/lib/guidance.ts`: urgent signs first (emergency or same-day care), then reasons to book a clinician visit (for example more than 90 days since a period, an irregular pattern, bleeding over 7 days, pain that disrupts daily life), then everyday suggestions. The rules have not been clinically validated.

**Today's plan** (`frontend/src/lib/plan.ts`) picks recipes and movement with fixed rules, so it also works without an account. It leaves out dishes that do not fit the diet, the profile's allergies or a dairy-free or gluten-free preference, and turns gentle after a short night, high stress, heavy flow, cramps or fatigue. An urgent sign pauses it, a possible pregnancy pauses exercise and the weekly plan, and anyone under 18 gets no minutes or calorie aims. **Your week** comes from the server's plan engine. Both sets of rules are in [docs/plan_rules.md](docs/plan_rules.md).

**Ask Petal** checks for urgent warning signs first, then refuses diagnosis, medicine and extreme-diet questions, then answers from your last 7 days of logs or from the draft notes in [knowledge_base/](knowledge_base/). App check-ins count toward the last 7 days; their exercise minutes are counted as moderate activity. Accounts created in the app chat on the PMOS track.

**Bloom Circle** needs a signed-in account to read or post, and shows only a random nickname (for example "Calm Lotus 27"), never a name or email. Posts and replies are checked before they are saved:

- Words suggesting someone is in danger (self-harm, fainting or chest pain, starving) are **held, not published**, and the author sees the helplines.
- Unkind words are refused with a request to reword.
- Other warning signs (heavy bleeding, severe pain, pregnancy with pain) are published, and the author sees a care note.
- Three reports from different people hide a post or reply.
- Posting is limited to 10 posts and 30 replies per 15 minutes from one address.

The checks use the chatbot's keyword rules, so they can miss messages worded unexpectedly. There is no human moderator.

The rules in detail: [plans](docs/plan_rules.md), [recipe nutrition](docs/recipe_nutrition.md), [cycle](docs/cycle_rules.md), [food data and tags](docs/food_tagging.md). The database is drawn in [docs/ER.md](docs/ER.md).

## Checks

Run the Python ones with the virtual environment's Python (`.venv/bin/python`, or `.\.venv\Scripts\python.exe` on Windows). Build the frontend first: some page checks need `frontend/dist`.

| Command | What it does |
| --- | --- |
| `python -m unittest discover -s tests -v` | The backend test suite, on temporary databases. The built-page tests are skipped if the frontend is not built |
| `TEST_DATABASE_URL=... python -m unittest discover -s tests -p test_postgres.py` | The PostgreSQL tests, in a temporary schema of the database you name. Skipped when it is not set |
| `python scripts/demo_check.py` | Requests every page and API endpoint against a copy of your seeded SQLite database and prints PASS or FAIL |
| `python scripts/run_chat_eval.py` | Scores the chat rules on `tests/chat_eval.json` |
| `npm test` (in `frontend/`) | Unit tests for the guidance rules, today's plan, log import, the Overview helpers, charts, the period estimate, profile answers, recipes and photo credits (Vitest). On Windows, run it from PowerShell or cmd: Vitest does not start from Git Bash |
| `npm run typecheck` (in `frontend/`) | TypeScript checks |

## Project structure

```text
backend/
  postgres.py        runs the same SQL on PostgreSQL when DATABASE_URL is set
  main.py            app setup, account, profile and check-in routes, serves the built frontend
  deps.py            sessions, sign-in checks, same-origin check, rate limit
  models.py          request validation
  database.py        schema and connections (SQLite by default)
  routers/           API routes for each feature (community.py: Bloom Circle)
  services/          rules and calculations (plans, insights, cycle, chat, trends, entries, community, demo data)
  repos/             SQL, one module per feature
database/            demo food data, synthetic users and the PCOS patient datasets (CSV), the food loader
frontend/
  index.html         the page Vite builds from
  src/main.tsx       entry point; App.tsx holds the routes
  src/site/          landing page, lifestyle guide, My Dashboard sign-in, header and footer
  src/community/     Bloom Circle
  src/workspace/     the dashboard sections, one component per section, shared parts (ui/) and stylesheets (styles/theme.css holds the design tokens, styles/dark.css their dark mode values)
  src/lib/           API client, guidance rules, today's plan, Overview and insight helpers, chart geometry, period estimate, profile answers, recipes, photo credits, log import, dates, session, light and dark theme
  src/components/    logo, icons, intro animation, scroll reveal
  public/assets/     theme.js (sets the theme before the first paint), fonts, favicon, illustrations (art/) and photos (photos/)
  dist/              the build (not committed)
knowledge_base/      draft notes the chat answers from
scripts/             seed, demo check, chat scorer
tests/               backend test suite and chat evaluation cases
docs/                rules, ER diagram, demo script
```

Python packages: FastAPI, Uvicorn, argon2-cffi, psycopg (used only with PostgreSQL) and pandas (used only for the patterns in the insights API). npm packages: React, React DOM and React Router, with Vite, TypeScript, Tailwind CSS and Vitest for building and testing. The fonts (DM Sans, Instrument Serif) are bundled with their OFL licences in `frontend/public/assets/fonts/`.

**Images.** The food and topic photos come from Wikimedia Commons and Flickr under Creative Commons or public-domain licences. Each one's author, licence and source is in `frontend/src/lib/credits.ts`. Each recipe window names its photo's author and licence, and a line under the home page's topic photos names theirs. The illustrations of a woman with flowers (home page and Overview banner) are cropped from the team's own design mock-ups. The two `-dark` files are the Overview banner's illustrations with the pink background removed.

## Settings and security

Settings are environment variables.

- `DATABASE_URL` uses that PostgreSQL database instead of the SQLite file. It contains a password: keep it out of Git. Connections to another host must be encrypted. To check the server's certificate as well, add `sslmode=verify-full` and `sslrootcert=` with the provider's certificate file (Supabase offers its own to download).
- `PMOS_DB_PATH` moves the SQLite file.
- `PMOS_SECURE_COOKIE=1` requires secure cookies, for use behind an HTTPS proxy.

Passwords are hashed with Argon2id. The session token is in an HttpOnly cookie and only its hash is saved. A session lasts 12 hours, or 30 days with **Keep me signed in**. Sign-in is limited to 15 attempts and sign-up to 8 per 15 minutes from one address, and to 30 wrong passwords per 15 minutes for one account. Every page is sent with a content security policy of `default-src 'self'`, so the built app cannot load scripts, styles or images from anywhere else.

## Known limits

**Health content**

- Food values are **project demo estimates per 100 g**, not IFCT or INDB data. The app's pages do not say so.
- Only seven allergens are recognised: peanut, milk, wheat, soy, egg, fish and coconut. The app asks anyone who listed an allergy to check the ingredients, but does not say which ones it recognises.
- The PCOS/PMOS food tags are a simple rule of this project, not a clinical classification.
- The next-period estimate is simple arithmetic on past cycles. PCOS/PMOS cycles can be irregular, so it can be wrong by weeks.
- The recipes in the Food guide are home-style suggestions written for this project. They have not been reviewed by a dietitian. Their calories, macros and GI levels are estimates worked out from the ingredients, not measured; the amounts, sources and assumptions are in [docs/recipe_nutrition.md](docs/recipe_nutrition.md).
- The exercise ideas are general suggestions for healthy adults and have not been reviewed by a clinician or a trainer.
- The helpline numbers in the chat, Bloom Circle and footer (112 and Tele-MANAS 14416) **have not been verified**.
- The notes in `knowledge_base/` and the Lifestyle guide have not been medically reviewed.
- The chat and Bloom Circle checks match keywords. They can miss urgent messages that are worded unexpectedly, misspelt or in Hindi or Hinglish.

**Accounts and data**

- Setup questions can be skipped. Until they are answered, the energy split in Trends stays hidden. The older plan, food-log and cycle APIs still work and are tested, but no screen uses them.
- The daily check-in asks for height, age and diet separately; it does not read or change the profile.
- There is no password recovery or email verification. The demo account's email and password cannot be changed.
- Browser-only check-ins are not encrypted and can be lost when site data is cleared.
- The app does not encrypt what it stores, in the SQLite file or in PostgreSQL.
- Bloom Circle has no human moderators, no editing and no notifications.

**Testing and deployment**

- Built for a demo. It has not been load-tested.
- On Render the limits per address trust the forwarded headers, which a determined visitor may be able to fake. The limit per account does not depend on them, but lets someone block sign-in to an account for up to 15 minutes by sending wrong passwords.
- Tested on macOS with Python 3.14 and on Windows 11 with Python 3.12 and Node 24. Not run on Linux.
- The interface was checked with Playwright in Chromium at desktop and phone widths. Not checked: Firefox, Safari, real phones, screen readers or a printer.
- Some "today" checks use the server's date, so a server in another time zone could disagree with the browser.

## Deploy on Render

[render.yaml](render.yaml) describes a free web service and a free PostgreSQL database.

1. Push the `dashboard-redesign` branch to GitHub. To deploy another branch, change `branch` in `render.yaml`.
2. In the [Render Dashboard](https://dashboard.render.com), choose **New > Blueprint**, pick the repository and branch, check the plan and apply it. The tables and food data are created when the app first starts.
3. To add the demo accounts, open the database in Render and, under its network access settings, allow your own IP address only. Copy its **External Database URL** and run this on your computer:

   ```bash
   read -rs DATABASE_URL && export DATABASE_URL   # paste the URL, then press Enter; nothing is shown
   # On a Mac, this also checks that the server really is Render's:
   export DATABASE_URL="$DATABASE_URL?sslmode=verify-full&sslrootcert=/etc/ssl/cert.pem"
   .venv/bin/python scripts/seed_demo.py
   unset DATABASE_URL
   ```

   It sends about 10,000 statements one after another, so expect 10 to 20 minutes. Everything is saved at the end or not at all. Remove your IP address from the database's settings afterwards. Only `demo.pmos@example.test` gets the public password; the other accounts get a random one that nobody is told. Anyone who finds the site can use the demo account, and could delete it: run the script again to bring it back.

Free plan limits (checked January 2027):

- The database expires 30 days after it is created, is deleted 14 days later unless you upgrade, and has no backups.
- The web service sleeps after 15 minutes without visitors and takes about a minute to wake. Open it before a demo.

`TZ` is set to `Asia/Kolkata` because some "today" checks use the server's clock.

## Move from Render to Supabase

No code changes are needed. Do this before the Render database expires.

1. Create a Supabase project in a region near the web service. In its API settings, turn off the **Data API**: it can expose tables to anyone with the project's public key, and this app does not use it.
2. In **Connect**, copy the **Session pooler** string (port 5432). The free plan's direct connection is IPv6 only.
3. In Render, suspend the web service so nothing changes during the copy.
4. Allow your IP address on the Render database again, then copy the data. `pg_dump` must be at least as new as the Render database's PostgreSQL version.

   ```bash
   pg_dump --no-owner --no-privileges --schema=public "$RENDER_URL" > pmosathi.sql
   psql "$SUPABASE_URL" -f pmosathi.sql
   ```

   A message that schema `public` already exists is expected. `pmosathi.sql` holds health logs and password hashes: delete it afterwards and never commit it.
5. Remove the `fromDatabase` block for `DATABASE_URL` and the `databases` section from `render.yaml`, and put `sync: false` under the `DATABASE_URL` key. Set `DATABASE_URL` to the Supabase string in the service's **Environment** page, then resume the service.
6. Sign in and check your data before deleting the Render database.

Supabase's free plan allows 500 MB and pauses a project after a week without activity.

## How the two databases share code

The SQL and the schema are written once, in SQLite's style. `backend/postgres.py` converts the placeholders and column types for PostgreSQL. Dates, timestamps and JSON stay text in both, so the API gives the same answers. Sign-in is the app's own (Argon2 hashes and server-side sessions); Supabase Auth is not used.
