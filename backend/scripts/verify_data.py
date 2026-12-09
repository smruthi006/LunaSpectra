"""Verify provisioned scientific data against the tracked metadata manifest.

Usage from repository root:
    python backend/scripts/verify_data.py
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.services.data_verification import verify_manifest, write_report  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify LunaSpectra scientific data provisioning")
    parser.add_argument(
        "--manifest",
        type=Path,
        default=REPO_ROOT / "data" / "manifest" / "scientific_products.json",
    )
    parser.add_argument("--report", type=Path, help="Optional JSON report output path")
    args = parser.parse_args()
    result = verify_manifest(get_settings(), args.manifest.resolve())
    write_report(result, args.report.resolve() if args.report else None)
    return 0 if result["ok"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
