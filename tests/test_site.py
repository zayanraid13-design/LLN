# tests/test_site.py
"""Tests for security header parity between _headers and web_app.py, route coverage,
and the CSP hash of the injected backend flag script."""

import base64
import hashlib
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import web_app
from fastapi.testclient import TestClient

HEADERS_FILE = ROOT / "_headers"
HTML_PAGES = (
    "index.html",
    "lln.html",
    "playground.html",
    "questions.html",
    "montecarlo-guide.html",
    "montecarlo.html",
    "privacy.html",
    "terms.html",
    "contact.html",
    "download.html",
)
HTML_ROUTES = (
    "/",
    "/index.html",
    "/lln",
    "/lln.html",
    "/explain",
    "/explain.html",
    "/playground",
    "/playground.html",
    "/questions",
    "/questions.html",
    "/montecarlo",
    "/montecarlo.html",
    "/montecarlo-guide",
    "/montecarlo-guide.html",
    "/privacy",
    "/privacy.html",
    "/terms",
    "/terms.html",
    "/contact",
    "/contact.html",
    "/download",
    "/download.html",
)
REQUIRED_SECURITY_HEADERS = {
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Content-Security-Policy",
}
# Intentional local-only CSP delta:
# _headers is the deployed static-site policy (script-src 'self').
# web_app.py injects one inline boot flag (<script>window.__LLN_BACKEND__=true;</script>)
# into each HTML page, so the local FastAPI server adds only that script's SHA-256 hash.
LOCAL_CSP_DELTA_NOTE = (
    "Intentional local-only CSP delta: web_app.py allows only the injected backend flag "
    "script by its dynamic SHA-256 hash; _headers stays script-src 'self'."
)
SCRIPT_RE = re.compile(r"<script\b([^>]*)>(.*?)</script\s*>", re.IGNORECASE | re.DOTALL)
SRC_ATTR_RE = re.compile(r"\bsrc\s*=", re.IGNORECASE)


def parse_root_headers(text):
    """Parse the /* block of _headers into exact key/value strings."""
    headers = {}
    in_root_block = False
    for raw_line in text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if not raw_line[0].isspace():
            in_root_block = stripped == "/*"
            continue
        if not in_root_block:
            continue
        if ":" not in stripped:
            raise AssertionError(f"Malformed _headers line: {raw_line!r}")
        name, value = stripped.split(":", 1)
        name = name.strip()
        value = value.strip()
        if name in headers:
            raise AssertionError(f"Duplicate _headers key: {name}")
        headers[name] = value
    return headers


def csp_directives(csp):
    directives = {}
    for part in csp.split(";"):
        tokens = part.split()
        if tokens:
            directives[tokens[0]] = tokens[1:]
    return directives


def flag_script_hash(script):
    return base64.b64encode(hashlib.sha256(script.encode("utf-8")).digest()).decode("ascii")


class TestSecurityHeaderParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.deployed = parse_root_headers(HEADERS_FILE.read_text(encoding="utf-8"))
        cls.local = dict(web_app.SECURITY_HEADERS)

    def test_header_keys_match_headers_file_exactly(self):
        self.assertEqual(set(self.deployed), REQUIRED_SECURITY_HEADERS)
        self.assertEqual(set(self.local), set(self.deployed))

    def test_non_csp_security_headers_match_exactly(self):
        for name in sorted(REQUIRED_SECURITY_HEADERS - {"Content-Security-Policy"}):
            with self.subTest(header=name):
                self.assertEqual(self.local.get(name), self.deployed[name])

    def test_csp_delta_is_explicit_and_limited_to_flag_script_hash(self):
        deployed_csp = self.deployed["Content-Security-Policy"]
        local_csp = self.local["Content-Security-Policy"]
        deployed_directives = csp_directives(deployed_csp)
        local_directives = csp_directives(local_csp)
        expected_hash = flag_script_hash(web_app._INLINE_FLAG_SCRIPT)
        self.assertEqual(
            deployed_directives.get("script-src"),
            ["'self'"],
            "_headers CSP script-src must stay 'self'; " + LOCAL_CSP_DELTA_NOTE,
        )
        self.assertEqual(
            local_directives.get("script-src"),
            ["'self'", f"'sha256-{expected_hash}'"],
            LOCAL_CSP_DELTA_NOTE,
        )
        self.assertNotIn("'unsafe-inline'", deployed_directives.get("script-src", []))
        self.assertNotIn("'unsafe-inline'", local_directives.get("script-src", []))
        self.assertNotIn("'unsafe-eval'", local_directives.get("script-src", []))
        self.assertEqual(set(local_directives), set(deployed_directives), LOCAL_CSP_DELTA_NOTE)
        for directive, tokens in deployed_directives.items():
            if directive == "script-src":
                continue
            with self.subTest(directive=directive):
                self.assertEqual(local_directives.get(directive), tokens, LOCAL_CSP_DELTA_NOTE)
        self.assertEqual(
            local_csp,
            deployed_csp.replace(
                "script-src 'self'",
                f"script-src 'self' 'sha256-{expected_hash}'",
                1,
            ),
            LOCAL_CSP_DELTA_NOTE,
        )

    def test_backend_flag_script_and_injected_tag_are_exact(self):
        self.assertEqual(web_app._INLINE_FLAG_SCRIPT, "window.__LLN_BACKEND__=true;")
        self.assertEqual(
            web_app.BACKEND_FLAG,
            "<script>" + web_app._INLINE_FLAG_SCRIPT + "</script>",
        )

    def test_backend_flag_hash_is_recomputed_from_script(self):
        expected = flag_script_hash(web_app._INLINE_FLAG_SCRIPT)
        self.assertEqual(web_app._BACKEND_FLAG_HASH, expected, "stale _BACKEND_FLAG_HASH")

    def test_csp_allows_only_exact_flag_hash_without_unsafe_inline(self):
        expected = flag_script_hash(web_app._INLINE_FLAG_SCRIPT)
        script_src = csp_directives(web_app.SECURITY_HEADERS["Content-Security-Policy"])["script-src"]
        hashes = [token for token in script_src if token.startswith("'sha256-")]
        self.assertEqual(hashes, [f"'sha256-{expected}'"], "stale CSP hash")
        self.assertNotIn("'unsafe-inline'", script_src)
        self.assertNotIn("'unsafe-eval'", script_src)


class TestRouteSecurityHeaders(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(web_app.app)
        cls.expected = dict(web_app.SECURITY_HEADERS)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()

    def assert_all_security_headers(self, response, label):
        for name, expected in self.expected.items():
            with self.subTest(label=label, header=name):
                actual = response.headers.get(name)
                self.assertIsNotNone(actual, f"{label}: missing {name}")
                self.assertEqual(actual, expected, f"{label}: wrong {name}")

    def test_all_html_page_routes_send_security_headers(self):
        for path in HTML_ROUTES:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200, path)
                self.assert_all_security_headers(response, path)

    def request_with_security_headers(self, path, expected_status):
        response = self.client.get(path)
        self.assertEqual(response.status_code, expected_status, path)
        self.assert_all_security_headers(response, path)
        return response

    def test_static_asset_sends_security_headers(self):
        self.request_with_security_headers("/static/base.css", 200)

    def test_api_route_sends_security_headers(self):
        self.request_with_security_headers("/api/presets", 200)

    def test_favicon_sends_security_headers(self):
        self.request_with_security_headers("/favicon.ico", 204)

    def test_404_route_sends_security_headers(self):
        self.request_with_security_headers("/lln63-route-does-not-exist", 404)


class TestServedInlineScriptCsp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(web_app.app)
        cls.expected_hash = flag_script_hash(web_app._INLINE_FLAG_SCRIPT)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()

    def test_only_inline_script_is_backend_flag_and_matches_csp_hash(self):
        self.assertEqual(len(HTML_PAGES), 10)
        for page_name in HTML_PAGES:
            route = "/" if page_name == "index.html" else "/" + page_name
            with self.subTest(page=page_name, route=route):
                response = self.client.get(route)
                self.assertEqual(response.status_code, 200, route)
                html = response.text
                csp = response.headers["Content-Security-Policy"]
                script_src = csp_directives(csp).get("script-src", [])
                self.assertNotIn("'unsafe-inline'", script_src)
                self.assertIn(f"'sha256-{self.expected_hash}'", script_src)
                inline_scripts = []
                for attrs, body in SCRIPT_RE.findall(html):
                    if SRC_ATTR_RE.search(attrs):
                        self.assertEqual(body.strip(), "", f"{route}: external script has body")
                    else:
                        inline_scripts.append(body)
                self.assertEqual(inline_scripts, [web_app._INLINE_FLAG_SCRIPT], route)
                self.assertEqual(flag_script_hash(inline_scripts[0]), self.expected_hash)
                self.assertEqual(html.count(web_app.BACKEND_FLAG), 1)
                self.assertLess(html.lower().find("<head"), html.find(web_app.BACKEND_FLAG))


if __name__ == "__main__":
    unittest.main()
