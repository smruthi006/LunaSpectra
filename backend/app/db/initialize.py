"""Idempotent SQLite database initialization."""

from __future__ import annotations

from app.db import models  # noqa: F401
from app.db.base import Base
from app.db.session import create_app_engine
from sqlalchemy import text
from sqlalchemy.engine import Engine

_RASTER_PRODUCT_MIGRATIONS: list[tuple[str, str]] = [
    ("representation_kind", "VARCHAR(48) NOT NULL DEFAULT 'unknown'"),
    ("scientific_role", "VARCHAR(64) NOT NULL DEFAULT 'Derived raster layer'"),
    ("uncertainty_available", "BOOLEAN NOT NULL DEFAULT 0"),
    ("quality_flags_available", "BOOLEAN NOT NULL DEFAULT 0"),
    ("range_warning", "TEXT"),
    ("source_directory_kind", "VARCHAR(64) NOT NULL DEFAULT 'derived_maps'"),
    ("grid_id", "VARCHAR(96) NOT NULL DEFAULT 'unknown'"),
    ("requires_resampling_for_joint_analysis", "BOOLEAN NOT NULL DEFAULT 1"),
]


def _ensure_sqlite_schema_migrations(engine: Engine) -> None:
    """Safely add Phase 3D metadata columns when opening an existing Phase 3B SQLite file."""
    if engine.dialect.name != "sqlite":
        return
    with engine.begin() as conn:
        cols = {
            str(row[1])
            for row in conn.execute(text("PRAGMA table_info(raster_products)")).fetchall()
        }
        for col_name, col_def in _RASTER_PRODUCT_MIGRATIONS:
            if col_name not in cols:
                conn.execute(text(f"ALTER TABLE raster_products ADD COLUMN {col_name} {col_def}"))


def initialize_database(engine: Engine | None = None) -> Engine:
    """Create all SQLAlchemy tables idempotently and return the engine."""
    target_engine = engine or create_app_engine()
    Base.metadata.create_all(bind=target_engine)
    _ensure_sqlite_schema_migrations(target_engine)
    return target_engine
