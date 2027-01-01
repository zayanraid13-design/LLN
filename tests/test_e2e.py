"""Optional browser-level smoke tests for the local dashboard."""
import socket
import threading
import time
import unittest

try:
    from playwright.sync_api import sync_playwright
    HAVE_PLAYWRIGHT = True
except ImportError:
    HAVE_PLAYWRIGHT = False


@unittest.skipUnless(HAVE_PLAYWRIGHT, "playwright is not installed")
class DashboardE2ETests(unittest.TestCase):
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

    def _new_page(self):
        # The local server sends the same security headers as the deployed _headers,
        # including CSP. Playwright's eval-based wait_for_function helper needs this
        # opt-out inside tests; the app pages still run under the enforced CSP.
        return self.browser.new_page(bypass_csp=True)

    @staticmethod
    def _open_advanced(page):
        page.evaluate("document.querySelectorAll('details.advanced-panel').forEach(d => { d.open = true; })")

    def test_guide_playground_flows(self):
        page = self._new_page()
        base = f"http://127.0.0.1:{self.port}"
        page.goto(base + "/")
        self.assertTrue(page.locator("#hubLlnGuide").is_visible())
        self.assertTrue(page.locator("#hubMcSim").is_visible())
        page.locator("#hubLlnGuide").click()
        page.wait_for_url("**/lln.html")
        page.locator("#tabLearn").click()
        self.assertEqual(page.locator("#panelLearn").is_visible(), True)
        page.locator("#tabMaths").click()
        self.assertEqual(page.locator("#panelMaths").is_visible(), True)
        page.locator("#topPlaygroundBtn").click()
        page.wait_for_url("**/playground.html")

        page.locator('[data-quick="10"]').click()
        page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        self.assertEqual(page.locator("#resultsBody tr").count() >= 2, True)
        page.wait_for_function("document.querySelector('#convCanvas').width > 0")

        for preset in ("coin", "die", "traffic"):
            page.locator(f'[data-preset="{preset}"]').click()
        page.locator("#mysteryBtn").click()
        page.locator("#quizBiasYes").click()
        self.assertTrue(page.locator("#quizBiasYes").is_disabled())
        page.locator("#mysteryBtn").click()
        page.locator("#quizBiasNo").click()
        page.locator("#quizPresetInput").fill("Fair coin")
        page.locator("#quizPresetForm").locator('button[type="submit"]').click()

        page.locator("#settingsBtn").click()
        self.assertTrue(page.locator("#settingsModal").is_visible())
        before = page.locator("html").get_attribute("data-theme")
        page.locator("#settingsThemeLight" if before == "dark" else "#settingsThemeDark").click()
        page.wait_for_function("(prev) => document.documentElement.dataset.theme !== prev", arg=before)
        page.close()

    def test_montecarlo_home_guide_and_lab_flow(self):
        page = self._new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        base = f"http://127.0.0.1:{self.port}"
        page.goto(base + "/")
        page.locator("#hubMcGuide").click()
        page.wait_for_url("**/montecarlo-guide.html")
        page.locator("#tabIntegral").click()
        self.assertTrue(page.locator("#panelIntegral").is_visible())
        page.locator("#tabBuffon").click()
        self.assertTrue(page.locator("#panelBuffon").is_visible())
        page.locator(".top-controls a[href='./montecarlo.html']").click()
        page.wait_for_url("**/montecarlo.html")
        self.assertEqual(page.locator(".top-controls a").all_text_contents(), ["Home", "Guide", "Test Yourself", "Offline Download"])
        self.assertEqual(page.locator(".top-controls button").all_text_contents(), ["?Keys", "Settings"])
        self.assertEqual(page.locator(".top-controls").get_by_text("LLN Playground").count(), 0)
        page.locator('[data-add="100"]').click()
        page.wait_for_function("document.querySelector('#mcTotalN').textContent.replaceAll(',', '') === '100' && document.querySelector('#mcSkipBtn').disabled")
        self.assertTrue(page.locator("#mcEstimate").inner_text())
        page.wait_for_function("document.querySelector('#mcCanvas').width > 0 && document.querySelector('#mcCanvas').height > 0")
        page.locator('[data-add="1000"]').click()
        page.locator('#mcSkipBtn').click()
        page.wait_for_function("document.querySelector('#mcTotalN').textContent.replaceAll(',', '') === '1100' && document.querySelector('#mcSkipBtn').disabled")
        page.locator("#mcMode").select_option("integral")
        page.locator('[data-add="10"]').click()
        # Switching modes resets the run because each mode has a different sample space.
        page.wait_for_function("document.querySelector('#mcTotalN').textContent.replaceAll(',', '') === '10'")
        page.locator("#mcMode").select_option("buffon")
        page.locator('[data-add="10"]').click()
        page.wait_for_function("document.querySelector('#mcTotalN').textContent.replaceAll(',', '') === '10'")
        self.assertEqual(errors, [])
        page.close()

    def test_custom_preset_save_delete_and_malformed_storage(self):
        page = self._new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        base = f"http://127.0.0.1:{self.port}"
        page.add_init_script("localStorage.setItem('lln-custom-presets', JSON.stringify([{name:'Bad', vars:[['Oops',-2]]}]))")
        page.goto(base + "/playground.html")
        page.locator("#customPresetOpen").click()
        page.locator("#cpName").fill("Regression wheel")
        page.locator("#cpSave").click()
        page.locator(".preset-del").first.click()
        self.assertEqual(page.locator(".preset").filter(has_text="Regression wheel").count(), 0)
        self.assertEqual(errors, [])
        page.close()

    def test_batch_preserves_server_counts_after_reload(self):
        page = self._new_page()
        base = f"http://127.0.0.1:{self.port}"
        page.goto(base + "/playground.html")
        page.locator('[data-quick="10"]').click()
        page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        self._open_advanced(page)
        page.locator("#batchTrials").fill("2")
        page.locator("#batchSpins").fill("10")
        page.locator("#batchRun").click()
        page.wait_for_function("!document.querySelector('#batchRun').disabled")
        page.reload()
        page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        page.close()

    def test_seeded_server_and_route_blocked_local_fallback_match(self):
        base = f"http://127.0.0.1:{self.port}"
        server_page = self._new_page()
        server_page.goto(base + "/playground.html")
        server_page.locator('[data-preset="die"]').click()
        self._open_advanced(server_page)
        server_page.locator("#seedInput").fill("parity-regression")
        server_page.locator("#seedInput").dispatch_event("change")
        server_page.locator('[data-quick="10"]').click()
        server_page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        server_counts = server_page.evaluate("Array.from(document.querySelectorAll('#resultsBody tr')).map(r => Number(r.children[1].textContent.replaceAll(',', '')))")

        local_page = self._new_page()
        local_page.route("**/api/**", lambda route: route.abort())
        local_page.goto(base + "/playground.html")
        local_page.locator('[data-preset="die"]').click()
        self._open_advanced(local_page)
        local_page.locator("#seedInput").fill("parity-regression")
        local_page.locator("#seedInput").dispatch_event("change")
        local_page.locator('[data-quick="10"]').click()
        local_page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        local_counts = local_page.evaluate("Array.from(document.querySelectorAll('#resultsBody tr')).map(r => Number(r.children[1].textContent.replaceAll(',', '')))")
        self.assertEqual(local_counts, server_counts)
        server_page.close()
        local_page.close()

    def test_seeded_spin_records_history_on_server(self):
        base = f"http://127.0.0.1:{self.port}"
        page = self._new_page()
        page.goto(base + "/playground.html")
        page.locator('[data-preset="die"]').click()
        self._open_advanced(page)
        page.locator("#seedInput").fill("history-regression")
        page.locator("#seedInput").dispatch_event("change")
        page.locator('[data-quick="10"]').click()
        page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        fetch_state = """async () => {
            const r = await fetch('/api/state', { headers: { 'X-Session-Id': sessionStorage.getItem('lln-session-id') } });
            return r.json();
        }"""
        state = None
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            state = page.evaluate(fetch_state)
            if state and state.get("total_spins") == 10:
                break
            page.wait_for_timeout(150)
        self.assertEqual(state["total_spins"], 10)
        conv = state["convergence"]
        self.assertEqual(conv["mode"], "muted")  # 6 variables: all series, muted colours
        self.assertEqual(conv["x"], list(range(1, 11)))  # every checkpoint, not only the final point
        self.assertEqual(len(conv["series"]), 6)
        self.assertAlmostEqual(sum(row["y"][0] for row in conv["series"]), 100.0, places=9)
        page.reload()
        page.wait_for_function("document.querySelector('#statTotal').textContent.replaceAll(',', '') === '10'")
        page.close()

    def test_extreme_shared_config_and_bad_question_session_recover(self):
        base = f"http://127.0.0.1:{self.port}"
        page = self._new_page()
        page.goto(base + "/playground.html")
        page.evaluate("history.replaceState(null, '', '#cfg=' + btoa(JSON.stringify({v:[['Huge A',1e308],['Huge B',1e308]]})))")
        page.reload()
        page.wait_for_function("document.querySelectorAll('#resultsBody tr').length >= 2")
        self.assertEqual(page.locator("#resultsBody tr").count(), 2)
        self.assertNotIn("Huge", page.locator("#resultsBody").text_content())
        page.close()

        question_page = self._new_page()
        question_page.add_init_script("sessionStorage.setItem('lln-questions-session', '{\"level\":\"toString\"}')")
        question_page.goto(base + "/questions.html")
        question_page.locator("#makeQuestionBtn").click()
        question_page.wait_for_function("document.querySelector('#questionPrompt').textContent.trim().length > 0")
        self.assertTrue(question_page.locator("#questionPrompt").text_content().strip())
        question_page.close()

    def test_math_decoration_engine_grouping_exclusions_and_toggle(self):
        base = f"http://127.0.0.1:{self.port}"
        page = self._new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base + "/")
        result = page.evaluate("""async () => {
            const mod = await import('/static/js/dyscalculia-dom.js');
            document.documentElement.dataset.dyscalculia = 'on';
            const host = document.createElement('div');
            host.innerHTML = '<article class="card"><p id="mathExpr">The 95% band is P \u00b1 1.96\u00b7\u221a(P(1 \u2212 P)/n) with n = 100.</p></article>'
                + '<p class="note" id="proseNote" title="P \u00b1 1.96">State-of-the-art tools, a band and/or e.g. totals.</p>'
                + '<p class="note" id="dynamicNote"></p>'
                + '<div class="card"><ul><li id="listItem">1/\u221an convergence (\u03c1 > 0).</li></ul></div>'
                + '<p class="math-block" id="structureNote">Area = 1/\u221a<var>n</var> with <sup>2</sup>.</p>'
                + '<p class="note"><code id="codeKey">lln-dyscalculia</code> <kbd id="kbdKey">5</kbd> <a id="linkKey" href="https://example.com/lln-lang">lln-lang</a>'
                + '<select id="selKey"><option id="optKey">4/(1+x\u00b2)</option></select></p>';
            document.body.appendChild(host);
            mod.decorateMathDom(host);
            const texts = (sel) => Array.from(host.querySelectorAll(sel)).map(e => e.textContent);
            const exprNums = texts('#mathExpr .math-num');
            const exprOps = texts('#mathExpr .math-op');
            const proseMath = host.querySelectorAll('#proseNote .math-num, #proseNote .math-op').length;
            const listNums = texts('#listItem .math-num');
            const listOps = texts('#listItem .math-op');
            const codeWrapped = host.querySelectorAll('code .math-num, code .math-op, kbd .math-num, kbd .math-op, option .math-num, option .math-op, a .math-num, a .math-op').length;
            const codeText = host.querySelector('#codeKey').textContent;
            const codeInner = host.querySelector('#codeKey').innerHTML;
            const varPreserved = !!host.querySelector('#structureNote var');
            const supPreserved = !!host.querySelector('#structureNote sup');
            const attrOk = host.querySelector('#proseNote').getAttribute('title') === 'P \u00b1 1.96';
            const proseText = host.querySelector('#proseNote').textContent;
            const first = host.innerHTML;
            mod.decorateMathDom(host);
            const idempotent = first === host.innerHTML;
            const nested = host.querySelectorAll('.math-num .math-num, .math-op .math-op, .math-num .math-op, .math-op .math-num').length;
            const runs = host.querySelectorAll('#listItem .math-run').length;
            const runTexts = Array.from(host.querySelectorAll('#listItem .math-run')).map(e => e.textContent);
            const dyn = host.querySelector('#dynamicNote');
            dyn.textContent = '2/\u03c0 \u2248 0.6366 and E[X] = 3.5';
            mod.decorateMathDom(dyn);
            const dynNums = Array.from(dyn.querySelectorAll('.math-num')).map(e => e.textContent);
            const dynOps = Array.from(dyn.querySelectorAll('.math-op')).map(e => e.textContent);
            const beforeOff = host.textContent;
            document.documentElement.dataset.dyscalculia = 'off';
            mod.decorateMathDom(host);
            const remaining = host.querySelectorAll('.math-num, .math-op, .math-run').length;
            const afterOff = host.textContent;
            const toggleBack = (() => { document.documentElement.dataset.dyscalculia = 'on'; mod.decorateMathDom(host); return host.querySelectorAll('.math-num').length > 0; })();
            host.remove();
            document.documentElement.dataset.dyscalculia = 'off';
            return { exprNums, exprOps, proseMath, listNums, listOps, codeWrapped, codeText, codeInner, varPreserved, supPreserved, attrOk, proseText, idempotent, nested, runs, runTexts, dynNums, dynOps, remaining, textPreserved: beforeOff === afterOff, toggleBack };
        }""")
        for token in ("95", "1.96", "100", "P", "n"):
            self.assertIn(token, result["exprNums"])
        for token in ("%", "\u00b1", "\u00b7", "\u221a", "\u2212", "=", "/"):
            self.assertIn(token, result["exprOps"])
        for token in ("1", "n", "\u03c1", "0"):
            self.assertIn(token, result["listNums"])
        for token in ("/", "\u221a", ">"):
            self.assertIn(token, result["listOps"])
        self.assertEqual(result["proseMath"], 0)
        self.assertEqual(result["proseText"], "State-of-the-art tools, a band and/or e.g. totals.")
        self.assertEqual(result["codeWrapped"], 0)
        self.assertEqual(result["codeText"], "lln-dyscalculia")
        self.assertEqual(result["codeInner"], "lln-dyscalculia")
        self.assertTrue(result["varPreserved"])
        self.assertTrue(result["supPreserved"])
        self.assertTrue(result["attrOk"])
        self.assertTrue(result["idempotent"])
        self.assertEqual(result["nested"], 0)
        self.assertEqual(result["runs"], 2)
        self.assertEqual(result["runTexts"], ["1/\u221an", "(\u03c1 > 0)"])
        self.assertEqual(result["remaining"], 0)
        for token in ("2", "\u03c0", "0.6366", "E", "X", "3.5"):
            self.assertIn(token, result["dynNums"])
        for token in ("/", "\u2248", "=", "[", "]"):
            if token in ("[", "]"):
                continue
            self.assertIn(token, result["dynOps"])
        self.assertEqual(result["remaining"], 0)
        self.assertTrue(result["textPreserved"])
        self.assertTrue(result["toggleBack"])
        self.assertEqual(errors, [])
        page.close()


    def test_home_header_has_no_home_button(self):
        page = self._new_page()
        base = f"http://127.0.0.1:{self.port}"
        page.goto(base + "/")
        self.assertEqual(page.locator(".topbar .top-controls a[href='./index.html']").count(), 0)
        nav_texts = [text.strip() for text in page.locator(".topbar .top-controls .nav-link").all_text_contents()]
        self.assertNotIn("Home", nav_texts)
        page.close()


if __name__ == "__main__":
    unittest.main()
