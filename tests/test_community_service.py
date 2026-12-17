"""Bloom Circle rules: nicknames, topics and moderation."""

import random
import typing
import unittest

from backend.models import CommunityTopic
from backend.services.community import (
    HOLD, REPORTS_TO_HIDE, TOPICS, UNKIND_MESSAGE, check_message, nickname, should_hide,
)
from backend.services.chatbot import ESCALATIONS


class CommunityRulesTest(unittest.TestCase):
    def test_topics_match_the_request_model(self):
        self.assertEqual(set(typing.get_args(CommunityTopic)), set(TOPICS))

    def test_nicknames_are_friendly_and_reveal_nothing(self):
        names = {nickname(random.Random(seed)) for seed in range(200)}
        self.assertGreater(len(names), 150)
        for name in names:
            adjective, noun, number = name.split(" ")
            self.assertTrue(adjective.isalpha() and noun.isalpha() and 10 <= int(number) <= 99, name)
        self.assertEqual(nickname(random.Random(7)), nickname(random.Random(7)))

    def test_ordinary_posts_go_through(self):
        for text in ("Does anyone else feel tired after 8 hours of sleep?", "Small win: three walks this week!",
                     "What do you eat for a quick high-protein breakfast?"):
            with self.subTest(text):
                self.assertIsNone(check_message(text))

    def test_someone_in_danger_is_held_and_shown_help(self):
        kind, message = check_message("I want to kill myself, nothing helps")
        self.assertEqual(kind, "held")
        self.assertIn("14416", message)
        self.assertIn("self_harm", HOLD)

    def test_unkind_words_are_refused(self):
        for text in ("You are so stupid", "Nobody cares about your cramps", "you're fat, eat less"):
            with self.subTest(text):
                self.assertEqual(check_message(text), ("unkind", UNKIND_MESSAGE))

    def test_other_warning_signs_are_published_with_a_care_note(self):
        kind, message = check_message("I have very heavy bleeding and I am soaking a pad every hour")
        self.assertEqual(kind, "care")
        self.assertIn(message, ESCALATIONS.values())

    def test_three_reports_hide_a_post(self):
        self.assertEqual(REPORTS_TO_HIDE, 3)
        self.assertFalse(should_hide(2))
        self.assertTrue(should_hide(3))


if __name__ == "__main__":
    unittest.main()
