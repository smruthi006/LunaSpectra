"""Validated, read-only location evidence aggregation. User reports are never stored."""

from app.db.session import get_db
from app.schemas.report import LocationReportData, LocationReportRequest
from app.services.report_service import LocationReportService
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("/location-data", response_model=LocationReportData)
def location_data(
    request: LocationReportRequest, db: Session = Depends(get_db)
) -> LocationReportData:
    return LocationReportService(db).build(request)
