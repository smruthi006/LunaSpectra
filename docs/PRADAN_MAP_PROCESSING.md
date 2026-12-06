# PRADAN CLASS Derived Map Processing & ML Readiness

| Field | Value |
| --- | --- |
| **Document** | `docs/PRADAN_MAP_PROCESSING.md` |
| **Status** | `Active — Reproducible Pipeline Implemented & Verified` |
| **Scripts** | [`inspect_pradan_maps.py`](../backend/scripts/inspect_pradan_maps.py), [`process_pradan_maps.py`](../backend/scripts/process_pradan_maps.py), [`seed_pradan_maps.py`](../backend/scripts/seed_pradan_maps.py) |
| **Output Root (git-ignored)** | `data/processed/pradan_class/maps/` |
| **Processing Version** | `3b.1.0` |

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
- `seed_pradan_maps.py` uses `session.merge()` across `raster_datasets` (`1` row), `raster_products` (`7` rows), and `raster_artifacts` (`35` rows) while preserving all Phase 1 Mendeley tables (`datasets=1`, `observations=2`, `spectra=8`).

---

## 2. Artifact Generation Strategy

For every active validated layer (`validation_status in {"valid", "valid_with_warnings"}`), `process_pradan_maps.py` produces five deterministic artifacts without mutating raw `.tif` inputs:

1. `{product_id}_overlay.png`:
   - **L2 `v2` (`Al, Fe, Mg, Na, Si`):** Preserves original RGB channels verbatim and enforces `RGBA(0,0,0,0)` wherever `alpha == 0`.
   - **L1.5 `combined_v1` (`Al/Si, Mg/Al`):** Applies Matplotlib `plasma` sequential colormap stretched linearly across verified `[p02, p98]` valid percentiles (`nodata = 9999.0` set strictly to `RGBA(0,0,0,0)`). Coordinate sampling still reads exact unstretched Band-1 `float32` values from the source GeoTIFF.
2. `{product_id}_preview.png`: Nearest-neighbor (`Image.Resampling.NEAREST`, max width `800px`) preview keeping transparent edges crisp.
3. `{product_id}_valid_mask.png`: Single-channel `8-bit` binary valid-pixel mask (`255` valid, `0` nodata).
4. `{product_id}_legend.json`: Unit, colormap, display vs. valid min/max, tick labels, nodata explanation, and ratio/display disclaimers.
5. `{product_id}_metadata.json`: Complete source SHA-256 checksums, validation warnings, and coverage metrics.

Metadata Parquet tables written alongside the artifacts: `raster_datasets.parquet`, `raster_products.parquet`, `raster_artifacts.parquet`, `layers_catalog.json`, and `ml_readiness_report.json`.

---

## 3. Phase 3B-H ML-Ready Sample Decision (`ml_pixel_sample.parquet` Withheld)

In strict compliance with scientific non-fabrication rules (*"Generate `ml_pixel_sample.parquet` only if alignment and units allow; if products cannot be aligned scientifically, do not generate a joint feature table"*), `process_pradan_maps.py` **does not generate** a joint 5-element + ratio `ml_pixel_sample.parquet` table (`ml_sample_ready: false`) for two verified reasons:

1. **Lack of Numeric `wt%` Arrays in L2 `v2` GeoTIFFs:** All five elemental L2 products (`Al, Fe, Mg, Na, Si`) store 4-band `uint8` RGBA colors without colorbar calibration LUTs. Converting display RGB bytes into numerical clustering features would corrupt downstream Phase 4 ML.
2. **Grid & Temporal Mismatch Across Product Levels:** L2 `v2` maps (`3000 x 3000`, `~0.1198° x 0.0587°`, `2021-04..2023-05`) and L1.5 `combined_v1` ratios (`2048 x 1024`, `0.1758° x 0.1758°`, `2019-11..2024-07`) reside on distinct spatial grids with incompatible physical domains.

Any future Phase 4 ML pipeline must either (a) acquire quantitative `float32` `wt%` GeoTIFF/tabular exports on an aligned grid, or (b) explicitly scope exploratory ratio clustering strictly to the aligned `2048 x 1024` `L1.5` float32 ratio pair (`Al/Si` + `Mg/Al`) without pretending `wt%` elemental inputs are present.
