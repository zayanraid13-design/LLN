# tests/test_a11y_disclaimer.py
"""Tests for the Settings accessibility disclaimer note (settings.a11yDisclaimer).

Covers key parity across all 20 locales, runtime translation lookup in Node,
and DOM placement / no-inline-style rules for the Settings modal markup.
"""

import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

STATIC_DIR = Path(ROOT) / "static"
JS_DIR = STATIC_DIR / "js"
SETTINGS_JS = JS_DIR / "settings.js"
I18N_JS = JS_DIR / "i18n.js"
HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"

KEY = "settings.a11yDisclaimer"
EXPECTED_EN = (
    "Note: Dyslexia and dyscalculia friendly modes apply general visual adjustments "
    "and may not suit every individual's reading or number processing needs."
)
EXPECTED_LANGUAGES = [
    "en", "es", "fr", "tr", "el", "it", "de", "pt", "nl", "zh",
    "pl", "ru", "hi", "ur", "syl", "ar", "id", "si", "ga", "cy",
]


def _rmtree_temp(path):
    """Remove a temp tree, clearing read-only bits copied from Windows source dirs."""
    for attempt in range(3):
        if not os.path.exists(path):
            return
        for root, dirs, files in os.walk(path):
            for name in dirs + files:
                target = os.path.join(root, name)
                try:
                    os.chmod(target, os.stat(target).st_mode | 0o200)
                except OSError:
                    pass
        try:
            os.chmod(path, os.stat(path).st_mode | 0o200)
            shutil.rmtree(path)
            return
        except FileNotFoundError:
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(0.2)


def extract_settings_modal_markup():
    """Return the decoded SETTINGS_MODAL template literal from settings.js."""
    src = SETTINGS_JS.read_text(encoding="utf-8")
    m = re.search(r"const SETTINGS_MODAL\s*=\s*`(.*?)`;", src, re.S)
    if not m:
        raise AssertionError("SETTINGS_MODAL template literal not found in static/js/settings.js")
    raw = m.group(1)
    # Decode the JS template-literal escapes used in the embedded markup (\" etc.).
    return re.sub(
        r"\\(.)",
        lambda mm: {"n": "\n", "r": "\r", "t": "\t"}.get(mm.group(1), mm.group(1)),
        raw,
        flags=re.S,
    )


def find_disclaimer_element(markup):
    """Return (attrs, inner_text, start, end) for the disclaimer element, or None."""
    for m in re.finditer(r"<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>", markup):
        attrs = m.group(2)
        if re.search(r'data-i18n\s*=\s*"settings\.a11yDisclaimer"', attrs):
            close = re.search(r"</" + m.group(1) + r"\s*>", markup[m.end():])
            if not close:
                return None
            inner = markup[m.end():m.end() + close.start()]
            return attrs, inner, m.start(), m.end() + close.end()
    return None


class SettingsDisclaimerMarkupTests(unittest.TestCase):
    def setUp(self):
        self.markup = extract_settings_modal_markup()
        self.found = find_disclaimer_element(self.markup)

    def test_disclaimer_element_exists_with_exact_english_fallback(self):
        self.assertIsNotNone(
            self.found,
            'no element with data-i18n="settings.a11yDisclaimer" in SETTINGS_MODAL',
        )
        attrs, inner, _, _ = self.found
        self.assertRegex(attrs, r'\bid\s*=\s*"a11yDisclaimer"', 'disclaimer must have id="a11yDisclaimer"')
        self.assertEqual(html.unescape(inner).strip(), EXPECTED_EN)
        self.assertNotIn("<", inner, "disclaimer must not contain child markup")

    def test_settings_modal_has_no_inline_styles_scripts_or_javascript_urls(self):
        self.assertNotRegex(self.markup, r"\bstyle\s*=", "SETTINGS_MODAL must not use inline style attributes")
        self.assertNotIn("<script", self.markup.lower(), "SETTINGS_MODAL must not contain script tags")
        self.assertNotIn("javascript:", self.markup.lower(), "SETTINGS_MODAL must not use javascript: URLs")

    def test_disclaimer_has_muted_helper_class(self):
        self.assertIsNotNone(self.found, "disclaimer element missing")
        attrs, _, _, _ = self.found
        cm = re.search(r'\bclass\s*=\s*"([^"]*)"', attrs)
        self.assertIsNotNone(cm, "disclaimer element has no class attribute")
        classes = set(cm.group(1).split())
        # Reuse of the existing muted `.note` helper is required; the dedicated
        # class is optional and accepted in addition.
        self.assertIn("note", classes, "disclaimer must reuse the muted `note` helper class")
        self.assertTrue(
            classes & {"note", "settings-a11y-note", "a11y-note"},
            f"no muted helper class found in {sorted(classes)}",
        )

    def test_disclaimer_has_no_inline_styles_or_handlers(self):
        self.assertIsNotNone(self.found, "disclaimer element missing")
        attrs, inner, _, _ = self.found
        self.assertIsNone(re.search(r"\bstyle\s*=", attrs), "disclaimer must not use an inline style attribute")
        self.assertIsNone(re.search(r"\son[a-z]+\s*=", attrs, re.I), "disclaimer must not use inline event handlers")
        self.assertNotIn("javascript:", attrs, "disclaimer must not use javascript: URLs")
        self.assertNotIn("style=", inner, "disclaimer content must not contain inline styles")

    def test_disclaimer_is_placed_directly_below_dyscalculia_row(self):
        self.assertIsNotNone(self.found, "disclaimer element missing")
        _, _, d_start, d_end = self.found

        # Locate the dyscalculia row start: the settings-row div that contains
        # the dyscalculia toggle buttons.
        dys_btn = self.markup.find('data-setting-choice="dyscalculia"')
        self.assertGreater(dys_btn, -1, "dyscalculia toggle row not found in SETTINGS_MODAL")
        row_start = self.markup.rfind('<div class="settings-row', 0, dys_btn)
        self.assertGreater(row_start, -1, "opening div of dyscalculia row not found")

        # Walk forward with a div-depth counter to find the end of that row.
        depth = 0
        pos = row_start
        row_end = None
        for m in re.finditer(r"<div\b[^>]*>|</div\s*>", self.markup[row_start:]):
            pos = row_start + m.start()
            if m.group(0).startswith("</"):
                depth -= 1
                if depth == 0:
                    row_end = row_start + m.end()
                    break
            else:
                depth += 1
        self.assertIsNotNone(row_end, "could not find end of dyscalculia row")
        self.assertLess(row_end, d_start, "disclaimer must appear after the dyscalculia row")
        between = self.markup[row_end:d_start]
        self.assertEqual(between.strip(), "", f"unexpected content between dyscalculia row and disclaimer: {between!r}")

        # The disclaimer must stay inside the same settings-section and be the
        # final content in that section; the language section now sits at the
        # top of the Display panel so its search field stays above the fold.
        section_start = self.markup.rfind("<section", 0, d_start)
        section_end = self.markup.find("</section>", d_start)
        self.assertGreater(section_start, -1, "disclaimer not inside a settings-section")
        self.assertGreater(section_end, -1, "settings-section closing tag not found")
        self.assertLess(section_start, row_start, "dyscalculia row and disclaimer must share the section")
        self.assertNotIn("</section>", self.markup[row_start:d_start], "disclaimer must stay in the same section as the row")
        self.assertLess(d_end, section_end, "disclaimer must be inside the same section")
        after = self.markup[d_end:section_end]
        self.assertEqual(after.strip(), "", f"unexpected content after disclaimer before section end: {after!r}")
        lang_idx = self.markup.find('data-i18n="settings.language"')
        self.assertGreater(lang_idx, -1, "language section not found in SETTINGS_MODAL")
        display_idx = self.markup.find('id="settingsPanelDisplay"')
        theme_idx = self.markup.find('data-i18n="settings.theme"')
        self.assertGreater(lang_idx, display_idx, "language section must be inside the Display panel")
        self.assertLess(lang_idx, theme_idx, "language section must come before the theme section")
        self.assertLess(theme_idx, section_start, "theme section must come before the disclaimer section")

    def test_disclaimer_hooks_into_initial_and_runtime_i18n_passes(self):
        src = SETTINGS_JS.read_text(encoding="utf-8")
        # applyTranslations(document) runs on initial display setup and on language change.
        self.assertRegex(src, r"function initDisplayOptions\(\).*?applyTranslations\(document\)")
        self.assertRegex(
            src,
            r"lln:langchange['\"]\s*,\s*\(\)\s*=>\s*\{[^}]*applyTranslations\(document\)",
        )
        i18n_src = I18N_JS.read_text(encoding="utf-8")
        self.assertIn("'[data-i18n]", i18n_src, "applyTranslations must select data-i18n elements")


class SettingsDisclaimerCssTests(unittest.TestCase):
    def test_muted_helper_styling_uses_theme_variables(self):
        css = (STATIC_DIR / "styles.css").read_text(encoding="utf-8") + "\n" + (
            STATIC_DIR / "base.css"
        ).read_text(encoding="utf-8")
        rule_re = re.compile(r"([^{}]+)\{([^{}]*)\}")
        matches = []
        for sel, body in rule_re.findall(css):
            if re.search(r"\.(note|settings-a11y-note|a11y-note)\b", sel) and re.search(
                r"color\s*:\s*var\(--(faint|muted)\)", body
            ):
                matches.append(sel.strip())
        self.assertTrue(
            matches,
            "no muted helper rule (.note or settings-a11y-note) using var(--faint)/var(--muted) found",
        )
        # Dark (default), light and high-contrast themes must all define the muted token.
        self.assertRegex(
            css,
            r':root(?:\s*,\s*:root\[data-theme="dark"\])?\s*\{[^}]*--faint\s*:',
            msg="default (dark) theme missing --faint",
        )
        self.assertRegex(
            css,
            r':root\[data-theme="light"\]\s*\{[^}]*--faint\s*:',
            msg="light theme missing --faint",
        )
        self.assertRegex(
            css,
            r':root\[data-hc="on"\]\s*\{[^}]*--faint\s*:',
            msg="high-contrast theme missing --faint",
        )


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class SettingsDisclaimerLocaleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="lln_a11y_")
        for name in ("i18n.js",):
            shutil.copyfile(JS_DIR / name, Path(cls.tmp) / name)
        shutil.copytree(JS_DIR / "locales", Path(cls.tmp) / "locales", dirs_exist_ok=True)
        (Path(cls.tmp) / "package.json").write_text('{"type": "module"}', encoding="utf-8")
        i18n_url = (Path(cls.tmp) / "i18n.js").as_uri()
        script = f"""
const i18n = await import({json.dumps(i18n_url)});
const KEY = {json.dumps(KEY)};
const out = {{ languages: i18n.LANGUAGES.map(x => x.code), values: {{}}, resolved: {{}} }};
for (const code of out.languages) {{
  i18n.setLang(code, false);
  const table = i18n.TRANSLATIONS[code] || {{}};
  out.values[code] = Object.prototype.hasOwnProperty.call(table, KEY) ? table[KEY] : null;
  out.resolved[code] = i18n.t(KEY);
}}
console.log(JSON.stringify(out));
"""
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", script],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=60,
        )
        if proc.returncode != 0:
            raise AssertionError(f"node exited with {proc.returncode}:\n{proc.stderr}")
        cls.out = json.loads(proc.stdout)

    @classmethod
    def tearDownClass(cls):
        _rmtree_temp(cls.tmp)

    def test_all_20_languages_are_covered(self):
        self.assertEqual(len(self.out["languages"]), 20)
        self.assertEqual(sorted(self.out["languages"]), sorted(EXPECTED_LANGUAGES))

    def test_english_string_is_exact(self):
        self.assertEqual(self.out["values"].get("en"), EXPECTED_EN)
        self.assertEqual(self.out["resolved"].get("en"), EXPECTED_EN)

    def test_key_present_and_non_empty_in_all_20_locales(self):
        messages = []
        for code in EXPECTED_LANGUAGES:
            value = self.out["values"].get(code)
            if not isinstance(value, str) or not value.strip():
                messages.append(f"locale '{code}': missing or empty '{KEY}' (got {value!r})")
                continue
            if value.strip() == KEY:
                messages.append(f"locale '{code}': '{KEY}' fell back to the raw key")
            resolved = self.out["resolved"].get(code)
            if not isinstance(resolved, str) or not resolved.strip() or resolved.strip() == KEY:
                messages.append(f"locale '{code}': t('{KEY}') resolved to {resolved!r}")
        if messages:
            self.fail("Locale parity failures:\n" + "\n".join(messages))


if __name__ == "__main__":
    unittest.main()
