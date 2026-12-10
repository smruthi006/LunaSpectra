# LunaSpectra final project inventory

Status: verified against the Phase 7 release-candidate branch on 2026-12-09. This inventory separates implemented software from checks that still require a person or an available Docker daemon.

## Implemented and automatically verified

### Frontend pages and interactions

- Home (`/`), Dashboard (`/dashboard`), Observations (`/observations`), Observation Detail (`/observations/:observationId`), Compare (`/compare`), Explorer (`/explorer`), Methodology (`/methodology`) and Data Sources (`/sources`).
- The Explorer has 3D Three.js and 2D Leaflet modes, coordinate search/fly-to, camera presets, graticule, data/coverage/surface modes, fullscreen, history, deep links, PNG visualization export, layer catalogue, comparison and guided tour/presentation mode.
- Coordinate Insights provides Overview, Composition, All Layers and Analysis tabs; it preserves native coordinate sampling, partial coverage, nodata and scientific caveats.
- Reports support Summary/Technical choices, deterministic evidence JSON, PDF generation, checksums, public/local explorer links and optional local visualization evidence.

### Backend API groups

`/api/v1/health`, `/live`, `/ready`, `/version`, `/datasets`, `/dataset/summary`, `/elements`, `/observations`, `/spectra`, `/map/availability`, `/maps` (catalogue, images, legends and native sampling), `/analysis` (runs, clusters, anomalies, PCA/sample evidence) and `/reports/location-data` are implemented. The API is FastAPI with SQLite persistence, Pydantic contracts, safe error envelopes and path/checksum guards.

### Two distinct data sources

1. **Mendeley `CLASS_CHANDRAYAAN2` v1** (`10.17632/6mmd96j5bg.1`, CC BY 4.0): genuine CLASS/XSM spectra, calibration material, line fluxes and selected abundance text for two observation dates. It is non-geolocated and therefore is not presented as a map layer.
2. **ISRO/ISSDC PRADAN Chandrayaan-2 CLASS products:** genuine geolocated GeoTIFF/PDS4-derived products used for the map and coordinate explorer. Raw files are excluded from Git and verified locally.

### Verified PRADAN catalogue (12 products)

| Group | Count | Meaning |
| --- | ---: | --- |
| L2 V1 | 5 | Numeric Band-1 scalar estimates for Al, Fe, Mg, Na and Si in `wt%`; native-grid sampling. |
| L2 V2 | 5 | Al, Fe, Mg, Na and Si RGBA orbital-track display overlays; coverage/colour only, no exact scalar abundance. |
| L1.5 | 2 | Al/Si and Mg/Al numeric line-intensity ratios; dimensionless, not `wt%`. |

The four Al/Fe/Mg/Si V1 maps share a 1000×2000 grid and 2021-04-01—2022-08-31 period. Na uses a shifted native grid and the shorter 2021-04-01—2022-05-31 period; it is sampled independently and never aligned by raw row/column index.

### Tier A exploratory analysis

Tier A uses 441,039 native Al/Fe/Mg/Si pixels. The recorded primary run is `tier-a-34d4bcf53ee2074c4c8f`; RobustScaler, PCA, multi-seed K-Means candidate selection, disjoint spatial-block evaluation, MAD and Isolation Forest ranking are available with run metadata, raster/PNG artifacts, manifests and hashes. The selected candidate is `k=2`, seed 17. Tier B Na alignment/epoch sensitivity, alternative scalers, DBSCAN/LOF and geological validation are deferred.

### Reports and integrity

Location reports contain coordinate conventions, source/product provenance, availability and limitations, optional numeric/ratio/visual evidence, optional analysis evidence, methodology, acknowledgements and a canonical evidence manifest. JSON and PDF files are independently hashed; the PDF is not an official ISRO/NASA report and does not claim per-pixel uncertainty or verified quality flags.

### Production-style delivery

Environment examples, startup validation, live/readiness/version probes, data verification, SQLite runtime-directory handling, backend/frontend Dockerfiles, Compose, Nginx security headers, CI, smoke tooling and a PowerShell task wrapper are present. The scientific data verifier reports 12 present products with no missing required files or invalid records.

## Implemented but awaiting manual visual/runtime review

- Desktop/mobile layout and interaction quality for all pages.
- Actual GPU/WebGL globe, Leaflet resizing, fullscreen, touch and keyboard focus behaviour.
- Report PDF appearance, browser download UX, deep-link reload and accessibility with real assistive technology.
- Manual review of all V1, V2, ratio and nodata states.

## Configured but not executed in this environment

- Docker image builds and live Compose startup: Docker CLI is installed, but the daemon was unavailable.
- Public deployment, external DNS/TLS, secrets management and remote reachability.

## Explicitly deferred or absent

- No raw CLASS+XSM spectral fitting or new abundance calibration.
- No complete global composition, normalization to 100%, mineral/geological classification or resource discovery.
- No per-pixel uncertainty/verified quality rasters, user accounts, PostGIS, Cesium, public hosting or broad GeoJSON point-observation expansion.
- No automatic browser screenshots or live browser automation in this delivery.

## Local runtime verification � 10 December 2026

The project was built and launched successfully using Docker Desktop and
Docker Compose on Windows.

Verified locally:
- Backend and frontend Docker images built successfully.
- Both services started and passed their health checks.
- Backend readiness returned HTTP 200 after data provisioning.
- Production smoke test passed all 11 checks.
- All 12 required PRADAN products were verified.
- Tier A analysis run was registered successfully using existing artifacts.
- 3D Explorer, coordinate selection, Composition, All Layers and Analysis
  panels were manually tested.
- Summary Location Report PDF was generated, downloaded and inspected.
- Explorer refresh preserved the selected location and analysis availability.

The application was stopped using `docker compose down`, preserving
the runtime database and scientific data.

These checks establish local Docker functionality. They do not establish
public deployment, external accessibility, complete mobile accessibility
or validation on another computer.
