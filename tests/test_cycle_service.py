"""Cycle statistics and flags, on fixed dates."""

from datetime import date, timedelta
import unittest

from backend.services.cycle import FEW_CYCLES_MESSAGE, insights, overlaps

TODAY = date(2026, 12, 10)


def periods(*lengths, last=date(2026, 12, 1), end_days=None, flow=None):
    """Periods whose cycles have these lengths, ending with a start on `last`."""
    starts = [last]
    for length in reversed(lengths):
        starts.insert(0, starts[0] - timedelta(days=length))
    result = [{"start_date": day.isoformat(), "end_date": None, "flow": None} for day in starts]
    result[-1]["flow"] = flow
    if end_days:
        result[-1]["end_date"] = (last + timedelta(days=end_days - 1)).isoformat()
    return result


def codes(result):
    return [flag["code"] for flag in result["flags"]]


class CycleInsightTests(unittest.TestCase):
    def test_statistics(self):
        result = insights(periods(28, 41, 35, 52, 33), TODAY)
        self.assertEqual([cycle["days"] for cycle in result["cycles"]], [28, 41, 35, 52, 33])
        self.assertEqual(result["stats"], {"count": 5, "mean": 37.8, "sd": 9.2, "min": 28, "max": 52})
        self.assertEqual([cycle["position"] for cycle in result["cycles"]],
                         ["typical", "long", "typical", "long", "typical"])
        self.assertEqual((result["last_start"], result["days_since_last"]), ("2026-12-01", 9))
        self.assertIsNone(result["message"])

    def test_order_of_entry_does_not_matter(self):
        logged = periods(28, 41, 35)
        self.assertEqual(insights(logged[::-1], TODAY), insights(logged, TODAY))

    def test_statistics_need_three_cycles(self):
        for logged in ([], periods(), periods(28, 30)):
            result = insights(logged, TODAY)
            self.assertIsNone(result["stats"])
            self.assertEqual(result["message"], FEW_CYCLES_MESSAGE)
        self.assertIsNotNone(insights(periods(28, 30, 29), TODAY)["stats"])
        self.assertEqual(insights([], TODAY)["flags"], [])
        self.assertIsNone(insights([], TODAY)["days_since_last"])

    def test_range_flag_edges(self):
        for length, flagged in ((20, True), (21, False), (35, False), (36, True)):
            with self.subTest(length=length):
                self.assertEqual(codes(insights(periods(length), TODAY)), ["cycle_range"] if flagged else [])
        message = insights(periods(40, 28, 19), TODAY)["flags"][0]["message"]
        self.assertEqual(message, "2 logged cycles were outside the commonly cited 21 to 35 day range, "
                                  "worth discussing with a doctor.")

    def test_long_gap_flag(self):
        for days, flagged in ((90, False), (91, True)):
            with self.subTest(days=days):
                result = insights(periods(last=TODAY - timedelta(days=days)), TODAY)
                self.assertEqual(codes(result), ["long_gap"] if flagged else [])

    def test_bleeding_note(self):
        for changes, shown in (
            ({}, False), ({"flow": "medium"}, False), ({"flow": "heavy"}, True),
            ({"end_days": 7}, False), ({"end_days": 8}, True),
        ):
            with self.subTest(changes=changes):
                self.assertEqual(insights(periods(28, **changes), TODAY)["bleeding"]["show"], shown)

    def test_no_prediction(self):
        result = insights(periods(28, 41, 35, 52, 33), TODAY)
        self.assertEqual(set(result), {
            "period_count", "cycle_count", "cycles", "stats", "message", "last_start", "days_since_last",
            "flags", "bleeding", "typical_range",
        })
        for word in ("predict", "next", "expected", "ovulat", "fertil"):
            self.assertNotIn(word, str(result).lower())

    def test_overlap(self):
        logged = [{"start_date": "2026-11-01", "end_date": "2026-11-05"}, {"start_date": "2026-11-29", "end_date": None}]
        self.assertTrue(overlaps(date(2026, 11, 5), None, logged))
        self.assertTrue(overlaps(date(2026, 10, 30), date(2026, 11, 1), logged))
        self.assertTrue(overlaps(date(2026, 11, 28), date(2026, 11, 30), logged))
        self.assertFalse(overlaps(date(2026, 11, 6), date(2026, 11, 10), logged))
        # The same start date means the entry is being replaced, not overlapping itself.
        self.assertFalse(overlaps(date(2026, 11, 1), date(2026, 11, 7), logged))


if __name__ == "__main__":
    unittest.main()
