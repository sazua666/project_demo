"""Chat endpoints: signed-in, per user, and stored history."""

from datetime import date
import json
import unittest

from server_case import ServerTestCase


class ChatApiTests(ServerTestCase):
    def say(self, client, message, status=200):
        result = self.request(client, "/api/chat", "POST", {"message": message})
        self.assertEqual(result[0], status, result[2])
        return json.loads(result[2])

    def history(self, client):
        return json.loads(self.request(client, "/api/chat/history")[2])["messages"]

    def test_a_reply_is_returned_and_both_sides_are_saved(self):
        owner, _ = self.register("owner@example.test", "pmos")
        sent = self.say(owner, "  Is there a PCOS diet?  ")
        self.assertEqual((sent["message"]["role"], sent["message"]["outcome"]), ("user", None))
        self.assertEqual(sent["message"]["message"], "Is there a PCOS diet?")
        self.assertEqual((sent["reply"]["role"], sent["reply"]["outcome"]), ("assistant", "faq"))
        self.assertIn("2023 international PCOS guideline", sent["reply"]["message"])
        self.assertNotIn("Source", sent["reply"]["message"])
        self.assertEqual(self.say(owner, "I fainted")["reply"]["outcome"], "escalate")
        self.assertEqual([row["outcome"] for row in self.history(owner)], [None, "faq", None, "escalate"])

    def test_personal_answers_use_only_the_signed_in_users_logs(self):
        owner, _ = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test")
        today = date.today().isoformat()
        self.assertEqual(self.request(owner, f"/api/check-ins/{today}", "PUT", {"water_glasses": 7})[0], 200)
        reply = self.say(owner, "How much water did I drink?")["reply"]["message"]
        self.assertIn("7 glasses", reply)
        for private in ("Example User", "owner@example.test"):
            self.assertNotIn(private, reply)
        self.assertIn("haven't logged any water", self.say(other, "How much water did I drink?")["reply"]["message"])
        self.assertEqual(len(self.history(other)), 2)

    def test_history_is_the_last_30_messages_oldest_first(self):
        owner, _ = self.register("owner@example.test")
        for index in range(17):
            self.say(owner, f"question {index}")
        rows = self.history(owner)
        self.assertEqual(len(rows), 30)
        self.assertEqual((rows[0]["message"], rows[-2]["message"]), ("question 2", "question 16"))
        self.assertEqual([row["id"] for row in rows], sorted(row["id"] for row in rows))

    def test_page_needs_a_signed_in_user(self):
        anonymous, _ = self.client()
        owner, _ = self.register("owner@example.test")
        self.assertTrue(self.request(anonymous, "/chat.html")[3].endswith("/login.html"))
        self.assertTrue(self.request(owner, "/chat.html")[3].endswith("/chat.html"))

    def test_bad_messages_are_refused(self):
        owner, _ = self.register("owner@example.test")
        for data in ({}, {"message": ""}, {"message": "   "}, {"message": "x" * 501}, {"message": 5},
                     {"message": "hello", "role": "assistant"}):
            with self.subTest(data=str(data)[:40]):
                self.assertEqual(self.request(owner, "/api/chat", "POST", data)[0], 422)
        self.assertEqual(self.history(owner), [])
        self.say(owner, "x" * 500)

    def test_needs_a_signed_in_user_with_a_profile_and_the_same_origin(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        for client, status in ((anonymous, 401), (unfinished, 409)):
            self.say(client, "hello", status)
            self.assertEqual(self.request(client, "/api/chat/history")[0], status)
        owner, _ = self.register("owner@example.test")
        data = {"message": "hello"}
        self.assertEqual(self.request(owner, "/api/chat", "POST", data, {"Origin": "https://another.example"})[0], 403)
        self.assertEqual(self.request(owner, "/api/chat", "POST")[0], 415)


if __name__ == "__main__":
    unittest.main()
