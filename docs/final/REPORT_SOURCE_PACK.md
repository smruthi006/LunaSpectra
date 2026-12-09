# LunaSpectra report source pack

**Purpose:** fact-checked handover for the team’s academic report. This is a source pack, not a finished report and not LaTeX. Claims are ordered by evidence strength: current source/configuration/tests first, current validation records and manifests second, repository documentation third, and conversation context only where explicitly identified.

**Application name:** LunaSpectra.  
**Proposed academic report title:** **Intelligent Analysis and Visualization of Lunar Elemental Composition Using Chandrayaan-2 Data**.  
**Repository title:** The README currently records “Intelligent Analysis and Interactive Mapping of Lunar Elemental Composition Using Chandrayaan-2 Data” (`README.md`, opening title). **NEEDS VERIFICATION:** the team must choose whether the report uses “Visualization” or the repository’s “Interactive Mapping” wording and then make the title consistent in the college template, README and presentation.

**Review 3 priority:** 9 December 2026 — title, objectives, architecture, working demonstration and draft report outline.  
**Final submission target:** 12 December 2026.  
**College LaTeX template:** **NEEDS VERIFICATION** — no college-specific template or rubric is present in the repository.

## 1. Final project overview

### Description

LunaSpectra is a provenance-aware educational web application for exploring real Chandrayaan-2 CLASS/XSM observations and geolocated PRADAN-derived lunar raster products. A Python/FastAPI backend validates and serves data; a React/TypeScript frontend provides dashboard, observation, comparison and 2D/3D lunar exploration workflows. The implementation includes native coordinate sampling, V1 numeric maps, V2 visual-only maps, L1.5 ratios, exploratory Tier A analysis and evidence-backed location reports. Sources: `README.md`; `frontend/src/routes/AppRoutes.tsx`; `backend/app/api/router.py`; `docs/final/FINAL_INVENTORY.md`.

### Problem statement

Planetary archives combine domain-specific formats, metadata, coordinates, units, nodata and provenance that are difficult to inspect through disconnected scripts. LunaSpectra integrates ingestion, verification, APIs and interactive views while making scientific limits visible. Source: `docs/PROBLEM_STATEMENT.md`, `README.md` sections 2–4.

### Motivation

- Give students a reproducible software-engineering workflow over authentic Indian planetary-science data.
- Keep mission data, derived products, synthetic test fixtures and provenance separate.
- Make coordinate and composition exploration understandable without claiming geological discoveries.

Sources: `README.md` sections 3 and 7; `docs/ETHICS_AND_LIMITATIONS.md`.

### Objectives

**Confirmed achieved objectives:**

1. Ingest and validate genuine Mendeley CLASS/XSM material and PRADAN GeoTIFF/XML products.
2. Preserve source metadata, units, hashes, grids, time windows and missing-data semantics.
3. Serve validated observations, maps, native samples, analysis metadata and report evidence through FastAPI.
4. Provide React/TypeScript dashboard, observations, comparison, 2D map and 3D globe workflows.
5. Provide exploratory Tier A PCA/K-Means/MAD/Isolation Forest analysis with spatial-block safeguards.
6. Provide deterministic location-report evidence, PDF, JSON and checksum outputs.

Sources: `backend/app/`, `frontend/src/`, `docs/PHASE3D_VALIDATION.md`, `docs/PHASE4_VALIDATION.md`, `docs/REPORT_GENERATION.md`.

**Planned or deferred objectives:** raw CLASS+XSM spectral fitting, advanced uncertainty propagation, geological-unit validation, PostGIS/Cesium, user accounts and public deployment. Sources: `docs/ROADMAP.md`, `docs/final/FINAL_PROJECT_REPORT.md`.

### Scope and outcomes

| Category | Current fact | Status/evidence |
| --- | --- | --- |
| Real data | Mendeley `CLASS_CHANDRAYAAN2` plus 12 PRADAN products | Implemented; `docs/REAL_DATA_INVENTORY.md`, `docs/PRADAN_MAP_INVENTORY.md` |
| Interactive UI | Eight React routes/pages, 2D/3D Explorer, tabs, comparison, reports | Implemented in `frontend/src/routes/AppRoutes.tsx` and `frontend/src/` |
| Analysis | Tier A over 441,039 Al/Fe/Mg/Si native pixels | Implemented and recorded in `docs/PHASE4_VALIDATION.md` |
| Production-style packaging | Config validation, probes, verifier, CI, Docker/Compose | Implemented/configured; Docker runtime not executed, `docs/final/RELEASE_READINESS.md` |
| Visual/manual review | Browser, device, GPU and accessibility review | **NEEDS VERIFICATION**; manual checklist in `docs/final/MANUAL_REVIEW_CHECKLIST.md` |

## 2. Final technology stack

| Component/module | Language | Framework/library | Storage | Purpose | Status |
| --- | --- | --- | --- | --- | --- |
| Data acquisition/inspection | Python 3.11+ | Astropy, Pandas, NumPy, Rasterio, defusedxml | Git-ignored `data/raw`, `data/interim`, `data/processed` | Acquire/inspect/parse CLASS and PRADAN products | Implemented; `backend/scripts/` |
| Backend API | Python | FastAPI, Pydantic v2, Uvicorn | JSON responses and raster files | Versioned REST API, validation and safe errors | Implemented; `backend/app/main.py`, `backend/app/api/routes/` |
| Database layer | Python | SQLAlchemy 2 | SQLite `data/runtime/lunaspectra.db` | Metadata, observations, spectra, abundances, rasters and run registry | Implemented; `backend/app/db/models.py` |
| Raster processing | Python | Rasterio, NumPy, Pillow | GeoTIFF/PNG artifacts | Native-grid sampling, legends, coverage and previews | Implemented; `backend/app/adapters/pradan_maps.py`, `backend/app/services/map_service.py` |
| ML analysis | Python | scikit-learn 1.8.0 | Ignored Parquet/GeoTIFF/PNG/JSON artifacts; small DB registry | PCA, K-Means selection, MAD and Isolation Forest | Tier A implemented; Tier B/deeper comparisons deferred |
| Frontend | TypeScript/React | Vite, React Router, TanStack Query, Zod | Browser state and downloads | Pages, API contracts, loading/error/empty states | Implemented; `frontend/src/` |
| 2D visualization | TypeScript | Leaflet, React Leaflet, SVG/Recharts | Client-rendered | Raster/map and chart views | Implemented; manual visual review pending |
| 3D visualization | TypeScript | Three.js, React Three Fiber, Drei | Client-rendered | Moon globe, camera, graticule, overlays and comparison | Implemented; WebGL manual review pending |
| Reports | TypeScript/React | `@react-pdf/renderer`, QRCode | Local PDF/JSON/checksum downloads | Location evidence reports | Implemented; `frontend/src/reports/` |
| Quality gates | Python/Node | Ruff, Mypy, Pytest, ESLint, TypeScript, Vitest, Prettier | CI artifacts | Static checks, tests and production build | Implemented; `.github/workflows/ci.yml` |
| Packaging | Docker/Nginx/Compose | Dockerfiles, Nginx | Mounted data and report directories | Production-style execution | Configured; image/runtime **NEEDS VERIFICATION** |

The final stack replaced the original proposal’s “CesiumJS 3D globe” idea with Three.js/React Three Fiber and uses verified PRADAN rasters rather than a fabricated or synthetic global abundance table. Source: `README.md`, `docs/ROADMAP.md`, `frontend/package.json`, `backend/requirements.txt`.

## 3. Final system architecture

### Implemented modules and communication

1. **Source acquisition and inspection:** `backend/scripts/acquire_class_data.py`, `inspect_class_data.py`, `process_class_data.py`, `inspect_pradan_maps.py`, `process_pradan_maps.py`.
2. **Manifest verification:** `backend/app/services/data_verification.py` and `backend/scripts/verify_data.py` validate required files, TIFF/XML pairs, dimensions, bands, dtype, readability, containment and optional hashes.
3. **Persistence:** `backend/app/db/models.py`, `backend/app/db/initialize.py`, `backend/app/db/session.py` and seed scripts persist metadata in SQLite. Large scientific artifacts remain files.
4. **Backend services:** dataset, observation, spectrum, map, runtime, analysis and report services under `backend/app/services/`.
5. **FastAPI routes:** registered in `backend/app/api/router.py`; route groups are health, datasets, elements, observations, spectra, maps, analysis and reports.
6. **Frontend API client/contracts:** `frontend/src/api/client.ts`, `endpoints.ts`, `queries.ts`, `schemas.ts`.
7. **Frontend pages:** routes in `frontend/src/routes/AppRoutes.tsx`; visual modules under `frontend/src/components/`.
8. **Reports:** backend evidence endpoint plus frontend report builder/PDF/evidence/checksum workflow under `frontend/src/reports/`.

### Actual data flow

```mermaid
flowchart LR
    M["Mendeley CLASS_CHANDRAYAAN2\nCLASS/XSM spectra, fluxes, abundances\nnon-geolocated"]
    P["ISRO/ISSDC PRADAN\n12 GeoTIFF/XML products\ngeolocated raster layers"]
    S["Acquisition and inspection scripts\nbackend/scripts"]
    V["Manifest verifier\nshape/band/dtype/pair/hash checks"]
    DB[("SQLite\nmetadata and run registry")]
    ART["Ignored scientific artifacts\nParquet, GeoTIFF, PNG, JSON"]
    API["FastAPI /api/v1\nhealth, datasets, observations, maps, analysis, reports"]
    UI["React + TypeScript SPA\nDashboard, Observations, Compare, Explorer"]
    R["Local report builder\nPDF + evidence JSON + checksums"]
    M --> S
    P --> S
    S --> V
    V --> DB
    V --> ART
    ART --> DB
    DB --> API
    ART --> API
    API --> UI
    UI --> R
    API --> R
```

**Implemented integrations:** Mendeley ingestion to SQLite/API; PRADAN verification to raster catalogue/API; API to React via typed contracts; API evidence to local report generation. **Planned/deferred integrations:** geolocated tabular point-observation GeoJSON, full raw spectral inversion, external geological overlays, PostGIS and public hosting. Sources: `backend/app/api/router.py`, `docs/API_SPECIFICATION.md`, `docs/ROADMAP.md`.

## 4. Dataset details

### Source A — Mendeley CLASS_CHANDRAYAAN2

- Dataset: `CLASS_CHANDRAYAAN2`, DOI `10.17632/6mmd96j5bg.1`, Version 1, contributor Shyama Narendranath/ISRO, CC BY 4.0. Source: `docs/REAL_DATA_INVENTORY.md`.
- Inventory: 23 local files (one ZIP plus 22 extracted files; 27 ZIP entries), including FITS, PHA, ASCII spectra, line-flux tables, abundance text, calibration and solar data. Source: `docs/REAL_DATA_INVENTORY.md`.
- Observations: two dates (`2019-11-18`, `2020-05-29`); existing application summary records two observations and eight spectra. Source: `README.md`, `docs/REAL_DATA_INVENTORY.md`.
- Content: CLASS source/background spectra, XSM solar spectrum/model, Fe-55 calibration, line fluxes and selected X2ABUNDANCE output. Source: `docs/REAL_DATA_INVENTORY.md`.
- Important limitations: no latitude/longitude/footprint in the archive; one abundance file has a five-label/four-value mismatch; one timestamp is a zero sentinel mapped to null. Source: `docs/REAL_DATA_INVENTORY.md`.

This source is used for observation/spectrum/detail workflows, not as a map point source.

### Source B — PRADAN CLASS raster products

- Source archive: ISRO Science Data Archive/PRADAN Chandrayaan-2 CLASS. Source: `docs/PRADAN_MAP_INVENTORY.md`.
- Local inventory: 24 source files = 12 GeoTIFF/XML pairs; raw files are Git-ignored. Source: `docs/PRADAN_MAP_INVENTORY.md`, `.gitignore`.
- Product counts: five L2 numeric V1 scalar `float32` maps (Al, Fe, Mg, Na, Si), five L2 V2 RGBA display-only maps and two L1.5 numeric ratios (Al/Si, Mg/Al). Source: `data/manifest/scientific_products.json`, `docs/PRADAN_MAP_INVENTORY.md`.
- V1 geometry: 1000 columns × 2000 rows, one band, `float32`, nodata `0.0`. Al/Fe/Mg/Si share a common grid and 2021-04-01—2022-08-31 period. Source: `docs/PRADAN_MAP_INVENTORY.md`, `docs/PHASE3D_VALIDATION.md`.
- Na: 1000 × 2000 native grid with shifted affine transform and shorter period ending 2022-05-31. It is sampled independently, not aligned by raw row/column. Source: `docs/PRADAN_MAP_INVENTORY.md`, `backend/app/services/map_service.py`.
- V2 geometry: 3000 × 3000, four-band `uint8` RGBA, 2021-04-01—2023-05-31; colour/coverage only. Source: `docs/PRADAN_MAP_INVENTORY.md`.
- Ratio geometry: 2048 × 1024, two-band `float32`, 2019-11-01—2024-07-31; ratios are dimensionless line-intensity products. Source: `docs/PRADAN_MAP_INVENTORY.md`.
- Recorded total valid pixels across all 12 active layers: 16,228,221. Source: `docs/PRADAN_MAP_INVENTORY.md`.

### Preprocessing and validation

Source files are inspected without mutating raw inputs; metadata, hashes, dimensions, bands, dtype, transforms, temporal windows, nodata and warnings are recorded. V1 nodata/invalid values become null; V2 alpha controls coverage; no colour-to-`wt%` conversion is performed. Sources: `backend/app/adapters/pradan_maps.py`, `backend/app/services/data_verification.py`, `docs/PHASE3D_VALIDATION.md`.

### Scientific interpretation limits

The five displayed elements are not a complete composition and must not be normalized to 100%. No per-pixel uncertainty or verified quality rasters are available. Missing is not zero. V1 values are derived estimates, not in-situ measurements. Sources: `docs/PRADAN_MAP_INVENTORY.md`, `docs/ETHICS_AND_LIMITATIONS.md`, `docs/PHASE3D_VALIDATION.md`.

## 5. Machine-learning implementation

### Implemented algorithms

| Method | Purpose | Confirmed configuration/result | Evidence |
| --- | --- | --- | --- |
| RobustScaler | Robust feature scaling | Fit sample of 60,000; feature order `al_wt_pct, fe_wt_pct, mg_wt_pct, si_wt_pct` | `docs/PHASE4_VALIDATION.md` |
| PCA | Dimensionality diagnostics | PC1 63.9943%, PC2 21.8627%, first two 85.8571% | `docs/PHASE4_VALIDATION.md` |
| K-Means | Exploratory grouping | Candidate `k=2–8`, seeds 17/29/43, five initializations, Lloyd algorithm, `max_iter=300`; selected `k=2`, seed 17 | `docs/PHASE4_VALIDATION.md`, `backend/app/services/elemental_analysis.py` |
| MAD baseline | Robust univariate/multivariate ranking baseline | Median/MAD with zero-MAD fallback | `docs/PHASE4_VALIDATION.md` |
| Isolation Forest | Multivariate anomaly ranking | 150 trees, 4,096 samples/tree, seed 17, one worker, percentile ≥99 | `docs/PHASE4_VALIDATION.md` |

### Input, sampling and evaluation

- Tier A input: 441,039 jointly valid native Al/Fe/Mg/Si pixels on the common 1000 × 2000 grid and 2021-04-01—2022-08-31 epoch. Source: `docs/PHASE4_VALIDATION.md`.
- Spatial blocks: 64 × 64 native blocks; 479 occupied, 383 fit and 96 held out. Metrics use 1,200 deterministically stratified held-out pixels. Source: `docs/PHASE4_VALIDATION.md`.
- Candidate safeguards: minimum cluster fraction ≥1%, mean ARI ≥0.75, separation/stability/size/simplicity composite rule. Source: `docs/PHASE4_VALIDATION.md`, `docs/ML_METHODOLOGY.md`.
- Selected cluster sizes: 235,760 and 205,279; pairwise ARIs 1.0, 1.0, 1.0. These are mathematical labels, not geological labels. Source: `docs/PHASE4_VALIDATION.md`.
- Isolation Forest result: 2,820 non-boundary pixels flagged; 1,622 high-ranking boundary pixels withheld. This is a display/ranking threshold, not prevalence or predictive accuracy. Source: `docs/PHASE4_VALIDATION.md`.

### Saved artifacts and model status

The primary run is `tier-a-34d4bcf53ee2074c4c8f`. Recorded artifacts include `run.json`, `feature_manifest.json`, `preprocessing.json`, `pca.json`, `assignments.parquet`, `clusters.tif/png`, `anomalies.tif/png`, `legend.json` and the feature Parquet. Source: `docs/PHASE4_VALIDATION.md`.

No executable fitted model deserialization is used by request handlers; pixel assignments and large artifacts remain ignored files while SQLite stores small run metadata. Source: `backend/app/db/models.py`, `backend/app/services/analysis_service.py`, `docs/PHASE4_VALIDATION.md`. **NEEDS VERIFICATION:** if the college report asks for a serialized model filename, report that no committed serialized model file is available rather than inventing one.

### Limitations

Tier B Na alignment/epoch sensitivity, alternative scalers, DBSCAN, LOF, spatial sensitivity studies, uncertainty propagation and geological validation are deferred. Metrics are exploratory and do not establish predictive performance. Source: `docs/PHASE4_VALIDATION.md`, `docs/ROADMAP.md`.

## 6. Backend and database

### Framework and storage

Backend dependencies are listed in `backend/requirements.txt`: FastAPI, Uvicorn, Pydantic, SQLAlchemy, Pandas, NumPy, PyArrow, Astropy, Rasterio, Pillow, defusedxml, Matplotlib and scikit-learn. Development gates are in `backend/requirements-dev.txt`.

SQLite is configured through `backend/app/core/config.py` and `backend/app/db/session.py`; default runtime path is `data/runtime/lunaspectra.db`. SQLite is appropriate for this single-instance educational demonstration; PostgreSQL/PostGIS is future work. Source: `docs/DATABASE_DESIGN.md`, `backend/app/db/models.py`.

### Database tables/models

Confirmed SQLAlchemy models in `backend/app/db/models.py`:

- `datasets`
- `source_products`
- `observations`
- `spectra`
- `elemental_line_fluxes`
- `elemental_abundances`
- `analysis_runs`
- `raster_datasets`
- `raster_products`
- `raster_artifacts`

Foreign keys, uniqueness constraints, checksums, product semantics, grid metadata, coverage, validation status and artifact references are defined in that source file.

### Implemented endpoint groups

Exact registration is in `backend/app/api/router.py`; route implementations are in `backend/app/api/routes/`:

- Runtime: `/api/v1/health`, `/live`, `/ready`, `/version`.
- Datasets/elements: `/datasets`, `/datasets/{dataset_id}`, `/dataset/summary`, `/elements`.
- Mendeley observations: `/observations`, `/observations/{id}`, `/observations/{id}/spectra`, `/abundances`, `/line-fluxes`.
- Map catalogue: `/map/availability`, `/maps`, `/maps/summary`, `/maps/{map_id}`, `/maps/{map_id}/image`, `/legend`, `/sample`, `/maps/sample-all`, `/maps/sample-elements`.
- Analysis: `/analysis/summary`, `/analysis/runs`, `/analysis/runs/{run_id}`, `/clusters`, `/cluster-image`, `/anomaly-image`, `/anomalies`, `/sample`.
- Reports: `POST /reports/location-data`.

The exact route prefixes and response schemas are in `docs/API_SPECIFICATION.md`, `backend/app/schemas/` and `backend/app/api/routes/`. Broad point-observation GeoJSON and generic export endpoints remain deferred.

## 7. Frontend and dashboard

### Routes/pages

Confirmed routes in `frontend/src/routes/AppRoutes.tsx`:

| Route | Page | Current functionality |
| --- | --- | --- |
| `/` | `HomePage` | Purpose, scope, entry points and notices |
| `/dashboard` | `DashboardPage` | Dataset/map/analysis summaries and charts |
| `/observations` | `ObservationsPage` | Filterable/sortable observation registry |
| `/observations/:observationId` | `ObservationDetailPage` | Spectra, XSM context, abundances, uncertainties and line fluxes |
| `/compare` | `ComparisonPage` | Guarded side-by-side comparison |
| `/explorer` | `LunarExplorerPage` | 3D/2D map, layers, coordinate sampling, insights, analysis and reports |
| `/methodology` | `MethodologyPage` | Scientific and processing explanations |
| `/sources` | `DataSourcesPage` | Provenance, attribution and licensing |

### Interactions and exports

Implemented interactions include search/fly-to, camera presets, graticule, data/coverage/surface modes, 2D/3D switch, fullscreen, history, URL state/deep links, dual globe comparison, layer groups, coordinate insights tabs, guided tour, presentation mode, V1/V2/ratio/nodata interpretation, JSON/CSV sampling exports and location-report PDF/evidence/checksum downloads. Sources: `frontend/src/components/globe/`, `frontend/src/components/explorer/`, `frontend/src/reports/`, `docs/EXPLORER_WORKSPACE.md`, `docs/REPORT_GENERATION.md`.

Charts use Recharts/SVG and report rendering uses `@react-pdf/renderer`. **Manual visual status:** actual browser/GPU/touch/focus review is still **NEEDS VERIFICATION**; automated component tests use jsdom/mocks. Source: `docs/final/RELEASE_READINESS.md`, `docs/PHASE5_VALIDATION.md`.

## 8. Implementation details by major module

| Module | Input | Processing | Output | Key files | Status |
| --- | --- | --- | --- | --- | --- |
| CLASS acquisition | Mendeley DOI/archive | Download, inventory, parse FITS/ASCII/PHA | SQLite rows, normalized data and provenance | `backend/scripts/acquire_class_data.py`, `inspect_class_data.py`, `process_class_data.py`, `seed_database.py` | Implemented; local raw data required |
| PRADAN adapter | GeoTIFF/XML pairs | Parse labels, classify representation, inspect geometry/checksums | Product metadata and processed artifacts | `backend/app/adapters/pradan_maps.py`, `backend/scripts/inspect_pradan_maps.py` | Implemented |
| Data verifier | Manifest + local files | Presence, pair, readability, dimensions, bands, dtype, containment, hashes | Pass/fail verification summary | `backend/app/services/data_verification.py`, `backend/scripts/verify_data.py`, `data/manifest/scientific_products.json` | Implemented and currently passing |
| SQLite persistence | Validated metadata | Idempotent seed/foreign keys/constraints | Database tables and run registry | `backend/app/db/`, `backend/scripts/seed_*.py` | Implemented |
| Map service | Raster metadata/artifacts + coordinates | Native affine sampling, nodata, legends, image/ETag | Map catalogues, samples, previews | `backend/app/services/map_service.py`, `backend/app/api/routes/maps.py` | Implemented |
| Tier A analysis | V1 common-grid values | RobustScaler, PCA, K-Means candidates, spatial holdout, MAD/IForest | Run manifests, arrays, rasters, summaries | `backend/app/services/elemental_analysis.py`, `backend/scripts/run_elemental_analysis.py` | Implemented; exploratory |
| Runtime hardening | Environment/config | Validation, directories, CORS/host/error/request handling | Probes and safe startup | `backend/app/core/config.py`, `backend/app/main.py`, `backend/app/services/runtime_service.py` | Implemented |
| Frontend explorer | API responses and user coordinates | Zod validation, queries, rendering, disclosures | 2D/3D maps, charts, insights | `frontend/src/pages/LunarExplorerPage.tsx`, `frontend/src/components/globe/`, `frontend/src/components/map/` | Implemented; manual review pending |
| Report builder | Selected coordinate + API evidence | Deterministic model, local PDF, JSON/checksum | Summary/Technical report files | `frontend/src/reports/`, `backend/app/api/routes/reports.py` | Implemented; manual PDF review pending |
| Packaging/CI | Source/configuration | Docker builds, Compose, Nginx, CI definitions | Reproducible deployment path | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml` | Configured; Docker execution **NEEDS VERIFICATION** |

## 9. Testing and results

### Checks run for this source-pack task

- `git status --short --branch` and `git log --oneline -5`: branch clean at `d308909` on `feature/final-academic-delivery`.
- Manifest parsing with PowerShell: confirmed 12 entries, 5 `numeric_scalar_wt_pct`, 5 `rgba_display_only`, 2 `numeric_line_intensity_ratio`.
- `..\.venv\Scripts\python.exe scripts\verify_data.py` from `backend/`: **PASS; present=12 missing_required=0 missing_optional=0 invalid=0 analysis_invalid=0**.
- No live browser automation, browser launch or screenshot capture was run for this task.

### Existing validation records (not rerun in this task)

The following results come from `docs/final/RELEASE_READINESS.md`, `docs/PHASE4_VALIDATION.md`, `docs/PHASE3D_VALIDATION.md` and recorded Phase 5/6 validation:

- Backend Ruff passed.
- Backend Mypy passed (50 source files in the final Phase 7 run record).
- Backend Pytest: 63 passed.
- Frontend Prettier, ESLint and TypeScript passed.
- Frontend Vitest: 161 tests across 21 files passed.
- Frontend production build passed.
- Non-browser production smoke: 11/11 passed against temporary local services.
- Docker Compose configuration passed.
- Docker image builds and live Compose runtime were not executed because the Docker daemon was unavailable.

### Results/evidence to include in the academic report

- Product inventory table: `docs/PRADAN_MAP_INVENTORY.md` and `data/manifest/scientific_products.json`.
- Native-grid coordinate table and exact sample: `docs/PHASE3D_VALIDATION.md`.
- Tier A metrics, PCA, K-Means selection, anomaly counts and hashes: `docs/PHASE4_VALIDATION.md`.
- Automated quality-gate table: `docs/final/RELEASE_READINESS.md`.
- Report evidence/checksum protocol: `docs/REPORT_GENERATION.md`.

## 10. Limitations and future scope

### Confirmed limitations

- Mendeley observations have no usable geospatial coordinates.
- PRADAN coverage is sparse and products use different grids and observation periods.
- V2 cannot provide exact numeric abundance from colour.
- Na cannot be stacked with Al/Fe/Mg/Si by raw row/column index.
- Five elements are incomplete composition; no 100% normalization.
- No per-pixel uncertainty or verified quality flags.
- Tier A is exploratory; no geological ground truth or predictive accuracy claim.
- Reports are educational outputs, not official ISRO/NASA reports.
- Public deployment and Docker runtime remain unverified.

Sources: `docs/ETHICS_AND_LIMITATIONS.md`, `docs/PRADAN_MAP_INVENTORY.md`, `docs/PHASE4_VALIDATION.md`, `docs/final/RELEASE_READINESS.md`.

### Future scope

Raw CLASS+XSM spectral fitting, abundance inversion/uncertainty propagation, Na sensitivity studies, DBSCAN/LOF/alternative scalers, spatial sensitivity analysis, geolocated tabular products, PostGIS, Cesium, geological overlays, user accounts, public hosting and richer exports are optional/deferred. Source: `docs/ROADMAP.md`.

## 11. Report preparation requirements

This is the recommended content map for the college LaTeX report. It is not a claim that the college template has been satisfied.

| Report part | Evidence-backed content |
| --- | --- |
| Abstract | Problem, two-source data separation, FastAPI/React architecture, 12 PRADAN products, Tier A exploratory analysis and main limitation. |
| Chapter 1 — Introduction | Lunar XRF context, problem, motivation, objectives, scope, achieved/deferred outcomes. |
| Chapter 2 — Literature Survey | Verified sources listed in `docs/REFERENCES.md`; discuss planetary-data visualization, XRF/CLASS/XSM context, PRADAN/ISSDC archives, spatially responsible unsupervised learning and provenance-aware scientific software. Do not claim unsupported comparative superiority. |
| Chapter 3 — Requirements | Python 3.11+, Node.js/npm, SQLite, browser/GPU expectations, raw-data provisioning and optional Docker. Exact package sources: `backend/requirements.txt`, `frontend/package.json`. Hardware values such as RAM/GPU are **NEEDS VERIFICATION** unless the team records them. |
| Chapter 4 — Design | Mermaid diagram above, module boundaries, database models, API flow, frontend routes, native grids and report evidence flow. |
| Chapter 5 — Methodology | Acquisition, manifest verification, preprocessing, native sampling, V1/V2/ratio semantics, Tier A scaling/PCA/K-Means/spatial blocks/MAD/IForest, API/report methods and testing strategy. |
| Chapter 6 — Results | Product counts, pixel counts, exact sample, PCA/K-Means/anomaly evidence, test counts, verifier and smoke results. Label historical validation dates and do not call Docker/browser checks complete. |
| Chapter 7 — Conclusion/Future Work | Reproducible educational workflow delivered; scientific and deployment limits; deferred work. |
| References | Use verified repository references and external links in `docs/REFERENCES.md`; confirm citation style with the college template. |
| Appendix | API route table, manifest summary, environment variables, commands, report checksum protocol, contribution matrix and manual review checklist. |

### Literature survey: verified references and suggested topics

Verified repository-linked sources include:

1. Shyama Narendranath, ISRO, `CLASS_CHANDRAYAAN2`, Mendeley Data v1, DOI `10.17632/6mmd96j5bg.1`, CC BY 4.0 — `docs/REAL_DATA_INVENTORY.md`, `docs/REFERENCES.md`.
2. ISRO/ISSDC PRADAN Chandrayaan-2 CLASS product archive — `docs/PRADAN_MAP_INVENTORY.md`, `docs/REFERENCES.md`.
3. NASA SVS CGI Moon Kit/LROC visual texture attribution — `frontend/public/textures/moon/ATTRIBUTION.md`, `docs/REFERENCES.md`.
4. Repository methodology, ethics and data-pipeline records — `docs/DATASET_GUIDE.md`, `docs/ML_METHODOLOGY.md`, `docs/ETHICS_AND_LIMITATIONS.md`.

**NEEDS VERIFICATION:** check the latest `docs/REFERENCES.md` URLs, author spellings, years and required citation style against the college template before submission. Suggested survey topics are X-ray fluorescence and solar excitation, Chandrayaan-2 CLASS/XSM instrumentation, PDS4/GeoTIFF planetary data provenance, spatially responsible clustering, anomaly detection, scientific visualization and reproducible research software. No unsupported paper comparison is included here.

## 12. Project demonstration

### Exact Windows PowerShell commands

Run from `C:\dev\LunaSpectra`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements-dev.txt
python -m pip install -r backend\requirements.txt
cd frontend
npm ci
cd ..
```

Supply raw data separately, then:

```powershell
python backend\scripts\inspect_class_data.py
python backend\scripts\process_class_data.py
python backend\scripts\seed_database.py
python backend\scripts\inspect_pradan_maps.py
python backend\scripts\process_pradan_maps.py
python backend\scripts\seed_pradan_maps.py
python backend\scripts\verify_data.py
```

Start services in separate terminals:

```powershell
# Terminal 1, repository root
uvicorn backend.app.main:app --reload --port 8000

# Terminal 2, repository root
cd frontend
npm run dev
```

Optional non-browser smoke test from a third terminal:

```powershell
python scripts\production_smoke.py --api http://127.0.0.1:8000/api/v1 --frontend http://127.0.0.1:5173
```

### Demonstration sequence for Review 3

1. Home: purpose and scope.
2. Data Sources: distinguish non-geolocated Mendeley from geolocated PRADAN.
3. Explorer: open 3D Moon, switch to 2D, show layer catalogue.
4. Select verified example `29.20853, -60.48671`.
5. Show V1 numeric value, matching V2 visual-only coverage, ratio semantics and a nodata state.
6. Show Composition and All Layers tabs; explain Na grid/epoch and non-100% composition.
7. Show Tier A analysis only if the registered run/artifacts are present; otherwise show the explicit unavailable/deferred state.
8. Generate Summary/Technical report, evidence JSON and checksum.
9. Close with limitations and provenance.

Fallback: use 2D if WebGL is unavailable; do not substitute fabricated values or screenshots. Source: `docs/final/DEMO_SCRIPT.md`, `docs/final/EVALUATOR_QUICK_START.md`.

## 13. Final verification checklist

### Confirmed in source or current records

- [x] Branch is `feature/final-academic-delivery`; Phase 6 commit is an ancestor (`git merge-base` check recorded in delivery work).
- [x] Eight frontend routes exist in `frontend/src/routes/AppRoutes.tsx`.
- [x] API route groups are registered in `backend/app/api/router.py`.
- [x] Manifest has 12 products: 5 V1 numeric, 5 V2 RGBA, 2 L1.5 ratios.
- [x] Current `verify_data.py` run passes with 12 present and zero invalid/missing records.
- [x] Tier A primary run, 441,039 rows and metrics are recorded in `docs/PHASE4_VALIDATION.md`.
- [x] Phase 7 validation record reports 63 backend tests, 161 frontend tests, 11/11 smoke and passed quality gates.

### Changed from earlier plans

- Three.js/React Three Fiber is the implemented 3D globe path; the original Cesium idea is not current.
- PRADAN raster products, not a fabricated global point table, provide geolocated map layers.
- Location reports and production-style runtime probes were added after earlier planning documents.
- Phase 7 is documentation/release preparation; no automatic tag or PR is part of this work.

### Requires team verification before 12 December

- [ ] Select final report title wording: “Visualization” vs repository “Interactive Mapping”.
- [ ] Supply college/university, department, course, semester and academic year.
- [ ] Supply faculty guide name/designation and prescribed Overleaf/LaTeX template or rubric.
- [ ] Supply all four student names, IDs and confirmed contribution matrix/signatures.
- [ ] Capture only fresh, manually reviewed screenshots if the college requires them; label browser/device/date and do not imply automated capture.
- [ ] Manually review desktop/mobile pages, 2D/3D Explorer, reports, keyboard focus, deep links and accessibility.
- [ ] Run Docker image builds/Compose startup if Docker Desktop becomes available.
- [ ] Confirm final external references, licences and required ISRO/ISSDC acknowledgement.
- [ ] Confirm whether the final report may quote exact ML metrics and hashes from ignored local artifacts, and preserve those artifacts for review if required.

### Components incomplete or deferred

- [ ] Public deployment and remote reachability.
- [ ] Docker build/runtime execution in this environment.
- [ ] Live browser/WebGL/device/accessibility review.
- [ ] Raw spectral fitting, uncertainty propagation and geological validation.
- [ ] Geolocated tabular point-observation GeoJSON, PostGIS/Cesium and user accounts.

## Screenshot and figure inventory

Only existing repository images are listed below. Their capture date/context should be checked before inclusion in the academic report; no new screenshot was created for this source pack.

| Figure candidate | Path | What it can support | Status |
| --- | --- | --- | --- |
| Dashboard | `assets/images/dashboard.png` | Dashboard layout/summary | Existing repository asset; capture metadata **NEEDS VERIFICATION** |
| Comparison | `assets/images/comparison.png` | Comparison page | Existing repository asset; capture metadata **NEEDS VERIFICATION** |
| Observation detail | `assets/images/observation_detail_20191118.png`, `observation_detail_20200529.png` | Spectra/observation detail | Existing repository assets |
| Explorer ratio | `assets/images/lunar_explorer_ratio_sample.png` | Ratio interpretation | Existing repository asset |
| Explorer Fe/Al | `assets/images/lunar_explorer_fe.png`, `lunar_explorer_al.png` | Layer visuals | Existing repository assets |
| Explorer unavailable | `assets/images/lunar_explorer_unavailable.png` | Empty/unavailable state | Existing repository asset |
| Phase 3D globe | `assets/images/phase3d/globe_v1_numeric.png` | Numeric V1 globe | Historical evidence; not current manual certification |
| Selected point | `assets/images/phase3d/selected_point_numeric_legend.png` | Coordinate/legend | Historical evidence |
| Five-element profile | `assets/images/phase3d/five_element_profile.png` | Composition profile | Historical evidence |
| V1/V2 comparison | `assets/images/phase3d/v1_v2_comparison.png` | Numeric vs visual-only semantics | Historical evidence |
| 2D numeric map | `assets/images/phase3d/map_v1_numeric_2d.png` | 2D parity | Historical evidence |
| Phase 3C interaction set | `assets/images/phase3c/` | Globe, fullscreen, ratio, nodata, comparison | Historical repository assets; capture dates/context **NEEDS VERIFICATION** |

The report must not describe an image as a current live screenshot unless the team manually confirms its origin, date and UI state. Source: `docs/PHASE3D_VALIDATION.md`, `docs/PHASE5_VALIDATION.md`, `docs/final/MANUAL_REVIEW_CHECKLIST.md`.

## FINAL PROJECT HANDOVER FOR LATEX REPORT

Copy this compact block into the next report-writing conversation:

```text
Application: LunaSpectra.
Proposed report title: Intelligent Analysis and Visualization of Lunar Elemental Composition Using Chandrayaan-2 Data.
Repository title differs: “Intelligent Analysis and Interactive Mapping …”; team must choose one final wording.

Purpose: provenance-aware educational exploration of real Chandrayaan-2 CLASS/XSM and PRADAN-derived lunar products.

Sources:
- Mendeley CLASS_CHANDRAYAAN2 v1, DOI 10.17632/6mmd96j5bg.1, CC BY 4.0; genuine spectra/XSM/flux/abundance material, non-geolocated.
- ISRO/ISSDC PRADAN CLASS; 12 verified GeoTIFF/XML products used for geolocated maps.

PRADAN catalogue:
- 5 L2 V1 numeric float32 scalar maps: Al, Fe, Mg, Na, Si, interpreted as derived wt%.
- 5 L2 V2 RGBA display-only maps: Al, Fe, Mg, Na, Si; colour/coverage only, no exact scalar abundance.
- 2 L1.5 numeric line-intensity ratios: Al/Si and Mg/Al; dimensionless, not wt%.
- V1 Al/Fe/Mg/Si share a 1000x2000 grid and 2021-04-01 to 2022-08-31 period. Na has a shifted native grid and shorter period ending 2022-05-31.

Frontend routes: /, /dashboard, /observations, /observations/:observationId, /compare, /explorer, /methodology, /sources.
Backend groups: health/runtime, datasets/elements, observations/spectra, maps/native sampling, analysis and reports under /api/v1.
Database: SQLite data/runtime/lunaspectra.db via SQLAlchemy; tables include datasets, source_products, observations, spectra, elemental_line_fluxes, elemental_abundances, analysis_runs, raster_datasets, raster_products and raster_artifacts.

Tier A ML:
- 441,039 native Al/Fe/Mg/Si pixels.
- RobustScaler; PCA; K-Means candidates k=2..8 with seeds 17/29/43; spatial blocks (479 occupied, 383 fit, 96 held out; 1,200 metric sample).
- Selected k=2, seed 17; cluster sizes 235,760 and 205,279; pairwise ARI 1.0.
- PCA PC1 63.9943%, PC2 21.8627%, first two 85.8571%.
- Isolation Forest: 150 trees, 4,096 samples/tree, seed 17, percentile >=99; 2,820 non-boundary flags and 1,622 withheld boundary ranks.
- Exploratory only; no geological labels, predictive accuracy or discovery claim.

Testing:
- Final validation record: 63 backend tests, 161 frontend tests across 21 files, Ruff/Mypy/Prettier/ESLint/TypeScript/build passed, scientific verifier 12 present/0 invalid, smoke 11/11.
- Current source-pack run: manifest count confirmed and backend verify_data.py passed.
- Docker image builds/live Compose and manual browser/WebGL/accessibility checks were not performed; do not claim them complete.

Commands: see docs/final/REPORT_SOURCE_PACK.md §12 and docs/final/EVALUATOR_QUICK_START.md.
Required before final submission: choose title wording; supply college/template, guide, four names/IDs/contributions; manually review UI and capture/label any required screenshots; confirm references/licences/acknowledgement; optionally run Docker.
```
