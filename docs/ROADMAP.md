# Project Roadmap and Delivery Status

> **Phase 7 correction (2026-12-09):** The current release candidate is on `feature/final-academic-delivery`. Phases 0–6 are implemented in the merged history; this branch adds the final academic delivery materials. Phase 8 remains optional. Docker image builds and live Compose startup were not verified because the local Docker daemon was unavailable. Manual visual review and public deployment remain open checks.

Current source-of-truth documents are [the final inventory](final/FINAL_INVENTORY.md) and [release readiness](final/RELEASE_READINESS.md). The detailed phase entries below are retained as historical decision records; any old “planned” wording is historical unless the correction above or the final inventory says otherwise.

## Phase 5 implemented scope (2026-12-07)

Location report evidence endpoint, Summary/Technical native PDFs, original vector identity, charts/tables, deterministic scientific interpretation, provenance, QR/deep links, canonical JSON and final-file checksums are implemented on `feature/location-report-generator`. The builder supports selected locations from 2D/3D/fullscreen and analysis, accessible preview and local optional visualization. ZIP packaging is deferred. Phase 4 algorithms and verified results are unchanged. [Phase 5 validation](PHASE5_VALIDATION.md) records automated checks and the remaining user-led visual review. Historical plans below do not override this implemented scope.

## Phase 4 implemented scope (2026-12-07)

Phase 4 Tier A implementation is complete on `feature/elemental-ml-analysis`: deterministic features, spatially responsible PCA/K-Means selection, cross-seed stability, MAD/Isolation Forest ranking, registry, APIs, dashboard/explorer integration, exports and automated verification. Tier B is optional and deferred pending explicit Na alignment and epoch sensitivity. DBSCAN, LOF and alternative scaler comparisons remain optional future work. Manual UI and visual WebGL review is deferred by request; earlier Phase 3 browser/screenshot evidence below is historical.

See [Phase 4 validation](PHASE4_VALIDATION.md) for current results and artifact checksums. Earlier proposals below remain planning/history unless explicitly implemented here.

| Field | Value |
| --- | --- |
| **Document** | `docs/ROADMAP.md` |
| **Version** | `0.1.0` |
| **Status** | `Active — Phase 1 Backend & Phase 2 Real-Data Frontend Implemented` |
| **Owner** | `[All 4 Team Members Placeholder]` |
| **Last updated** | `2026-11-26` |
| **Reviewers** | `[Faculty Guide Name Placeholder]` |

---

## Phase Overview

LunaSpectra follows an incremental 8-phase roadmap scoped to a 2-credit, third-year CSE mini-project (Phases 0–7 for the MVP; Phase 8 strictly optional future work).

> [!NOTE]
> **Current status:** Phases 1–4 Tier A are implemented. See [Phase 4 validation](PHASE4_VALIDATION.md); visual browser review is deferred by request.

---

## Phase 0 — Feasibility and Documentation *(Completed)*

- **Objectives:** Establish project scope, scientific boundaries, data strategy, database/API contracts, and repository governance before writing application code.
- **Deliverables:** Root governance files, `README.md`, 19 technical & planning docs under `docs/`, `.env.example`, `.gitignore`, GitHub issue/PR templates.
- **Dependencies:** Team alignment on 2-credit MVP boundaries and Chandrayaan-2 Approach A strategy.
- **Acceptance Criteria:** All docs pass internal link, Mermaid syntax, and scientific-honesty checks; foundation committed on `main` and `develop`.
- **Assigned Role:** All 4 Members (coordinated by Member 4).
- **Risks:** Scope expansion beyond 2 credits; unverified assumptions about archive schemas prior to dataset download.

---

## Phase 1 — Real CLASS Data Ingestion, Database & FastAPI Backend *(Implemented & Merged in `develop`)*

- **Objectives:** Build an end-to-end backend vertical slice using genuine Chandrayaan-2 CLASS data (`DOI: 10.17632/6mmd96j5bg.1`), reproducible Parquet tables, SQLite storage, FastAPI endpoints, and automated tests.
- **Deliverables:** `backend/app/` FastAPI service, `backend/scripts/` (`acquire_class_data.py`, `inspect_class_data.py`, `process_class_data.py`, `seed_database.py`), `backend/tests/`, `docs/REAL_DATA_INVENTORY.md`, `docs/REAL_DATA_FIELD_MAPPING.md`.
- **Dependencies:** Phase 0 foundation; public access to Mendeley Data v1 (`10.17632/6mmd96j5bg.1`).
- **Acceptance Criteria:** Reproducible acquisition, inventory, Parquet processing, idempotent SQLite seeding, passing Ruff/Mypy/Pytest gates, and live endpoint verification.
- **Assigned Role:** Member 1 & Member 4 (with team review).
- **Risks:** Absent geospatial coordinates in Mendeley v1 (mitigated via honest `/api/v1/map/availability` reporting `available: false`); ambiguous element header in `181120/R2_abundance.txt`.

---

## Phase 2 — Real-Data Frontend Explorer & Geolocated ISSDC/PRADAN Expansion *(historical plan; delivered scope corrected below)*

- **Implemented in `feature/real-data-frontend`:** Complete React + TypeScript + Vite SPA (`frontend/`) with Zod runtime contract validation, TanStack Query hooks, Dashboard, Observations table, Observation Detail spectral/abundance/line-flux explorer, guarded Comparison view, Methodology, Data Sources, ESLint/TypeScript/Vitest/Build quality gates, and reference images in `assets/images/`.
- **Delivered correction:** The frontend is implemented, and the geolocated map experience uses the separately verified PRADAN raster catalogue. The original Mendeley observation archive remains non-geolocated.
- **Deferred:** A new geolocated tabular point-observation/footprint expansion is not part of the MVP contract.
- **Dependencies:** Phase 1 backend foundation; ISSDC/PRADAN archive access.
- **Acceptance Criteria:** Confirm geolocated elements, units, quality flags, and footprint coordinates before enabling `/api/v1/map/observations` GeoJSON endpoints.
- **Assigned Role:** Member 1 (lead), Member 2 (scientific verification).
- **Risks:** No directly usable geolocated abundance table; large binary archive sizes.

---

## Phase 3 — PRADAN CLASS Derived Maps & Extended Geospatial APIs *(Phase 3B Implemented in `feature/pradan-derived-maps`)*

- **Completed in Phase 3B (`feature/pradan-derived-maps`):** Inspected & validated 7 genuine PRADAN Chandrayaan-2 CLASS GeoTIFF/XML pairs (`Al`, `Fe`, `Mg`, `Na`, `Si` L2 `v2` RGBA overlays + `Al/Si`, `Mg/Al` L1.5 `v1` float32 ratios), extended SQLite with `raster_datasets` / `raster_products` / `raster_artifacts`, built `/api/v1/maps/*` endpoints with windowed single-pixel coordinate sampling, and activated the React Leaflet `CRS.Simple` Lunar Explorer.
- **Completed in Phase 3C (`feature/3d-lunar-globe`):** Made an interactive Three.js + React Three Fiber 3D Lunar Globe the default `/explorer` experience using NASA SVS CGI Moon Kit `lroc_color_2k.jpg` while keeping Leaflet `CRS.Simple` as accessible `2D Map` mode; added coordinate search & shortest-arc spherical fly-to, camera presets (`Near side`, `Far side`, `North pole`, `South pole`, `Reset`), toggleable planetocentric graticule, three visualization modes (`Data overlay`, `Coverage mask`, `Lunar surface`), native + CSS full-screen mode, throttled hover coordinate readout, 5-entry session-only history, validated debounced URL search parameters, PNG visualization export, scientific quality badges, and lazy-loaded synchronized dual-globe comparison (`docs/THREE_DIMENSIONAL_LUNAR_GLOBE.md`).
- **Remaining in Phase 3 / Phase 2B:** Additional vector GeoJSON endpoints (`/api/v1/map/observations`, `/api/v1/regions/compare`) once geolocated tabular point products are acquired.
- **Deliverables:** `backend/app/adapters/pradan_maps.py`, `backend/scripts/{inspect,process,seed}_pradan_maps.py`, `backend/app/api/routes/maps.py`, `frontend/src/components/map/LunarMapCanvas.tsx`, `docs/PRADAN_MAP_*.md`.
- **Dependencies:** Phase 1 backend & Phase 2 frontend; genuine PRADAN derived GeoTIFF/XML files.
- **Acceptance Criteria:** Deterministic checksums across reruns, transparent nodata, strict path security, passing Ruff/Mypy/Pytest/ESLint/TypeScript/Vitest/Build gates, and live Leaflet overlay verification.
- **Assigned Role:** All 4 Members (Member 1 & 4 backend/pipeline; Member 3 Leaflet UI).
- **Risks:** L2 `v2` GeoTIFFs encode RGBA colors without scalar `wt%` LUTs and differ in grid resolution from L1.5 ratios (mitigated by withholding `wt%` scalars on L2 click-sampling and withholding `ml_pixel_sample.parquet`).

---

## Phase 4 — Tier A Exploratory Analysis *(Implemented)*

- **Delivered:** Native Tier A table, RobustScaler, PCA, K-Means k=2–8, three-seed stability, disjoint spatial-block evaluation, MAD and Isolation Forest rankings, boundary safeguards, rasters, read-only APIs and frontend integration.
- **Registry:** `analysis_runs` metadata; assignments remain in ignored Parquet/GeoTIFF artifacts. No per-pixel database rows or executable model deserialization.
- **Verification:** Two identical real-data runs, source Rasterio/API comparison, 32 backend tests and 61 frontend tests, plus required quality gates. See [validation](PHASE4_VALIDATION.md).
- **Deferred:** Optional Na Tier B, alternative scalers, DBSCAN, LOF, spatial sensitivity studies and manual visual review. No geological validation is claimed.
- **Assigned Role:** Member 2 (lead), Member 1 (feature validation).
- **Risks:** Sparse/missing element columns limiting multivariate vectors; noisy outliers dominating unscreened anomalies.

---

## Phase 5 — Interactive Map, ML overlays and reports *(implemented; original plan retained for history)*

- **Completed in Phase 2 (`feature/real-data-frontend`):** Built the React + TypeScript + Vite SPA (`frontend/`) with Home, Dashboard, Observations, Observation Detail, Comparison, Lunar Explorer boundary (`available: false`), Methodology, Data Sources, Zod runtime contract validators, Recharts/SVG visualizations, and 13 Vitest/RTL UI tests.
- **Delivered correction:** PRADAN raster layers, Tier A overlays, Coordinate Insights, guided/presentation modes and the location-report evidence/PDF workflow are implemented. Manual visual review remains open.
- **Dependencies:** Phase 2 geolocated PRADAN verification; Phase 3 GeoJSON endpoints; Phase 4 ML runs; verified lunar basemap tile policy.
- **Acceptance Criteria:** Users can toggle elements/clusters/anomalies/quality filters, click geolocated observations on the lunar map, compare two regions, and see synthetic banners when applicable.
- **Assigned Role:** Member 3 (lead), Member 4 (API integration).
- **Risks:** Basemap tile licensing or projection mismatch (`[-180, 180]` vs Leaflet CRS); slow rendering with dense polygons.

---

## Phase 6 — Integration, production readiness and testing

- **Objectives:** Connect the offline pipeline through SQLite, FastAPI and React; add runtime safety, reproducible verification and release-style checks.
- **Deliverables:** Health/readiness/version probes, environment validation, data verifier, Docker/Compose definitions, CI, smoke tooling and documentation. Docker runtime itself was not verified because the daemon was unavailable.
- **Dependencies:** Phases 3, 4, and 5 completed.
- **Acceptance Criteria:** All planned tests in [TESTING_STRATEGY.md](TESTING_STRATEGY.md) pass on synthetic fixtures and verified dataset slices; zero mission/synthetic mix-ups.
- **Assigned Role:** All 4 Members.
- **Risks:** Late integration delays; merge conflicts across concurrent feature branches.

---

## Phase 7 — Documentation, Demonstration, and Final Submission

- **Objectives:** Finalize documentation with recorded metrics, prepare the academic report/presentation/demo, and leave final merge/tag decisions to the project owner.
- **Deliverables on this branch:** Updated `README.md`, final inventory, report draft, presentation outline, demo script, evaluator quick start, viva questions, release record and manual review checklist. No tag is created here.
- **Dependencies:** Phase 6 integration sign-off.
- **Acceptance Criteria:** Clean repository state (no committed secrets/raw data), accurate final metrics only, required ISRO/ISSDC acknowledgement verified.
- **Assigned Role:** All 4 Members.
- **Risks:** Insufficient time before academic evaluation deadline; outdated docs after late bug fixes.

---

## Phase 8 — Optional Extensions *(Post-MVP Only)*

- **Objectives:** Explore advanced capabilities only if MVP Phases 0–7 are complete and validated.
- **Candidate Deliverables:** Raw CLASS + XSM joint spectral analysis and peak fitting, advanced uncertainty propagation, CesiumJS 3D lunar globe, PostGIS spatial queries, external geological-unit overlays, user accounts, formatted report exports, explainable cluster characterization.
- **Dependencies:** Completed and defended MVP (Phase 7).
- **Acceptance Criteria:** Explicit scope approval so extensions do not destabilize MVP deliverables.
- **Assigned Role:** Optional / Post-Coursework.
- **Risks:** High planetary-spectroscopy validation complexity; infrastructure overhead.
