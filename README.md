# Probability Simulator (LLN)

Current version: **v1.0.1**.

[![Build Offline ZIP & Test](https://github.com/zayanraid13-design/LLN/actions/workflows/release.yml/badge.svg)](https://github.com/zayanraid13-design/LLN/actions/workflows/release.yml)


Probability Simulator is a static web app for exploring the Law of Large Numbers and Monte Carlo methods. It includes a weighted probability wheel, live convergence charts, batch trials, a quiz, guided explanations and a Monte Carlo lab. All simulations run in your browser.

The public site is a set of static files. An optional local FastAPI server adds API-backed simulations and session state.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home page with links to both modes. |
| `lln.html` | Law of Large Numbers guide. |
| `playground.html` | LLN Playground: wheel, convergence charts, batch trials and custom presets. |
| `questions.html` | Test Yourself quiz. |
| `montecarlo-guide.html` | Monte Carlo guide. |
| `montecarlo.html` | Monte Carlo Lab with custom integrands. |
| `privacy.html` | Privacy Policy. |
| `terms.html` | Terms of Service. |
| `contact.html` | Accessibility and Contact. |
| `download.html` | Offline Download page. |

`googleca8d77acc16729dc.html` is a Google Search Console verification file. It is static text, not an app page, and it is not included in the offline package.

`_redirects` provides clean URL rewrites for Cloudflare Pages.

## Languages

The app supports 20 languages: `en`, `es`, `fr`, `tr`, `el`, `it`, `de`, `pt`, `nl`, `zh`, `pl`, `ru`, `hi`, `ur`, `syl`, `ar`, `id`, `si`, `ga` and `cy`.

English, Spanish, French, Turkish, Greek and Italian are inline in `static/js/i18n.js`. The other 14 languages are files in `static/js/locales/`. The layout supports right-to-left languages.

## Accessibility

- **Dyslexia-friendly typography**: wider letter spacing, taller lines, a plain sans-serif font, shorter line length and more space between paragraphs.
- **Dyscalculia-friendly numbers**: aligned digits, thousand separators, clearer spacing between fractions, percentages and counts, and plain-language callouts. The batch chart also has a plain HTML table fallback.
- Other options: dark and light theme, high contrast, reduced motion, focus mode, colour vision modes, keyboard shortcuts and sound controls.

Open **Settings** in the top bar to change these options. The app stores settings in browser storage.

## Privacy and zero-CDN architecture

- Chart.js 4.4.1 is bundled locally at `static/js/vendor/chart.umd.min.js`. The app loads it from the same site as every other asset.
- The app does not request third-party CDNs or external application assets. It may request its own files from the same origin. Hosting providers may still process standard request data, such as IP addresses and timestamps.
- Simulations run locally in the browser. Settings, presets and quiz progress stay in browser storage.
- The Privacy Policy page (`privacy.html`) describes data handling, storage keys and hosting details.

## Run locally

The pages use ES modules, so open them over HTTP. Do not open the HTML files with `file://`.

### Static server (no dependencies)

Windows:

```bat
py -m http.server 8000 --bind 127.0.0.1
```

macOS / Linux:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8000/index.html>.

### Optional FastAPI server (full repository)

Install the dependencies: `py -m pip install fastapi uvicorn pydantic` (use `python3 -m pip` on macOS/Linux). `numpy` and `matplotlib` are optional for plotting features.

Windows:

```bat
py web_app.py
```

or:

```bat
py -m uvicorn web_app:app --host 127.0.0.1 --port 8001
```

macOS / Linux:

```sh
python3 web_app.py
```

or:

```sh
python3 -m uvicorn web_app:app --host 127.0.0.1 --port 8001
```

Then open <http://127.0.0.1:8001/>.

## Offline package

`LLN-Offline.zip` contains the static site, all assets, the local Chart.js bundle, this README and two launchers:

- `Start_LLN_Offline.bat` for Windows.
- `Start_LLN_Offline.sh` for macOS and Linux.

Extract the ZIP, then run the launcher for your system. The launcher finds Python, picks a free port and starts a local HTTP server bound to `127.0.0.1` (loopback only). It waits for the server, then opens `http://127.0.0.1:<port>/index.html` in your browser. Keep the server window or terminal open while you use the app.

The offline package needs Python 3 and a web browser. It does not need an internet connection.

## Rebuild the offline package

`build_offline.py` rebuilds `LLN-Offline.zip` from the site files and generates two identical checksum files: `LLN-Offline.zip.sha256` in the repository root (release build output, ignored by Git) and `static/LLN-Offline.zip.sha256` (the same-origin copy used by `download.html`). The script uses only the Python standard library. Fixed timestamps and sorted entries make the build reproducible. Checksum files are never added to the ZIP.

Windows:

```bat
py build_offline.py
```

macOS / Linux:

```sh
python3 build_offline.py
```

Run the script after any site change, then commit the updated `static/LLN-Offline.zip.sha256` with the site changes.

## Tests

Windows:

```bat
py -m unittest discover -s tests
```

macOS / Linux:

```sh
python3 -m unittest discover -s tests
```

Node.js is needed for the frontend JavaScript tests. Some Python tests need `fastapi`, `uvicorn`, `pydantic`, `numpy` or `matplotlib`. Browser tests in `tests/test_e2e.py` run only when Playwright is installed and are skipped otherwise.
