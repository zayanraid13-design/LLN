import os, socket, subprocess, sys, time, unittest
from urllib.request import urlopen

try:
    from playwright.sync_api import sync_playwright
    HAS_PLAYWRIGHT = True
except ImportError:
    HAS_PLAYWRIGHT = False

PAGES = (
    "index.html", "lln.html", "playground.html", "montecarlo.html",
    "montecarlo-guide.html", "questions.html", "download.html",
    "contact.html", "privacy.html", "terms.html",
)

VIEWPORTS = (
    ("iphone_se_1", 320, 568), ("android_small", 360, 800),
    ("iphone_se_3", 375, 667), ("iphone_15", 390, 844),
    ("pixel_7", 412, 915), ("iphone_15_pro_max", 430, 932),
    ("surface_duo", 540, 720), ("ipad_mini", 768, 1024),
    ("ipad_air", 820, 1180), ("ipad_landscape", 1024, 768),
    ("ipad_pro_12", 1024, 1366), ("laptop_720p", 1280, 720),
    ("chromebook_1366", 1366, 768), ("macbook_13", 1440, 900),
    ("windows_125_dpi", 1536, 864), ("desktop_1080p", 1920, 1080),
    ("ultrawide_1440p", 2560, 1440),
)

def _get_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])

@unittest.skipUnless(HAS_PLAYWRIGHT, "Playwright not installed")
class TestAllViewports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.port = _get_free_port()
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
        cls.server = subprocess.Popen(
            (sys.executable, "-m", "http.server", str(cls.port), "--bind", "127.0.0.1"),
            cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        for _ in range(40):
            try:
                with urlopen(f"{cls.base_url}/index.html", timeout=1) as resp:
                    if resp.status == 200:
                        break
            except Exception:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls):
        if getattr(cls, "server", None):
            cls.server.terminate()
            cls.server.wait(timeout=5)

    def test_17_viewports(self):
        failures = []
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                for name, w, h in VIEWPORTS:
                    ctx = browser.new_context(viewport={"width": w, "height": h})
                    page = ctx.new_page()
                    js_errs, bad_reqs = [], []
                    page.on("pageerror", lambda e: js_errs.append(str(e)))
                    page.on("response", lambda r: bad_reqs.append(f"{r.status} {r.url}") if r.status >= 400 else None)

                    for pg in PAGES:
                        js_errs.clear()
                        bad_reqs.clear()
                        page.goto(f"{self.base_url}/{pg}", wait_until="networkidle")

                        if page.evaluate("document.documentElement.scrollWidth > window.innerWidth"):
                            failures.append(f"{name} ({w}x{h}) {pg}: horizontal overflow")

                        cta_issues = page.evaluate("""() => {
                            const issues = [];
                            document.querySelectorAll('.btn-primary-cta').forEach((el, idx) => {
                                const r = el.getBoundingClientRect();
                                if (r.width === 0 || r.height < 44) issues.push(`CTA #${idx} too small (${Math.round(r.width)}x${Math.round(r.height)})`);
                                if (r.right > window.innerWidth || r.left < 0) issues.push(`CTA #${idx} clipped`);
                            });
                            return issues;
                        }""")
                        failures.extend(f"{name} ({w}x{h}) {pg}: {i}" for i in cta_issues)

                        if pg in ("playground.html", "montecarlo.html"):
                            ps = page.evaluate("""() => {
                                const p = Array.from(document.querySelectorAll('details.advanced-panel'));
                                return { count: p.length, anyOpen: p.some(d => d.open) };
                            }""")
                            if ps.get("count", 0) == 0:
                                failures.append(f"{name} ({w}x{h}) {pg}: missing details.advanced-panel")
                            if ps.get("anyOpen", False):
                                failures.append(f"{name} ({w}x{h}) {pg}: advanced-panel open on load")

                        if js_errs:
                            failures.append(f"{name} ({w}x{h}) {pg}: JS errors {js_errs}")
                        if bad_reqs:
                            failures.append(f"{name} ({w}x{h}) {pg}: HTTP errors {bad_reqs}")
                    ctx.close()
            finally:
                browser.close()
        if failures:
            self.fail("\n".join(failures))

if __name__ == "__main__":
    unittest.main()
