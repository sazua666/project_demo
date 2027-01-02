from contextlib import asynccontextmanager
from datetime import date
import json
import secrets
import sqlite3
from threading import BoundedSemaphore
from typing import Annotated

from argon2.exceptions import VerifyMismatchError
from fastapi import Body, Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
import psycopg

from .database import ROOT, IntegrityError, connection, init_database
from .deps import (
    COOKIE, PASSWORDS, SECURE_COOKIE, destination, forgive_account, limit_account, limit_auth,
    require_user, same_origin_json, start_session, token_hash,
)
from .models import (
    AccountDeletion, AccountDetails, DailyCheckIn, GeneralProfile, Login, PasswordChange, PMOSProfile, Registration, TrackChoice,
)
from .repos import accounts, checkins
from .routers import chat, community, cycle, demo, entries, exercise, foods, insights, meals, plans, research, trends
from .services.demo_data import EMAIL as DEMO_EMAIL
from .services.food_filters import listed_allergens

FRONTEND = ROOT / "frontend"
# The React app, built with `npm run build` in frontend/.
DIST = FRONTEND / "dist"
HASH_SLOTS = BoundedSemaphore(3)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    app.state.dummy_hash = PASSWORDS.hash(secrets.token_urlsafe(24))
    yield


# The built-in API reference pages load scripts from a CDN, so they are off.
app = FastAPI(title="PMOSathi", lifespan=lifespan, docs_url=None, redoc_url=None)
app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")
app.include_router(foods.router)
app.include_router(meals.router)
app.include_router(exercise.router)
app.include_router(trends.router)
app.include_router(plans.router)
app.include_router(cycle.router)
app.include_router(insights.router)
app.include_router(chat.router)
app.include_router(entries.router)
app.include_router(community.router)
app.include_router(research.router)
app.include_router(demo.router)


@app.middleware("http")
async def set_browser_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    if not request.url.path.startswith("/assets/"):
        response.headers["Cache-Control"] = "no-store"
    if response.headers.get("content-type", "").startswith("text/html"):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
        )
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, error: RequestValidationError):
    # FastAPI's default validation errors can include the submitted value.
    item = error.errors()[0]
    detail = item["msg"].removeprefix("Value error, ")
    return JSONResponse({"detail": detail}, status_code=422)


@app.exception_handler(psycopg.DataError)
async def unstorable_text(_request: Request, error: psycopg.DataError):
    """PostgreSQL text cannot hold the NUL character. Any other data error is a bug, so it stays a 500."""
    if "NUL" not in str(error):
        raise error
    return JSONResponse({"detail": "Remove the unsupported characters and try again."}, status_code=422)


# The app is one React page. The server sends it for every address the app routes itself.
# Addresses of the earlier builds redirect to the matching screen so old bookmarks keep working.
WORKSPACE_SECTIONS = {"overview", "cycle", "check-in", "insights", "food", "trends", "chat", "bloom-circle", "evidence", "privacy",
                      "profile", "onboarding"}
LEGACY_PAGES = {
    "dashboard.html": "/dashboard/overview", "cycle.html": "/dashboard/cycle", "log.html": "/dashboard/food",
    "plans.html": "/dashboard/food", "trends.html": "/dashboard/trends", "chat.html": "/dashboard/chat",
    "login.html": "/dashboard", "track.html": "/dashboard", "onboarding.html": "/dashboard",
}
MISSING_BUILD = (
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>PMOSathi</title></head><body>"
    "<h1>PMOSathi is not built yet</h1><p>In the frontend folder, run <code>npm install</code> and then "
    "<code>npm run build</code>, then reload this page.</p></body></html>"
)


def app_shell():
    index = DIST / "index.html"
    if not index.is_file():
        return HTMLResponse(MISSING_BUILD, status_code=503)
    return FileResponse(index)


@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
@app.get("/lifestyle", include_in_schema=False)
@app.get("/dashboard", include_in_schema=False)
def app_page():
    return app_shell()


@app.get("/dashboard/{section}", include_in_schema=False)
def workspace_page(section: str):
    if section not in WORKSPACE_SECTIONS:
        raise HTTPException(404, "Page not found.")
    return app_shell()


@app.get("/dashboard/bloom-circle/{post_id}", include_in_schema=False)
def post_page(post_id: str):
    if not post_id.isdigit():
        raise HTTPException(404, "Page not found.")
    return app_shell()


# Bloom Circle moved into the dashboard; its old addresses still work.
@app.get("/bloom-circle", include_in_schema=False)
@app.get("/bloom-circle/{post_id}", include_in_schema=False)
def old_bloom_circle(post_id: str = ""):
    if post_id and not post_id.isdigit():
        raise HTTPException(404, "Page not found.")
    return RedirectResponse(f"/dashboard/bloom-circle/{post_id}".rstrip("/"))


@app.get("/{name}.html", include_in_schema=False)
def legacy_page(name: str):
    target = LEGACY_PAGES.get(f"{name}.html")
    if target is None:
        raise HTTPException(404, "Page not found.")
    return RedirectResponse(target)


@app.post("/api/auth/register", status_code=201, dependencies=[Depends(same_origin_json)])
def register(data: Registration, request: Request, response: Response):
    limit_auth(request, "register", 8)
    with HASH_SLOTS:
        password_hash = PASSWORDS.hash(data.password)
    with connection() as db:
        row = db.execute(
            """INSERT INTO users (full_name, email, phone, password_hash)
               VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING RETURNING id""",
            (data.full_name, data.email, data.phone, password_hash),
        ).fetchone()
        if row is None:
            raise HTTPException(409, "An account with this email already exists. Sign in to continue.")
        start_session(db, request, response, row["id"])
    return {"next": destination(False, None)}


@app.post("/api/auth/login", dependencies=[Depends(same_origin_json)])
def login(data: Login, request: Request, response: Response):
    limit_auth(request, "login", 15)
    limit_account(data.email)
    with connection() as db:
        user = db.execute(
            """SELECT users.id, password_hash, track, profiles.user_id AS profile_id
               FROM users LEFT JOIN profiles ON profiles.user_id = users.id WHERE email = ?""",
            (data.email,),
        ).fetchone()
    saved_hash = user["password_hash"] if user else request.app.state.dummy_hash
    try:
        with HASH_SLOTS:
            PASSWORDS.verify(saved_hash, data.password)
    except VerifyMismatchError:
        raise HTTPException(401, "Email or password is incorrect.") from None
    if user is None:
        raise HTTPException(401, "Email or password is incorrect.")
    forgive_account(data.email)
    with connection() as db:
        start_session(db, request, response, user["id"], data.remember)
    return {"next": destination(user["profile_id"] is not None, user["track"])}


@app.post("/api/auth/logout", status_code=204, dependencies=[Depends(same_origin_json)])
def logout(request: Request, response: Response):
    token = request.cookies.get(COOKIE)
    if token:
        with connection() as db:
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token),))
    response.delete_cookie(COOKIE, httponly=True, secure=SECURE_COOKIE or request.url.scheme == "https", samesite="lax")


@app.get("/api/me")
def me(user: Annotated[sqlite3.Row, Depends(require_user)]):
    profile = json.loads(user["answers"]) if user["answers"] is not None else None
    return {
        "full_name": user["full_name"], "email": user["email"], "track": user["track"], "profile": profile,
        # The allergens recognised in the free-text answer, so recipes and foods are left out by the same rule.
        "allergens": sorted(listed_allergens(profile["allergies"])) if profile else [],
    }


@app.put("/api/track", dependencies=[Depends(same_origin_json)])
def choose_track(data: TrackChoice, user: Annotated[sqlite3.Row, Depends(require_user)]):
    if user["answers"] is not None:
        raise HTTPException(409, "Your profile is already complete. Open your dashboard to continue.")
    with connection() as db:
        db.execute("UPDATE users SET track = ? WHERE id = ?", (data.track, user["id"]))
    return {"next": destination(False, data.track)}


@app.put("/api/profile", dependencies=[Depends(same_origin_json)])
def save_profile(
    data: Annotated[GeneralProfile | PMOSProfile, Body(discriminator="track")],
    user: Annotated[sqlite3.Row, Depends(require_user)],
):
    """Save the onboarding answers, the first time or as an edit. Changing the track here is allowed."""
    with connection() as db:
        accounts.save_profile(db, user["id"], data.model_dump(mode="json"))
    return {"next": destination(True, data.track)}


@app.delete("/api/profile", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_profile(
    request: Request,
    response: Response,
    user: Annotated[sqlite3.Row, Depends(require_user)],
):
    if user["answers"] is None:
        raise HTTPException(409, "Complete your profile before deleting it from the dashboard.")
    with connection() as db:
        # Foreign keys cascade to the profile and every session for this account.
        db.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    response.delete_cookie(
        COOKIE, httponly=True, secure=SECURE_COOKIE or request.url.scheme == "https", samesite="lax",
    )


def confirm_password(user, password: str):
    """Check the signed-in person's password again before a change to the account."""
    limit_account(user["email"])
    with connection() as db:
        saved = db.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
    try:
        with HASH_SLOTS:
            PASSWORDS.verify(saved["password_hash"], password)
    except VerifyMismatchError:
        # 403, not 401: the person is still signed in, only the password was wrong.
        raise HTTPException(403, "That password is not correct.") from None
    forgive_account(user["email"])


@app.put("/api/account", dependencies=[Depends(same_origin_json)])
def update_account(data: AccountDetails, request: Request, user: Annotated[sqlite3.Row, Depends(require_user)]):
    """Change the signed-in account's name, phone and email, after checking the password again."""
    # The demo account is recognised by its email, so a new one would also lift the block on changing its password.
    if user["email"] == DEMO_EMAIL and data.email != DEMO_EMAIL:
        raise HTTPException(403, "The demo account's email cannot be changed.")
    limit_auth(request, "update-account", 10)
    confirm_password(user, data.password)
    try:
        with connection() as db:
            db.execute(
                "UPDATE users SET full_name = ?, phone = ?, email = ? WHERE id = ?",
                (data.full_name, data.phone, data.email, user["id"]),
            )
    except IntegrityError:
        raise HTTPException(409, "Another account already uses this email.") from None
    return {"full_name": data.full_name, "phone": data.phone, "email": data.email}


@app.put("/api/account/password", status_code=204, dependencies=[Depends(same_origin_json)])
def change_password(data: PasswordChange, request: Request, user: Annotated[sqlite3.Row, Depends(require_user)]):
    """Set a new password after checking the current one, and sign out the account's other sessions."""
    if user["email"] == DEMO_EMAIL:
        raise HTTPException(403, "The demo account's password cannot be changed.")
    limit_auth(request, "change-password", 5)
    confirm_password(user, data.password)
    with HASH_SLOTS:
        password_hash = PASSWORDS.hash(data.new_password)
    with connection() as db:
        accounts.set_password(db, user["id"], password_hash, token_hash(request.cookies[COOKIE]))


@app.delete("/api/account", status_code=204, dependencies=[Depends(same_origin_json)])
def delete_account(
    data: AccountDeletion,
    request: Request,
    response: Response,
    user: Annotated[sqlite3.Row, Depends(require_user)],
):
    """Delete the signed-in account and everything saved for it, after checking the password again."""
    limit_auth(request, "delete-account", 5)
    confirm_password(user, data.password)
    with connection() as db:
        # Foreign keys cascade to the profile, every log, the chat history and every session.
        db.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    response.delete_cookie(
        COOKIE, httponly=True, secure=SECURE_COOKIE or request.url.scheme == "https", samesite="lax",
    )


@app.get("/api/check-ins")
def get_checkins(end_date: date, user: Annotated[sqlite3.Row, Depends(require_user)]):
    if user["answers"] is None:
        raise HTTPException(409, "Complete your profile to use daily check-ins.")
    start_date = date.fromordinal(max(1, end_date.toordinal() - 6))
    with connection() as db:
        entries = checkins.between(db, user["id"], start_date.isoformat(), end_date.isoformat())
    return {"entries": entries}


@app.put("/api/check-ins/{day}", dependencies=[Depends(same_origin_json)])
def save_checkin(day: date, data: DailyCheckIn, user: Annotated[sqlite3.Row, Depends(require_user)]):
    if user["answers"] is None:
        raise HTTPException(409, "Complete your profile to use daily check-ins.")
    answers = data.stored()
    with connection() as db:
        checkins.save(db, user["id"], day.isoformat(), answers)
    return {"day": day.isoformat(), **answers}
