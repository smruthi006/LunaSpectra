# LunaSpectra evaluator quick start

## Prerequisites

- Windows PowerShell, Git, Python 3.11+ and Node.js 20+.
- Optional Docker Desktop for container verification.
- Raw Mendeley and PRADAN files supplied separately. They are intentionally excluded from Git.

## Install

```powershell
cd C:\dev\LunaSpectra
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements-dev.txt
python -m pip install -r backend\requirements.txt
cd frontend
npm ci
cd ..
```

## Supply and verify data

Place the Mendeley archive under `data/raw/class_mendeley_v1/` and the PRADAN GeoTIFF/XML pairs under the paths documented in [PRADAN_MAP_INVENTORY.md](../PRADAN_MAP_INVENTORY.md). Then run:

```powershell
python backend\scripts\inspect_class_data.py
python backend\scripts\process_class_data.py
python backend\scripts\seed_database.py
python backend\scripts\inspect_pradan_maps.py
python backend\scripts\process_pradan_maps.py
python backend\scripts\seed_pradan_maps.py
python backend\scripts\verify_data.py
```

Expected verifier result with the complete catalogue: `present=12 missing_required=0 missing_optional=0 invalid=0 analysis_invalid=0`.

## Start services

Terminal 1:

```powershell
uvicorn backend.app.main:app --reload --port 8000
```

Terminal 2:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`. The backend probes are `/api/v1/live`, `/api/v1/ready`, `/api/v1/version` and `/api/v1/health`.

## Suggested evaluator flow

Home → Data Sources → Explorer → select `29.20853, -60.48671` → inspect V1 numeric, V2 visual-only, ratio and nodata states → open Analysis if a registered run exists → generate a Summary report → inspect evidence JSON/checksum → read Methodology and limitations. Use [DEMO_SCRIPT.md](DEMO_SCRIPT.md) for the narrated path.

## Quality gates

```powershell
python -m ruff check backend\app backend\scripts backend\tests
python -m mypy --config-file backend\pyproject.toml backend\app
python -m pytest backend\tests -q --basetemp="$PWD\tmp\pytest-evaluator" -p no:cacheprovider
cd frontend
npm run format:check
npm run lint
npm run typecheck
npm test -- --run
npm run build
```

## Troubleshooting

- `ready` may return `503` until the database, catalogue and required data are seeded; this is an honest readiness state.
- A missing V2/V1 pixel is a valid unavailable/nodata result, not zero.
- If Docker commands fail to connect to the engine, record the daemon status; do not claim a container runtime was verified.
- If WebGL is unavailable, use the Explorer’s 2D mode. If ML artifacts are absent, demonstrate the explicit deferred/unavailable state.
- For restricted Windows hosts, keep pytest basetemp and caches inside the repository or another writable directory.
