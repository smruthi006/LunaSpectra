# LunaSpectra evaluator quick start

## 1. Prerequisites

- Windows 10/11.
- Git (if cloning the source repository).
- Docker Desktop with the WSL 2 backend enabled.
- Docker Compose v2 or later.
- The LunaSpectra runtime data package supplied separately by the project team.

Python and Node.js are not required for the Docker-based setup.

## 2. Obtain the project and runtime data

Open PowerShell and enter the project directory:

```powershell
cd C:\dev\LunaSpectra
```

Obtain the runtime data package from the project team and extract its contents into the project `data/` directory, preserving the original folder structure.

The required data includes:
- Raw Mendeley and PRADAN source files.
- Processed PRADAN map products and Tier A analysis artifacts.
- The SQLite database at `data/runtime/lunaspectra.db`.

Do not replace an existing verified database with an empty database.

The runtime data is intentionally excluded from Git because of its size and scientific-data provenance.

## 3. Configure the environment

Create a local environment file:

```powershell
Copy-Item .env.example .env
notepad .env
```

For Docker Compose, ensure these values are set:

```dotenv
APP_ENV=production
DEBUG=false
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
TRUSTED_HOSTS=localhost,127.0.0.1
DATABASE_URL=sqlite:////app/data/runtime/lunaspectra.db
DOCS_ENABLED=false
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Save the file. Never commit or distribute the real `.env` file.

## 4. Start LunaSpectra using Docker

Make sure Docker Desktop is running.

From the project root:

```powershell
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Wait until both backend and frontend services report healthy.

Open the application:

- Explorer: http://localhost:5173/explorer
- Frontend: http://localhost:5173
- Backend readiness: http://localhost:8000/api/v1/ready
- Backend health: http://localhost:8000/api/v1/health
- Backend version: http://localhost:8000/api/v1/version

## 5. Verify the data and analysis

Run the data verifier inside the backend container:

```powershell
docker compose exec backend python scripts/verify_data.py
```

Expected result with the complete runtime package:

`present=12 missing_required=0 invalid=0 analysis_invalid=0`

Check that the registered analysis run is available:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/v1/analysis/runs
```

The verified Tier A run is:

`tier-a-34d4bcf53ee2074c4c8f`

Expected status: `complete`.

Do not rerun training or overwrite the database merely to verify an existing analysis.

## 6. Production smoke test

From the project root, run:

```powershell
python scripts\production_smoke.py `
  --api http://127.0.0.1:8000/api/v1 `
  --frontend http://127.0.0.1:5173
```

Expected result: `PASS (11/11 checks passed)`.

## 7. Suggested evaluator flow

Home → Data Sources → Explorer → select a covered lunar location → inspect Overview → Composition → All Layers → Analysis → generate a Summary Location Report.

Verify:
- Numeric V1 elemental estimates.
- V2 visual-only coverage layers.
- Dimensionless line-intensity ratios.
- No-data and unavailable states.
- Registered Tier A analysis.
- PDF report and evidence information.

Use [DEMO_SCRIPT.md](DEMO_SCRIPT.md) for the narrated demonstration.

## 8. Scientific interpretation

- V1 values are derived estimates expressed in wt%.
- V2 products are visual/coverage layers, not exact numeric abundance estimates.
- Line-intensity ratios are dimensionless, not wt%.
- Missing data is unavailable, never zero.
- The displayed elements do not represent complete lunar composition.
- Tier A clusters and anomaly scores are exploratory mathematical results, not geological classifications or resource discoveries.

## 9. Troubleshooting

- If Docker commands cannot connect to the engine, start Docker Desktop and retry.
- If `/ready` returns HTTP 503, inspect the response and backend logs. Required data or database provisioning may be incomplete.
- If the database cannot be opened, verify the mounted database path and the Docker `DATABASE_URL`.
- If a V1/V2 sample is unavailable, check product coverage and native-grid boundaries; do not interpret missing values as zero.
- If the analysis run is absent, check that the ML artifacts and database were transferred correctly.
- If WebGL is unavailable, try the Explorer's 2D mode.
- Inspect service logs with:

```powershell
docker compose logs --tail=100 backend
docker compose logs --tail=100 frontend
```

## 10. Stop the application safely

```powershell
docker compose down
```

Do not use `docker compose down -v` for ordinary shutdown. Preserve the runtime database and scientific data.

## 11. Alternative developer setup

For contributors who need to modify the source without Docker:

- Python 3.11+
- Node.js 20+

Install backend dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements-dev.txt
python -m pip install -r backend\requirements.txt
```

Install frontend dependencies:

```powershell
cd frontend
npm ci
cd ..
```

Follow the repository's development documentation for manual data processing, backend startup and frontend development.

## 12. Validation record

Local Windows Docker validation was completed on 10 December 2026:

- Docker image builds and Compose startup passed.
- Backend readiness returned HTTP 200 after provisioning.
- Production smoke test passed 11/11.
- Twelve PRADAN products passed data verification.
- Existing Tier A analysis artifacts were registered successfully without rerunning training.
- Explorer, Composition, All Layers and Analysis were manually checked.
- Summary PDF generation and browser refresh/persistence were checked.

This record establishes local validation. It does not claim public deployment, external DNS/TLS, full mobile accessibility or successful installation on every teammate's computer.
