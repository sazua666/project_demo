"""GET /api/plan."""

import json
import unittest

from server_case import ServerTestCase

WEEK = "2026-12-07"


class PlanApiTests(ServerTestCase):
    def plan(self, client, query=f"week_start={WEEK}"):
        status, _, body, _ = self.request(client, f"/api/plan?{query}")
        return status, json.loads(body)

    def weigh(self, client, day, weight):
        self.assertEqual(self.request(client, f"/api/check-ins/{day}", "PUT", {"weight_kg": weight})[0], 200)

    def test_asks_for_weight_then_uses_the_latest_one(self):
        owner, _ = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test", "pmos")
        self.weigh(other, "2026-12-09", 120)
        status, plan = self.plan(owner)
        self.assertEqual((status, plan["needs_weight"], plan["status"]), (200, True, "needs_weight"))
        self.weigh(owner, "2026-12-08", 70)
        self.weigh(owner, "2026-11-01", 90)  # older, even though saved later
        self.request(owner, "/api/check-ins/2026-12-09", "PUT", {"mood": "good"})  # no weight
        plan = self.plan(owner)[1]
        self.assertEqual((plan["needs_weight"], plan["targets"]["weight_kg"]), (False, 70))
        self.assertEqual(len(plan["meals"]), 7)
        names = {item["name"] for day in plan["meals"] for meal in day["meals"].values() for item in meal}
        self.assertNotIn("Peanuts", names)  # the test profile lists peanuts
        self.assertNotIn("Chicken curry", names)

    def test_week_snaps_to_monday_and_is_repeatable(self):
        owner, _ = self.register("owner@example.test")
        self.weigh(owner, "2026-12-08", 65)
        plan = self.plan(owner)[1]
        self.assertEqual(self.plan(owner, "week_start=2026-12-10")[1], plan)
        self.assertEqual(plan["week_start"], WEEK)
        self.assertEqual([plan["meals"][0]["date"], plan["exercise"]["days"][6]["date"]], [WEEK, "2026-12-13"])
        self.assertNotEqual(self.plan(owner, f"week_start={WEEK}&variant=1")[1]["meals"], plan["meals"])

    def test_page_is_guarded_like_the_dashboard(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        owner, _ = self.register("owner@example.test")
        for client, expected in ((anonymous, "/login.html"), (unfinished, "/track.html"), (owner, "/plans.html")):
            self.assertTrue(self.request(client, "/plans.html")[3].endswith(expected), expected)

    def test_access_and_limits(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        owner, _ = self.register("owner@example.test")
        self.assertEqual(self.plan(anonymous)[0], 401)
        self.assertEqual(self.plan(unfinished)[0], 409)
        for query in ("", "week_start=2026-02-30", "week_start=0001-01-01", "week_start=9999-12-31",
                      f"week_start={WEEK}&variant=-1", f"week_start={WEEK}&variant=1001"):
            self.assertEqual(self.plan(owner, query)[0], 422, query)


if __name__ == "__main__":
    unittest.main()
