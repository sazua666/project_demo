"""Food loader, tag rule, food search and the meal log."""

from contextlib import closing
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from backend.database import SCHEMA, init_database
from backend.services.food_filters import listed_allergens
from backend.services.nutrition import kcal_share, pmos_tag
from database.load_foods import COLUMNS, load_foods
from server_case import ServerTestCase

DAY = "2026-12-09"


class LoaderTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript(SCHEMA)
        self.addCleanup(self.db.close)

    def rows(self, query):
        return self.db.execute(query).fetchall()

    def test_loading_twice_keeps_36_foods_with_the_same_ids(self):
        load_foods(self.db)
        before = self.rows("SELECT id, name FROM foods ORDER BY id")
        load_foods(self.db)
        self.assertEqual(len(before), 36)
        self.assertEqual(self.rows("SELECT id, name FROM foods ORDER BY id"), before)
        self.assertEqual(self.rows("SELECT COUNT(*) FROM food_allergens"), [(11,)])

    def test_serving_sizes_follow_the_documented_assumptions(self):
        load_foods(self.db)
        servings = dict(self.rows("SELECT name, default_serving_g FROM foods"))
        for name, grams in (
            ("Vegetable poha", 200), ("Masoor dal", 150), ("Cooked white rice", 150), ("Ragi roti", 70),
            ("Palak sabzi", 100), ("Guava", 100), ("Peanuts", 25), ("Roasted chana", 25),
        ):
            self.assertEqual(servings[name], grams, name)

    def test_an_older_database_loses_the_food_note_and_keeps_meals(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        old = Path(folder.name, "old.sqlite3")
        with closing(sqlite3.connect(old)) as db, db:
            db.executescript(SCHEMA)
            load_foods(db)
            db.execute("ALTER TABLE foods ADD COLUMN source TEXT NOT NULL DEFAULT 'old note'")
            db.execute("INSERT INTO users (full_name, email, phone, password_hash) VALUES ('A', 'a@x.test', '1', 'h')")
            db.execute("INSERT INTO meal_logs (user_id, day, meal_type, food_id, quantity_g) "
                       "SELECT users.id, '2026-01-01', 'lunch', foods.id, 100 FROM users, foods LIMIT 1")
        with patch("backend.database.DATABASE", old):
            init_database()
        with closing(sqlite3.connect(old)) as db:
            self.assertNotIn("source", [row[1] for row in db.execute("PRAGMA table_info(foods)")])
            self.assertEqual(db.execute("SELECT COUNT(*) FROM meal_logs").fetchone(), (1,))
            self.assertEqual(db.execute("SELECT COUNT(*) FROM foods").fetchone(), (36,))

    def test_one_bad_row_loads_nothing(self):
        good = "Test food,India,snack,vegan,,10,1,1,1,1"
        for bad in (
            "Bad,India,dessert,vegan,,10,1,1,1,1", "Bad,India,snack,vegan,sesame,10,1,1,1,1",
            "Bad,India,snack,vegan,,nan,1,1,1,1", "Bad,India,snack,vegan,,10,-1,1,1,1", good,
        ):
            with self.subTest(bad=bad), tempfile.TemporaryDirectory() as folder:
                path = Path(folder, "foods.csv")
                path.write_text("\n".join([",".join(COLUMNS), good, bad]), encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "line 3"):
                    load_foods(self.db, path)
                self.assertEqual(self.rows("SELECT COUNT(*) FROM foods"), [(0,)])


class RuleTests(unittest.TestCase):
    def food(self, carbs, protein, fibre):
        return {"carbs_g": carbs, "protein_g": protein, "fibre_g": fibre}

    def test_pmos_tag(self):
        self.assertEqual(pmos_tag(self.food(26, 2.7, 1.6)), "moderate")  # cooked brown rice
        self.assertEqual(pmos_tag(self.food(28, 2.7, 0.4)), "limit")  # cooked white rice
        self.assertEqual(pmos_tag(self.food(17, 7, 4)), "friendly")  # masoor dal
        self.assertEqual(pmos_tag(self.food(11, 0, 0)), "limit")  # no fibre must not divide by zero

    def test_allergy_words(self):
        self.assertEqual(listed_allergens("Peanuts, LACTOSE and soya"), {"peanut", "milk", "soy"})
        self.assertEqual(listed_allergens("ground nuts; gluten; eggs"), {"peanut", "wheat", "egg"})
        self.assertEqual(listed_allergens("eggplant, shellfish, buckwheat, coconut"), set())
        self.assertEqual(listed_allergens("Nuts"), {"peanut"})

    def test_kcal_share_adds_to_100(self):
        self.assertEqual(sum(kcal_share({"carbs_g": 1, "protein_g": 1, "fat_g": 4 / 9}).values()), 100)
        self.assertEqual(kcal_share({"carbs_g": 0, "protein_g": 0, "fat_g": 0}), {"carbs": 0, "protein": 0, "fat": 0})


class FoodApiTests(ServerTestCase):
    def search(self, client, query=""):
        status, _, body, _ = self.request(client, f"/api/foods?q={query}")
        self.assertEqual(status, 200, body)
        return json.loads(body)["foods"]

    def food_id(self, name):
        with closing(sqlite3.connect(self.database)) as db:
            return db.execute("SELECT id FROM foods WHERE name = ?", (name,)).fetchone()[0]

    def day(self, client, day=DAY):
        return json.loads(self.request(client, f"/api/meals?day={day}")[2])

    def log(self, client, name="Masoor dal", **changes):
        entry = {"day": DAY, "meal_type": "lunch", "food_id": self.food_id(name), "quantity_g": 150, **changes}
        status, _, body, _ = self.request(client, "/api/meals", "POST", entry)
        return status, json.loads(body)

    def test_foods_outside_the_diet_never_appear(self):
        veg, _ = self.register("veg@example.test")
        egg, _ = self.register("egg@example.test", diet="eggetarian")
        meat, _ = self.register("meat@example.test", diet="non-veg")
        self.assertEqual(self.search(veg, "chicken"), [])
        self.assertEqual(self.search(veg, "egg"), [])
        self.assertEqual([food["name"] for food in self.search(egg, "EGG%20bh")], ["Egg bhurji"])
        self.assertEqual(self.search(egg, "chicken"), [])
        self.assertEqual([food["name"] for food in self.search(meat, "chicken")], ["Chicken curry"])
        self.assertEqual(self.log(veg, "Chicken curry")[0], 404)
        self.assertEqual(self.day(veg)["entries"], [])

    def test_search_returns_values_tag_and_allergy_warning(self):
        owner, _ = self.register("owner@example.test", allergies="Peanuts")
        [peanuts] = self.search(owner, "peanut")
        self.assertTrue(peanuts["allergen_warning"])
        self.assertEqual(peanuts["matched_allergens"], ["peanut"])
        self.assertEqual((peanuts["per_100g"]["kcal"], peanuts["per_serving"]["kcal"]), (567, 141.8))
        self.assertEqual((peanuts["default_serving_g"], peanuts["pmos_tag"]), (25, "friendly"))
        [curd] = self.search(owner, "curd")
        self.assertEqual((curd["allergens"], curd["allergen_warning"]), (["milk"], False))
        self.assertEqual(len(self.search(owner)), 20)
        snacks = json.loads(self.request(owner, "/api/foods?category=snack&limit=2")[2])["foods"]
        self.assertEqual([food["category"] for food in snacks], ["snack", "snack"])
        for query in ("limit=21", "limit=0", "category=dessert", "q=" + "a" * 61):
            self.assertEqual(self.request(owner, f"/api/foods?{query}")[0], 422, query)

    def test_log_page_is_guarded_like_the_dashboard(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        owner, _ = self.register("owner@example.test")
        for client, expected in ((anonymous, "/login.html"), (unfinished, "/track.html"), (owner, "/log.html")):
            status, _, _, url = self.request(client, "/log.html")
            self.assertEqual(status, 200)
            self.assertTrue(url.endswith(expected), url)

    def test_add_list_and_delete_a_meal(self):
        owner, _ = self.register("owner@example.test")
        status, entry = self.log(owner)
        self.assertEqual(status, 201, entry)
        self.assertEqual((entry["name"], entry["kcal"], entry["protein_g"]), ("Masoor dal", 172.5, 10.5))
        self.assertEqual(self.log(owner, "Guava", meal_type="snack", quantity_g=100)[0], 201)
        summary = self.day(owner)
        self.assertEqual([item["meal_type"] for item in summary["entries"]], ["lunch", "snack"])
        self.assertEqual(summary["totals"], {"kcal": 240.5, "carbs_g": 39.5, "protein_g": 13.1, "fat_g": 4, "fibre_g": 11})
        self.assertEqual(sum(summary["kcal_share"].values()), 100)
        self.assertEqual(self.day(owner, "2026-12-08")["entries"], [])
        self.assertEqual(self.request(owner, f"/api/meals/{entry['id']}", "DELETE", {})[0], 204)
        self.assertEqual([item["name"] for item in self.day(owner)["entries"]], ["Guava"])
        self.assertEqual(self.request(owner, f"/api/meals/{entry['id']}", "DELETE", {})[0], 404)

    def test_another_user_cannot_read_or_delete_entries(self):
        owner, _ = self.register("owner@example.test")
        other, _ = self.register("other@example.test")
        entry = self.log(owner)[1]
        self.assertEqual(self.day(other)["entries"], [])
        self.assertEqual(self.request(other, f"/api/meals/{entry['id']}", "DELETE", {})[0], 404)
        self.assertEqual(len(self.day(owner)["entries"]), 1)

    def test_invalid_meals_are_not_saved(self):
        owner, _ = self.register("owner@example.test")
        for changes in (
            {"quantity_g": 0}, {"quantity_g": -5}, {"quantity_g": 2001}, {"quantity_g": "150"},
            {"meal_type": "brunch"}, {"day": "2026-02-30"}, {"food_id": 0}, {"user_id": 99},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.log(owner, **changes)[0], 422)
        self.assertEqual(self.log(owner, food_id=999999)[0], 404)
        self.assertEqual(self.day(owner)["entries"], [])
        self.assertEqual(self.log(owner, quantity_g=2000)[0], 201)

    def test_food_log_requires_a_completed_profile_and_same_origin(self):
        anonymous, _ = self.client()
        unfinished, _ = self.register("unfinished@example.test", complete=False)
        for client, expected in ((anonymous, 401), (unfinished, 409)):
            self.assertEqual(self.request(client, "/api/foods")[0], expected)
            self.assertEqual(self.request(client, f"/api/meals?day={DAY}")[0], expected)
            self.assertEqual(self.log(client)[0], expected)
            self.assertEqual(self.request(client, "/api/meals/1", "DELETE", {})[0], expected)
        owner, _ = self.register("owner@example.test")
        entry = self.log(owner)[1]
        path = f"/api/meals/{entry['id']}"
        self.assertEqual(self.request(owner, path, "DELETE", {}, {"Origin": "https://another.example"})[0], 403)
        self.assertEqual(self.request(owner, path, "DELETE")[0], 415)
        self.assertEqual(len(self.day(owner)["entries"]), 1)


if __name__ == "__main__":
    unittest.main()
