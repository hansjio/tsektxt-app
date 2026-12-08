#!/usr/bin/env bash
# TsekTxt one-command start (macOS Apple Silicon/Intel & Linux).
# First run: checks Python 3.12 (3.11-3.13) & Node.js 20+, creates .venv, installs backend &
# frontend packages, caches the 3 pinned Hugging Face v2 models (~1.5-2.5 GB), and starts both servers.
# Flags:
#   --warmup       run one analysis after startup so the first live click is fast
#   --no-browser   do not automatically open the browser
#   --prod         build and start Next.js production server instead of dev mode

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"
BACKEND_DIR="$APP_DIR/backend"
FRONTEND_DIR="$APP_DIR/frontend"
VENV_PY="$APP_DIR/.venv/bin/python"

BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"
WAIT_SECONDS="${WAIT_SECONDS:-900}"
WARMUP=0
NO_BROWSER=0
PROD_MODE=0

for arg in "$@"; do
  case "$arg" in
    --warmup) WARMUP=1 ;;
    --no-browser) NO_BROWSER=1 ;;
    --prod) PROD_MODE=1 ;;
    -h|--help)
      echo "Usage: ./start.sh [--warmup] [--no-browser] [--prod]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (supported: --warmup, --no-browser, --prod)" >&2
      exit 1
      ;;
  esac
done

MODELS=(
  "hansjio/tsektxt-roberta-tagalog@b0ae851645fa55bdaea983d9cdca2a3e1c80660e"
  "hansjio/tsektxt-mbert@f9b77fe071f908e89066148e25f35e9a2b38174e"
  "hansjio/tsektxt-xlmr@f31062124cb8754b52899dd180b1af3eca3f3958"
)

echo "TsekTxt local demo ($APP_DIR)"

if [ ! -f "$BACKEND_DIR/vendor/src/interpret.py" ]; then
  echo "STOP: backend/vendor/src/interpret.py is missing. Re-clone or extract the full repository." >&2
  exit 1
fi

sha256_file() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    python3 -c "import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest())" "$1"
  fi
}

find_python() {
  local candidates=(
    "python3.12"
    "/opt/homebrew/bin/python3.12"
    "/opt/homebrew/opt/python@3.12/bin/python3.12"
    "/usr/local/bin/python3.12"
    "python3.11"
    "python3.13"
    "python3"
  )
  for cmd in "${candidates[@]}"; do
    if command -v "$cmd" >/dev/null 2>&1; then
      local ver
      ver="$("$cmd" -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>/dev/null || true)"
      case "$ver" in
        3.12|3.11|3.13)
          command -v "$cmd"
          return 0
          ;;
      esac
    fi
  done
  return 1
}

echo ""
echo "== 1/5 Python"
if [ -x "$VENV_PY" ]; then
  VENV_VER="$("$VENV_PY" -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>/dev/null || true)"
  case "$VENV_VER" in
    3.12|3.11|3.13)
      echo "OK: .venv exists (Python $VENV_VER)"
      ;;
    *)
      echo "Recreating .venv (found Python '$VENV_VER', require 3.11-3.13; 3.12 recommended)..."
      rm -rf "$APP_DIR/.venv"
      ;;
  esac
fi

if [ ! -x "$VENV_PY" ]; then
  PY_BIN="$(find_python || true)"
  if [ -z "$PY_BIN" ]; then
    echo "STOP: Python 3.12 (3.11-3.13) was not found." >&2
    if [ "$(uname -s)" = "Darwin" ]; then
      echo "On macOS, install via Homebrew:  brew install python@3.12" >&2
      echo "(Python 3.14/3.15 lack prebuilt wheels for some packages.)" >&2
    fi
    exit 1
  fi
  echo "Creating .venv using $PY_BIN"
  "$PY_BIN" -m venv "$APP_DIR/.venv"
fi

REQ_FILE="$BACKEND_DIR/requirements.txt"
REQ_STAMP="$APP_DIR/.venv/tsektxt-requirements.sha256"
REQ_HASH="$(sha256_file "$REQ_FILE")"
if [ ! -f "$REQ_STAMP" ] || [ "$(cat "$REQ_STAMP" 2>/dev/null || true)" != "$REQ_HASH" ]; then
  echo "Installing backend packages (torch, transformers, captum, ...). First run takes a few minutes..."
  "$VENV_PY" -m pip install --disable-pip-version-check --upgrade pip >/dev/null
  "$VENV_PY" -m pip install --disable-pip-version-check -r "$REQ_FILE"
  printf '%s\n' "$REQ_HASH" > "$REQ_STAMP"
fi

if ! "$VENV_PY" -c "import fastapi, uvicorn, torch, transformers, captum, yaml" >/dev/null 2>&1; then
  rm -f "$REQ_STAMP"
  echo "STOP: Backend Python package verification failed. Re-run ./start.sh to reinstall." >&2
  exit 1
fi
echo "OK: backend packages"

echo ""
echo "== 2/5 Node.js and frontend packages"
if ! command -v node >/dev/null 2>&1; then
  echo "STOP: Node.js 20+ not found. On macOS: brew install node" >&2
  exit 1
fi
NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
if [ "${NODE_MAJOR:-0}" -lt 20 ]; then
  echo "STOP: Node.js $(node -v) is too old (need >= 20). On macOS: brew install node" >&2
  exit 1
fi

LOCK_FILE="$FRONTEND_DIR/package-lock.json"
NPM_STAMP="$FRONTEND_DIR/node_modules/.tsektxt-lock.sha256"
LOCK_HASH="$(sha256_file "$LOCK_FILE")"
if [ ! -d "$FRONTEND_DIR/node_modules" ] || [ ! -f "$NPM_STAMP" ] || [ "$(cat "$NPM_STAMP" 2>/dev/null || true)" != "$LOCK_HASH" ]; then
  echo "Installing frontend packages (npm install)..."
  (cd "$FRONTEND_DIR" && npm install --no-audit --no-fund)
  printf '%s\n' "$LOCK_HASH" > "$NPM_STAMP"
fi

ENV_LOCAL="$FRONTEND_DIR/.env.local"
if [ ! -f "$ENV_LOCAL" ]; then
  printf 'NEXT_PUBLIC_API_BASE_URL=http://localhost:%s\n' "$BACKEND_PORT" > "$ENV_LOCAL"
fi
echo "OK: node $(node -v), frontend packages"

echo ""
echo "== 3/5 Pinning/checking Revision v2 models (Hugging Face)"
export TOKENIZERS_PARALLELISM=false
APP_DIR="$APP_DIR" "$VENV_PY" - "${MODELS[@]}" <<'PY'
import os, sys
from pathlib import Path
from huggingface_hub import snapshot_download

app_dir = Path(os.environ.get("APP_DIR", os.getcwd()))
env_models = os.environ.get("TSEKTXT_MODELS_DIR")
local_models_root = Path(env_models) if env_models else (app_dir.parent / "tsektxt-model-training" / "models" / "revision_v2_2026-12-07")
for item in sys.argv[1:]:
    repo, revision = item.rsplit("@", 1)
    short = repo.split("tsektxt-")[-1]
    if (local_models_root / short).exists():
        print(f"  {short}: using local checkpoint {local_models_root / short}")
    else:
        path = snapshot_download(repo, revision=revision)
        print(f"  {repo}@{revision[:8]} -> {path}", flush=True)
PY
echo "OK: models ready"

echo ""
echo "== 4/5 Starting backend (:$BACKEND_PORT) and frontend (:$FRONTEND_PORT)"
"$VENV_PY" - "$BACKEND_PORT" "$FRONTEND_PORT" <<'PY'
import socket, sys
for port in map(int, sys.argv[1:]):
    for fam, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        try:
            with socket.socket(fam, socket.SOCK_STREAM) as s:
                if s.connect_ex((host, port)) == 0:
                    raise SystemExit(f"STOP: Port {port} is already in use. Stop the existing process or pass BACKEND_PORT/FRONTEND_PORT.")
        except OSError:
            pass
PY

BACKEND_PID=""
FRONTEND_PID=""
cleanup() {
  if [ -n "$FRONTEND_PID" ] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
  if [ -n "$BACKEND_PID" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

(
  cd "$BACKEND_DIR"
  exec "$VENV_PY" -m uvicorn server:app --port "$BACKEND_PORT"
) &
BACKEND_PID=$!

if [ "$PROD_MODE" -eq 1 ]; then
  (cd "$FRONTEND_DIR" && npm run build)
  (
    cd "$FRONTEND_DIR"
    exec npx next start --port "$FRONTEND_PORT"
  ) &
else
  (
    cd "$FRONTEND_DIR"
    exec npm run dev -- --port "$FRONTEND_PORT"
  ) &
fi
FRONTEND_PID=$!

echo ""
echo "== 5/5 Waiting for models to load (first startup ~1 min)..."
"$VENV_PY" - "$BACKEND_PORT" "$WAIT_SECONDS" <<'PY'
import json, sys, time, urllib.request
port, timeout = int(sys.argv[1]), int(sys.argv[2])
deadline = time.time() + timeout
url = f"http://127.0.0.1:{port}/api/health"
while time.time() < deadline:
    try:
        with urllib.request.urlopen(url, timeout=3) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data.get("ok") and len(data.get("models_loaded", [])) == 3:
                print(f"OK: 3 models loaded on {data.get('device', 'cpu')} (calibrated={data.get('calibrated')})")
                sys.exit(0)
    except Exception:
        pass
    time.sleep(2)
raise SystemExit(f"STOP: Backend did not become ready within {timeout}s.")
PY

if [ "$WARMUP" -eq 1 ]; then
  echo "Running warm-up analysis..."
  "$VENV_PY" - "$BACKEND_PORT" <<'PY'
import json, sys, time, urllib.request
port = int(sys.argv[1])
t0 = time.time()
req = urllib.request.Request(
    f"http://127.0.0.1:{port}/api/analyze",
    data=json.dumps({"text": "Comelec eyes debate skipping as basis for candidate disqualification #Halalan2022"}).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(req, timeout=600) as resp:
    out = json.loads(resp.read().decode("utf-8"))
    print(f"OK: warm-up completed in {time.time() - t0:.1f}s for {len(out.get('models', []))} models")
PY
fi

PAGE_URL="http://localhost:$FRONTEND_PORT/checker"
if [ "$NO_BROWSER" -eq 0 ]; then
  if [ "$(uname -s)" = "Darwin" ]; then
    open "$PAGE_URL" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$PAGE_URL" >/dev/null 2>&1 || true
  fi
fi

echo ""
echo "READY -> $PAGE_URL"
echo "Keep this terminal open while using the demo. Press Ctrl+C to stop both servers."
wait "$BACKEND_PID" "$FRONTEND_PID"
