from contextlib import contextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import sqlite3

import psycopg

from database.load_foods import load_foods

from . import postgres

ROOT = Path(__file__).resolve().parents[1]
DATABASE = Path(os.getenv("PMOS_DB_PATH", str(ROOT / "data" / "pmos.sqlite3")))
IntegrityError = (sqlite3.IntegrityError, psycopg.IntegrityError)

USERS_TABLE = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    gender TEXT,
    password_hash TEXT NOT NULL,
    track TEXT CHECK (track IN ('pmos', 'general')),
    consented_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""

SCHEMA = USERS_TABLE + """
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    answers TEXT NOT NULL,
    completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daily_checkins (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    answers TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS auth_limits (
    client TEXT NOT NULL,
    action TEXT NOT NULL,
    window_start INTEGER NOT NULL,
    attempts INTEGER NOT NULL,
    PRIMARY KEY (client, action, window_start)
);

CREATE TABLE IF NOT EXISTS foods (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    region TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('breakfast', 'grain', 'protein', 'vegetable', 'snack')),
    diet_type TEXT NOT NULL CHECK (diet_type IN ('vegan', 'veg', 'egg', 'nonveg')),
    kcal REAL NOT NULL CHECK (kcal >= 0),
    carbs_g REAL NOT NULL CHECK (carbs_g >= 0),
    protein_g REAL NOT NULL CHECK (protein_g >= 0),
    fat_g REAL NOT NULL CHECK (fat_g >= 0),
    fibre_g REAL NOT NULL CHECK (fibre_g >= 0),
    default_serving_g REAL NOT NULL CHECK (default_serving_g > 0),
    pmos_tag TEXT NOT NULL CHECK (pmos_tag IN ('friendly', 'moderate', 'limit'))
);

CREATE TABLE IF NOT EXISTS food_allergens (
    food_id INTEGER NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
    allergen TEXT NOT NULL,
    PRIMARY KEY (food_id, allergen)
);

CREATE TABLE IF NOT EXISTS meal_logs (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL CHECK (day IS date(day)),
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    food_id INTEGER NOT NULL REFERENCES foods(id),
    quantity_g REAL NOT NULL CHECK (quantity_g > 0 AND quantity_g <= 2000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS meal_logs_user_day ON meal_logs(user_id, day);

CREATE TABLE IF NOT EXISTS exercise_logs (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL CHECK (day IS date(day)),
    activity TEXT NOT NULL CHECK (activity IN
        ('walking', 'yoga', 'cycling', 'running', 'strength', 'swimming', 'dance', 'other')),
    minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 600),
    intensity TEXT NOT NULL CHECK (intensity IN ('light', 'moderate', 'vigorous')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS exercise_logs_user_day ON exercise_logs(user_id, day);

CREATE TABLE IF NOT EXISTS cycle_logs (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL CHECK (start_date IS date(start_date)),
    end_date TEXT CHECK (end_date IS NULL OR (end_date IS date(end_date) AND end_date >= start_date)),
    flow TEXT CHECK (flow IN ('light', 'medium', 'heavy')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, start_date)
);

CREATE TABLE IF NOT EXISTS symptom_logs (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL CHECK (day IS date(day)),
    symptom TEXT NOT NULL CHECK (symptom IN
        ('acne', 'hair-changes', 'cramps', 'fatigue', 'mood-changes', 'bloating')),
    severity INTEGER NOT NULL CHECK (severity BETWEEN 0 AND 5),
    PRIMARY KEY (user_id, day, symptom)
);

CREATE TABLE IF NOT EXISTS chat_history (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    message TEXT NOT NULL,
    outcome TEXT CHECK (outcome IN ('escalate', 'refuse', 'personal', 'faq', 'unknown')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((role = 'user') = (outcome IS NULL))
);

CREATE INDEX IF NOT EXISTS chat_history_user ON chat_history(user_id, id);

-- One check-in per user and day from the PMOSathi app (sleep, stress, cycle dates, symptoms and so on).
-- The payload is validated by models.WellnessEntry before it is written.
CREATE TABLE IF NOT EXISTS wellness_entries (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL CHECK (day IS date(day)),
    payload TEXT NOT NULL CHECK (json_valid(payload) AND json_extract(payload, '$.date') = day),
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, day)
);

-- Bloom Circle, the anonymous community. Members appear only under a random nickname.
CREATE TABLE IF NOT EXISTS community_members (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nickname TEXT NOT NULL UNIQUE CHECK (length(nickname) BETWEEN 3 AND 40),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS community_posts (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic TEXT NOT NULL CHECK (topic IN ('general', 'diet-nutrition', 'fertility-ttc', 'mind-wellbeing',
                                         'skin-hair', 'movement', 'small-wins')),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 4 AND 120),
    body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
    hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS community_posts_listing ON community_posts(hidden, topic, id);

CREATE TABLE IF NOT EXISTS community_replies (
    id INTEGER PRIMARY KEY,
    post_id INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
    hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS community_replies_post ON community_replies(post_id, id);

CREATE TABLE IF NOT EXISTS community_hearts (
    post_id INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, user_id)
);

-- One report per person and post or reply. Enough reports hide the post or reply.
CREATE TABLE IF NOT EXISTS community_reports (
    post_id INTEGER REFERENCES community_posts(id) ON DELETE CASCADE,
    reply_id INTEGER REFERENCES community_replies(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('unkind', 'unsafe', 'spam', 'other')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((post_id IS NULL) <> (reply_id IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS community_reports_post ON community_reports(post_id, user_id) WHERE post_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS community_reports_reply ON community_reports(reply_id, user_id) WHERE reply_id IS NOT NULL;
"""


def database_url() -> str:
    """The PostgreSQL connection string, or "" to use the SQLite file. It holds a password: never print it."""
    return os.getenv("DATABASE_URL", "").strip()


def utc_now() -> str:
    """The current time in the format SQLite's CURRENT_TIMESTAMP gives."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


@contextmanager
def connection():
    if url := database_url():
        with postgres.connection(url) as db:
            yield db
        return
    db = sqlite3.connect(DATABASE, timeout=5)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def allow_unset_track():
    """Databases from earlier builds require a track at signup; it is now chosen after signup."""
    db = sqlite3.connect(DATABASE, timeout=5, isolation_level=None)
    try:
        track = next((row for row in db.execute("PRAGMA table_info(users)") if row[1] == "track"), None)
        if track is None or not track[3]:
            return
        # SQLite cannot drop NOT NULL in place, so rebuild the table. Foreign keys stay off so the
        # sessions and profiles rows that reference users are not cascaded away during the swap.
        db.execute("PRAGMA foreign_keys = OFF")
        db.execute("BEGIN IMMEDIATE")
        try:
            db.execute(USERS_TABLE.replace("TABLE IF NOT EXISTS users", "TABLE users_new"))
            db.execute(
                """INSERT INTO users_new (id, full_name, email, phone, gender, password_hash, track, consented_at)
                   SELECT id, full_name, email, phone, gender, password_hash, track, consented_at FROM users"""
            )
            db.execute("DROP TABLE users")
            db.execute("ALTER TABLE users_new RENAME TO users")
            db.execute("COMMIT")
        except BaseException:
            db.execute("ROLLBACK")
            raise
    finally:
        db.close()


def drop_food_source():
    """Databases from earlier builds keep a required note on each food, which is no longer filled in."""
    with connection() as db:
        if any(row["name"] == "source" for row in db.execute("PRAGMA table_info(foods)")):
            db.execute("ALTER TABLE foods DROP COLUMN source")


def init_database():
    if url := database_url():
        postgres.init(url, SCHEMA, load_foods)
        return
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    allow_unset_track()
    with connection() as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript(SCHEMA)
    drop_food_source()
    with connection() as db:
        load_foods(db)
