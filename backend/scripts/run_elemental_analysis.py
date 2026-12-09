"""Generate ignored Phase 4 artifacts and register a content-addressed run."""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings  # noqa: E402
from app.db.initialize import initialize_database  # noqa: E402
from app.db.session import create_session_factory  # noqa: E402
from app.services.analysis_service import register_run  # noqa: E402
from app.services.elemental_analysis import AnalysisConfig, run_analysis  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--threshold-percentile", type=float, default=99)
    args = parser.parse_args()
    settings = get_settings()
    metadata = run_analysis(
        settings.pradan_raw_v1_maps_dir,
        settings.analysis_dir,
        AnalysisConfig(threshold_percentile=args.threshold_percentile),
    )
    engine = initialize_database()
    with create_session_factory(engine)() as db:
        register_run(db, metadata)
    print(
        json.dumps(
            {
                "run_id": metadata["run_id"],
                "row_count": metadata["row_count"],
                "selected_k": metadata["selected_k"],
            }
        )
    )


if __name__ == "__main__":
    main()
