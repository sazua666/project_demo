from datetime import date
import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .services.chatbot import MAX_MESSAGE
from .services.cycle import MAX_PERIOD_DAYS, period_days

Track = Literal["pmos", "general"]
Gender = Literal["female", "male", "non-binary"]
Activity = Literal["mostly-seated", "light", "moderate", "very-active"]
Goal = Literal["fat-loss", "maintain", "muscle-gain", "eat-healthier"]
Diet = Literal["veg", "eggetarian", "non-veg"]
Food = Literal["vegetables", "pulses", "grains", "dairy", "eggs", "meat"]
Diagnosis = Literal["diagnosed", "suspected", "not-diagnosed", "prefer-not-to-say"]
Cycle = Literal["regular", "irregular", "absent", "unsure", "prefer-not-to-say"]
Symptom = Literal["acne", "hair-changes", "cramps", "fatigue", "mood-changes", "bloating"]
FoodCategory = Literal["breakfast", "grain", "protein", "vegetable", "snack"]
MealType = Literal["breakfast", "lunch", "dinner", "snack"]
ExerciseActivity = Literal["walking", "yoga", "cycling", "running", "strength", "swimming", "dance", "other"]
Intensity = Literal["light", "moderate", "vigorous"]
Flow = Literal["light", "medium", "heavy"]
Severity = Annotated[int, Field(ge=0, le=5, strict=True)]
CommunityTopic = Literal["general", "diet-nutrition", "fertility-ttc", "mind-wellbeing", "skin-hair", "movement", "small-wins"]
ReportReason = Literal["unkind", "unsafe", "spam", "other"]

EMAIL_PATTERN = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]{2,}")
PHONE_PATTERN = re.compile(r"\+?[0-9]{10,15}")
DIET_FOODS = {
    "veg": {"vegetables", "pulses", "grains", "dairy"},
    "eggetarian": {"vegetables", "pulses", "grains", "dairy", "eggs"},
    "non-veg": {"vegetables", "pulses", "grains", "dairy", "eggs", "meat"},
}


def strong_password(value: str) -> str:
    if len(value) < 8 or not all(
        re.search(pattern, value) for pattern in (r"[A-Z]", r"[a-z]", r"[0-9]", r"[^A-Za-z0-9\s]")
    ):
        raise ValueError("Use at least 8 characters with uppercase, lowercase, a number and a symbol.")
    return value


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Payload):
    email: str = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not EMAIL_PATTERN.fullmatch(value):
            raise ValueError("Enter a valid email address.")
        return value


class AccountDeletion(Payload):
    """The account's password, asked again before the account is deleted."""

    password: str = Field(min_length=1, max_length=128)


class Login(Credentials):
    remember: bool = False


class AccountDetails(Credentials):
    """Name, phone and email. To change them, password is the account's current password."""

    full_name: str = Field(max_length=100)
    phone: str = Field(max_length=25)

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2 or not any(character.isalpha() for character in value):
            raise ValueError("Enter your full name.")
        return value

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        number = re.sub(r"[\s()\-]", "", value)
        if not PHONE_PATTERN.fullmatch(number):
            raise ValueError("Enter a phone number with 10 to 15 digits.")
        return number


class Registration(AccountDetails):
    consent: Literal[True]

    @field_validator("consent", mode="before")
    @classmethod
    def require_consent(cls, value):
        if value is not True:
            raise ValueError("Consent is required to create an account.")
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return strong_password(value)


class PasswordChange(Payload):
    """The current password, asked again, and the new one."""

    password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return strong_password(value)

    @model_validator(mode="after")
    def check_changed(self):
        if self.new_password == self.password:
            raise ValueError("Choose a password that is different from the current one.")
        return self


class TrackChoice(Payload):
    track: Track


class DailyCheckIn(Payload):
    water_glasses: int = Field(default=0, ge=0, le=30, strict=True)
    mood: Literal["low", "okay", "good", "great"] | None = None
    habits: list[Literal["movement", "nutrition", "pause"]] = Field(default_factory=list, max_length=3)
    sleep_hours: float | None = Field(default=None, ge=0, le=24, strict=True, allow_inf_nan=False)
    weight_kg: float | None = Field(default=None, ge=20, le=300, strict=True, allow_inf_nan=False)
    fatigue: int | None = Field(default=None, ge=0, le=5, strict=True)

    @field_validator("habits")
    @classmethod
    def unique_habits(cls, value):
        return list(dict.fromkeys(value))

    def stored(self) -> dict:
        """Daily metrics left blank are not saved, so older entries keep their shape."""
        metrics = ("sleep_hours", "weight_kg", "fatigue")
        return self.model_dump(exclude={name for name in metrics if getattr(self, name) is None})


class MealEntry(Payload):
    day: date
    meal_type: MealType
    food_id: int = Field(ge=1, le=2**31, strict=True)
    quantity_g: float = Field(gt=0, le=2000, strict=True, allow_inf_nan=False)


class ExerciseEntry(Payload):
    day: date
    activity: ExerciseActivity
    minutes: int = Field(ge=1, le=600, strict=True)
    intensity: Intensity


class PeriodEntry(Payload):
    start_date: date
    end_date: date | None = None
    flow: Flow | None = None

    @model_validator(mode="after")
    def check_dates(self):
        today = date.today()
        if not date(2000, 1, 1) <= self.start_date <= today:
            raise ValueError("The start date must be between 2000 and today.")
        if self.end_date is not None:
            if self.end_date > today:
                raise ValueError("The end date cannot be in the future.")
            if self.end_date < self.start_date:
                raise ValueError("The end date cannot be before the start date.")
            if period_days(self.start_date, self.end_date) > MAX_PERIOD_DAYS:
                raise ValueError(f"A period longer than {MAX_PERIOD_DAYS} days looks like a typing mistake. Check the dates.")
        return self


class SymptomDay(Payload):
    """Everything logged for one day. It replaces what was saved before."""

    symptoms: dict[Symptom, Severity]


class DemoReset(Payload):
    """The browser's current day, so the demo data ends on it."""

    today: date
    only_if_old: bool = False  # keep data that already ends today, with any changes made to it


class ChatMessage(Payload):
    message: str = Field(max_length=MAX_MESSAGE)

    @field_validator("message")
    @classmethod
    def require_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Type a message first.")
        return value


EntrySymptom = Literal[
    "spotting", "cramps", "painful-periods", "breast-tenderness", "acne", "bloating", "headache",
    "fatigue", "mood-changes", "oily-skin", "dry-skin", "oily-hair", "dry-hair", "hair-fall", "hirsutism",
]
HairArea = Literal["face", "chin", "lower-belly", "chest", "back", "other"]
RedFlag = Literal[
    "heavy-bleeding", "heavy-bleeding-with-symptoms", "fainting", "severe-pelvic-pain",
    "fever-pelvic-pain", "possible-pregnancy-with-pain-or-bleeding", "rapid-hair-growth",
]
FoodPreference = Literal[
    "high-protein", "quick-meals", "budget-friendly", "north-indian", "south-indian", "dairy-free", "gluten-free",
]
EARLIEST_ENTRY = date(2000, 1, 1)
MAX_IMPORT_ENTRIES = 500


def unique(values: list) -> list:
    return list(dict.fromkeys(values))


class WellnessEntry(Payload):
    """One day's check-in from the app. Every answer is optional; the same rules as the browser's import check."""

    date: date
    age: int | None = Field(default=None, ge=8, le=120, strict=True)
    stress: int | None = Field(default=None, ge=1, le=5, strict=True)
    sleep: float | None = Field(default=None, ge=0, le=24, strict=True, allow_inf_nan=False)
    sleepQuality: Literal["poor", "fair", "good", "great"] | None = None
    water: float | None = Field(default=None, ge=0, le=15, strict=True, allow_inf_nan=False)
    steps: int | None = Field(default=None, ge=0, le=150000, strict=True)
    activity: Literal["low", "moderate", "high"] | None = None
    exerciseType: str = Field(default="", max_length=80)
    exerciseMinutes: int | None = Field(default=None, ge=0, le=1440, strict=True)
    weight: float | None = Field(default=None, ge=15, le=500, strict=True, allow_inf_nan=False)
    height: float | None = Field(default=None, ge=70, le=265, strict=True, allow_inf_nan=False)
    cycleRegularity: Literal["regular", "irregular", "unsure"] | None = None
    periodDate: date | None = None
    previousPeriodDate: date | None = None
    periodLength: int | None = Field(default=None, ge=1, le=90, strict=True)
    flow: Flow | None = None
    symptoms: list[EntrySymptom] = Field(default_factory=list, max_length=15)
    hairAreas: list[HairArea] = Field(default_factory=list, max_length=6)
    redFlags: list[RedFlag] = Field(default_factory=list, max_length=7)
    pregnancy: Literal["yes", "no", "unsure"] | None = None
    diet: Literal["vegetarian", "vegan", "eggetarian", "non-vegetarian"] | None = None
    foodPreferences: list[FoodPreference] = Field(default_factory=list, max_length=7)
    notes: str = Field(default="", max_length=600)

    @field_validator("symptoms", "hairAreas", "redFlags", "foodPreferences")
    @classmethod
    def no_repeats(cls, value):
        return unique(value)

    @field_validator("exerciseType", "notes")
    @classmethod
    def trim(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def check_dates(self):
        # One day of leeway: the browser's "today" can be ahead of the server's in another time zone.
        if not EARLIEST_ENTRY <= self.date <= date.fromordinal(date.today().toordinal() + 1):
            raise ValueError("The check-in date must be between 2000 and today.")
        for value, label in ((self.periodDate, "most recent period start"), (self.previousPeriodDate, "previous period start")):
            if value is not None and not EARLIEST_ENTRY <= value <= self.date:
                raise ValueError(f"The {label} must be on or before the check-in date.")
        if self.periodDate and self.previousPeriodDate and self.previousPeriodDate >= self.periodDate:
            raise ValueError("The previous period start must come before the most recent period start.")
        return self

    def stored(self) -> dict:
        return self.model_dump(mode="json")


class EntryImport(Payload):
    entries: list[WellnessEntry] = Field(max_length=MAX_IMPORT_ENTRIES)

    @model_validator(mode="after")
    def one_per_day(self):
        days = [entry.date for entry in self.entries]
        if len(days) != len(set(days)):
            raise ValueError("Keep one check-in per date and try again.")
        return self


class Profile(Payload):
    date_of_birth: date
    height_cm: float = Field(ge=50, le=275)
    gender: Gender
    diet: Diet
    allergies: str = Field(default="", max_length=240)
    food_preferences: list[Food] = Field(default_factory=list, max_length=6)
    activity: Activity

    @field_validator("date_of_birth")
    @classmethod
    def validate_birth_date(cls, value: date) -> date:
        today = date.today()
        age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
        if value > today or age > 120:
            raise ValueError("Enter a date of birth within the last 120 years.")
        return value

    @field_validator("allergies")
    @classmethod
    def clean_allergies(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def check_diet(self):
        if not set(self.food_preferences) <= DIET_FOODS[self.diet]:
            raise ValueError("Food preferences must match your diet.")
        self.food_preferences = list(dict.fromkeys(self.food_preferences))
        return self


class GeneralProfile(Profile):
    track: Literal["general"]
    goal: Goal


class PMOSProfile(Profile):
    track: Literal["pmos"]
    diagnosis: Diagnosis
    cycle_pattern: Cycle
    last_period: date | None = None
    symptoms: list[Symptom] = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def check_cycle(self):
        if self.gender == "male":
            raise ValueError("Choose female or non-binary for the PMOS track.")
        if self.last_period and not self.date_of_birth <= self.last_period <= date.today():
            raise ValueError("Your last period date must be between your date of birth and today.")
        self.symptoms = list(dict.fromkeys(self.symptoms))
        return self


class NewPost(Payload):
    """A Bloom Circle post. Text is trimmed; the title needs a few words."""

    topic: CommunityTopic
    title: str = Field(max_length=120)
    body: str = Field(max_length=2000)

    @field_validator("title")
    @classmethod
    def check_title(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 4:
            raise ValueError("Give your post a short title of at least 4 characters.")
        return value

    @field_validator("body")
    @classmethod
    def check_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Write a few words first.")
        return value


class NewReply(Payload):
    body: str = Field(max_length=1000)

    @field_validator("body")
    @classmethod
    def check_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Write a few words first.")
        return value


class Report(Payload):
    """Report one post or one reply."""

    post_id: int | None = Field(default=None, ge=1, le=2**63 - 1, strict=True)
    reply_id: int | None = Field(default=None, ge=1, le=2**63 - 1, strict=True)
    reason: ReportReason

    @model_validator(mode="after")
    def one_target(self):
        if (self.post_id is None) == (self.reply_id is None):
            raise ValueError("Report one post or one reply.")
        return self
