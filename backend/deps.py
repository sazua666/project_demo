"""Shared request helpers for main.py and routers. Must not import from backend.main."""

from hashlib import sha256
import os
import secrets
import sqlite3
from time import time
from typing import Annotated

from argon2 import PasswordHasher
from fastapi import Depends, HTTPException, Request, Response

from .database import connection

COOKIE = "pmos_session"
SECURE_COOKIE = os.getenv("PMOS_SECURE_COOKIE") == "1"
AUTH_WINDOW = 15 * 60
ACCOUNT_ATTEMPTS = 30
PASSWORDS = PasswordHasher()


def same_origin_json(request: Request):
    origin = request.headers.get("origin")
    expected_origin = f"{request.url.scheme}://{request.url.netloc}"
    if (origin and origin != expected_origin) or request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(403, "Send this request from the PMOS site.")
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise HTTPException(415, "Send the request as JSON.")


def limit_auth(request: Request, action: str, maximum: int):
    """Limit attempts from one address."""
    count_attempt(request.client.host if request.client else "local", action, maximum)


def account_key(email: str) -> str:
    """Names the account in auth_limits without storing the email there. It never looks like an address."""
    return f"account:{sha256(email.strip().lower().encode()).hexdigest()}"


def limit_account(email: str):
    """Limit wrong passwords for one account, whatever addresses they come from.

    Each try is counted before the password is checked, so tries sent together cannot slip past;
    forgive_account() takes a right one off again. An unknown email is counted the same way.
    """
    count_attempt(account_key(email), "password", ACCOUNT_ATTEMPTS)


def forgive_account(email: str):
    with connection() as db:
        db.execute(
            "UPDATE auth_limits SET attempts = attempts - 1 WHERE client = ? AND action = 'password' AND attempts > 0",
            (account_key(email),),
        )


def count_attempt(client: str, action: str, maximum: int):
    now = int(time())
    window = now - now % AUTH_WINDOW
    with connection() as db:
        db.execute("DELETE FROM auth_limits WHERE window_start < ?", (window,))
        row = db.execute(
            """INSERT INTO auth_limits (client, action, window_start, attempts) VALUES (?, ?, ?, 1)
               ON CONFLICT(client, action, window_start) DO UPDATE SET attempts = auth_limits.attempts + 1
               RETURNING attempts""",
            (client, action, window),
        ).fetchone()
    if row["attempts"] > maximum:
        retry = str(window + AUTH_WINDOW - now)
        raise HTTPException(429, "Too many attempts. Try again in a few minutes.", headers={"Retry-After": retry})


def token_hash(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def current_user(request: Request) -> sqlite3.Row | None:
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    with connection() as db:
        return db.execute(
            """SELECT users.id, full_name, email, phone, track, profiles.answers
               FROM sessions JOIN users ON users.id = sessions.user_id
               LEFT JOIN profiles ON profiles.user_id = users.id
               WHERE token_hash = ? AND expires_at > ?""",
            (token_hash(token), int(time())),
        ).fetchone()


def require_user(user: Annotated[sqlite3.Row | None, Depends(current_user)]) -> sqlite3.Row:
    if user is None:
        raise HTTPException(401, "Please sign in to continue.")
    return user


def require_profile(user: Annotated[sqlite3.Row, Depends(require_user)]) -> sqlite3.Row:
    if user["answers"] is None:
        raise HTTPException(409, "Complete your profile to use your logs.")
    return user


def require_pmos(user: Annotated[sqlite3.Row, Depends(require_profile)]) -> sqlite3.Row:
    if user["track"] != "pmos":
        raise HTTPException(403, "Cycle tracking is part of the PMOS track.")
    return user


def start_session(db, request: Request, response: Response, user_id: int, remember: bool = False):
    token = secrets.token_urlsafe(32)
    lifetime = 30 * 86400 if remember else 12 * 3600
    now = int(time())
    db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
    old_token = request.cookies.get(COOKIE)
    if old_token:
        db.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(old_token),))
    db.execute(
        "INSERT INTO sessions VALUES (?, ?, ?)",
        (token_hash(token), user_id, now + lifetime),
    )
    response.set_cookie(
        COOKIE, token, httponly=True, secure=SECURE_COOKIE or request.url.scheme == "https",
        samesite="lax", max_age=lifetime if remember else None,
    )


def destination(complete: bool, track: str | None) -> str:
    if complete:
        return "/dashboard.html"
    return "/onboarding.html" if track else "/track.html"
