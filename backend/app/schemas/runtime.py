"""Schemas for deployment/runtime endpoints."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class LivenessOut(BaseModel):
    status: str
    application: str
    version: str


class VersionOut(BaseModel):
    application: str
    version: str
    environment: str
    api_version: str
    schema_version: str
    catalogue_version: str
    dataset_id: str
    git_commit: str


class ReadinessOut(BaseModel):
    status: str
    application: str
    environment: str
    catalogue_version: str
    schema_version: str
    dataset_id: str
    checks: dict[str, Any] = Field(default_factory=dict)
