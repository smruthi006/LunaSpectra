"""Application settings loaded from environment variables or .env."""

from __future__ import annotations

from pathlib import Path

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve repository root: backend/app/core/config.py -> parents[3]
REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Runtime settings for the LunaSpectra FastAPI backend and pipeline."""

    model_config = SettingsConfigDict(
        env_file=str(REPO_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = Field(default="development")
    app_name: str = Field(default="LunaSpectra")
    app_version: str = Field(default="0.1.0")
    api_version: str = Field(default="v1")
    api_host: str = Field(default="127.0.0.1")
    api_port: int = Field(default=8000)
    debug: bool = Field(default=False)
    frontend_url: str = Field(default="http://localhost:5173")
    cors_origins_config: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        validation_alias=AliasChoices("CORS_ORIGINS", "CORS_ORIGINS_CONFIG"),
    )
    trusted_hosts: str = Field(default="localhost,127.0.0.1")
    database_url: str = Field(
        default=f"sqlite:///{(REPO_ROOT / 'data' / 'runtime' / 'lunaspectra.db').as_posix()}"
    )
    scientific_data_root: Path = Field(default=REPO_ROOT / "data")
    data_raw_dir: Path = Field(default=REPO_ROOT / "data" / "raw")
    data_interim_dir: Path = Field(default=REPO_ROOT / "data" / "interim")
    data_processed_dir: Path = Field(default=REPO_ROOT / "data" / "processed")
    analysis_artifact_root: Path | None = Field(default=None)
    report_temp_dir: Path = Field(default=REPO_ROOT / "tmp" / "reports")
    max_report_payload_bytes: int = Field(default=5_000_000, ge=100_000)
    max_report_image_bytes: int = Field(default=2_000_000, ge=100_000)
    log_level: str = Field(default="INFO")
    public_app_url: str = Field(default="")
    docs_enabled: bool = Field(default=True)
    git_commit: str = Field(default="unknown")
    catalogue_version: str = Field(default="pradan-catalogue-v1")
    schema_version: str = Field(default="1.0.0")
    dataset_id: str = Field(default="CLASS_CHANDRAYAAN2")
    worker_count: int = Field(default=1, ge=1, le=32)

    @field_validator("app_env", "log_level", mode="before")
    @classmethod
    def _strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @property
    def raw_dataset_dir(self) -> Path:
        return self._resolve_path(self.data_raw_dir) / "class_mendeley_v1"

    @property
    def interim_dataset_dir(self) -> Path:
        return self._resolve_path(self.data_interim_dir) / "class_mendeley_v1"

    @property
    def processed_dataset_dir(self) -> Path:
        return self._resolve_path(self.data_processed_dir) / "class_mendeley_v1"

    @property
    def pradan_raw_maps_dir(self) -> Path:
        return self._resolve_path(self.data_raw_dir) / "pradan_class" / "derived_maps"

    @property
    def pradan_raw_v1_maps_dir(self) -> Path:
        return (
            self._resolve_path(self.data_raw_dir)
            / "pradan_class"
            / "derived_maps_v1_numeric_candidate"
        )

    @property
    def pradan_raw_root_dir(self) -> Path:
        return self._resolve_path(self.data_raw_dir) / "pradan_class"

    @property
    def pradan_raw_map_dirs(self) -> list[Path]:
        return [self.pradan_raw_maps_dir, self.pradan_raw_v1_maps_dir]

    @property
    def pradan_raw_docs_dir(self) -> Path:
        return self._resolve_path(self.data_raw_dir) / "pradan_class_docs"

    @property
    def pradan_interim_maps_dir(self) -> Path:
        return self._resolve_path(self.data_interim_dir) / "pradan_class" / "maps"

    @property
    def pradan_processed_maps_dir(self) -> Path:
        return self._resolve_path(self.data_processed_dir) / "pradan_class" / "maps"

    @property
    def analysis_dir(self) -> Path:
        configured = self.analysis_artifact_root
        if configured is not None:
            return self._resolve_path(configured)
        return self._resolve_path(self.data_processed_dir) / "pradan_class" / "ml"

    @property
    def cors_origins(self) -> list[str]:
        configured = self.cors_origins_config.strip() or self.frontend_url
        origins = [o.strip() for o in configured.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def trusted_host_list(self) -> list[str]:
        return [host.strip() for host in self.trusted_hosts.split(",") if host.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() in {"production", "prod"}

    def validate_runtime(self) -> None:
        """Reject unsafe production settings before the application serves traffic."""
        if not 1 <= self.api_port <= 65535:
            raise ValueError("API_PORT must be between 1 and 65535")
        if self.is_production:
            if self.debug:
                raise ValueError("DEBUG must be false when APP_ENV=production")
            if not self.cors_origins or "*" in self.cors_origins:
                raise ValueError("CORS_ORIGINS must list explicit origins in production")
            if not self.trusted_host_list or "*" in self.trusted_host_list:
                raise ValueError("TRUSTED_HOSTS must list explicit hosts in production")
            if self.docs_enabled and not self.public_app_url:
                raise ValueError(
                    "PUBLIC_APP_URL is required when API docs are enabled in production"
                )

    def runtime_directories(self) -> list[Path]:
        """Return directories required for safe runtime writes and reads."""
        return [
            self._resolve_path(self.scientific_data_root),
            self._resolve_path(self.data_raw_dir),
            self._resolve_path(self.data_interim_dir),
            self._resolve_path(self.data_processed_dir),
            self.analysis_dir,
            self._resolve_path(self.report_temp_dir),
        ]

    @staticmethod
    def _resolve_path(path: Path) -> Path:
        if path.is_absolute():
            return path
        return (REPO_ROOT / path).resolve()


def get_settings() -> Settings:
    """Create a Settings instance."""
    return Settings()
