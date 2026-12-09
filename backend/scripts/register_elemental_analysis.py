"""Register an existing, verified Phase 4 run without rerunning analysis."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.db.initialize import initialize_database  # noqa: E402
from app.db.session import create_session_factory  # noqa: E402
from app.services.analysis_service import (  # noqa: E402
    load_and_validate_run_metadata,
    register_run,
)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--run-id", required=True, help="Completed Tier A run directory to register"
    )
    args = parser.parse_args()
    settings = get_settings()
    metadata = load_and_validate_run_metadata(args.run_id, settings.analysis_dir)
    engine = initialize_database()
    with create_session_factory(engine)() as db:
        row = register_run(db, metadata)
    print(
        json.dumps(
            {
                "run_id": row.id,
                "status": row.status,
                "registered": True,
                "analysis_root": str(settings.analysis_dir),
                "message": "Existing verified artifacts registered; no analysis was rerun.",
            },
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
