"""Metadata-only scientific data provisioning and verification service."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import rasterio
from app.core.config import Settings
from app.services.runtime_service import load_manifest


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def verify_manifest(settings: Settings, manifest_path: Path) -> dict[str, Any]:
    """Verify required files and bounded raster metadata without copying data."""
    entries = load_manifest(manifest_path)
    results: list[dict[str, Any]] = []
    missing_required = 0
    missing_optional = 0
    invalid = 0
    for entry in entries:
        relative = Path(str(entry["relative_path"]))
        path = (settings._resolve_path(settings.scientific_data_root) / relative).resolve()
        root = settings._resolve_path(settings.scientific_data_root).resolve()
        if not path.is_relative_to(root):
            raise ValueError(f"Manifest path escapes scientific data root: {relative}")
        required = bool(entry.get("required", False))
        item: dict[str, Any] = {
            "product_id": entry.get("product_id"),
            "path": str(relative),
            "required": required,
            "status": "missing",
        }
        if not path.is_file():
            if required:
                missing_required += 1
            else:
                missing_optional += 1
            results.append(item)
            continue
        item["status"] = "present"
        item["bytes"] = path.stat().st_size
        pair = entry.get("pair_path")
        if pair:
            pair_path = (root / Path(str(pair))).resolve()
            if not pair_path.is_relative_to(root) or not pair_path.is_file():
                item["status"] = "missing_pair"
                item["pair_path"] = str(pair)
                invalid += 1
        expected_hash = entry.get("sha256")
        if expected_hash and _sha256(path) != expected_hash:
            item["status"] = "checksum_mismatch"
            invalid += 1
        if path.suffix.lower() in {".tif", ".tiff"}:
            try:
                with rasterio.open(path) as raster:
                    item["raster"] = {
                        "width": raster.width,
                        "height": raster.height,
                        "count": raster.count,
                        "dtype": raster.dtypes[0] if raster.dtypes else None,
                        "crs": str(raster.crs) if raster.crs else None,
                        "transform": list(raster.transform)[:6],
                    }
                    expected = entry.get("expected") or {}
                    for key, actual in {
                        "width": raster.width,
                        "height": raster.height,
                        "bands": raster.count,
                        "dtype": raster.dtypes[0] if raster.dtypes else None,
                    }.items():
                        if expected.get(key) is not None and expected[key] != actual:
                            item["status"] = "metadata_mismatch"
                            item.setdefault("metadata_mismatches", {})[key] = {
                                "expected": expected[key],
                                "actual": actual,
                            }
                            invalid += 1
            except Exception as exc:  # noqa: BLE001
                item["status"] = "unreadable"
                item["error"] = type(exc).__name__
                invalid += 1
        results.append(item)
    analysis_results: list[dict[str, Any]] = []
    analysis_invalid = 0
    for run_file in sorted(settings.analysis_dir.glob("tier-a-*/run.json")):
        run_item: dict[str, Any] = {"run_id": run_file.parent.name, "status": "present"}
        try:
            metadata = json.loads(run_file.read_text(encoding="utf-8"))
            for artifact in metadata.get("artifacts", []):
                artifact_path = (run_file.parent / str(artifact["relative_path"])).resolve()
                expected = artifact.get("sha256")
                run_root = run_file.parent.resolve()
                if (
                    not artifact_path.is_relative_to(run_root)
                    or not artifact_path.is_file()
                    or (expected and _sha256(artifact_path) != expected)
                ):
                    run_item["status"] = "invalid"
                    analysis_invalid += 1
                    break
        except (OSError, ValueError, KeyError, TypeError):
            run_item["status"] = "invalid"
            analysis_invalid += 1
        analysis_results.append(run_item)
    return {
        "manifest": str(manifest_path),
        "required": len([e for e in entries if e.get("required")]),
        "optional": len([e for e in entries if not e.get("required")]),
        "present": len([r for r in results if r["status"] == "present"]),
        "missing_required": missing_required,
        "missing_optional": missing_optional,
        "invalid": invalid,
        "analysis_runs": analysis_results,
        "analysis_invalid": analysis_invalid,
        "ok": missing_required == 0 and invalid == 0 and analysis_invalid == 0,
        "items": results,
    }


def write_report(result: dict[str, Any], output: Path | None = None) -> None:
    text = json.dumps(result, indent=2, sort_keys=True)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(text + "\n", encoding="utf-8")
    print(
        f"Scientific data verification: {'PASS' if result['ok'] else 'FAIL'}; "
        f"present={result['present']} missing_required={result['missing_required']} "
        f"missing_optional={result['missing_optional']} invalid={result['invalid']} "
        f"analysis_invalid={result['analysis_invalid']}"
    )
