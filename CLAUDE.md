# PMOSathi (BCA final-year prototype)

PMOS-first, wellness-for-all. Two tracks stored on the user: "pmos" and "general". About 85% of the code is shared.

## Stack
- Backend: FastAPI + Pydantic. Frontend: React 19 + TypeScript + Vite + Tailwind CSS v4 in frontend/, built to frontend/dist and served by FastAPI. No CDN scripts, styles or fonts (decided 2026-12-17: the user asked to move from vanilla JS to React).
- Database: SQLite through the stdlib sqlite3 module by default; PostgreSQL through psycopg when DATABASE_URL is set (Render now, Supabase later). Both use the SQL and SCHEMA in SQLite style: backend/postgres.py converts them. Write SQL that works on both (no json_extract, strftime or CURRENT_TIMESTAMP in queries; use database.utc_now()), keep it out of route handlers, and run tests/test_postgres.py with TEST_DATABASE_URL after changing it.
- Auth: Argon2 password hashes, HttpOnly session cookie, token hashes in the database. Do not weaken any of it.
- Build: cd frontend && npm install && npm run build (again after any frontend change). Dev: npm run dev in frontend/ (http://127.0.0.1:5173, proxies /api to port 8000).
- Run: python -m uvicorn backend.main:app --reload   (open http://127.0.0.1:8000)
- Test: python -m unittest discover -s tests -v; in frontend/: npm test and npm run typecheck

## Rules
- The browser only calls /api/*; only the backend touches the database.
- Routers stay thin. Logic goes in backend/services/ as pure functions that are easy to test. SQL goes in one module per feature.
- Every route that returns user data uses require_user and filters by user["id"]. Every state-changing route uses the same_origin_json dependency. Request models use Pydantic with extra="forbid".
- New tables: typed columns, foreign keys to users with ON DELETE CASCADE, CHECK constraints, CREATE TABLE IF NOT EXISTS in backend/database.py. Deleting a profile must delete all new user data; extend tests/test_profile_deletion.py when you add a table.
- Frontend: one React app (frontend/src). Public pages in src/site and src/community use Tailwind utilities with the palette tokens in src/styles/index.css; the dashboard in src/workspace keeps its own CSS files (Tailwind preflight is off so they render as before). One component per section. Reuse src/lib/api.ts for API calls, components/Icon.tsx for icons, components/Logo.tsx for the logo. The CSP is default-src 'self': no inline <script>, no style={} props, no external hosts. Charts are native SVG in JSX. New routes the server must answer go in WORKSPACE_SECTIONS or the app_page list in backend/main.py.
- Bloom Circle lives inside the dashboard and needs a signed-in account to read or write (decided 2026-12-18). It must only ever return nicknames, never user ids, names or emails.
- Keep the accessibility patterns already used (labels, roles, aria-live, keyboard support, visible focus). Never use colour as the only signal.
- Health safety: the app supports self-management only. No diagnosis, no medicine names or doses, no extreme diets, no "PCOS diet" claims (say "guideline-informed"). Show a short disclaimer on plan, insight and chat screens. Write "PCOS/PMOS" in user-facing text.
- Nutrition data: database/foods_demo.csv is a project demo estimate, assumed per 100 g, not IFCT/INDB. Say so in the README and docs; the pages do not carry the note (decided 2026-12-10).
- Period estimate (decided 2026-12-28): frontend/src/lib/prediction.ts, always labelled an estimate and not medical advice or contraception, hidden under two complete cycles, on possible pregnancy and on urgent signs. No ovulation or fertility claims.
- Dashboard design: tokens in src/workspace/styles/theme.css, shared classes in ui.css, shared components in src/workspace/ui/. Use them instead of one-off styles, and keep them off the public pages.
- Dark mode: <html data-theme> is set by public/assets/theme.js before the first paint, then by src/lib/theme.ts. Never hard-code a colour in a dashboard stylesheet: add a token to theme.css and its dark value to dark.css (Bloom Circle can use Tailwind's dark: variant). Public pages stay light.
- Demo and seed data is synthetic and must be labelled as such in the README and docs; the pages show no badge (decided 2026-12-10).
- Do not add Python dependencies without telling me first. Never commit .env, data/ or .venv.

## How to work
- Start every phase in plan mode and wait for my approval.
- Make small commits. Run the full test suite before saying a phase is done. Add tests for new logic.
- When finished, give me a short list of exactly what to click to verify it, and any assumption you made.