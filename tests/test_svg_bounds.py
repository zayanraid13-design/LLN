"""Regression test: SVG text labels stay inside their viewBox on the explainer pages.

The check runs in a real browser because glyph widths depend on fonts, shaping and
accessibility-mode letter/word spacing. It covers all 20 languages, the four
accessibility modes (default, dyslexia, dyscalculia, both), every tab on
lln.html and montecarlo-guide.html, and phone (320px) plus tablet (767px) widths.
"""
import socket
import threading
import time
import unittest

try:
    from playwright.sync_api import sync_playwright
    HAVE_PLAYWRIGHT = True
except ImportError:
    HAVE_PLAYWRIGHT = False

LANGUAGES = (
    "en", "es", "fr", "it", "pt", "nl", "de", "ru", "el", "pl", "tr",
    "ar", "ur", "syl", "zh", "hi", "si", "id", "ga", "cy",
)
MODES = (
    ("default", "off", "off"),
    ("dyslexia", "on", "off"),
    ("dyscalculia", "off", "on"),
    ("both", "on", "on"),
)
WIDTHS = (320, 767)
TOLERANCE = 0.3  # allowed overhang in SVG user units

# (tab id, first sub-tab id, nested sub-tab id), in click order.
LLN_STEPS = (
    ("tabPlain", None, None),
    ("tabLearn", None, None),
    ("tabMaths", None, None),
    ("tabExamples", None, None),
    ("tabTeachers", "subtabKs3", None),
    ("tabTeachers", "subtabGcse", "gcseTabFoundation"),
    ("tabTeachers", "subtabGcse", "gcseTabHigher"),
    ("tabTeachers", "subtabAlevel", None),
)
MCGUIDE_STEPS = (
    ("tabDart", None, None),
    ("tabIntegral", None, None),
    ("tabBuffon", None, None),
    ("tabBudget", None, None),
)
PAGES = (("lln.html", LLN_STEPS), ("montecarlo-guide.html", MCGUIDE_STEPS))

# Switches language with the page's own language selector (same path as the nav menu).
SET_LANG_JS = """(lang) => {
  const sel = document.getElementById('navLangSelect');
  if (!sel) return null;
  sel.value = lang;
  sel.dispatchEvent(new Event('change', {bubbles: true}));
  return [document.documentElement.lang, document.documentElement.dir];
}"""

# Applies each accessibility mode through the same storage event the settings UI
# listens to, clicks every tab, and measures SVG <text> bounds in viewBox user units.
RUN_JS = """([modes, steps, tolerance]) => {
  const result = {modes: []};

  const measure = (tab, sub, sub2) => {
    const click = (id) => { const el = id ? document.getElementById(id) : null; if (el) el.click(); };
    click(tab); click(sub); click(sub2);
    const state = tab + (sub ? '/' + sub : '') + (sub2 ? '/' + sub2 : '');
    const out = {state, measured: 0, bad: []};
    document.querySelectorAll('[role="tabpanel"] svg').forEach((svg) => {
      if (svg.getClientRects().length === 0 || svg.closest('[hidden]')) return;
      const r0 = svg.getBoundingClientRect();
      if (r0.width === 0 || r0.height === 0) return;
      const vb = svg.viewBox && svg.viewBox.baseVal;
      const m = svg.getScreenCTM();
      if (!m || !vb || !vb.width || !vb.height) return;
      const inv = m.inverse();
      const panel = svg.closest('[role="tabpanel"]');
      svg.querySelectorAll('text').forEach((t) => {
        const r = t.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        out.measured += 1;
        const p1 = new DOMPoint(r.left, r.top).matrixTransform(inv);
        const p2 = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
        if (p1.x < -tolerance || p1.y < -tolerance || p2.x > vb.width + tolerance || p2.y > vb.height + tolerance) {
          out.bad.push({
            panel: panel ? panel.id : '',
            text: (t.textContent || '').trim().slice(0, 60),
            x: t.getAttribute('x'),
            y: t.getAttribute('y'),
            cls: t.getAttribute('class') || '',
            bounds: [p1.x, p2.x, p1.y, p2.y].map((v) => +v.toFixed(2)),
            viewBox: [vb.width, vb.height],
          });
        }
      });
    });
    return out;
  };

  for (const [mode, dyslexia, dyscalculia] of modes) {
    window.dispatchEvent(new StorageEvent('storage', {key: 'lln-dyslexia', newValue: dyslexia}));
    window.dispatchEvent(new StorageEvent('storage', {key: 'lln-dyscalculia', newValue: dyscalculia}));
    const attrs = [document.documentElement.dataset.dyslexia || 'off', document.documentElement.dataset.dyscalculia || 'off'];
    const entry = {mode, attrs, ok: attrs[0] === dyslexia && attrs[1] === dyscalculia, measured: 0, bad: []};
    if (entry.ok) {
      for (const [tab, sub, sub2] of steps) {
        const r = measure(tab, sub, sub2);
        entry.measured += r.measured;
        for (const b of r.bad) { b.state = r.state; entry.bad.push(b); }
      }
    }
    result.modes.push(entry);
  }
  return result;
}"""


@unittest.skipUnless(HAVE_PLAYWRIGHT, "playwright is not installed")
class SvgTextBoundsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import uvicorn
        from web_app import app

        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        cls.port = sock.getsockname()[1]
        sock.close()
        cls.server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=cls.port, log_level="error"))
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()
        deadline = time.monotonic() + 10
        while not cls.server.started and time.monotonic() < deadline:
            time.sleep(0.05)
        if not cls.server.started:
            raise RuntimeError("uvicorn did not start")
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "browser"):
            cls.browser.close()
            cls.playwright.stop()
        if hasattr(cls, "server"):
            cls.server.should_exit = True
            cls.thread.join(timeout=5)

    def test_svg_text_labels_stay_inside_viewbox(self):
        base = f"http://127.0.0.1:{self.port}"
        page = self.browser.new_page(viewport={"width": WIDTHS[-1], "height": 900}, reduced_motion="reduce")
        problems = []
        measured = {}
        try:
            for page_name, steps in PAGES:
                page.goto(base + "/" + page_name)
                for lang in LANGUAGES:
                    got = page.evaluate(SET_LANG_JS, lang)
                    if not got or got[0] != lang:
                        problems.append(f"{page_name} {lang}: language did not apply ({got})")
                        continue
                    for width in WIDTHS:
                        page.set_viewport_size({"width": width, "height": 900})
                        result = page.evaluate(
                            RUN_JS,
                            [[list(m) for m in MODES], [list(s) for s in steps], TOLERANCE],
                        )
                        for entry in result["modes"]:
                            key = (page_name, lang, entry["mode"])
                            measured[key] = measured.get(key, 0) + entry["measured"]
                            if not entry["ok"]:
                                problems.append(
                                    f"{page_name} {width}px {lang}/{entry['mode']}: mode did not apply ({entry['attrs']})"
                                )
                                continue
                            for item in entry["bad"]:
                                problems.append(
                                    f'{page_name} [{lang}/{entry["mode"]} {width}px {item["state"]}] "{item["text"]}" '
                                    f"leaves viewBox {item['viewBox']} at {item['bounds']} "
                                    f"(panel={item['panel']}, x={item['x']}, y={item['y']}, class={item['cls']!r})"
                                )
        finally:
            page.close()

        empty = [
            f"{page_name} {lang}/{mode}"
            for page_name, _ in PAGES
            for lang in LANGUAGES
            for mode, _, _ in MODES
            if measured.get((page_name, lang, mode), 0) == 0
        ]
        if empty:
            problems.append("no SVG text labels were measured for: " + ", ".join(empty[:10]))
        if problems:
            shown = problems[:25]
            more = len(problems) - len(shown)
            message = (
                f"{len(problems)} SVG text bounds problem(s) across {len(LANGUAGES)} languages "
                f"x {len(MODES)} modes:\n" + "\n".join(shown)
            )
            if more:
                message += f"\n... and {more} more"
            self.fail(message)


if __name__ == "__main__":
    unittest.main()
