# PRADAN CLASS Derived Map Processing & ML Readiness

| Field | Value |
| --- | --- |
| **Document** | `docs/PRADAN_MAP_PROCESSING.md` |
| **Status** | `Active — Reproducible Pipeline Implemented & Verified` |
| **Scripts** | [`inspect_pradan_maps.py`](../backend/scripts/inspect_pradan_maps.py), [`process_pradan_maps.py`](../backend/scripts/process_pradan_maps.py), [`seed_pradan_maps.py`](../backend/scripts/seed_pradan_maps.py) |
| **Output Root (git-ignored)** | `data/processed/pradan_class/maps/` |
| **Processing Version** | `3d.1.0` |

---

## 1. Reproducible Workflow Commands

```powershell
# Executed from C:\dev\LunaSpectra with .venv activated
python backend\scripts\inspect_pradan_maps.py
python backend\scripts\process_pradan_maps.py
python backend\scripts\seed_pradan_maps.py
```

Running the three-step pipeline consecutively is idempotent:
- Every generated PNG overlay, preview, valid mask, legend JSON, and metadata JSON preserves deterministic bytes (`SHA-256` checksums verified identical across repeated runs).
- `seed_pradan_maps.py` uses `session.merge()` across `raster_datasets` (`1` row), `raster_products` (`12` rows: `5` L2 `v1`, `5` L2 `v2`, `2` L1.5 `combined_v1`), and `raster_artifacts` (`60` rows) while preserving all Phase 1 Mendeley tables (`datasets=1`, `observations=2`, `spectra=8`).

---

## 2. Artifact Generation Strategy

For every active validated layer (`validation_status in {"valid", "valid_with_warnings"}`), `process_pradan_maps.py` produces five deterministic artifacts without mutating raw `.tif` inputs:

1. `{product_id}_overlay.png`:
   - **L2 `v1` (`Al, Fe, Mg, Na, Si` numeric):** Applies Matplotlib `viridis` sequential colormap linearly stretched across verified `[p02, p98]` valid percentiles (`nodata = 0.0` rendered strictly transparent `RGBA(0,0,0,0)`). Coordinate sampling still reads exact unstretched Band-1 `float32` `wt%` values from the source GeoTIFF.
   - **L2 `v2` (`Al, Fe, Mg, Na, Si` visual):** Preserves original RGB channels verbatim and enforces `RGBA(0,0,0,0)` wherever `alpha == 0`.
   - **L1.5 `combined_v1` (`Al/Si, Mg/Al`):** Applies Matplotlib `plasma` sequential colormap stretched linearly across verified `[p02, p98]` valid percentiles (`nodata = 9999.0` set strictly to `RGBA(0,0,0,0)`). Coordinate sampling still reads exact unstretched Band-1 `float32` values from the source GeoTIFF.
2. `{product_id}_preview.png`: Nearest-neighbor (`Image.Resampling.NEAREST`, max width `800px`) preview keeping transparent edges crisp.
3. `{product_id}_valid_mask.png`: Single-channel `8-bit` binary valid-pixel mask (`255` valid, `0` nodata).
4. `{product_id}_legend.json`: Unit, colormap, display vs. valid min/max, tick labels, nodata explanation, and ratio/display disclaimers.
5. `{product_id}_metadata.json`: Complete source SHA-256 checksums, validation warnings, and coverage metrics.

Metadata Parquet tables written alongside the artifacts: `raster_datasets.parquet`, `raster_products.parquet`, `raster_artifacts.parquet`, `layers_catalog.json`, and `ml_readiness_report.json`.

---

## 3. Phase 3D ML Readiness Update (`ml_sample_ready: true`, `ml_executed: false`)

Integrating the five L2 `v1` numeric `wt%` GeoTIFFs unblocks quantitative Phase 4 ML preparation cleanly while **not** running clustering or anomaly detection in Phase 3D:

1. **Tier A Native Co-Located Feature Space (`Al, Fe, Mg, Si` — `ml_sample_ready: true`):** All four major elements share an identical `1000 x 2000` affine grid (`2021-04-01 to 2022-08-31`), yielding **`441,039`** co-located valid pixels with **zero resampling**. This is the recommended primary Phase 4 baseline.
2. **Tier B Five-Element Feature Space (`+Na` — Alignment Required):** `ch2_cla_l2_map_na_v1` covers a shorter observation period (`2021-04-01 to 2022-05-31`) on a **shifted** `1000 x 2000` affine grid (`dx = 0.3580°`, `dy = 0.0866°`, `102,538` coordinate-aligned valid pixels). Raw row/column stacking is forbidden; any Tier B 5-element vector table built in Phase 4 must apply and document explicit coordinate resampling/alignment.
3. **Strict Withholding Preserved:** L2 `v2` RGB display bytes remain withheld from ML vectors, L1.5 `combined_v1` (`Al/Si, Mg/Al`) remains a separate `2048 x 1024` alignment group, and `process_pradan_maps.py` records readiness in `ml_readiness_report.json` with `ml_executed: false`.
