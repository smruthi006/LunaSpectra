"""Production configuration and probe contracts."""

from __future__ import annotations

import json

import pytest
from app.core.config import Settings
from app.services.data_verification import verify_manifest
from fastapi.testclient import TestClient


def test_production_settings_reject_debug_and_wildcard_cors() -> None:
    with pytest.raises(ValueError, match="DEBUG"):
        Settings(app_env="production", debug=True, public_app_url="https://example.test").validate_runtime()
    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        Settings(
            app_env="production",
            cors_origins_config="*",
            public_app_url="https://example.test",
        ).validate_runtime()


def test_probe_endpoints_are_safe_and_readiness_is_explicit(empty_client: TestClient) -> None:
    live = empty_client.get("/api/v1/live")
    assert live.status_code == 200
    assert live.json()["status"] == "ok"
    version = empty_client.get("/api/v1/version")
    assert version.status_code == 200
    assert "database_url" not in version.text
    ready = empty_client.get("/api/v1/ready")
    assert ready.status_code == 503
    assert "Traceback" not in ready.text


def test_manifest_verification_distinguishes_required_and_optional(tmp_path) -> None:
    root = tmp_path / "data"
    root.mkdir()
    manifest = tmp_path / "manifest.json"
    manifest.write_text(
        json.dumps(
            [
                {"product_id": "required", "relative_path": "raw/required.tif", "required": True},
                {"product_id": "optional", "relative_path": "raw/optional.tif", "required": False},
            ]
        ),
        encoding="utf-8",
    )
    result = verify_manifest(Settings(scientific_data_root=root), manifest)
    assert result["missing_required"] == 1
    assert result["missing_optional"] == 1
    assert result["analysis_invalid"] == 0
    assert result["ok"] is False
