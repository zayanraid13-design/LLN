#!/bin/sh
# Start_LLN_Offline.sh: start the offline LLN site on a local 127.0.0.1 server.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR"

PY=""
if command -v python3 >/dev/null 2>&1 && python3 -c 'import sys; raise SystemExit(0 if sys.version_info[0] == 3 else 1)' >/dev/null 2>&1; then
  PY="python3"
elif command -v python >/dev/null 2>&1 && python -c 'import sys; raise SystemExit(0 if sys.version_info[0] == 3 else 1)' >/dev/null 2>&1; then
  PY="python"
fi

if [ -z "$PY" ]; then
  echo "ERROR: Python 3 was not found on this computer." >&2
  echo "Install Python 3 with your package manager or from https://www.python.org/downloads/" >&2
  echo "Then run this launcher again." >&2
  exit 1
fi

PORT=$("$PY" -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')
case "$PORT" in
  ''|*[!0-9]*)
    echo "ERROR: Could not find a free local port on 127.0.0.1." >&2
    exit 1
    ;;
esac

URL="http://127.0.0.1:$PORT/index.html"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
}

on_signal() {
  cleanup
  exit 130
}

trap cleanup EXIT
trap on_signal INT TERM

"$PY" -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER_PID=$!

READY=0
i=0
while [ "$i" -lt 60 ]; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    break
  fi
  if "$PY" -c "import urllib.request; r = urllib.request.urlopen('http://127.0.0.1:$PORT/index.html', timeout=1); raise SystemExit(0 if r.status == 200 else 1)" >/dev/null 2>&1; then
    READY=1
    break
  fi
  i=$((i + 1))
  sleep 0.25 2>/dev/null || sleep 1
done

if [ "$READY" -ne 1 ]; then
  echo "ERROR: The local server did not start in time." >&2
  echo "Check that port $PORT on 127.0.0.1 is available and try again." >&2
  exit 1
fi

echo "LLN Offline is running at $URL"
echo "Keep this window open while you use the app."
echo "Press Ctrl+C to stop the server."

if command -v open >/dev/null 2>&1; then
  open "$URL" >/dev/null 2>&1 || echo "Open this address in your browser: $URL"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 || echo "Open this address in your browser: $URL"
else
  echo "Open this address in your browser: $URL"
fi

wait "$SERVER_PID" || true
