"""Health check endpoint."""

from __future__ import annotations

from app.core.config import get_settings
from app.db.session import get_db
from app.schemas.dataset import HealthOut
from app.schemas.runtime import LivenessOut, ReadinessOut, VersionOut
from app.services.dataset_service import DatasetService
from app.services.runtime_service import runtime_snapshot, version_snapshot
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthOut, summary="Backend and database health check")
def get_health(db: Session = Depends(get_db)) -> HealthOut:
    return DatasetService(db).get_health()


@router.get("/live", response_model=LivenessOut, summary="Process liveness probe")
def get_liveness() -> LivenessOut:
    settings = get_settings()
    return LivenessOut(status="ok", application=settings.app_name, version=settings.app_version)


@router.get("/ready", response_model=ReadinessOut, summary="Runtime readiness probe")
def get_readiness(db: Session = Depends(get_db)) -> ReadinessOut:
    settings = get_settings()
    snapshot = runtime_snapshot(settings, db)
    if snapshot["status"] != "ready":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "READINESS_FAILED",
                "message": "The service is alive but required runtime data is not ready.",
                "details": snapshot,
            },
        )
    return ReadinessOut.model_validate(snapshot)


@router.get("/version", response_model=VersionOut, summary="Safe build metadata")
def get_version() -> VersionOut:
    return VersionOut.model_validate(version_snapshot(get_settings()))
