"""Repository queries for PRADAN raster datasets, products, and artifacts."""

from __future__ import annotations

from app.core.constants import PRADAN_VALID_STATUSES
from app.db.models import RasterArtifactModel, RasterDatasetModel, RasterProductModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload


class MapRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_primary_raster_dataset(self) -> RasterDatasetModel | None:
        stmt = select(RasterDatasetModel).order_by(RasterDatasetModel.id.asc()).limit(1)
        return self.db.scalars(stmt).first()

    def list_raster_products(self, active_only: bool = True) -> list[RasterProductModel]:
        stmt = select(RasterProductModel)
        if active_only:
            stmt = stmt.where(RasterProductModel.validation_status.in_(PRADAN_VALID_STATUSES))
        stmt = stmt.order_by(
            RasterProductModel.map_kind.asc(),
            RasterProductModel.product_version.asc(),
            RasterProductModel.element.asc(),
            RasterProductModel.product_id.asc(),
        )
        return list(self.db.scalars(stmt).all())

    def count_active_products(self) -> int:
        stmt = select(func.count(RasterProductModel.id)).where(
            RasterProductModel.validation_status.in_(PRADAN_VALID_STATUSES)
        )
        return int(self.db.scalar(stmt) or 0)

    def get_product_by_id(
        self, product_id: str, include_inactive: bool = False
    ) -> RasterProductModel | None:
        stmt = (
            select(RasterProductModel)
            .options(selectinload(RasterProductModel.artifacts))
            .where(RasterProductModel.product_id == product_id)
        )
        if not include_inactive:
            stmt = stmt.where(RasterProductModel.validation_status.in_(PRADAN_VALID_STATUSES))
        return self.db.scalars(stmt).first()

    def get_artifact(self, product_id: str, artifact_type: str) -> RasterArtifactModel | None:
        stmt = select(RasterArtifactModel).where(
            RasterArtifactModel.raster_product_id == product_id,
            RasterArtifactModel.artifact_type == artifact_type,
        )
        return self.db.scalars(stmt).first()
