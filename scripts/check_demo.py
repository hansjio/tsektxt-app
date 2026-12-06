"""Wait for the running demo; optionally run a synthetic warm-up (no saved text)."""
import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from model_registry import model_specs

EXAMPLE = "Practice only: Basahin ang public profiles nina Mara Santos at Leo Reyes bago ihambing ang kanilang plataporma."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend-port", type=int, default=8000)
    parser.add_argument("--frontend-port", type=int, default=3000)
    parser.add_argument("--warmup", action="store_true")
    parser.add_argument("--wait-seconds", type=int, default=300)
    args = parser.parse_args()
    base = f"http://localhost:{args.backend_port}"
    expected = {name: spec["revision"] for name, spec in model_specs().items()}
    deadline = time.monotonic() + args.wait_seconds
    while True:
        try:
            with urllib.request.urlopen(base + "/api/health", timeout=3) as response:
                health = json.load(response)
            if health.get("ok") and health.get("model_revisions") == expected and set(health.get("models_loaded", [])) == set(expected):
                break
        except (OSError, ValueError):
            pass
        if time.monotonic() > deadline:
            raise SystemExit("Backend not ready or revisions differ. Read the backend terminal.")
        time.sleep(1)
    for route in ("checker", "research", "api/research-results"):
        with urllib.request.urlopen(f"http://localhost:{args.frontend_port}/{route}", timeout=180) as response:
            if route == "api/research-results":
                result = json.load(response)
                if result.get("status") != "ready":
                    raise SystemExit(f"Aggregate loading failed: {result.get('status')}")
        print(f"OK /{route}", flush=True)
    if args.warmup:
        request = urllib.request.Request(base + "/api/analyze", data=json.dumps({"text": EXAMPLE}).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(request, timeout=600) as response:
            data = json.load(response)
        if {m["key"] for m in data["models"]} != set(expected):
            raise SystemExit("Warm-up did not return all three models")
        print("OK synthetic warm-up: three models; result discarded", flush=True)
    print(f"READY http://localhost:{args.frontend_port}/research", flush=True)


if __name__ == "__main__":
    main()
