#!/usr/bin/env bash
# macOS (Apple Silicon or Intel) / Linux. Run: bash start.sh [--warmup]
set -euo pipefail
cd "$(dirname "$0")"
backend_port="${BACKEND_PORT:-8000}"
frontend_port="${FRONTEND_PORT:-3000}"
if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20 || (a===20 && b>=9) ? 0 : 1)'; then
  echo 'Install Node.js LTS (minimum 20.9) from https://nodejs.org, then rerun.' >&2; exit 1
fi
if [ ! -x .venv/bin/python ]; then
  if command -v python3.12 >/dev/null; then python3.12 -m venv .venv
  elif command -v uv >/dev/null; then uv venv --seed --python 3.12 .venv
  else echo 'Install Python 3.12 from https://www.python.org/downloads/ (macOS universal2 installer), then rerun.' >&2; exit 1
  fi
fi
.venv/bin/python -c 'import sys; assert sys.version_info[:2] == (3,12), "Use Python 3.12: recreate .venv"'
# Exact pins also include platform markers for Intel macOS and CPU-only Windows/Linux.
.venv/bin/python -m ensurepip --upgrade >/dev/null
.venv/bin/python -m pip install --disable-pip-version-check -r backend/requirements.lock.txt
(cd frontend && npm ci --no-audit --no-fund)
.venv/bin/python scripts/prepare_models.py
export NEXT_PUBLIC_API_BASE_URL="http://localhost:$backend_port"
export TSEKTXT_CPU_THREADS="${TSEKTXT_CPU_THREADS:-2}"
.venv/bin/python - "$backend_port" "$frontend_port" <<'PY'
import socket, sys
for port in map(int, sys.argv[1:]):
    with socket.socket() as s:
        try: s.bind(('127.0.0.1', port))
        except OSError: raise SystemExit(f'Port {port} is busy. Stop the old demo or choose BACKEND_PORT / FRONTEND_PORT.')
PY
backend_pid=''; frontend_pid=''
cleanup() {
  [ -z "$backend_pid" ] || kill "$backend_pid" 2>/dev/null || true
  [ -z "$frontend_pid" ] || kill "$frontend_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM
(cd backend && exec ../.venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port "$backend_port") &
backend_pid=$!
(cd frontend && exec node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port "$frontend_port") &
frontend_pid=$!
.venv/bin/python scripts/check_demo.py --backend-port "$backend_port" --frontend-port "$frontend_port" "$@"
echo "Keep this terminal open. Stop both servers with Ctrl+C."
wait "$backend_pid" "$frontend_pid"
