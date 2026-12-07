"""FastAPI routes for genuine PRADAN CLASS raster maps, legends, images, and coordinate sampling."""

from __future__ import annotations

from app.db.session import get_db
from app.schemas.map import (
    MapLegendOut,
    MapsSummaryOut,
    MultiElementSampleOut,
    PixelSampleOut,
    RasterLayerDetailOut,
    RasterLayersResponse,
    SampleAllResponse,
)
from app.services.map_service import MapService
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

router = APIRouter(tags=["maps"])


@router.get(
    "/maps",
    response_model=RasterLayersResponse,
    summary="List active validated PRADAN raster layers",
)
def list_maps(db: Session = Depends(get_db)) -> RasterLayersResponse:
    return MapService(db).list_maps()


@router.get(
    "/maps/summary",
    response_model=MapsSummaryOut,
    summary="Return PRADAN raster map summary & ML readiness",
)
def get_maps_summary(db: Session = Depends(get_db)) -> MapsSummaryOut:
    return MapService(db).get_summary()


@router.get(
    "/maps/sample-all",
    response_model=SampleAllResponse,
    summary="Sample all compatible active layers at a lunar coordinate",
)
def sample_all_maps(
    latitude: float = Query(
        ..., ge=-90.0, le=90.0, description="Planetocentric lunar latitude (-90 to 90 deg)"
    ),
    longitude: float = Query(
        ...,
        ge=-180.0,
        le=180.0,
        description="Planetocentric East-positive longitude (-180 to 180 deg)",
    ),
    db: Session = Depends(get_db),
) -> SampleAllResponse:
    return MapService(db).sample_all_layers(latitude=latitude, longitude=longitude)


@router.get(
    "/maps/sample-elements",
    response_model=MultiElementSampleOut,
    summary="Independently sample V1 numeric elemental abundances across native grids",
)
def sample_element_abundances(
    latitude: float = Query(
        ..., ge=-90.0, le=90.0, description="Planetocentric lunar latitude (-90 to 90 deg)"
    ),
    longitude: float = Query(
        ...,
        ge=-180.0,
        le=180.0,
        description="Planetocentric East-positive longitude (-180 to 180 deg)",
    ),
    version: str = Query(
        default="v1",
        pattern="^v[0-9]+$",
        description="Product version for numeric elemental sampling (default v1)",
    ),
    db: Session = Depends(get_db),
) -> MultiElementSampleOut:
    return MapService(db).sample_elements(latitude=latitude, longitude=longitude, version=version)


@router.get(
    "/maps/{map_id}",
    response_model=RasterLayerDetailOut,
    summary="Retrieve detailed raster layer metadata & provenance",
)
def get_map_detail(map_id: str, db: Session = Depends(get_db)) -> RasterLayerDetailOut:
    service = MapService(db)
    try:
        result = service.get_map_detail(map_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_MAP_ID", "message": str(exc)},
        ) from exc
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MAP_NOT_FOUND", "message": f"Raster map '{map_id}' not found."},
        )
    return result


@router.get("/maps/{map_id}/image", summary="Serve processed transparent PNG overlay or preview")
def get_map_image(
    map_id: str,
    request: Request,
    variant: str = Query(default="overlay", pattern="^(overlay|preview)$"),
    db: Session = Depends(get_db),
) -> Response:
    service = MapService(db)
    try:
        resolved = service.get_map_image_artifact(map_id, variant=variant)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_MAP_ID", "message": str(exc)},
        ) from exc
    if resolved is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "ARTIFACT_NOT_FOUND",
                "message": f"Processed {variant} image artifact for map '{map_id}' is unavailable.",
            },
        )
    path, checksum = resolved
    etag = f'"{checksum}"'
    if request.headers.get("if-none-match") == etag:
        return Response(
            status_code=status.HTTP_304_NOT_MODIFIED,
            headers={"ETag": etag, "Cache-Control": "public, max-age=3600"},
        )
    return FileResponse(
        path=path,
        media_type="image/png",
        headers={"ETag": etag, "Cache-Control": "public, max-age=3600"},
    )


@router.get(
    "/maps/{map_id}/legend",
    response_model=MapLegendOut,
    summary="Return legend, normalization, and unit metadata",
)
def get_map_legend(map_id: str, db: Session = Depends(get_db)) -> MapLegendOut:
    service = MapService(db)
    try:
        legend = service.get_map_legend(map_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_MAP_ID", "message": str(exc)},
        ) from exc
    if legend is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MAP_NOT_FOUND", "message": f"Raster map '{map_id}' not found."},
        )
    return legend


@router.get(
    "/maps/{map_id}/sample",
    response_model=PixelSampleOut,
    summary="Sample a single pixel value at lunar coordinates",
)
def sample_map_coordinate(
    map_id: str,
    latitude: float = Query(
        ..., ge=-90.0, le=90.0, description="Planetocentric lunar latitude (-90 to 90 deg)"
    ),
    longitude: float = Query(
        ...,
        ge=-180.0,
        le=180.0,
        description="Planetocentric East-positive longitude (-180 to 180 deg)",
    ),
    db: Session = Depends(get_db),
) -> PixelSampleOut:
    service = MapService(db)
    try:
        result = service.sample_coordinate(map_id=map_id, latitude=latitude, longitude=longitude)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_MAP_ID", "message": str(exc)},
        ) from exc
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "SOURCE_RASTER_UNAVAILABLE", "message": str(exc)},
        ) from exc
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MAP_NOT_FOUND", "message": f"Raster map '{map_id}' not found."},
        )
    return result
