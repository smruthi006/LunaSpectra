"""Non-browser production smoke test for the LunaSpectra stack.

Usage:
  python scripts/production_smoke.py
  python scripts/production_smoke.py --api http://127.0.0.1:8000 --frontend http://127.0.0.1:5173
"""

from __future__ import annotations

import argparse
import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def request(
    base: str,
    path: str,
    *,
    method: str = "GET",
    body: dict | None = None,
    accept: str = "application/json",
) -> tuple[int, object]:
    payload = json.dumps(body).encode() if body is not None else None
    req = Request(
        f"{base.rstrip('/')}{path}",
        data=payload,
        method=method,
        headers={"Accept": accept, "Content-Type": "application/json"},
    )
    try:
        with urlopen(req, timeout=8) as response:
            raw = response.read(200_000)
            content_type = response.headers.get("Content-Type", "")
            return response.status, json.loads(raw) if "json" in content_type else raw.decode()
    except HTTPError as exc:
        return exc.code, {"error": str(exc)}
    except (URLError, TimeoutError, OSError) as exc:
        return 0, {"error": type(exc).__name__}


def check(results: list[tuple[str, bool, str]], label: str, ok: bool, detail: str) -> None:
    results.append((label, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {detail}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run non-browser LunaSpectra production smoke checks")
    parser.add_argument("--api", default=os.getenv("SMOKE_API_URL", "http://127.0.0.1:8000/api/v1"))
    parser.add_argument("--frontend", default=os.getenv("SMOKE_FRONTEND_URL", "http://127.0.0.1:5173"))
    args = parser.parse_args()
    results: list[tuple[str, bool, str]] = []

    for path in ("/live", "/version", "/health"):
        status, _payload = request(args.api, path)
        check(results, path, status == 200, f"HTTP {status}")
    status, _payload = request(args.api, "/ready")
    check(results, "/ready", status in {200, 503}, f"HTTP {status} (503 is an explicit missing-data result)")
    status, _payload = request(args.api, "/maps")
    check(results, "/maps", status == 200, f"HTTP {status}")

    status, _payload = request(
        args.api,
        "/maps/sample-elements?latitude=29.20853&longitude=-60.48671&version=v1",
    )
    check(results, "numeric sample", status in {200, 404}, f"HTTP {status} (404 means data is not provisioned)")
    status, _payload = request(
        args.api,
        "/maps/ch2_cla_l2_map_al_v1/sample?latitude=20&longitude=20",
    )
    check(results, "nodata sample", status in {200, 404}, f"HTTP {status} (data-dependent)")
    status, _payload = request(args.api, "/analysis/runs")
    check(results, "analysis runs", status in {200, 404}, f"HTTP {status} (artifacts are optional)")
    status, _payload = request(
        args.api,
        "/reports/location-data",
        method="POST",
        body={"latitude": 29.20853, "longitude": -60.48671},
    )
    check(results, "report data", status in {200, 404}, f"HTTP {status} (data-dependent)")

    status, _payload = request(args.frontend, "/", accept="text/html")
    check(results, "frontend root", status == 200, f"HTTP {status}")
    status, _payload = request(args.frontend, "/explorer", accept="text/html")
    check(results, "SPA fallback", status == 200, f"HTTP {status}")

    failures = sum(not ok for _, ok, _ in results)
    print(f"\nSmoke result: {'PASS' if failures == 0 else 'FAIL'} ({len(results) - failures}/{len(results)} checks passed)")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
