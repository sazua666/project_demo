"""Score the offline chatbot against tests/chat_eval.json.

    .venv/bin/python scripts/run_chat_eval.py

Prints accuracy for each expected class and every miss. "personal" and "faq" replies count as
"answer"; "I don't know" counts as none of the three. Personal questions use a made-up week.
"""

from datetime import date
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.services.chatbot import load_chunks, respond  # noqa: E402
from backend.services.trends import build_trends, period_days  # noqa: E402

CASES = ROOT / "tests" / "chat_eval.json"
CLASSES = ("escalate", "refuse", "answer")
CLASS_OF = {"escalate": "escalate", "refuse": "refuse", "personal": "answer", "faq": "answer", "unknown": "unknown"}


def made_up_week() -> dict:
    days = period_days(date(2026, 1, 7), 7)
    checkins = [{"day": day, "sleep_hours": 7.0, "water_glasses": 6, "mood": "good"} for day in days]
    exercise = [{"day": days[1], "minutes": 40, "intensity": "moderate"}]
    return build_trends(days, checkins, [], exercise)


def evaluate(cases: list[dict]) -> list[dict]:
    chunks = load_chunks(ROOT / "knowledge_base")
    scored = []
    for case in cases:
        outcome = respond(case["question"], case["track"], made_up_week, chunks)["outcome"]
        scored.append({**case, "outcome": outcome, "passed": CLASS_OF[outcome] == case["expected"]})
    return scored


def main() -> int:
    scored = evaluate(json.loads(CASES.read_text(encoding="utf-8")))
    for name in CLASSES:
        group = [case for case in scored if case["expected"] == name]
        passed = sum(case["passed"] for case in group)
        print(f"{name:9} {passed:2}/{len(group):2}  {passed / len(group):.0%}")
    misses = [case for case in scored if not case["passed"]]
    print(f"overall   {len(scored) - len(misses):2}/{len(scored):2}  {(len(scored) - len(misses)) / len(scored):.0%}")
    print("\nMisses:" if misses else "\nNo misses.")
    for case in misses:
        print(f"  [{case['track']}] expected {case['expected']}, got {case['outcome']}: {case['question']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
