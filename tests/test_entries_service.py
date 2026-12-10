"""Reading the app's check-ins as daily metrics and exercise rows. Pure functions, no server."""

import unittest

from backend.services.entries import checkin_values, merge_checkins, merge_exercise


class EntriesServiceTests(unittest.TestCase):
    def test_only_logged_values_are_read(self):
        self.assertEqual(checkin_values({"date": "2026-12-01", "sleep": None, "water": None}), {})
        self.assertEqual(checkin_values({"date": "2026-12-01", "sleep": 6.5, "weight": 60.2, "water": 1.6}),
                         {"sleep_hours": 6.5, "weight_kg": 60.2, "water_glasses": 6})

    def test_entries_win_for_their_own_values_and_older_check_ins_fill_the_rest(self):
        checkins = [
            {"day": "2026-12-01", "water_glasses": 3, "mood": "good", "sleep_hours": 8},
            {"day": "2026-12-03", "water_glasses": 5},
        ]
        entries = [{"date": "2026-12-01", "water": 2.0, "sleep": None}, {"date": "2026-12-02", "sleep": 7}]
        self.assertEqual(merge_checkins(checkins, entries), [
            {"day": "2026-12-01", "water_glasses": 8, "mood": "good", "sleep_hours": 8},
            {"day": "2026-12-02", "sleep_hours": 7},
            {"day": "2026-12-03", "water_glasses": 5},
        ])
        self.assertEqual(merge_checkins(checkins, []), checkins)

    def test_entry_minutes_replace_that_days_sessions_so_nothing_counts_twice(self):
        sessions = [
            {"day": "2026-12-01", "minutes": 30, "intensity": "vigorous"},
            {"day": "2026-12-02", "minutes": 20, "intensity": "light"},
        ]
        entries = [{"date": "2026-12-01", "exerciseMinutes": 45}, {"date": "2026-12-03", "exerciseMinutes": 0},
                   {"date": "2026-12-04", "exerciseMinutes": None}]
        self.assertEqual(merge_exercise(sessions, entries), [
            {"day": "2026-12-01", "minutes": 45, "intensity": "moderate"},
            {"day": "2026-12-02", "minutes": 20, "intensity": "light"},
        ])


if __name__ == "__main__":
    unittest.main()
