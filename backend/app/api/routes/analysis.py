"""Exploratory analysis API; no fitting or executable model loading on requests."""

from typing import Any

from app.db.session import get_db
from app.schemas.analysis import (
    AnalysisRunOut,
    AnalysisRunsOut,
    AnalysisSampleOut,
    AnalysisSummaryOut,
)
from app.services.analysis_service import AnalysisService
from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.get("/summary", response_model=AnalysisSummaryOut)
def summary(db: Session = Depends(get_db)) -> dict[str, Any]:
    runs = AnalysisService(db).runs()
    return {
        "run_count": len(runs),
        "primary_tier": "tier_a",
        "runs": runs,
        "tier_b_status": "Deferred: Na alignment and epoch sensitivity study required",
    }


@router.get("/runs", response_model=AnalysisRunsOut)
def runs(db: Session = Depends(get_db)) -> dict[str, Any]:
    return {"runs": AnalysisService(db).runs()}


@router.get("/runs/{run_id}", response_model=AnalysisRunOut)
def detail(run_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    result: dict[str, Any] = AnalysisService(db).detail(run_id)
    return result


@router.get("/runs/{run_id}/clusters")
def clusters(run_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    m = AnalysisService(db).detail(run_id)
    return {"run_id": run_id, "clusters": m["clusters"], "limitations": m["limitations"]}


@router.get("/runs/{run_id}/cluster-image")
def cluster_image(run_id: str, db: Session = Depends(get_db)) -> FileResponse:
    return FileResponse(
        AnalysisService(db).artifact(run_id, "clusters.png"), media_type="image/png"
    )


@router.get("/runs/{run_id}/anomaly-image")
def anomaly_image(run_id: str, db: Session = Depends(get_db)) -> FileResponse:
    return FileResponse(
        AnalysisService(db).artifact(run_id, "anomalies.png"), media_type="image/png"
    )


@router.get("/runs/{run_id}/anomalies")
def anomalies(
    run_id: str, limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)
) -> dict[str, Any]:
    result: dict[str, Any] = AnalysisService(db).anomalies(run_id, limit)
    return result


@router.get("/runs/{run_id}/sample", response_model=AnalysisSampleOut)
def sample(
    run_id: str,
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    result: dict[str, Any] = AnalysisService(db).sample(run_id, latitude, longitude)
    return result
