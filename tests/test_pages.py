"""Things every page must have, and pages that must not be served."""

from pathlib import Path
import unittest

from tests.server_case import ROOT, ServerTestCase


FOOTER = (
    '<footer class="app-footer">Self-management support, not medical advice. '
    "If something worries you, talk to a doctor.</footer>"
)


class FooterTest(unittest.TestCase):
    def test_every_page_has_the_footer_once_after_the_main_content(self):
        pages = sorted(Path(ROOT, "frontend").glob("*.html"))
        self.assertEqual(len(pages), 10)
        for page in pages:
            with self.subTest(page.name):
                html = page.read_text(encoding="utf-8")
                self.assertEqual(html.count(FOOTER), 1)
                self.assertLess(html.index("</main>"), html.index(FOOTER))


class NoExternalApiPagesTest(ServerTestCase):
    def test_the_cdn_backed_api_reference_pages_are_off(self):
        client, _ = self.client()
        for path in ("/docs", "/redoc", "/docs/oauth2-redirect"):
            with self.subTest(path):
                self.assertEqual(self.request(client, path)[0], 404)


if __name__ == "__main__":
    unittest.main()
