#!/usr/bin/env python3
"""
BrickMate UK - Calculator tests

Runs js/calculators.js in a headless Chrome page (no Node required) and
asserts the UK brickwork maths. Exits non-zero on any failure.

Usage: python3 tests/test_calc.py
"""
import json
import html
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import urlopen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PASSED = []
FAILED = []


def check(name, condition, detail=''):
    if condition:
        PASSED.append(name)
        print(f"PASS  {name}")
    else:
        FAILED.append((name, detail))
        print(f"FAIL  {name}" + (f"  -> {detail}" if detail else ""))


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve(root):
    """Start a threaded HTTP server on a random port; return (url, shutdown)."""
    handler = lambda *a, **kw: QuietHandler(*a, directory=root, **kw)  # noqa: E731
    httpd = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}"
    return url, httpd.shutdown


def find_chrome():
    for name in ('google-chrome', 'google-chrome-stable', 'chromium',
                 'chromium-browser'):
        path = subprocess.run(['which', name], capture_output=True,
                              text=True).stdout.strip()
        if path:
            return path
    for path in ('/opt/google/chrome/chrome', '/Applications/Google Chrome.app/'
                 'Contents/MacOS/Google Chrome'):
        if os.path.exists(path):
            return path
    return None


def run_in_chrome(url, timeout=60):
    """Load `url` in headless Chrome and return the page's rendered DOM."""
    chrome = find_chrome()
    if not chrome:
        raise RuntimeError('Chrome not found')
    with tempfile.TemporaryDirectory() as profile:
        proc = subprocess.Popen(
            [chrome, '--headless=new', '--disable-gpu', '--no-sandbox',
             f'--user-data-dir={profile}', '--virtual-time-budget=8000',
             '--dump-dom', url],
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        out, _ = proc.communicate(timeout=timeout)
    # The harness page writes its JSON result into <pre id="result">
    m = re.search(r'<pre id="result">(.*?)</pre>', out, re.S)
    if not m:
        raise RuntimeError('No result element found in page output')
    return json.loads(html.unescape(m.group(1)))


HARNESS = """<!DOCTYPE html><html><body>
<script src="/js/calculators.js"></script>
<pre id="result">NOT_RUN</pre>
<script>
try {
  const C = window.Calculators;
  const results = [];
  const t = (name, fn) => {
    try { results.push({ name, ok: !!fn(), value: fn() }); }
    catch (e) { results.push({ name, ok: false, error: String(e) }); }
  };
  %(body)s
  document.getElementById('result').textContent = JSON.stringify(results);
} catch (e) {
  document.getElementById('result').textContent =
    JSON.stringify([{ name: 'harness', ok: false, error: String(e) }]);
}
</script></body></html>"""


def run_suite(body, extra_files=None):
    """Write the harness page into a temp dir served alongside the app."""
    tmp = tempfile.mkdtemp(prefix='brickmate-calc-')
    with open(os.path.join(tmp, 'harness.html'), 'w') as f:
        f.write(HARNESS % {'body': body})
    # Symlink the app's js/ folder next to the harness
    os.symlink(os.path.join(ROOT, 'js'), os.path.join(tmp, 'js'))
    url, shutdown = serve(tmp)
    try:
        raw = run_in_chrome(url + '/harness.html')
    finally:
        shutdown()
    return raw


def main():
    body = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                             'calc_cases.js')).read()
    try:
        results = run_suite(body)
    except Exception as exc:  # pragma: no cover
        print(f'HARNESS ERROR: {exc}')
        return 2

    for r in results:
        if r.get('ok'):
            PASSED.append(r['name'])
            print(f"PASS  {r['name']}")
        else:
            detail = r.get('error') or f"value={r.get('value')!r}"
            FAILED.append((r['name'], detail))
            print(f"FAIL  {r['name']}  -> {detail}")

    print()
    print(f"{len(PASSED)} passed, {len(FAILED)} failed")
    if FAILED:
        print('Failures:')
        for name, detail in FAILED:
            print(f'  - {name}: {detail}')
        return 1
    print('ALL CALCULATOR TESTS PASSED')
    return 0


if __name__ == '__main__':
    sys.exit(main())
