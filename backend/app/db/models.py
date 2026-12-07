"""SQLAlchemy 2 ORM models for LunaSpectra Phase 1 real CLASS data."""

from __future__ import annotations

from app.db.base import Base
from sqlalchemy import Boolean, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship


class DatasetModel(Base):
    __tablename__ = "datasets"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    doi: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    contributor: Mapped[str] = mapped_column(String(128), nullable=False)
    institution: Mapped[str] = mapped_column(String(256), nullable=False)
    license: Mapped[str] = mapped_column(String(64), nullable=False)
    source_url: Mapped[str] = mapped_column(String(512), nullable=False)
    data_origin: Mapped[str] = mapped_column(String(32), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    observation_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    source_products: Mapped[list[SourceProductModel]] = relationship(
        back_populates="dataset", cascade="all, delete-orphan"
    )
    observations: Mapped[list[ObservationModel]] = relationship(
        back_populates="dataset", cascade="all, delete-orphan"
    )


class SourceProductModel(Base):
    __tablename__ = "source_products"
    __table_args__ = (
        UniqueConstraint("dataset_id", "relative_path", name="uq_source_product_rel_path"),
        UniqueConstraint("dataset_id", "checksum_sha256", name="uq_source_product_checksum"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    dataset_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(256), nullable=False)
    relative_path: Mapped[str] = mapped_column(String(512), nullable=False)
    checksum_sha256: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    format: Mapped[str] = mapped_column(String(64), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    parse_status: Mapped[str] = mapped_column(String(32), nullable=False)
    parse_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    dataset: Mapped[DatasetModel] = relationship(back_populates="source_products")


class ObservationModel(Base):
    __tablename__ = "observations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    observation_id: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    dataset_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    observation_date: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    acquisition_start_time: Mapped[str | None] = mapped_column(String(64), nullable=True)
    acquisition_end_time: Mapped[str | None] = mapped_column(String(64), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    footprint_geometry: Mapped[str | None] = mapped_column(Text, nullable=True)
    exposure: Mapped[float | None] = mapped_column(Float, nullable=True)
    data_origin: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    dataset: Mapped[DatasetModel] = relationship(back_populates="observations")
    spectra: Mapped[list[SpectrumModel]] = relationship(
        back_populates="observation", cascade="all, delete-orphan"
    )
    line_fluxes: Mapped[list[ElementalLineFluxModel]] = relationship(
        back_populates="observation", cascade="all, delete-orphan"
    )
    abundances: Mapped[list[ElementalAbundanceModel]] = relationship(
        back_populates="observation", cascade="all, delete-orphan"
    )


class SpectrumModel(Base):
    __tablename__ = "spectra"
    __table_args__ = (Index("ix_spectra_obs_type", "observation_id", "spectrum_type"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    observation_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("observations.id", ondelete="CASCADE"), nullable=True, index=True
    )
    source_product_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("source_products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    spectrum_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    point_count: Mapped[int] = mapped_column(Integer, nullable=False)
    energy_or_channel_json: Mapped[str] = mapped_column(Text, nullable=False)
    measured_value_json: Mapped[str] = mapped_column(Text, nullable=False)
    uncertainty_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    energy_unit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    value_unit: Mapped[str] = mapped_column(String(64), nullable=False)

    observation: Mapped[ObservationModel | None] = relationship(back_populates="spectra")
    source_product: Mapped[SourceProductModel] = relationship()


class ElementalLineFluxModel(Base):
    __tablename__ = "elemental_line_fluxes"
    __table_args__ = (Index("ix_line_flux_obs_elem", "observation_id", "element"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    observation_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("observations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_product_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("source_products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    element: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    spectral_line: Mapped[str | None] = mapped_column(String(32), nullable=True)
    line_energy: Mapped[float | None] = mapped_column(Float, nullable=True)
    line_flux: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(64), nullable=False)
    row_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    observation: Mapped[ObservationModel] = relationship(back_populates="line_fluxes")
    source_product: Mapped[SourceProductModel] = relationship()


class ElementalAbundanceModel(Base):
    __tablename__ = "elemental_abundances"
    __table_args__ = (
        UniqueConstraint(
            "observation_id", "source_product_id", "element", name="uq_abundance_obs_elem"
        ),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    observation_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("observations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_product_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("source_products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    element: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    abundance: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty_upper: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty_lower: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(32), nullable=False)
    derivation_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    observation: Mapped[ObservationModel] = relationship(back_populates="abundances")
    source_product: Mapped[SourceProductModel] = relationship()


class AnalysisRunModel(Base):
    """Small content-addressed registry; pixel assignments stay in ignored artifacts."""

    __tablename__ = "analysis_runs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    tier: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)
    metadata_json: Mapped[str] = mapped_column(Text, nullable=False)


class RasterDatasetModel(Base):
    __tablename__ = "raster_datasets"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    mission: Mapped[str] = mapped_column(String(64), nullable=False)
    instrument: Mapped[str] = mapped_column(String(64), nullable=False)
    source_archive: Mapped[str] = mapped_column(String(256), nullable=False)
    acknowledgement: Mapped[str] = mapped_column(Text, nullable=False)
    data_origin: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    products: Mapped[list[RasterProductModel]] = relationship(
        back_populates="raster_dataset", cascade="all, delete-orphan"
    )


class RasterProductModel(Base):
    __tablename__ = "raster_products"
    __table_args__ = (
        UniqueConstraint("raster_dataset_id", "product_id", name="uq_raster_dataset_product_id"),
    )

    id: Mapped[str] = mapped_column(String(96), primary_key=True)
    raster_dataset_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("raster_datasets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    product_id: Mapped[str] = mapped_column(String(96), nullable=False, unique=True, index=True)
    source_filename: Mapped[str] = mapped_column(String(256), nullable=False)
    xml_filename: Mapped[str] = mapped_column(String(256), nullable=False)
    checksum_sha256: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    xml_checksum_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    md5_checksum: Mapped[str | None] = mapped_column(String(64), nullable=True)
    product_version: Mapped[str] = mapped_column(String(32), nullable=False)
    processing_level: Mapped[str] = mapped_column(String(32), nullable=False)
    map_kind: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    representation_kind: Mapped[str] = mapped_column(
        String(48), nullable=False, default="unknown"
    )
    scientific_role: Mapped[str] = mapped_column(
        String(64), nullable=False, default="Derived raster layer"
    )
    element: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    numerator_element: Mapped[str | None] = mapped_column(String(16), nullable=True)
    denominator_element: Mapped[str | None] = mapped_column(String(16), nullable=True)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    unit: Mapped[str] = mapped_column(String(128), nullable=False)
    numeric_values_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    uncertainty_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    quality_flags_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    range_warning: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_directory_kind: Mapped[str] = mapped_column(
        String(64), nullable=False, default="derived_maps"
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    start_time: Mapped[str | None] = mapped_column(String(64), nullable=True)
    end_time: Mapped[str | None] = mapped_column(String(64), nullable=True)
    width: Mapped[int] = mapped_column(Integer, nullable=False)
    height: Mapped[int] = mapped_column(Integer, nullable=False)
    band_count: Mapped[int] = mapped_column(Integer, nullable=False)
    data_type: Mapped[str] = mapped_column(String(32), nullable=False)
    nodata_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    scale: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    offset: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    longitude_convention: Mapped[str] = mapped_column(String(128), nullable=False)
    latitude_convention: Mapped[str] = mapped_column(String(128), nullable=False)
    projection_name: Mapped[str] = mapped_column(String(128), nullable=False)
    bounds_west: Mapped[float] = mapped_column(Float, nullable=False)
    bounds_south: Mapped[float] = mapped_column(Float, nullable=False)
    bounds_east: Mapped[float] = mapped_column(Float, nullable=False)
    bounds_north: Mapped[float] = mapped_column(Float, nullable=False)
    pixel_size_x: Mapped[float] = mapped_column(Float, nullable=False)
    pixel_size_y: Mapped[float] = mapped_column(Float, nullable=False)
    valid_pixel_count: Mapped[int] = mapped_column(Integer, nullable=False)
    nodata_pixel_count: Mapped[int] = mapped_column(Integer, nullable=False)
    valid_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    valid_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    valid_mean: Mapped[float | None] = mapped_column(Float, nullable=True)
    valid_median: Mapped[float | None] = mapped_column(Float, nullable=True)
    valid_stddev: Mapped[float | None] = mapped_column(Float, nullable=True)
    display_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    display_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    coverage_percentage: Mapped[float] = mapped_column(Float, nullable=False)
    grid_id: Mapped[str] = mapped_column(String(96), nullable=False, default="unknown")
    alignment_group: Mapped[str] = mapped_column(String(64), nullable=False)
    requires_resampling_for_joint_analysis: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    validation_status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    validation_warnings_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    source_path_reference: Mapped[str] = mapped_column(String(512), nullable=False)
    processed_path_reference: Mapped[str] = mapped_column(String(512), nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)

    raster_dataset: Mapped[RasterDatasetModel] = relationship(back_populates="products")
    artifacts: Mapped[list[RasterArtifactModel]] = relationship(
        back_populates="raster_product", cascade="all, delete-orphan"
    )


class RasterArtifactModel(Base):
    __tablename__ = "raster_artifacts"
    __table_args__ = (
        UniqueConstraint("raster_product_id", "artifact_type", name="uq_raster_artifact_type"),
    )

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    raster_product_id: Mapped[str] = mapped_column(
        String(96), ForeignKey("raster_products.id", ondelete="CASCADE"), nullable=False, index=True
    )
    artifact_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    relative_path: Mapped[str] = mapped_column(String(512), nullable=False)
    checksum_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    generated_at: Mapped[str] = mapped_column(String(64), nullable=False)
    processing_parameters_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")

    raster_product: Mapped[RasterProductModel] = relationship(back_populates="artifacts")
