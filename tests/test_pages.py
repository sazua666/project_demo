"""The React app page, its built files, the addresses it answers, and pages that must not be served."""

from pathlib import Path
import re
import unittest

from tests.server_case import ROOT, ServerTestCase

FRONTEND = Path(ROOT, "frontend")
SOURCE = FRONTEND / "src"
DIST = FRONTEND / "dist"
BUILT = (DIST / "index.html").is_file()
NOT_BUILT = "The frontend is not built. Run npm install and npm run build in frontend/."
APP_ADDRESSES = ("/", "/index.html", "/lifestyle", "/dashboard/bloom-circle", "/dashboard/bloom-circle/12", "/dashboard",
                 "/dashboard/overview", "/dashboard/food", "/dashboard/check-in", "/dashboard/chat", "/dashboard/privacy",
                 "/dashboard/profile", "/dashboard/onboarding")


class SourceFilesTest(unittest.TestCase):
    def test_the_entry_page_loads_the_theme_and_one_module_and_nothing_inline(self):
        html = (FRONTEND / "index.html").read_text(encoding="utf-8")
        self.assertIn("<title>PMOSathi", html)
        # theme.js blocks the first paint on purpose: it sets the theme, so dark mode never flashes white.
        self.assertEqual(re.findall(r"<script[^>]*>", html), ['<script src="/assets/theme.js">', '<script type="module" src="/src/main.tsx">'])
        self.assertLess(html.index("/assets/theme.js"), html.index("</head>"))
        self.assertTrue((FRONTEND / "public" / "assets" / "theme.js").is_file())
        self.assertNotIn("style=", html)

    def test_components_set_no_inline_styles_and_load_nothing_from_other_hosts(self):
        files = [*SOURCE.rglob("*.tsx"), *SOURCE.rglob("*.ts"), *SOURCE.rglob("*.css")]
        self.assertGreater(len(files), 20)
        for path in files:
            text = path.read_text(encoding="utf-8")
            with self.subTest(path.name):
                self.assertNotRegex(text, r"\bstyle=\{")
                # Photo credits link to Wikimedia Commons file pages, which are web pages, not loaded assets.
                self.assertNotRegex(text, r"https?://(?!www\.w3\.org|commons\.wikimedia\.org/wiki/File:)[^\s'\"`]*\.(js|css|woff2?|png|jpe?g|webp|svg)\b")
                self.assertNotRegex(text, r"@import\s+url\(\s*['\"]?https?:")

    def test_every_local_image_the_code_names_exists(self):
        public = FRONTEND / "public"
        names = set()
        for path in [*SOURCE.rglob("*.tsx"), *SOURCE.rglob("*.ts"), *SOURCE.rglob("*.css")]:
            names.update(re.findall(r"/assets/[\w/.-]+\.(?:webp|png|jpe?g|svg|woff2)", path.read_text(encoding="utf-8")))
        self.assertGreater(len(names), 20)
        for name in sorted(names):
            with self.subTest(name):
                self.assertTrue((public / name.lstrip("/")).is_file(), name)

    def test_dashboard_styles_stay_off_the_public_pages(self):
        styles = SOURCE / "workspace" / "styles"
        css = re.sub(r"/\*.*?\*/", "", "".join(path.read_text(encoding="utf-8") for path in styles.glob("*.css")), flags=re.DOTALL)
        # Every rule names a dashboard class, never a bare element. The one exception, "*", turns off motion everywhere.
        for selectors in re.findall(r"(?:^|[{}])\s*([^{}@;]+)\{", css):
            for selector in re.split(r",(?![^(]*\))", selectors):
                if not re.fullmatch(r"\s*(from|to|[\d.]+%)\s*", selector):
                    with self.subTest(selector.strip()):
                        self.assertRegex(selector, r"\.[a-z]|^\s*\*")
        ours = set(re.findall(r"\.([a-z][\w-]+)", css)) - {"sr-only", "field"}
        for path in [*(SOURCE / "site").rglob("*.tsx"), *(SOURCE / "components").rglob("*.tsx")]:
            used = {name for names in re.findall(r'className="([^"]+)"', path.read_text(encoding="utf-8")) for name in names.split()}
            with self.subTest(path.name):
                self.assertEqual(used & ours, set())

    def test_dark_mode_only_sets_tokens_that_light_mode_has(self):
        styles = SOURCE / "workspace" / "styles"
        dark = (styles / "dark.css").read_text(encoding="utf-8")
        light = "".join(path.read_text(encoding="utf-8") for path in styles.glob("*.css") if path.name != "dark.css")
        light += "".join(path.read_text(encoding="utf-8") for path in (SOURCE / "styles").glob("*.css"))
        tokens = set(re.findall(r"(--[\w-]+):", dark))
        self.assertGreater(len(tokens), 40)
        for token in sorted(tokens):
            with self.subTest(token):
                self.assertRegex(light, rf"{token}\s*[:,)]")

    def test_the_old_names_are_not_shown(self):
        for path in [*SOURCE.rglob("*.tsx"), *SOURCE.rglob("*.ts"), FRONTEND / "index.html"]:
            text = re.sub(r"aara-(ins|reference|insights|dialog)[\w-]*|pmos-sakhi-wellness-v1", "", path.read_text(encoding="utf-8"))
            with self.subTest(path.name):
                self.assertNotRegex(text, r"(?i)\baara\b|PMOS-SAKHI|\bSakhi\b")


@unittest.skipUnless(BUILT, NOT_BUILT)
class BuiltFilesTest(unittest.TestCase):
    def test_the_built_page_has_no_inline_script_or_style(self):
        html = (DIST / "index.html").read_text(encoding="utf-8")
        self.assertIn("<title>PMOSathi", html)
        self.assertNotRegex(html, r"<script(?![^>]*\ssrc=)")
        self.assertNotRegex(html, r"<style|style=")
        for name in re.findall(r'(?:href|src)="/assets/([^"]+)"', html):
            self.assertTrue((DIST / "assets" / name).is_file(), name)

    def test_built_files_load_nothing_from_other_hosts(self):
        for path in [*DIST.rglob("*.js"), *DIST.rglob("*.css")]:
            text = path.read_text(encoding="utf-8")
            with self.subTest(path.name):
                self.assertNotRegex(text, r"https?://(?!www\.w3\.org)[^\s'\"`)]*\.(js|css|woff2?)\b")
                self.assertNotRegex(text, r"url\(\s*['\"]?https?:")


class PageRoutesTest(ServerTestCase):
    @unittest.skipUnless(BUILT, NOT_BUILT)
    def test_every_app_address_gets_the_page_with_a_strict_content_policy(self):
        client, _ = self.client()
        for path in APP_ADDRESSES:
            with self.subTest(path):
                status, headers, body, _ = self.request(client, path)
                self.assertEqual(status, 200)
                self.assertIn(b"PMOSathi", body)
                self.assertIn("default-src 'self'", headers["Content-Security-Policy"])
                self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        script = re.search(rb'src="(/assets/[^"]+\.js)"', self.request(client, "/")[2]).group(1).decode()
        status, headers, _, _ = self.request(client, script)
        self.assertEqual(status, 200)
        self.assertIn("javascript", headers["Content-Type"])
        self.assertEqual(self.request(client, "/assets/fonts/dm-sans.woff2")[0], 200)

    def test_unknown_addresses_are_not_found(self):
        client, _ = self.client()
        for path in ("/dashboard/settings", "/bloom-circle/abc", "/dashboard/bloom-circle/abc", "/nothing.html", "/api/nothing", "/credits"):
            with self.subTest(path):
                self.assertEqual(self.request(client, path)[0], 404)

    def test_old_page_addresses_open_their_screen(self):
        client, _ = self.client()
        for page, target in (("dashboard", "/dashboard/overview"), ("login", "/dashboard"), ("track", "/dashboard"),
                             ("onboarding", "/dashboard"), ("trends", "/dashboard/trends"), ("chat", "/dashboard/chat")):
            with self.subTest(page):
                status, _, _, url = self.request(client, f"/{page}.html")
                self.assertTrue(url.endswith(target), url)
                if BUILT:
                    self.assertEqual(status, 200)
        for old in ("/bloom-circle", "/bloom-circle/12"):
            with self.subTest(old):
                self.assertTrue(self.request(client, old)[3].endswith(f"/dashboard{old}"))

    def test_the_cdn_backed_api_reference_pages_are_off(self):
        client, _ = self.client()
        for path in ("/docs", "/redoc", "/docs/oauth2-redirect"):
            with self.subTest(path):
                self.assertEqual(self.request(client, path)[0], 404)


if __name__ == "__main__":
    unittest.main()
