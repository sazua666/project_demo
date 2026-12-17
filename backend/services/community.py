"""Bloom Circle rules: topics, nicknames and gentle moderation. Pure functions, no database or web code."""

import random
import re

from .chatbot import ESCALATIONS, normalise, red_flag

TOPICS = {
    "general": "General discussion",
    "diet-nutrition": "Diet & nutrition",
    "fertility-ttc": "Fertility & TTC",
    "mind-wellbeing": "Mind & well-being",
    "skin-hair": "Skin & hair",
    "movement": "Movement",
    "small-wins": "Small wins",
}
PAGE_SIZE = 20
REPORTS_TO_HIDE = 3

ADJECTIVES = (
    "Calm", "Gentle", "Brave", "Kind", "Bright", "Quiet", "Hopeful", "Sunny", "Steady", "Warm", "Bold", "Soft",
    "Golden", "Patient", "Curious", "Cheerful", "Graceful", "Serene", "Radiant", "Tender",
)
NOUNS = (
    "Lotus", "Jasmine", "Marigold", "Tulsi", "Lily", "Orchid", "Fern", "Willow", "Sparrow", "Moon", "River", "Dawn",
    "Peacock", "Mango", "Saffron", "Hibiscus", "Koel", "Meadow", "Rain", "Champa",
)

# Words that hurt rather than support. Matched on normalised text (lower case, no punctuation).
UNKIND = re.compile(
    r"\b(stupid|idiot|idiots|dumb|moron|loser|losers|pathetic|disgusting|ugly|worthless|shut up|hate you|"
    r"nobody cares|no one cares|fat cow|you are fat|youre fat|so fat|lazy pig|attention seeker|drama queen|"
    r"kill yourself|go die)\b"
)
UNKIND_MESSAGE = "Bloom Circle is a kind space. Please reword this so it supports rather than hurts. Thank you."

# Red flags that mean someone may be in danger right now: the post is held and the author sees help.
# Other red flags (heavy bleeding, severe pain, pregnancy) are published, with a care note for the author.
HOLD = {"self_harm", "fainting_chest", "starvation"}
HELD_NOTE = "We have not shared this yet, because it sounds like you may need support right now. "


def nickname(rng: random.Random) -> str:
    """A friendly random name such as "Calm Lotus 27". It never contains anything about the person."""
    return f"{rng.choice(ADJECTIVES)} {rng.choice(NOUNS)} {rng.randint(10, 99)}"


def check_message(text: str) -> tuple[str, str] | None:
    """What to do with a post or reply before it is saved.

    ("held", message): not saved; the author is shown help.
    ("unkind", message): not saved; the author is asked to reword it.
    ("care", message): saved; the author is also shown a care note.
    None: saved as it is.
    """
    clean = normalise(text)
    kind = red_flag(clean)
    if kind in HOLD:
        return "held", HELD_NOTE + ESCALATIONS[kind]
    if UNKIND.search(clean):
        return "unkind", UNKIND_MESSAGE
    if kind:
        return "care", ESCALATIONS[kind]
    return None


def should_hide(reports: int) -> bool:
    return reports >= REPORTS_TO_HIDE
