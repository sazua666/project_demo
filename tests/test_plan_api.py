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

    def test_counts_weight_and_exercise_from_the_app_check_ins(self):
        owner, _ = self.register("owner@example.test", "pmos")
        other, _ = self.register("other@example.test", "pmos")

        def check_in(client, day, **values):
            self.assertEqual(self.request(client, f"/api/entries/{day}", "PUT", {"date": day, **values})[0], 200)

        check_in(other, "2026-12-09", weight=120)
        self.assertTrue(self.plan(owner)[1]["needs_weight"])
        check_in(owner, "2026-12-08", weight=66, exerciseMinutes=50)
        self.assertEqual(self.plan(owner)[1]["targets"]["weight_kg"], 66)
        self.weigh(owner, "2026-12-08", 70)  # same day: the app's check-in wins
        self.assertEqual(self.plan(owner)[1]["targets"]["weight_kg"], 66)
        self.weigh(owner, "2026-12-09", 71)
        self.assertEqual(self.plan(owner)[1]["targets"]["weight_kg"], 71)

        check_in(owner, "2026-12-06", exerciseMinutes=40)  # the Sunday before
        check_in(owner, "2026-11-29", exerciseMinutes=25)  # too old
        self.assertEqual(self.plan(owner)[1]["exercise"]["recent_minutes"], 40)

    def test_week_snaps_to_monday_and_is_repeatable(self):
        owner, _ = self.register("owner@example.test")
        self.weigh(owner, "2026-12-08", 65)
        plan = self.plan(owner)[1]
        self.assertEqual(self.plan(owner, "week_start=2026-12-10")[1], plan)
        self.assertEqual(plan["week_start"], WEEK)
        self.assertEqual([plan["meals"][0]["date"], plan["exercise"]["days"][6]["date"]], [WEEK, "2026-12-13"])
        self.assertNotEqual(self.plan(owner, f"week_start={WEEK}&variant=1")[1]["meals"], plan["meals"])

    def test_old_page_address_opens_the_food_guide(self):
        anonymous, _ = self.client()
        owner, _ = self.register("owner@example.test")
        for client in (anonymous, owner):
            self.assertTrue(self.request(client, "/plans.html")[3].endswith("/dashboard/food"))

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
