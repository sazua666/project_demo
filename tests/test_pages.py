"""The app page, its assets, old page addresses, and pages that must not be served."""

from pathlib import Path
import re
import unittest

from tests.server_case import ROOT, ServerTestCase

FRONTEND = Path(ROOT, "frontend")
ASSETS = FRONTEND / "assets"


class AppFilesTest(unittest.TestCase):
    def test_one_app_page_with_no_inline_script_style_or_external_host(self):
        self.assertEqual(sorted(page.name for page in FRONTEND.glob("*.html")), ["index.html"])
        html = (FRONTEND / "index.html").read_text(encoding="utf-8")
        self.assertIn("<title>PMOS-SAKHI", html)
        self.assertIn('<script type="module" src="/assets/app.js"></script>', html)
        self.assertNotRegex(html, r"<script(?![^>]*\ssrc=)")
        for path in [FRONTEND / "index.html", *ASSETS.glob("*.js"), *ASSETS.glob("*.css")]:
            text = path.read_text(encoding="utf-8")
            with self.subTest(path.name):
                self.assertNotIn("style=", text)
                self.assertNotRegex(text, r"https?://(?!www\.w3\.org)[^\s'\"]*\.(js|css|woff2?)\b")

    def test_every_linked_asset_and_imported_module_exists(self):
        html = (FRONTEND / "index.html").read_text(encoding="utf-8")
        for name in re.findall(r'(?:href|src)="/assets/([^"]+)"', html):
            self.assertTrue((ASSETS / name).is_file(), name)
        for module in ASSETS.glob("*.js"):
            for name in re.findall(r"from '\./([^']+)'", module.read_text(encoding="utf-8")):
                self.assertTrue((ASSETS / name).is_file(), f"{module.name} imports {name}")
        for sheet in ASSETS.glob("*.css"):
            for name in re.findall(r"url\('\./([^']+)'\)", sheet.read_text(encoding="utf-8")):
                self.assertTrue((ASSETS / name).is_file(), f"{sheet.name} uses {name}")

    def test_the_old_name_is_not_shown(self):
        for path in [FRONTEND / "index.html", *ASSETS.glob("*.js")]:
            text = re.sub(r"aara-(ins|reference|insights|dialog)[\w-]*", "", path.read_text(encoding="utf-8"))
            with self.subTest(path.name):
                self.assertNotRegex(text, r"(?i)\baara\b")


class PageRoutesTest(ServerTestCase):
    def test_the_app_is_served_with_a_strict_content_policy(self):
        client, _ = self.client()
        for path in ("/", "/index.html"):
            status, headers, body, _ = self.request(client, path)
            self.assertEqual(status, 200)
            self.assertIn(b"PMOS-SAKHI", body)
            self.assertIn("default-src 'self'", headers["Content-Security-Policy"])
        status, headers, _, _ = self.request(client, "/assets/app.js")
        self.assertEqual(status, 200)
        self.assertIn("javascript", headers["Content-Type"])

    def test_old_page_addresses_open_their_section(self):
        client, _ = self.client()
        for page, section in (("dashboard", "dashboard"), ("login", "privacy"), ("track", "privacy"),
                              ("onboarding", "privacy"), ("trends", "trends"), ("chat", "chat")):
            with self.subTest(page):
                status, _, _, url = self.request(client, f"/{page}.html")
                self.assertEqual(status, 200)
                self.assertTrue(url.endswith(f"/#{section}"), url)
        self.assertEqual(self.request(client, "/nothing.html")[0], 404)

    def test_the_cdn_backed_api_reference_pages_are_off(self):
        client, _ = self.client()
        for path in ("/docs", "/redoc", "/docs/oauth2-redirect"):
            with self.subTest(path):
                self.assertEqual(self.request(client, path)[0], 404)


if __name__ == "__main__":
    unittest.main()
