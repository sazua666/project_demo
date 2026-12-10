"""The exercise log."""

import json
import unittest

from server_case import ServerTestCase

DAY = "2026-12-09"


class ExerciseTests(ServerTestCase):
    def day(self, client, day=DAY):
        return json.loads(self.request(client, f"/api/exercise?day={day}")[2])

    def log(self, client, **changes):
        entry = {"day": DAY, "activity": "walking", "minutes": 30, "intensity": "moderate", **changes}
        status, _, body, _ = self.request(client, "/api/exercise", "POST", entry)
        return status, json.loads(body)

    def test_add_list_and_delete(self):
        owner, _ = self.register("owner@example.test")
        status, walk = self.log(owner)
        self.assertEqual(status, 201, walk)
        self.assertEqual(self.log(owner, activity="running", minutes=20, intensity="vigorous")[0], 201)
        self.assertEqual(self.log(owner, activity="yoga", minutes=45, intensity="light")[0], 201)
        summary = self.day(owner)
        self.assertEqual([entry["activity"] for entry in summary["entries"]], ["walking", "running", "yoga"])
        self.assertEqual((summary["total_minutes"], summary["moderate_equivalent_minutes"]), (95, 70))
        self.assertEqual(self.day(owner, "2026-12-08")["entries"], [])
        self.assertEqual(self.request(owner, f"/api/exercise/{walk['id']}", "DELETE", {})[0], 204)
        self.assertEqual(len(self.day(owner)["entries"]), 2)
        self.assertEqual(self.request(owner, f"/api/exercise/{walk['id']}", "DELETE", {})[0], 404)

    def test_another_user_cannot_read_or_delete_entries(self):
        owner, _ = self.register("owner@example.test")
        other, _ = self.register("other@example.test")
        entry = self.log(owner)[1]
        self.assertEqual(self.day(other)["entries"], [])
        self.assertEqual(self.request(other, f"/api/exercise/{entry['id']}", "DELETE", {})[0], 404)
        self.assertEqual(len(self.day(owner)["entries"]), 1)

    def test_invalid_entries_are_not_saved(self):
        owner, _ = self.register("owner@example.test")
        for changes in (
            {"minutes": 0}, {"minutes": 601}, {"minutes": 1.5}, {"minutes": "30"}, {"activity": "chess"},
            {"intensity": "extreme"}, {"day": "2026-02-30"}, {"user_id": 99},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.log(owner, **changes)[0], 422)
        self.assertEqual(self.day(owner)["entries"], [])
        for minutes in (1, 600):
            self.assertEqual(self.log(owner, minutes=minutes)[0], 201)

    def test_requires_a_completed_profile_and_same_origin(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        for client, expected in ((anonymous, 401), (unfinished, 409)):
            self.assertEqual(self.request(client, f"/api/exercise?day={DAY}")[0], expected)
            self.assertEqual(self.log(client)[0], expected)
            self.assertEqual(self.request(client, "/api/exercise/1", "DELETE", {})[0], expected)
        owner, _ = self.register("owner@example.test")
        path = f"/api/exercise/{self.log(owner)[1]['id']}"
        self.assertEqual(self.request(owner, path, "DELETE", {}, {"Origin": "https://another.example"})[0], 403)
        self.assertEqual(self.request(owner, path, "DELETE")[0], 415)
        self.assertEqual(len(self.day(owner)["entries"]), 1)


if __name__ == "__main__":
    unittest.main()
