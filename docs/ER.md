# Database ER diagram

The schema in [backend/database.py](../backend/database.py): 13 SQLite tables.

```mermaid
erDiagram
    users ||--o{ sessions : "signs in with"
    users ||--o| profiles : "completes"
    users ||--o{ daily_checkins : "records"
    users ||--o{ meal_logs : "logs"
    users ||--o{ exercise_logs : "logs"
    users ||--o{ cycle_logs : "logs"
    users ||--o{ symptom_logs : "logs"
    users ||--o{ chat_history : "writes"
    users ||--o{ wellness_entries : "checks in with"
    foods ||--o{ food_allergens : "contains"
    foods ||--o{ meal_logs : "is eaten in"

    users {
        INTEGER id PK
        TEXT full_name
        TEXT email UK
        TEXT phone
        TEXT gender "unused: gender is saved in profiles.answers"
        TEXT password_hash "Argon2"
        TEXT track "pmos, general or empty"
        TEXT consented_at
    }
    sessions {
        TEXT token_hash PK
        INTEGER user_id FK
        INTEGER expires_at
    }
    profiles {
        INTEGER user_id PK, FK
        TEXT answers "JSON"
        TEXT completed_at
    }
    daily_checkins {
        INTEGER user_id PK, FK
        TEXT day PK
        TEXT answers "JSON: water, mood, habits, sleep, weight, fatigue"
        TEXT updated_at
    }
    auth_limits {
        TEXT client PK
        TEXT action PK
        INTEGER window_start PK
        INTEGER attempts
    }
    foods {
        INTEGER id PK
        TEXT name UK
        TEXT region
        TEXT category
        TEXT diet_type
        REAL kcal
        REAL carbs_g
        REAL protein_g
        REAL fat_g
        REAL fibre_g
        REAL default_serving_g
        TEXT pmos_tag
    }
    food_allergens {
        INTEGER food_id PK, FK
        TEXT allergen PK
    }
    meal_logs {
        INTEGER id PK
        INTEGER user_id FK
        TEXT day
        TEXT meal_type
        INTEGER food_id FK
        REAL quantity_g
        TEXT created_at
    }
    exercise_logs {
        INTEGER id PK
        INTEGER user_id FK
        TEXT day
        TEXT activity
        INTEGER minutes
        TEXT intensity
        TEXT created_at
    }
    cycle_logs {
        INTEGER id PK
        INTEGER user_id FK "unique with start_date"
        TEXT start_date
        TEXT end_date
        TEXT flow
        TEXT created_at
    }
    symptom_logs {
        INTEGER user_id PK, FK
        TEXT day PK
        TEXT symptom PK
        INTEGER severity "0 to 5"
    }
    chat_history {
        INTEGER id PK
        INTEGER user_id FK
        TEXT role "user or assistant"
        TEXT message
        TEXT outcome "assistant replies only"
        TEXT created_at
    }
    wellness_entries {
        INTEGER user_id PK, FK
        TEXT day PK
        TEXT payload "JSON check-in from the app"
        TEXT updated_at
    }
```

Notes:

- Every table that holds a user's data deletes its rows when the user is deleted (`ON DELETE CASCADE`). A food cannot be deleted while a meal log refers to it.
- `auth_limits` counts sign-in and sign-up attempts per client address. It is not linked to a user.
- Dates are `TEXT` in `YYYY-MM-DD` form.
- `wellness_entries` holds one app check-in per user and day: sleep, stress, water, steps, exercise, weight and height, cycle dates, symptoms, urgent-symptom answers, food preferences and notes. `models.WellnessEntry` validates it; a CHECK keeps the JSON date equal to `day`. The chat and `/api/trends` read its sleep, water, weight and exercise minutes ahead of `daily_checkins` and `exercise_logs` for the same day (`backend/services/entries.py`).
