# tests/test_download.py
"""Tests for download.html, Offline Download navigation, routing, CSP and checksum handling."""

import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import unittest
import zipfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "static" / "js"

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
# Google Search Console verification file. It is static text, not an app page.
GOOGLE_VERIFICATION_FILE = "googleca8d77acc16729dc.html"
ZIP_URL = "https://github.com/zayanraid13-design/LLN/releases/latest/download/LLN-Offline.zip"
RELEASES_URL = "https://github.com/zayanraid13-design/LLN/releases/latest"
CHECKSUM_FALLBACK_URL = (
    "https://github.com/zayanraid13-design/LLN/releases/latest/download/LLN-Offline.zip.sha256"
)
CHECKSUM_PATH = "./static/LLN-Offline.zip.sha256"
CHECKSUM_REL = Path("static") / "LLN-Offline.zip.sha256"
HASH = "0123456789abcdef" * 4

HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"
NODE_PRELUDE = "globalThis.matchMedia = () => ({ matches: false });\n"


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


RESOURCE_TAGS = {"script", "link", "img", "iframe", "source", "video", "audio"}


def _is_external(url):
    value = (url or "").strip().lower()
    return value.startswith("http://") or value.startswith("https://") or value.startswith("//")


class _PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.anchors = []
        self.scripts = []
        self.links = []
        self.ids = {}
        self.tags = set()
        self.inline_handlers = []
        self.resource_urls = []
        self.text_parts = []
        self._anchor_idx = None
        self._script_idx = None
        self._footer_depth = 0

    def _start(self, tag, attrs):
        tag = tag.lower()
        self.tags.add(tag)
        attr_list = [(str(name).lower(), value) for name, value in attrs]
        attrs_dict = {}
        for name, value in attr_list:
            attrs_dict.setdefault(name, value)
            if name.startswith("on") and len(name) > 2:
                self.inline_handlers.append((tag, name))
        if "id" in attrs_dict:
            self.ids.setdefault(attrs_dict["id"], {"tag": tag, "attrs": attrs_dict})
        if tag == "footer":
            self._footer_depth += 1
        if tag == "a":
            idx = len(self.anchors)
            self.anchors.append({
                "attrs": attrs_dict,
                "text": [],
                "in_footer": self._footer_depth > 0,
                "inner_i18n": set(),
            })
            self._anchor_idx = idx
        elif self._anchor_idx is not None and attrs_dict.get("data-i18n"):
            self.anchors[self._anchor_idx]["inner_i18n"].add(attrs_dict["data-i18n"])
        if tag == "script":
            idx = len(self.scripts)
            self.scripts.append({"attrs": attrs_dict, "inline": []})
            self._script_idx = idx
        if tag == "link":
            self.links.append(attrs_dict)
        if tag in RESOURCE_TAGS:
            url = attrs_dict.get("src") if tag != "link" else attrs_dict.get("href")
            if tag == "link" and "canonical" in (attrs_dict.get("rel") or "").lower().split():
                url = None  # rel=canonical is page metadata; browsers never fetch it as a subresource
            if url is not None:
                self.resource_urls.append((tag, url))

    def handle_starttag(self, tag, attrs):
        self._start(tag, attrs)

    def handle_startendtag(self, tag, attrs):
        self._start(tag, attrs)
        self._end(tag)

    def _end(self, tag):
        tag = tag.lower()
        if tag == "a":
            self._anchor_idx = None
        elif tag == "script":
            self._script_idx = None
        elif tag == "footer":
            self._footer_depth = max(0, self._footer_depth - 1)

    def handle_endtag(self, tag):
        self._end(tag)

    def handle_data(self, data):
        self.text_parts.append(data)
        if self._anchor_idx is not None:
            self.anchors[self._anchor_idx]["text"].append(data)
        if self._script_idx is not None:
            self.scripts[self._script_idx]["inline"].append(data)

    def anchor_text(self, anchor):
        return re.sub(r"\s+", " ", "".join(anchor["text"])).strip()

    def text(self):
        return re.sub(r"\s+", " ", " ".join(self.text_parts)).strip()


def _parse_page(name):
    parser = _PageParser()
    parser.feed((ROOT / name).read_text(encoding="utf-8"))
    parser.close()
    return parser


def _has_download_key(anchor):
    return (
        anchor["attrs"].get("data-i18n") == "nav.download"
        or "nav.download" in anchor["inner_i18n"]
    )


class TestDownloadPageAndIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {name: _parse_page(name) for name in HTML_PAGES}

    def test_root_html_pages_match_expected_list(self):
        found = sorted(path.name for path in ROOT.glob("*.html"))
        expected = sorted((*HTML_PAGES, GOOGLE_VERIFICATION_FILE))
        self.assertEqual(found, expected)

    def test_every_page_has_offline_download_nav_link(self):
        for name in HTML_PAGES:
            with self.subTest(page=name):
                page = self.pages[name]
                matches = [
                    anchor for anchor in page.anchors
                    if not anchor["in_footer"]
                    and anchor["attrs"].get("href") == "./download.html"
                    and _has_download_key(anchor)
                ]
                self.assertTrue(
                    matches,
                    f"{name}: top-navigation link to ./download.html with data-i18n=nav.download is missing",
                )
                self.assertTrue(
                    any("Offline Download" in page.anchor_text(anchor) for anchor in matches),
                    f"{name}: top-navigation link must show the text 'Offline Download'",
                )

    def test_no_footer_has_offline_download_link(self):
        download_hrefs = {"./download.html", "download.html", "/download", "/download.html"}
        for name in HTML_PAGES:
            with self.subTest(page=name):
                page = self.pages[name]
                footer_download_links = [
                    anchor for anchor in page.anchors
                    if anchor["in_footer"]
                    and (
                        anchor["attrs"].get("href") in download_hrefs
                        or _has_download_key(anchor)
                    )
                ]
                self.assertEqual(
                    footer_download_links,
                    [],
                    f"{name}: footer must not contain a redundant Offline Download link",
                )

    def test_footers_keep_privacy_policy_link(self):
        privacy_hrefs = {"./privacy.html", "privacy.html", "/privacy", "/privacy.html", "./privacy", "/privacy/"}
        pages_with_footer = [name for name in HTML_PAGES if "footer" in self.pages[name].tags]
        # Every app page uses the shared footer with legal and accessibility links.
        self.assertEqual(sorted(pages_with_footer), sorted(HTML_PAGES))
        for name in pages_with_footer:
            with self.subTest(page=name):
                page = self.pages[name]
                footer_hrefs = {
                    anchor["attrs"].get("href") for anchor in page.anchors if anchor["in_footer"]
                }
                self.assertTrue(
                    footer_hrefs & privacy_hrefs,
                    f"{name}: footer must keep a link to the privacy page, got {sorted(str(h) for h in footer_hrefs)}",
                )

    def test_download_page_has_own_nav_and_footer(self):
        page = self.pages["download.html"]
        self.assertIn("header", page.tags)
        self.assertIn("footer", page.tags)
        footer_hrefs = {
            anchor["attrs"].get("href") for anchor in page.anchors if anchor["in_footer"]
        }
        self.assertTrue(
            footer_hrefs & {"./privacy.html", "privacy.html", "/privacy", "/privacy.html"},
            f"download.html footer must link to the privacy page, got {sorted(str(h) for h in footer_hrefs)}",
        )

    def test_download_page_release_links(self):
        page = self.pages["download.html"]
        primary = page.ids.get("downloadPrimaryBtn")
        self.assertIsNotNone(primary, "download.html is missing #downloadPrimaryBtn")
        self.assertEqual(primary["tag"], "a")
        self.assertEqual(primary["attrs"].get("href"), ZIP_URL)
        secondary = page.ids.get("downloadReleasesLink")
        self.assertIsNotNone(secondary, "download.html is missing #downloadReleasesLink")
        self.assertEqual(secondary["tag"], "a")
        self.assertEqual(secondary["attrs"].get("href"), RELEASES_URL)
        anchors_by_id = {
            anchor["attrs"]["id"]: anchor for anchor in page.anchors if anchor["attrs"].get("id")
        }
        self.assertEqual(
            page.anchor_text(anchors_by_id["downloadPrimaryBtn"]),
            "Download LLN-Offline.zip",
            "download.html hero primary button text must stay unchanged",
        )
        self.assertEqual(
            page.anchor_text(anchors_by_id["downloadReleasesLink"]),
            "View all releases on GitHub",
            "download.html hero releases button text must stay unchanged",
        )

    def test_download_page_beginner_setup_and_requirements(self):
        page = self.pages["download.html"]
        text = page.text()
        lower = text.lower()
        for snippet in (
            "Start_LLN_Offline.bat",
            "Start_LLN_Offline.sh",
            "bash Start_LLN_Offline.sh",
            "Python 3",
            "127.0.0.1",
        ):
            with self.subTest(snippet=snippet):
                self.assertIn(snippet, text)
        for word in ("windows", "macos", "linux", "browser", "internet"):
            with self.subTest(word=word):
                self.assertIn(word, lower)
        self.assertTrue(
            any(p in lower for p in ("loopback", "local-only", "local only", "local server", "your own computer")),
            "download.html must explain the local-only 127.0.0.1 server",
        )

    def test_download_page_checksum_section_defaults_and_fallback_link(self):
        page = self.pages["download.html"]
        for element_id in ("checksumValue", "checksumStatus", "checksumFallback", "checksumFallbackLink"):
            with self.subTest(element=element_id):
                self.assertIn(element_id, page.ids, f"download.html is missing #{element_id}")
        self.assertIn("hidden", page.ids["checksumValue"]["attrs"], "#checksumValue must start hidden")
        self.assertNotIn("hidden", page.ids["checksumFallback"]["attrs"], "#checksumFallback must be visible by default")
        self.assertEqual(page.ids["checksumFallbackLink"]["attrs"].get("href"), CHECKSUM_FALLBACK_URL)
        self.assertIn("sha-256", page.text().lower())
        raw = (ROOT / "download.html").read_text(encoding="utf-8")
        match = re.search(r'id=["\']checksumValue["\'][^>]*>(.*?)</', raw, re.S)
        if match:
            self.assertEqual(match.group(1).strip(), "", "#checksumValue must start empty")

    def test_download_page_loads_local_download_script(self):
        page = self.pages["download.html"]
        srcs = [str(script["attrs"].get("src") or "").lstrip("./") for script in page.scripts]
        self.assertIn("static/js/download.js", srcs)

    def test_no_inline_scripts_handlers_or_third_party_assets(self):
        for name in HTML_PAGES:
            page = self.pages[name]
            for script in page.scripts:
                src = script["attrs"].get("src")
                with self.subTest(page=name, check="script-src"):
                    self.assertTrue(src, f"{name}: script tag without src")
                    self.assertFalse(_is_external(src), f"{name}: external script {src}")
                with self.subTest(page=name, check="inline-script"):
                    self.assertEqual(
                        "".join(script["inline"]).strip(),
                        "",
                        f"{name}: inline script content is not allowed",
                    )
            with self.subTest(page=name, check="inline-handlers"):
                self.assertEqual(page.inline_handlers, [], f"{name}: inline event handlers are not allowed")
            for tag, url in page.resource_urls:
                with self.subTest(page=name, resource=url):
                    self.assertFalse(_is_external(url), f"{name}: third-party resource <{tag}> {url}")
                    if (url or "").strip().lower().startswith("data:"):
                        self.assertEqual(tag, "link", f"{name}: unexpected data URI on <{tag}>")

    def test_redirects_has_no_html_rewrite_loops(self):
        lines = [line.strip() for line in (ROOT / "_redirects").read_text(encoding="utf-8").splitlines()]
        rules = [line.split() for line in lines if line and not line.startswith("#")]
        for parts in rules:
            with self.subTest(rule=" ".join(parts)):
                self.assertGreaterEqual(len(parts), 2, "_redirect must have a source and a target")
                source = parts[0].rstrip("/")
                target = parts[1]
                # Cloudflare Workers Static Assets serves <page>.html at /<page> and
                # 308-redirects /<page>.html to /<page>. A 200 rewrite from /<page> to
                # /<page>.html creates an infinite redirect loop, so none are allowed.
                self.assertNotEqual(
                    target,
                    f"{source}.html",
                    f"_redirects contains a clean-URL rewrite loop: {' '.join(parts)}",
                )

    def test_headers_csp_is_self_only(self):
        text = (ROOT / "_headers").read_text(encoding="utf-8")
        normalized = re.sub(r"\s+", " ", text)
        self.assertIn("Content-Security-Policy:", normalized)
        self.assertIn("default-src 'self'", normalized)
        self.assertIn("script-src 'self'", normalized)
        self.assertIn("style-src 'self'", normalized)
        self.assertNotIn("http://", text)
        self.assertNotIn("https://", text)
        csp_lines = [line for line in text.splitlines() if "Content-Security-Policy:" in line]
        self.assertTrue(csp_lines)
        self.assertNotIn("*", csp_lines[0])


class TestOfflineChecksumAndZip(unittest.TestCase):
    def test_static_checksum_file_is_64_lowercase_hex(self):
        path = ROOT / CHECKSUM_REL
        self.assertTrue(path.is_file(), f"missing {CHECKSUM_REL.as_posix()}")
        value = path.read_text(encoding="utf-8").strip()
        self.assertRegex(value, r"^[0-9a-f]{64}$")
        self.assertEqual(len(value), 64)

    def test_root_checksum_matches_static_when_present(self):
        root_path = ROOT / "LLN-Offline.zip.sha256"
        static_path = ROOT / CHECKSUM_REL
        if not root_path.exists():
            self.skipTest("release-asset checksum copy is not present")
        self.assertTrue(static_path.is_file(), f"missing {CHECKSUM_REL.as_posix()}")
        self.assertEqual(root_path.read_bytes(), static_path.read_bytes())

    def test_zip_matches_checksum_and_contents_when_present(self):
        zip_path = ROOT / "LLN-Offline.zip"
        if not zip_path.is_file():
            self.skipTest("LLN-Offline.zip is a build output and is not present")
        checksum_path = ROOT / CHECKSUM_REL
        self.assertTrue(checksum_path.is_file(), f"missing {CHECKSUM_REL.as_posix()}")
        checksum = checksum_path.read_text(encoding="utf-8").strip()
        digest = hashlib.sha256(zip_path.read_bytes()).hexdigest()
        self.assertEqual(checksum, digest, "static checksum does not match LLN-Offline.zip")
        with zipfile.ZipFile(zip_path) as archive:
            self.assertIsNone(archive.testzip(), "LLN-Offline.zip failed its CRC check")
            names = archive.namelist()
        normalized = set()
        for name in names:
            rel = name.replace("\\", "/")
            if rel.startswith("LLN-Offline/"):
                rel = rel[len("LLN-Offline/"):]
            normalized.add(rel.rstrip("/"))
        required = list(HTML_PAGES) + [
            "static/js/download.js",
            "static/js/i18n.js",
            "static/js/locales/syl.js",
            "static/js/vendor/chart.umd.min.js",
            "Start_LLN_Offline.bat",
            "Start_LLN_Offline.sh",
            "README.md",
        ]
        for rel in required:
            with self.subTest(entry=rel):
                self.assertIn(rel, normalized)
        for name in names:
            with self.subTest(entry=name):
                self.assertFalse(name.lower().endswith(".sha256"), "checksum file must not be inside the ZIP")
                self.assertNotIn("LLN-Offline.zip.sha256", name)


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestDownloadJs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="lln_dl_js_")
        shutil.copytree(JS_DIR, Path(cls.tmp) / "js")
        (Path(cls.tmp) / "package.json").write_text('{"type": "module"}', encoding="utf-8")
        cls.download_url = (Path(cls.tmp) / "js" / "download.js").as_uri()
        checksum_path = ROOT / CHECKSUM_REL
        actual = checksum_path.read_text(encoding="utf-8") if checksum_path.is_file() else None
        body = f"""
const dl = await import({json.dumps(cls.download_url)});
const HASH = {json.dumps(HASH)};
const UPPER = HASH.toUpperCase();
const ACTUAL = {json.dumps(actual)};

function mkFetch(spec) {{
  const calls = [];
  const impl = async (url) => {{
    calls.push(String(url));
    if (spec && spec.reject) throw new Error("network offline");
    const ok = spec && Object.prototype.hasOwnProperty.call(spec, "ok") ? spec.ok : true;
    const status = spec && spec.status != null ? spec.status : (ok ? 200 : 404);
    const text = spec && typeof spec.text === "string" ? spec.text : "";
    return {{ ok, status, text: async () => text }};
  }};
  impl.calls = calls;
  return impl;
}}
function makeDoc() {{
  const els = {{
    checksumValue: {{ hidden: true, textContent: "", href: "" }},
    checksumFallback: {{ hidden: false, textContent: "", href: "" }},
    checksumFallbackLink: {{ hidden: false, textContent: "", href: "https://example.invalid/old" }},
    checksumStatus: {{ hidden: false, textContent: "", href: "" }},
  }};
  return {{
    els,
    getElementById(id) {{ return Object.prototype.hasOwnProperty.call(els, id) ? els[id] : null; }},
  }};
}}

const out = {{
  constants: {{
    CHECKSUM_PATH: dl.CHECKSUM_PATH,
    FALLBACK_CHECKSUM_URL: dl.FALLBACK_CHECKSUM_URL,
    DOWNLOAD_ZIP_URL: dl.DOWNLOAD_ZIP_URL,
    RELEASES_PAGE_URL: dl.RELEASES_PAGE_URL,
  }},
  valid: {{
    lower: dl.isValidChecksum(HASH),
    upper: dl.isValidChecksum(UPPER),
    whitespace: dl.isValidChecksum("  \\n" + HASH + "\\t\\n"),
    empty: dl.isValidChecksum(""),
    short63: dl.isValidChecksum(HASH.slice(0, 63)),
    long65: dl.isValidChecksum(HASH + "a"),
    nonHex: dl.isValidChecksum("g".repeat(64)),
    extraWords: dl.isValidChecksum(HASH + "  LLN-Offline.zip"),
    internalSpace: dl.isValidChecksum(HASH.slice(0, 32) + " " + HASH.slice(32)),
    nullValue: dl.isValidChecksum(null),
    undefinedValue: dl.isValidChecksum(undefined),
    numberValue: dl.isValidChecksum(123),
  }},
  load: {{}},
  init: {{}},
}};

{{
  const f = mkFetch({{ text: HASH + "\\n" }});
  out.load.success = {{ result: await dl.loadChecksum(f), calls: f.calls }};
}}
{{
  const f = mkFetch({{ text: "  " + HASH + "  \\r\\n" }});
  out.load.successWhitespace = {{ result: await dl.loadChecksum(f), calls: f.calls }};
}}
for (const [name, spec] of Object.entries({{
  short63: {{ text: HASH.slice(0, 63) }},
  long65: {{ text: HASH + "a" }},
  nonHex: {{ text: "g".repeat(64) }},
  extraWords: {{ text: HASH + "  LLN-Offline.zip" }},
  empty: {{ text: "" }},
  httpError: {{ ok: false, status: 404, text: HASH }},
  serverError: {{ ok: false, status: 500, text: HASH }},
  offline: {{ reject: true }},
}})) {{
  const f = mkFetch(spec);
  out.load[name] = {{ result: await dl.loadChecksum(f), calls: f.calls }};
}}

{{
  const doc = makeDoc();
  const f = mkFetch({{ text: HASH }});
  const result = await dl.initChecksum(doc, f);
  out.init.success = {{
    result,
    valueHidden: doc.els.checksumValue.hidden,
    valueText: doc.els.checksumValue.textContent,
    fallbackHidden: doc.els.checksumFallback.hidden,
    fallbackHref: doc.els.checksumFallbackLink.href,
    status: doc.els.checksumStatus.textContent,
    calls: f.calls,
  }};
}}
for (const [name, spec] of Object.entries({{
  validationFailure: {{ text: "not-a-valid-checksum" }},
  shortChecksum: {{ text: HASH.slice(0, 63) }},
  httpFailure: {{ ok: false, status: 404, text: HASH }},
  offline: {{ reject: true }},
}})) {{
  const doc = makeDoc();
  const f = mkFetch(spec);
  const result = await dl.initChecksum(doc, f);
  out.init[name] = {{
    result,
    valueHidden: doc.els.checksumValue.hidden,
    valueText: doc.els.checksumValue.textContent,
    fallbackHidden: doc.els.checksumFallback.hidden,
    fallbackHref: doc.els.checksumFallbackLink.href,
    status: doc.els.checksumStatus.textContent,
    calls: f.calls,
  }};
}}
if (ACTUAL !== null) {{
  const doc = makeDoc();
  const f = mkFetch({{ text: ACTUAL }});
  const result = await dl.initChecksum(doc, f);
  out.init.actualFile = {{
    result,
    valueHidden: doc.els.checksumValue.hidden,
    valueText: doc.els.checksumValue.textContent,
    fallbackHidden: doc.els.checksumFallback.hidden,
    calls: f.calls,
  }};
}} else {{
  out.init.actualFile = null;
}}
console.log(JSON.stringify(out));
"""
        cls.out = cls.run_node(body)

    @classmethod
    def tearDownClass(cls):
        _rmtree_temp(cls.tmp)

    @classmethod
    def run_node(cls, body):
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", NODE_PRELUDE + body],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=60,
        )
        if proc.returncode != 0:
            raise AssertionError(f"node exited with {proc.returncode}:\n{proc.stderr}")
        return json.loads(proc.stdout)

    def test_constants_are_local_and_point_to_release_assets(self):
        constants = self.out["constants"]
        self.assertEqual(constants["CHECKSUM_PATH"], CHECKSUM_PATH)
        self.assertEqual(constants["FALLBACK_CHECKSUM_URL"], CHECKSUM_FALLBACK_URL)
        self.assertEqual(constants["DOWNLOAD_ZIP_URL"], ZIP_URL)
        self.assertEqual(constants["RELEASES_PAGE_URL"], RELEASES_URL)

    def test_validation_accepts_only_exact_64_hex_chars(self):
        valid = self.out["valid"]
        for key in ("lower", "upper", "whitespace"):
            with self.subTest(case=key):
                self.assertTrue(valid[key])
        for key in (
            "empty",
            "short63",
            "long65",
            "nonHex",
            "extraWords",
            "internalSpace",
            "nullValue",
            "undefinedValue",
            "numberValue",
        ):
            with self.subTest(case=key):
                self.assertFalse(valid[key])

    def test_load_checksum_success_uses_same_origin_path(self):
        for key in ("success", "successWhitespace"):
            entry = self.out["load"][key]
            with self.subTest(case=key):
                self.assertTrue(entry["result"]["ok"])
                self.assertEqual(entry["result"]["hash"], HASH)
                self.assertEqual(entry["calls"], [CHECKSUM_PATH])

    def test_load_checksum_failures_return_not_ok(self):
        for key, entry in self.out["load"].items():
            if key.startswith("success"):
                continue
            with self.subTest(case=key):
                self.assertFalse(entry["result"]["ok"])
                self.assertTrue(entry["result"].get("reason"))
                self.assertEqual(entry["calls"], [CHECKSUM_PATH])

    def test_init_checksum_displays_hash_and_hides_fallback(self):
        entry = self.out["init"]["success"]
        self.assertTrue(entry["result"]["ok"])
        self.assertFalse(entry["valueHidden"])
        self.assertEqual(entry["valueText"], HASH)
        self.assertTrue(entry["fallbackHidden"])
        self.assertEqual(entry["calls"], [CHECKSUM_PATH])

    def test_init_checksum_failure_shows_fallback_link(self):
        for key in ("validationFailure", "shortChecksum", "httpFailure", "offline"):
            entry = self.out["init"][key]
            with self.subTest(case=key):
                self.assertFalse(entry["result"]["ok"])
                self.assertTrue(entry["valueHidden"])
                self.assertEqual(entry["valueText"], "")
                self.assertFalse(entry["fallbackHidden"])
                self.assertEqual(entry["fallbackHref"], CHECKSUM_FALLBACK_URL)
                self.assertEqual(entry["calls"], [CHECKSUM_PATH])

    def test_init_checksum_displays_actual_static_hash(self):
        entry = self.out["init"]["actualFile"]
        if entry is None:
            self.skipTest("static checksum file is not present yet")
        expected = (ROOT / CHECKSUM_REL).read_text(encoding="utf-8").strip()
        self.assertTrue(entry["result"]["ok"])
        self.assertEqual(entry["valueText"], expected)
        self.assertFalse(entry["valueHidden"])
        self.assertTrue(entry["fallbackHidden"])
        self.assertEqual(entry["calls"], [CHECKSUM_PATH])


if __name__ == "__main__":
    unittest.main()
