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
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .database import ROOT, connection, init_database
from .deps import (
    COOKIE, PASSWORDS, SECURE_COOKIE, current_user, destination, limit_auth,
    require_user, same_origin_json, start_session, token_hash,
)
from .models import DailyCheckIn, GeneralProfile, Login, PMOSProfile, Registration, TrackChoice
from .repos import checkins
from .routers import chat, cycle, exercise, foods, insights, meals, plans, trends

FRONTEND = ROOT / "frontend"
HASH_SLOTS = BoundedSemaphore(3)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    app.state.dummy_hash = PASSWORDS.hash(secrets.token_urlsafe(24))
    yield


# The built-in API reference pages load scripts from a CDN, so they are off.
app = FastAPI(title="PMOS Wellness Companion", lifespan=lifespan, docs_url=None, redoc_url=None)
app.mount("/assets", StaticFiles(directory=FRONTEND / "assets"), name="assets")
app.include_router(foods.router)
app.include_router(meals.router)
app.include_router(exercise.router)
app.include_router(trends.router)
app.include_router(plans.router)
app.include_router(cycle.router)
app.include_router(insights.router)
app.include_router(chat.router)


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


def page(name: str):
    return FileResponse(FRONTEND / name)


def profile_page(user: sqlite3.Row | None, name: str):
    """A page that needs a signed-in user with a completed profile."""
    if user is None:
        return RedirectResponse("/login.html")
    if user["answers"] is None:
        return RedirectResponse("/onboarding.html")
    return page(name)


@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
def landing():
    return page("index.html")


@app.get("/login.html", include_in_schema=False)
def login_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    if user is not None:
        return RedirectResponse(destination(user["answers"] is not None, user["track"]))
    return page("login.html")


@app.get("/onboarding.html", include_in_schema=False)
def onboarding_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    if user is None:
        return RedirectResponse("/login.html")
    if user["answers"] is not None:
        return RedirectResponse("/dashboard.html")
    if user["track"] is None:
        return RedirectResponse("/track.html")
    return page("onboarding.html")


@app.get("/track.html", include_in_schema=False)
def track_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    if user is None:
        return RedirectResponse("/login.html")
    if user["answers"] is not None:
        return RedirectResponse("/dashboard.html")
    return page("track.html")


@app.get("/dashboard.html", include_in_schema=False)
def dashboard_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    return profile_page(user, "dashboard.html")


@app.get("/log.html", include_in_schema=False)
def log_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    return profile_page(user, "log.html")


@app.get("/trends.html", include_in_schema=False)
def trends_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    return profile_page(user, "trends.html")


@app.get("/plans.html", include_in_schema=False)
def plans_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    return profile_page(user, "plans.html")


@app.get("/chat.html", include_in_schema=False)
def chat_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    return profile_page(user, "chat.html")


@app.get("/cycle.html", include_in_schema=False)
def cycle_page(user: Annotated[sqlite3.Row | None, Depends(current_user)]):
    # Cycle tracking is part of the PMOS track only.
    if user is not None and user["answers"] is not None and user["track"] != "pmos":
        return RedirectResponse("/dashboard.html")
    return profile_page(user, "cycle.html")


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
    return {
        "full_name": user["full_name"], "email": user["email"], "track": user["track"],
        "profile": json.loads(user["answers"]) if user["answers"] is not None else None,
    }


@app.put("/api/track", dependencies=[Depends(same_origin_json)])
def choose_track(data: TrackChoice, user: Annotated[sqlite3.Row, Depends(require_user)]):
    if user["answers"] is not None:
        raise HTTPException(409, "Your profile is already complete. Open your dashboard to continue.")
    with connection() as db:
        db.execute("UPDATE users SET track = ? WHERE id = ?", (data.track, user["id"]))
    return {"next": destination(False, data.track)}


@app.put("/api/profile", dependencies=[Depends(same_origin_json)])
def complete_profile(
    data: Annotated[GeneralProfile | PMOSProfile, Body(discriminator="track")],
    user: Annotated[sqlite3.Row, Depends(require_user)],
):
    if user["track"] is None:
        raise HTTPException(422, "Choose a wellness track before completing your profile.")
    if data.track != user["track"]:
        raise HTTPException(422, "The profile must match your selected wellness track.")
    answers = json.dumps(data.model_dump(mode="json"), sort_keys=True)
    with connection() as db:
        db.execute(
            "INSERT INTO profiles (user_id, answers) VALUES (?, ?) ON CONFLICT(user_id) DO NOTHING",
            (user["id"], answers),
        )
        saved = db.execute("SELECT answers FROM profiles WHERE user_id = ?", (user["id"],)).fetchone()
        if saved["answers"] != answers:
            raise HTTPException(409, "Your profile is already complete. Open your dashboard to continue.")
    return {"next": destination(True, user["track"])}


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
