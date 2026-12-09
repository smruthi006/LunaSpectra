"""Runtime readiness and scientific-data verification helpers."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from app.core.config import Settings
from app.db.models import AnalysisRunModel, RasterProductModel
from app.repositories.datasets import DatasetRepository
from sqlalchemy import text
from sqlalchemy.orm import Session


def _path_status(path: Path, *, required: bool = True) -> dict[str, Any]:
    exists = path.exists()
    readable = False
    if exists:
        try:
            readable = path.is_dir() and os.access(path, os.R_OK)
        except OSError:
            readable = False
    return {
        "exists": exists,
        "required": required,
        "readable": readable,
    }


def runtime_snapshot(settings: Settings, db: Session) -> dict[str, Any]:
    """Return a bounded, safe readiness summary without opening every raster."""
    checks: dict[str, Any] = {}
    try:
        db.execute(text("SELECT 1"))
        checks["database"] = {"status": "ok"}
    except Exception as exc:  # noqa: BLE001
        checks["database"] = {"status": "error", "message": type(exc).__name__}

    checks["directories"] = {
        name: _path_status(path)
        for name, path in {
            "scientific_data_root": settings._resolve_path(settings.scientific_data_root),
            "raw_data": settings._resolve_path(settings.data_raw_dir),
            "processed_data": settings._resolve_path(settings.data_processed_dir),
            "analysis_artifacts": settings.analysis_dir,
            "report_temp": settings._resolve_path(settings.report_temp_dir),
        }.items()
    }
    catalogue = settings.pradan_processed_maps_dir / "layers_catalog.json"
    checks["catalogue"] = {
        "status": "ok" if catalogue.is_file() else "missing",
    }

    dataset = DatasetRepository(db).get_primary_dataset()
    raster_count = int(
        db.query(RasterProductModel)
        .filter(RasterProductModel.validation_status.in_(["valid", "valid_with_warnings"]))
        .count()
    )
    analysis_count = int(db.query(AnalysisRunModel).count())
    checks["catalogue_registration"] = {
        "status": "ok" if raster_count > 0 else "missing",
        "active_raster_products": raster_count,
        "analysis_runs": analysis_count,
    }
    checks["dataset"] = {
        "status": "ok" if dataset is not None else "missing",
        "id": dataset.id if dataset else None,
    }

    required_ok = (
        checks["database"]["status"] == "ok"
        and all(item["exists"] and item["readable"] for item in checks["directories"].values())
        and checks["dataset"]["status"] == "ok"
        and checks["catalogue_registration"]["status"] == "ok"
    )
    return {
        "status": "ready" if required_ok else "degraded",
        "application": settings.app_name,
        "environment": settings.app_env,
        "catalogue_version": settings.catalogue_version,
        "schema_version": settings.schema_version,
        "dataset_id": settings.dataset_id,
        "checks": checks,
    }


def version_snapshot(settings: Settings) -> dict[str, str]:
    """Return safe build metadata; never include raw environment values."""
    return {
        "application": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "api_version": settings.api_version,
        "schema_version": settings.schema_version,
        "catalogue_version": settings.catalogue_version,
        "dataset_id": settings.dataset_id,
        "git_commit": settings.git_commit,
    }


def load_manifest(path: Path) -> list[dict[str, Any]]:
    """Load the tracked metadata-only scientific product manifest."""
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, list):
        raise ValueError("Scientific product manifest must contain a JSON list")
    return payload
