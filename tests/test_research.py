"""The PCOS research dataset summary: right numbers, totals only, open to everyone."""

import json
import unittest

from backend.routers.research import DATASETS
from backend.services.research import summarise
from server_case import ServerTestCase

SIGNS = {"Irregular cycles": (53, 15), "Weight gain": (68, 23), "Unwanted hair growth": (57, 13),
         "Skin darkening": (62, 15), "Acne": (69, 39), "Hair loss": (58, 39)}


class SummaryTests(unittest.TestCase):
    def test_summarises_both_files_by_group(self):
        summary = summarise(DATASETS / "PCOS_data_without_infertility.csv", DATASETS / "PCOS_infertility.csv")
        self.assertEqual((summary["women"], summary["with_pcos"], summary["without_pcos"]), (541, 177, 364))
        self.assertEqual({sign["label"]: (sign["with_pcos"], sign["without_pcos"]) for sign in summary["signs"]}, SIGNS)
        self.assertEqual(summary["amh_median"], {"with_pcos": 5.9, "without_pcos": 3.2})


class ResearchApiTests(ServerTestCase):
    def test_anyone_can_read_the_summary_and_it_holds_no_rows(self):
        client, _ = self.client()
        status, _, body, _ = self.request(client, "/api/research/pcos-sample")
        self.assertEqual(status, 200, body)
        summary = json.loads(body)
        self.assertEqual(set(summary), {"women", "with_pcos", "without_pcos", "signs", "amh_median"})
        self.assertEqual(len(summary["signs"]), 6)
        self.assertNotIn(b"Patient", body)
        self.assertEqual(self.request(client, "/api/research/pcos-sample", "POST", {})[0], 405)


if __name__ == "__main__":
    unittest.main()
