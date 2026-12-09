# LunaSpectra Backend (Phase 1 & Phase 3D)

## Phase 5 location report evidence

`POST /api/v1/reports/location-data` returns validated report schema 1.0.0 / report-data 5.0.0. It independently samples V1/ratios/V2 coverage and reuses registered Phase 4 results; no algorithms, verified results or model artifacts are changed. Requests reject unsupported types, unsafe titles/paths, unknown fields and invalid coordinates/run IDs. Missing coverage remains null; unavailable coordinate artifacts produce a warning while source evidence stays usable. No PDF generation or permanent report storage occurs on the backend.

See [report request/response and integrity guide](../docs/REPORT_GENERATION.md) and [Phase 5 validation](../docs/PHASE5_VALIDATION.md). Use FastAPI TestClient/Pytest without a live server; on restricted Windows systems use a unique workspace `tmp/` basetemp and cache directory.

FastAPI backend, SQLite database layer, genuine Chandrayaan-2 CLASS Mendeley ingestion pipeline (`DOI: 10.17632/6mmd96j5bg.1`), and genuine PRADAN CLASS derived GeoTIFF/XML raster pipeline (`data/raw/pradan_class/derived_maps/`).

## Prerequisites

- **Python 3.11+** (verified on Windows with Python 3.13)
- Repository cloned at `C:\dev\LunaSpectra`

## Windows PowerShell Development Workflow

Run all commands from the repository root (`C:\dev\LunaSpectra`):

```powershell
cd C:\dev\LunaSpectra

# 1. Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install backend and development dependencies
python -m pip install --upgrade pip
pip install -r backend\requirements-dev.txt

# 3. Acquire genuine Chandrayaan-2 CLASS data (Mendeley Data v1)
python backend\scripts\acquire_class_data.py

# 4. Inspect all raw files and generate inventory artifacts
python backend\scripts\inspect_class_data.py

# 5. Process real data into normalized Parquet tables & provenance reports
python backend\scripts\process_class_data.py

# 6. Initialize and seed SQLite database (data/runtime/lunaspectra.db)
python backend\scripts\seed_database.py

# 7. PRADAN CLASS Derived GeoTIFF Maps (requires local files in data/raw/pradan_class/derived_maps/)
python backend\scripts\inspect_pradan_maps.py
python backend\scripts\process_pradan_maps.py
python backend\scripts\seed_pradan_maps.py
python backend\scripts\verify_data.py
```

### Start the FastAPI Server

From the repository root (`C:\dev\LunaSpectra`):

```powershell
uvicorn backend.app.main:app --reload
```

- Swagger UI: <http://127.0.0.1:8000/docs>
- Health endpoint: <http://127.0.0.1:8000/api/v1/health>
- Liveness endpoint: <http://127.0.0.1:8000/api/v1/live>
- Readiness endpoint: <http://127.0.0.1:8000/api/v1/ready>
- Version endpoint: <http://127.0.0.1:8000/api/v1/version>
- Active PRADAN raster layers: <http://127.0.0.1:8000/api/v1/maps>

### Run Quality Gates & Tests

```powershell
cd C:\dev\LunaSpectra
ruff check backend
mypy --config-file backend\pyproject.toml backend\app
pytest backend\tests -v
```

## Numeric PRADAN V1 maps

The raster scripts scan both `data/raw/pradan_class/derived_maps/` and `data/raw/pradan_class/derived_maps_v1_numeric_candidate/`. The catalog contains 5 numeric V1 `wt%` maps, 5 visual-only V2 overlays and 2 numeric L1.5 ratios. All data and SQLite files remain ignored.

`GET /api/v1/maps/sample-elements?latitude=29.20853&longitude=-60.48671&version=v1` independently samples Al, Fe, Mg, Na and Si on their native grids. Na has a shifted transform and shorter epoch; nodata `0.0` becomes `null`. See [Phase 3D verification](../docs/PHASE3D_VALIDATION.md).

## Phase 4 elemental analysis

Install `backend/requirements.txt` (scikit-learn pinned to 1.8.0), then run `.venv\Scripts\python.exe backend/scripts/run_elemental_analysis.py` from the root. Optional `--threshold-percentile 98` produces a separate run. No server is needed for generation or TestClient verification. SQLite registers small run metadata; all feature/assignment/raster outputs stay ignored. API routes are under `/api/v1/analysis/*`. Never load untrusted pickle/joblib models.

If a trusted completed Phase 4 artifact directory already exists but `/api/v1/analysis/runs` is empty, register it without retraining:

```powershell
python backend\scripts\verify_data.py
python backend\scripts\register_elemental_analysis.py --run-id tier-a-34d4bcf53ee2074c4c8f
```

The registration command validates `run.json`, artifact paths and SHA-256 hashes, is idempotent, and uses the same settings/database as the API. It never overwrites a conflicting registration or reruns the analysis pipeline.

See [Phase 4 validation](../docs/PHASE4_VALIDATION.md).
