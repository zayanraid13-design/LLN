"""LLN-6.7 final closeout checks: privacy storage-key sync, terms alignment, skip links and canonicals.

Every browser storage key documented in privacy.html must exist in the app code, and every
localStorage/sessionStorage key literal in the app code must be documented in privacy.html.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JS_DIR = ROOT / "static" / "js"

HTML_PAGES = [
    "index.html", "lln.html", "montecarlo-guide.html", "playground.html", "montecarlo.html",
    "questions.html", "privacy.html", "terms.html", "contact.html", "download.html",
]
CANONICAL = {
    "index.html": "https://zayan-lln.zayanraid13.workers.dev/",
    "lln.html": "https://zayan-lln.zayanraid13.workers.dev/lln",
    "montecarlo-guide.html": "https://zayan-lln.zayanraid13.workers.dev/montecarlo-guide",
    "playground.html": "https://zayan-lln.zayanraid13.workers.dev/playground",
    "montecarlo.html": "https://zayan-lln.zayanraid13.workers.dev/montecarlo",
    "questions.html": "https://zayan-lln.zayanraid13.workers.dev/questions",
    "privacy.html": "https://zayan-lln.zayanraid13.workers.dev/privacy",
    "terms.html": "https://zayan-lln.zayanraid13.workers.dev/terms",
    "contact.html": "https://zayan-lln.zayanraid13.workers.dev/contact",
    "download.html": "https://zayan-lln.zayanraid13.workers.dev/download",
}

EXPECTED_LS = {
    "lln-theme", "lln-view-mode", "lln-hc", "lln-cb", "lln-colorblind", "lln-rm", "lln-kbd",
    "lln-cursor", "lln-dyslexia", "lln-dyscalculia", "lln_lang", "lln-lang", "lln-sfx-on",
    "lln-sfx-vol", "lln-amb-state", "lln-amb-presets", "lln-custom-presets",
    "lln-mc-custom-formula", "lln-mc-custom-presets", "lln-seen-intro", "lln-curriculum",
    "lln-quiz-history", "lln-quiz-progress", "lln-lessons-progress",
}
EXPECTED_SS = {"lln-questions-session", "lln-session-id", "lln:tryit-target"}

# String literals that start like a storage key but are not browser storage:
# CSS class/attribute flags, quiz misconception IDs, quiz template IDs (filtered by prefix below)
# and export/input element IDs.
NON_KEY_LITERALS = {
    "lln-i18n-pending", "lln-convergence",
    "lln_snapshot_n", "lln_batch_", "lln_convergence_n", "lln_gap_n", "lln_mean_gap_n",
    "lln_mean_n", "lln_stage_n",
}
TEMPLATE_ID_PREFIX = re.compile(r"^lln-(ks3|gf|gh|al|fs)-")


def _read(rel):
    return (ROOT / rel).read_bytes()


def _keys_from_table(html, table_id):
    m = re.search(r'<table[^>]*id="%s"[^>]*>(.*?)</table>' % re.escape(table_id), html, re.S)
    if not m:
        return None
    return set(re.findall(r"<tr><td><code>([^<]+)</code></td>", m.group(1)))


class Lln67PrivacySyncTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.privacy = _read("privacy.html").decode("utf-8")
        cls.terms = _read("terms.html").decode("utf-8")

    # ---------- storage key tables ----------
    def test_privacy_table_lists_exactly_the_live_storage_keys(self):
        ls = _keys_from_table(self.privacy, "privacy-ls-keys")
        ss = _keys_from_table(self.privacy, "privacy-ss-keys")
        self.assertIsNotNone(ls, "privacy.html is missing #privacy-ls-keys")
        self.assertIsNotNone(ss, "privacy.html is missing #privacy-ss-keys")
        self.assertEqual(ls, EXPECTED_LS, "localStorage table must list the 24 live keys")
        self.assertEqual(ss, EXPECTED_SS, "sessionStorage table must list the 3 live keys")
        self.assertEqual(len(ls), 24)
        self.assertEqual(len(ss), 3)
        self.assertEqual(len(ls & ss), 0)
        self.assertIn("localStorage keys (24)", self.privacy)
        self.assertIn("sessionStorage keys (3)", self.privacy)

    def test_privacy_table_mentions_purpose_and_retention_for_every_row(self):
        for table_id, keys in (("privacy-ls-keys", EXPECTED_LS), ("privacy-ss-keys", EXPECTED_SS)):
            m = re.search(r'<table[^>]*id="%s"[^>]*>(.*?)</table>' % table_id, self.privacy, re.S)
            rows = re.findall(r"<tr><td><code>([^<]+)</code></td><td>([^<]+)</td><td>([^<]+)</td></tr>", m.group(1))
            self.assertEqual({r[0] for r in rows}, keys)
            for key, purpose, retention in rows:
                self.assertTrue(purpose.strip(), key + " needs a purpose")
                self.assertTrue(retention.strip(), key + " needs a retention note")
                self.assertIn("Until", retention, key + " retention must say how long it stays")

    def test_clear_local_progress_scope_is_explained_next_to_the_button(self):
        self.assertIn("lln-quiz-history", self.privacy)
        self.assertIn("lln-quiz-progress", self.privacy)
        self.assertIn("lln-lessons-progress", self.privacy)
        self.assertIn("keeps your settings and your curriculum level", self.privacy)
        self.assertIn("in-memory fallback", self.privacy)
        self.assertIn("no accounts", self.privacy)
        self.assertIn("works fully offline", self.privacy)
        self.assertNotIn("ICO Certified", self.privacy)

    # ---------- code <-> privacy sync ----------
    def _js_files(self):
        return [p for p in sorted(JS_DIR.glob("*.js")) if p.name != "i18n.js"]

    def test_storage_key_literals_match_privacy_tables(self):
        expected = EXPECTED_LS | EXPECTED_SS
        blob = "\n".join(p.read_text(encoding="utf-8") for p in self._js_files())
        for key in sorted(expected):
            self.assertRegex(
                blob, r"['\"]" + re.escape(key) + r"['\"]",
                "documented storage key not found in app code: " + key,
            )
        found = set()
        literal = re.compile(r"['\"](lln[-_:][A-Za-z0-9_.:-]+)['\"]")
        for path in self._js_files():
            for m in literal.finditer(path.read_text(encoding="utf-8")):
                key = m.group(1)
                if key.startswith("lln:") and key != "lln:tryit-target":
                    continue  # CustomEvent names, not storage keys
                if TEMPLATE_ID_PREFIX.match(key) or key in NON_KEY_LITERALS:
                    continue
                found.add(key)
        self.assertEqual(found, expected, "storage key literals and privacy.html tables must match")

    def test_direct_storage_calls_only_use_documented_literal_keys(self):
        documented = EXPECTED_LS | EXPECTED_SS
        patterns = [
            re.compile(r"(localStorage|sessionStorage)\.(getItem|setItem|removeItem)\(\s*(['\"])([^'\"]+)\3"),
            re.compile(r"\bstore\.(get|set|remove)\(\s*(['\"])([^'\"]+)\2"),
        ]
        for path in self._js_files():
            text = path.read_text(encoding="utf-8")
            for rx in patterns:
                for m in rx.finditer(text):
                    key = m.group(m.lastindex)
                    self.assertIn(key, documented, "%s: undocumented storage literal %s" % (path.name, key))

    def test_privacy_clear_progress_button_is_wired_to_shared_helper(self):
        js = (JS_DIR / "privacy.js").read_text(encoding="utf-8")
        self.assertIn("import { clearAllLocalProgress } from './quiz-engine.js';", js)
        self.assertIn("clearAllLocalProgress();", js)
        self.assertIn("CLEAR_PROGRESS_BTN_ID = 'clearLocalProgressBtn'", js)
        self.assertIn("CLEAR_PROGRESS_STATUS_ID = 'clearLocalProgressStatus'", js)
        self.assertIn("addEventListener('click', clearLocalProgress)", js)
        self.assertIn('id="clearLocalProgressBtn"', self.privacy)
        self.assertIn('id="clearLocalProgressStatus"', self.privacy)
        self.assertRegex(self.privacy, r'id="clearLocalProgressStatus"[^>]*role="status"[^>]*aria-live="polite"|role="status"[^>]*aria-live="polite"[^>]*id="clearLocalProgressStatus"')
        engine = (JS_DIR / "quiz-engine.js").read_text(encoding="utf-8")
        for key in ("lln-quiz-history", "lln-quiz-progress", "lln-lessons-progress"):
            self.assertIn(key, engine)
        self.assertIn("export function clearAllLocalProgress()", engine)

    def test_privacy_addendum_is_english_ltr_and_not_translated(self):
        m = re.search(r'<article class="card card-wide" id="privacy-local-facts" lang="en" dir="ltr">(.*?)</article>', self.privacy, re.S)
        self.assertIsNotNone(m, "privacy.html needs the #privacy-local-facts addendum article")
        self.assertNotIn("data-i18n", m.group(1), "addendum must not add i18n keys")

    # ---------- terms alignment ----------
    def test_terms_aligns_levels_tests_and_offline_package(self):
        m = re.search(r'<article class="card card-wide" id="terms-levels-offline">(.*?)</article>', self.terms, re.S)
        self.assertIsNotNone(m, "terms.html needs the #terms-levels-offline article")
        body = m.group(1)
        self.assertNotIn("data-i18n", body, "terms addendum must not add i18n keys")
        for needle in ("KS3", "GCSE Foundation", "GCSE Higher", "A-Level Maths", "A-Level Further Statistics",
                       "practice only", "not official examinations", "LLN-Offline.zip", "127.0.0.1",
                       "Python 3"):
            self.assertIn(needle, body, "terms addendum missing: " + needle)
        self.assertIn("check the current licence terms", self.terms)

    # ---------- encoding ----------
    def test_privacy_and_terms_keep_crlf_no_bom(self):
        for rel in ("privacy.html", "terms.html"):
            b = _read(rel)
            self.assertFalse(b.startswith(b"\xef\xbb\xbf"), rel + " must have no BOM")
            self.assertNotIn(b"\r\r\n", b, rel + " must not have doubled CR")
            self.assertNotIn(b"\n", b.replace(b"\r\n", b""), rel + " must stay pure CRLF")
            self.assertTrue(b.endswith(b"\r\n"), rel + " must end with CRLF")

    # ---------- skip link, main target, canonical on all 10 pages ----------
    def test_every_page_has_skip_link_main_target_and_canonical(self):
        for page in HTML_PAGES:
            html = _read(page).decode("utf-8")
            with self.subTest(page=page):
                self.assertRegex(html, r"<body[^>]*>\r\n<a class=\"skip-link\" href=\"#main\">Skip to content</a>")
                self.assertRegex(html, r"<main [^>]*\bid=\"main\"[^>]*\btabindex=\"-1\"")
                self.assertEqual(html.count('id="main"'), 1, "exactly one #main target")
                self.assertEqual(html.count('class="skip-link"'), 1, "exactly one skip link")
                self.assertEqual(
                    html.count('<link rel="canonical" href="%s">' % CANONICAL[page]), 1,
                    "exactly one canonical link with the worker host",
                )
                self.assertTrue(html.index('class="skip-link"') < html.index('id="main"'), "skip link must come first")


if __name__ == "__main__":
    unittest.main()
