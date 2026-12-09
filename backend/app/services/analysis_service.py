"""Read-only analysis artifacts and idempotent run registration."""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pandas as pd
import rasterio
from app.adapters.pradan_maps import sha256_file
from app.core.config import get_settings
from app.db.models import AnalysisRunModel
from fastapi import HTTPException
from rasterio.transform import Affine
from sqlalchemy import select
from sqlalchemy.orm import Session

_RUN_ID_PATTERN = re.compile(r"tier-a-[a-f0-9]{20}")
_REQUIRED_RUN_METADATA = {
    "run_id",
    "tier",
    "status",
    "row_count",
    "features",
    "selected_k",
    "algorithm",
    "limitations",
    "shape",
    "transform",
    "artifacts",
}


def load_and_validate_run_metadata(run_id: str, root: Path | None = None) -> dict[str, Any]:
    """Load one completed run manifest and verify every referenced artifact."""
    if not _RUN_ID_PATTERN.fullmatch(run_id):
        raise ValueError("run_id must match tier-a-<20 lowercase hexadecimal characters>")
    analysis_root = (root or get_settings().analysis_dir).resolve()
    run_dir = (analysis_root / run_id).resolve()
    if not run_dir.is_relative_to(analysis_root) or run_dir.parent != analysis_root:
        raise ValueError("run directory escapes the configured analysis artifact root")
    run_file = run_dir / "run.json"
    if not run_file.is_file():
        raise FileNotFoundError(f"Run metadata is missing: {run_file}")
    try:
        metadata = json.loads(run_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError("Run metadata is not valid JSON") from exc
    if not isinstance(metadata, dict):
        raise ValueError("Run metadata must be a JSON object")
    missing = sorted(_REQUIRED_RUN_METADATA - metadata.keys())
    if missing:
        raise ValueError(f"Run metadata is missing required fields: {', '.join(missing)}")
    if metadata["run_id"] != run_id or metadata["tier"] != "tier_a":
        raise ValueError("Run metadata does not match the requested completed Tier A run")
    if metadata["status"] != "complete":
        raise ValueError("Only completed analysis runs can be registered")
    artifacts = metadata["artifacts"]
    if not isinstance(artifacts, list) or not artifacts:
        raise ValueError("Run metadata must list at least one artifact")
    seen: set[str] = set()
    for artifact in artifacts:
        if not isinstance(artifact, dict):
            raise ValueError("Each run artifact entry must be an object")
        relative_name = artifact.get("relative_path")
        expected_hash = artifact.get("sha256")
        if not isinstance(relative_name, str) or not relative_name:
            raise ValueError("Each run artifact must have a relative_path")
        if relative_name in seen:
            raise ValueError(f"Duplicate run artifact: {relative_name}")
        seen.add(relative_name)
        relative_path = Path(relative_name)
        artifact_path = (run_dir / relative_path).resolve()
        if (
            relative_path.is_absolute()
            or not artifact_path.is_relative_to(run_dir)
            or not artifact_path.is_file()
        ):
            raise FileNotFoundError(f"Run artifact is missing or unsafe: {relative_name}")
        if not isinstance(expected_hash, str) or not re.fullmatch(r"[a-f0-9]{64}", expected_hash):
            raise ValueError(f"Invalid SHA-256 in run artifact: {relative_name}")
        if sha256_file(artifact_path) != expected_hash:
            raise ValueError(f"Run artifact checksum mismatch: {relative_name}")
    return metadata


def register_run(db: Session, metadata: dict[str, Any]) -> AnalysisRunModel:
    encoded = json.dumps(metadata, sort_keys=True, allow_nan=False)
    row = db.get(AnalysisRunModel, metadata["run_id"])
    if row:
        if row.metadata_json != encoded:
            raise ValueError("Content-addressed run cannot be replaced with different metadata")
        return row
    row = AnalysisRunModel(
        id=metadata["run_id"],
        tier=metadata["tier"],
        status="complete",
        created_at=datetime.now(UTC).isoformat(),
        metadata_json=encoded,
    )
    db.add(row)
    db.commit()
    return row


class AnalysisService:
    def __init__(self, db: Session, root: Path | None = None) -> None:
        self.db: Session = db
        self.root: Path = (root or get_settings().analysis_dir).resolve()

    def runs(self) -> list[dict[str, Any]]:
        rows: Sequence[AnalysisRunModel] = self.db.scalars(
            select(AnalysisRunModel).order_by(
                AnalysisRunModel.created_at.desc(), AnalysisRunModel.id
            )
        ).all()
        return [self.brief(row) for row in rows]

    @staticmethod
    def brief(row: AnalysisRunModel) -> dict[str, Any]:
        m = json.loads(row.metadata_json)
        return {
            "run_id": row.id,
            "tier": row.tier,
            "status": row.status,
            "created_at": row.created_at,
            "row_count": m["row_count"],
            "features": m["features"],
            "selected_k": m["selected_k"],
            "algorithm": m["algorithm"],
            "warnings": m["limitations"],
        }

    def detail(self, run_id: str) -> dict[str, Any]:
        if not re.fullmatch(r"tier-a-[a-f0-9]{20}", run_id):
            raise HTTPException(404, "Analysis run not found")
        row = self.db.get(AnalysisRunModel, run_id)
        if not row:
            raise HTTPException(404, "Analysis run not found")
        return {**json.loads(row.metadata_json), "created_at": row.created_at}

    def artifact(self, run_id: str, name: str) -> Path:
        meta = self.detail(run_id)
        ref = next((a for a in meta["artifacts"] if a["relative_path"] == name), None)
        if not ref:
            raise HTTPException(404, "Analysis artifact not registered")
        run_dir = (self.root / run_id).resolve()
        path: Path = (run_dir / ref["relative_path"]).resolve()
        if not run_dir.is_relative_to(self.root) or not path.is_relative_to(run_dir):
            raise HTTPException(400, "Unsafe artifact path")
        if not path.is_file():
            raise HTTPException(404, "Analysis artifact is missing; rerun the local pipeline")
        if sha256_file(path) != ref["sha256"]:
            raise HTTPException(409, "Analysis artifact checksum mismatch")
        return path

    def anomalies(self, run_id: str, limit: int) -> dict[str, Any]:
        path = self.artifact(run_id, "assignments.parquet")
        frame = pd.read_parquet(
            path,
            columns=[
                "pixel_id",
                "latitude",
                "longitude",
                "anomaly_score",
                "anomaly_percentile",
                "anomaly_rank",
                "flagged",
                "product_boundary",
            ],
        )
        top = frame.sort_values(["anomaly_rank", "pixel_id"]).head(limit)
        return {
            "run_id": run_id,
            "items": top.to_dict(orient="records"),
            "total": len(frame),
            "limitations": self.detail(run_id)["limitations"],
        }

    def sample(self, run_id: str, latitude: float, longitude: float) -> dict[str, Any]:
        m = self.detail(run_id)
        transform = Affine(*m["transform"][:6])
        row, col = rasterio.transform.rowcol(transform, longitude, latitude)
        response: dict[str, Any] = {
            "run_id": run_id,
            "tier": m["tier"],
            "requested_coordinate": {"latitude": latitude, "longitude": longitude},
            "pixel": {"row": int(row), "column": int(col)},
            "status": "unavailable",
            "values": None,
            "cluster_id": None,
            "anomaly_score": None,
            "anomaly_percentile": None,
            "anomaly_rank": None,
            "flagged": False,
            "product_boundary": False,
            "boundary_warnings": [],
            "method": m["algorithm"],
            "parameters": m["config"],
            "limitations": m["limitations"],
            "acknowledgement": m["acknowledgement"],
            "summary": "No Tier A analysis value is available here. Missing data is not zero.",
        }
        # Validate artifact even for outside requests, rather than hiding a missing run product.
        path = self.artifact(run_id, "assignments.parquet")
        if not (0 <= row < m["shape"][0] and 0 <= col < m["shape"][1]):
            return response
        found = pd.read_parquet(path, filters=[("row", "=", int(row)), ("column", "=", int(col))])
        if found.empty:
            return response
        item = found.iloc[0]
        cluster = next(c for c in m["clusters"] if c["cluster_id"] == int(item.cluster_id))
        boundary = bool(item.product_boundary)
        strongest = max(m["features"], key=lambda f: float(item[f"robust_{f}"]))
        direction = "higher" if item[strongest] > m["dataset_medians"][strongest] else "lower"
        summary = (
            f"This location ranks in the top {100 - float(item.anomaly_percentile):.2f}% "
            "of multivariate anomaly scores for this run. "
            f"{strongest[:2].capitalize()} has the strongest robust feature deviation and is "
            f"{direction} than the complete Tier A median. "
            "Compositionally unusual relative to this dataset; results may reflect "
            "product limits, processing effects or missing uncertainty information."
        )
        response.update(
            {
                "status": "valid",
                "values": {f: float(item[f]) for f in m["features"]},
                "cluster_id": int(item.cluster_id),
                "cluster_summary": cluster["summary"],
                "anomaly_score": float(item.anomaly_score),
                "anomaly_percentile": float(item.anomaly_percentile),
                "anomaly_rank": int(item.anomaly_rank),
                "robust_score": float(item.robust_score),
                "robust_feature_scores": {f: float(item[f"robust_{f}"]) for f in m["features"]},
                "flagged": bool(item.flagged),
                "product_boundary": boundary,
                "boundary_warnings": [m["limitations"][3]] if boundary else [],
                "summary": summary,
                "source_products": m["feature_manifest"]["products"],
            }
        )
        return response
