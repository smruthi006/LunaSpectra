"""FastAPI application entrypoint for LunaSpectra Phase 1 backend."""

from __future__ import annotations

import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.api.router import api_router  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.logging import configure_logging  # noqa: E402
from app.db.initialize import initialize_database  # noqa: E402
from fastapi import FastAPI, HTTPException, Request  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402


@asynccontextmanager
async def lifespan(_app: FastAPI):
    import logging

    settings = get_settings()
    configure_logging(settings.log_level)
    logger = logging.getLogger("lunaspectra.startup")
    initialize_database()
    raw_dirs = [d for d in settings.pradan_raw_map_dirs if d.is_dir()]
    if not raw_dirs:
        logger.info("Optional PRADAN raw raster directories are absent (non-fatal startup).")
    else:
        tif_count = sum(len(list(d.glob("*.tif"))) for d in raw_dirs)
        logger.info(
            "Detected %d raw PRADAN GeoTIFF file(s) across %d configured directory(ies).",
            tif_count,
            len(raw_dirs),
        )
    if not settings.pradan_processed_maps_dir.is_dir():
        logger.info("PRADAN processed web-map artifacts directory not yet populated.")
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title=f"{settings.app_name} API",
        version="0.1.0",
        description=(
            "Phase 1 real-data backend serving genuine Chandrayaan-2 CLASS X-ray spectra, "
            "modelled line fluxes, and derived elemental abundances (DOI: 10.17632/6mmd96j5bg.1)."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
        if isinstance(exc.detail, dict) and "code" in exc.detail and "message" in exc.detail:
            payload: dict[str, Any] = {
                "error": {
                    "code": exc.detail["code"],
                    "message": exc.detail["message"],
                    "details": exc.detail.get("details", {}),
                }
            }
        else:
            payload = {
                "error": {
                    "code": f"HTTP_{exc.status_code}",
                    "message": str(exc.detail),
                    "details": {},
                }
            }
        return JSONResponse(status_code=exc.status_code, content=payload)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Invalid request parameters.",
                    "details": {"errors": exc.errors()},
                }
            },
        )

    app.include_router(api_router)
    return app


app = create_app()
