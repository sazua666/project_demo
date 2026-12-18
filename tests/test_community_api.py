"""Bloom Circle against a real server and an isolated database."""

from contextlib import closing
import json
import sqlite3
import unittest

from server_case import ServerTestCase

POST = {"topic": "mind-wellbeing", "title": "PMOS fatigue", "body": "Does anyone else feel tired all day?"}


class CommunityApiTests(ServerTestCase):
    def post(self, client, data=POST, status=201):
        result = self.request(client, "/api/community/posts", "POST", data)
        self.assertEqual(result[0], status, result[2])
        return json.loads(result[2])

    def listing(self, client, query=""):
        status, _, body, _ = self.request(client, f"/api/community/posts{query}")
        self.assertEqual(status, 200, body)
        return json.loads(body)

    def test_reading_needs_a_session_and_shows_nicknames_only(self):
        owner, _ = self.register("owner@example.test", complete=False)
        created = self.post(owner)["post"]
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/community/posts")[0], 401)
        self.assertEqual(self.request(anonymous, f"/api/community/posts/{created['id']}")[0], 401)
        member, _ = self.register("member@example.test", complete=False)
        listing = self.listing(member)
        self.assertEqual([post["id"] for post in listing["posts"]], [created["id"]])
        text = json.dumps(listing)
        for private in ("owner@example.test", "Example User", "user_id", "9876543210"):
            self.assertNotIn(private, text)
        post = listing["posts"][0]
        self.assertEqual((post["mine"], post["hearted"], post["replies"], post["hearts"]), (False, False, 0, 0))
        self.assertRegex(post["nickname"], r"^[A-Z][a-z]+ [A-Z][a-z]+ \d\d$")
        self.assertIn({"id": "fertility-ttc", "label": "Fertility & TTC"}, listing["topics"])
        self.assertTrue(self.listing(owner)["posts"][0]["mine"])

    def test_the_same_member_keeps_one_nickname(self):
        owner, _ = self.register("owner@example.test", complete=False)
        name = json.loads(self.request(owner, "/api/community/me")[2])["nickname"]
        self.assertEqual(self.post(owner)["post"]["nickname"], name)
        self.assertEqual(json.loads(self.request(owner, "/api/community/me")[2])["nickname"], name)

    def test_topics_filter_and_pages(self):
        owner, _ = self.register("owner@example.test", complete=False)
        with closing(sqlite3.connect(self.database)) as db, db:
            user_id = db.execute("SELECT id FROM users").fetchone()[0]
            db.execute("INSERT INTO community_members (user_id, nickname) VALUES (?, 'Calm Lotus 10')", (user_id,))
            for index in range(23):
                db.execute("INSERT INTO community_posts (user_id, topic, title, body) VALUES (?, ?, ?, 'Body')",
                           (user_id, "small-wins" if index % 2 else "general", f"Post number {index}"))
        first = self.listing(owner)
        self.assertEqual(len(first["posts"]), 20)
        rest = self.listing(owner, f"?before={first['next_before']}")
        self.assertEqual(len(rest["posts"]), 3)
        self.assertIsNone(rest["next_before"])
        wins = self.listing(owner, "?topic=small-wins")
        self.assertTrue(wins["posts"] and all(post["topic"] == "small-wins" for post in wins["posts"]))
        self.assertEqual(self.request(owner, "/api/community/posts?topic=gossip")[0], 422)

    def test_reply_heart_and_delete_your_own(self):
        owner, _ = self.register("owner@example.test", complete=False)
        friend, _ = self.register("friend@example.test", complete=False)
        post_id = self.post(owner)["post"]["id"]
        reply = self.request(friend, f"/api/community/posts/{post_id}/replies", "POST", {"body": "You are not alone."})
        self.assertEqual(reply[0], 201, reply[2])
        reply_id = json.loads(reply[2])["reply"]["id"]
        heart = self.request(friend, f"/api/community/posts/{post_id}/heart", "PUT", {})
        self.assertEqual(json.loads(heart[2]), {"hearts": 1, "hearted": True})
        self.assertEqual(json.loads(self.request(friend, f"/api/community/posts/{post_id}/heart", "PUT", {})[2])["hearts"], 1)
        detail = json.loads(self.request(owner, f"/api/community/posts/{post_id}")[2])
        self.assertEqual((detail["post"]["replies"], detail["post"]["hearts"]), (1, 1))
        self.assertEqual(detail["replies"][0]["body"], "You are not alone.")
        self.assertFalse(detail["replies"][0]["mine"])
        self.assertEqual(self.request(owner, f"/api/community/replies/{reply_id}", "DELETE", {})[0], 404)
        self.assertEqual(self.request(friend, f"/api/community/posts/{post_id}", "DELETE", {})[0], 404)
        self.assertEqual(json.loads(self.request(friend, f"/api/community/posts/{post_id}/heart", "DELETE", {})[2]), {"hearts": 0, "hearted": False})
        self.assertEqual(self.request(friend, f"/api/community/replies/{reply_id}", "DELETE", {})[0], 204)
        self.assertEqual(self.request(owner, f"/api/community/posts/{post_id}", "DELETE", {})[0], 204)
        self.assertEqual(self.request(owner, f"/api/community/posts/{post_id}")[0], 404)

    def test_someone_in_danger_is_held_and_unkind_words_refused(self):
        owner, _ = self.register("owner@example.test", complete=False)
        held = self.post(owner, {**POST, "body": "I want to end my life"}, status=200)
        self.assertTrue(held["held"])
        self.assertIn("14416", held["message"])
        status, _, body, _ = self.request(owner, "/api/community/posts", "POST", {**POST, "body": "You are all so stupid"})
        self.assertEqual(status, 422)
        self.assertIn("kind space", json.loads(body)["detail"])
        care = self.post(owner, {**POST, "body": "Very heavy bleeding, soaking a pad every hour. Is this normal?"})
        self.assertIn("care", care)
        self.assertEqual(len(self.listing(owner)["posts"]), 1)

    def test_three_reports_hide_a_post_and_you_cannot_report_yourself(self):
        owner, _ = self.register("owner@example.test", complete=False)
        post_id = self.post(owner)["post"]["id"]
        self.assertEqual(self.request(owner, "/api/community/reports", "POST", {"post_id": post_id, "reason": "spam"})[0], 422)
        for number in range(3):
            reporter, _ = self.register(f"reporter{number}@example.test", complete=False)
            # A second report from the same person does not count twice.
            for _ in range(1 if number == 2 else 2):
                self.assertEqual(self.request(reporter, "/api/community/reports", "POST", {"post_id": post_id, "reason": "unkind"})[0], 200)
            visible = [post["id"] for post in self.listing(owner)["posts"]]
            self.assertEqual(visible, [] if number == 2 else [post_id])
        self.assertEqual(self.request(owner, f"/api/community/posts/{post_id}")[0], 404)

    def test_bad_requests_are_refused(self):
        owner, _ = self.register("owner@example.test", complete=False)
        for data in ({**POST, "topic": "gossip"}, {**POST, "title": "Hi"}, {**POST, "body": "   "},
                     {**POST, "body": "x" * 2001}, {**POST, "user_id": 1}):
            with self.subTest(data=str(data)[:60]):
                self.assertEqual(self.request(owner, "/api/community/posts", "POST", data)[0], 422)
        self.assertEqual(self.request(owner, "/api/community/reports", "POST", {"reason": "spam"})[0], 422)
        self.assertEqual(self.request(owner, "/api/community/reports", "POST", {"post_id": 1, "reply_id": 1, "reason": "spam"})[0], 422)
        self.assertEqual(self.request(owner, "/api/community/posts/999/replies", "POST", {"body": "Hello"})[0], 404)
        self.assertEqual(self.listing(owner)["posts"], [])

    def test_writing_needs_a_session_and_the_same_origin(self):
        anonymous, _ = self.client()
        self.assertEqual(self.request(anonymous, "/api/community/posts", "POST", POST)[0], 401)
        self.assertEqual(self.request(anonymous, "/api/community/me")[0], 401)
        owner, _ = self.register("owner@example.test", complete=False)
        self.assertEqual(self.request(owner, "/api/community/posts", "POST", POST, {"Origin": "https://another.example"})[0], 403)
        self.assertEqual(self.request(owner, "/api/community/posts", "POST")[0], 415)
        post_id = self.post(owner)["post"]["id"]
        self.assertEqual(self.request(anonymous, f"/api/community/posts/{post_id}/heart", "PUT", {})[0], 401)
        self.assertEqual(self.request(owner, f"/api/community/posts/{post_id}/heart", "PUT", {}, {"Sec-Fetch-Site": "cross-site"})[0], 403)

    def test_posting_has_a_limit(self):
        owner, _ = self.register("owner@example.test", complete=False)
        for _ in range(10):
            self.post(owner)
        self.assertEqual(self.request(owner, "/api/community/posts", "POST", POST)[0], 429)


if __name__ == "__main__":
    unittest.main()
