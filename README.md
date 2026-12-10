<div align="center">

# LunaSpectra

<p><strong><em>Explore the Moon through data.</em></strong></p>

**LunaSpectra: Intelligent Analysis and Interactive Mapping of Lunar Elemental Composition Using Chandrayaan-2 Data**

![Status](https://img.shields.io/badge/Status-Release%20Candidate-yellow)
![License](https://img.shields.io/badge/Code%20License-MIT-green)
![Domain](https://img.shields.io/badge/Domain-Planetary%20Data%20Analytics-indigo)

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-199900?logo=leaflet&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![Apache Parquet](https://img.shields.io/badge/Apache%20Parquet-50ABF1)

*Academic Mini-Project (2 Credits, Third-Year Computer Science and Engineering â€” 4-Student Team)*

</div>

> **Final delivery status:** Phases 0–6 are implemented. Local Docker deployment, production smoke testing, dataset verification, analysis registration and core Explorer workflows were successfully validated on 10 December 2026. See [the final inventory](docs/final/FINAL_INVENTORY.md), [release readiness](docs/final/RELEASE_READINESS.md), report draft, presentation, demo and evaluator quick start. Public deployment and institutional submission details remain outstanding.

---

> [!NOTE]
> **Scientific scope:** Tier A analysis covers 441,039 native Al/Fe/Mg/Si pixels. PRADAN contributes five numeric V1 maps, five V2 visual-only maps and two L1.5 ratios. Mendeley observations remain genuine but non-geolocated. V1 values are derived estimates in `wt%`; V2 is colour/coverage; ratios are dimensionless; missing data is not zero; the five elements are not a complete composition.

---

## Table of Contents

1. [Executive Overview](#1-executive-overview)
2. [Problem Statement](#2-problem-statement)
3. [Motivation](#3-motivation)
4. [Proposed Solution](#4-proposed-solution)
5. [Project Objectives](#5-project-objectives)
6. [Scope](#6-scope)
7. [Non-Goals and Scientific Honesty](#7-non-goals-and-scientific-honesty)
8. [Scientific Background: X-Ray Fluorescence, CLASS, and XSM](#8-scientific-background-x-ray-fluorescence-class-and-xsm)
9. [Core Proposed Features](#9-core-proposed-features)
10. [Proposed System Architecture](#10-proposed-system-architecture)
11. [Proposed Data Pipeline](#11-proposed-data-pipeline)
12. [Proposed Machine-Learning Methodology](#12-proposed-machine-learning-methodology)
13. [Application Pages & Reference Images](#13-application-pages--reference-images)
14. [Proposed Technology Stack](#14-proposed-technology-stack)
15. [Repository Structure](#15-repository-structure)
16. [Dataset Strategy & Phase 1 Real Dataset](#16-dataset-strategy--phase-1-real-dataset)
17. [API Overview (`/api/v1`)](#17-api-overview-apiv1)
18. [Getting Started (Backend & Frontend Implemented)](#18-getting-started-backend--frontend-implemented)
19. [Environment Variables Overview](#19-environment-variables-overview)
20. [Team Structure](#20-team-structure)
21. [Branching Workflow](#21-branching-workflow)
22. [Testing Strategy](#22-testing-strategy)
23. [Roadmap](#23-roadmap)
24. [Risks and Limitations](#24-risks-and-limitations)
25. [Sustainable Development Goals (SDG) Alignment](#25-sustainable-development-goals-sdg-alignment)
26. [Data Rights, Licensing, and Acknowledgements](#26-data-rights-and-licensing)
27. [Contributing](#27-contributing)
28. [References](#28-references)
29. [Contact & Academic Metadata](#29-contact--academic-metadata)

---

## Final delivery snapshot

For the current implementation inventory and academic handoff, start with [the final inventory](docs/final/FINAL_INVENTORY.md), [the report draft](docs/final/FINAL_PROJECT_REPORT.md), [the evaluator quick start](docs/final/EVALUATOR_QUICK_START.md) and [release readiness](docs/final/RELEASE_READINESS.md).

The repository contains a real-data two-source workflow: Mendeley `CLASS_CHANDRAYAAN2` v1 supplies non-geolocated CLASS/XSM observations, while ISRO/ISSDC PRADAN supplies the geolocated raster layers. The verified PRADAN catalogue has 12 products: five numeric V1 `wt%` maps (Al, Fe, Mg, Na, Si), five V2 RGBA visual-only maps and two L1.5 line-intensity ratios. Na uses its own native grid and shorter period. Tier A analysis is exploratory and uses 441,039 Al/Fe/Mg/Si pixels.

Current automated evidence includes 63 backend tests and 161 frontend tests, plus Ruff, Mypy, formatting, lint, typecheck, build and data verification checks. Local Docker image builds and live Compose startup were successfully verified on 10 December 2026. The production smoke test passed 11/11 checks, and the Explorer, location analysis and PDF generation were manually verified. No public deployment, PR, merge or release tag is claimed.

Older proposal sections below are retained for design history; current implementation status is maintained in [docs/ROADMAP.md](docs/ROADMAP.md) and the final inventory.

---

## 1. Executive Overview

**LunaSpectra** is a scientific data-analytics and interactive geospatial visualization platform for exploring lunar surface elemental composition associated with **Chandrayaan-2** observations. Developed as a 2-credit, third-year Computer Science and Engineering mini-project by a four-student team, the project focuses on reproducible planetary data engineering, interpretable unsupervised machine learning, quality-aware anomaly detection, and interactive lunar mapping.

Rather than treating planetary science archives as opaque tables or making unsupported geological claims, LunaSpectra emphasizes **provenance, measurement uncertainty, quality flags, footprint geometry, and transparent methodology**. Processed observations are exposed through the **FastAPI** backend and explored through the **React + TypeScript** web interface.

For full project governance and design documents, see [docs/PROJECT_PROPOSAL.md](docs/PROJECT_PROPOSAL.md) and [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md).

---

## 2. Problem Statement

Publicly archived planetary science datasetsâ€”such as those from ISRO's Chandrayaan-2 mission at the Indian Space Science Data Centre (ISSDC)â€”contain rich spatial and compositional measurements, yet exploring them effectively poses practical challenges for students, researchers, and data analysts:

- **Format and accessibility barriers:** Archive bundles often use domain-specific formats (PDS4 XML labels, FITS files, tabular derivatives) with intricate metadata and coordinate conventions.
- **Disconnected analytical workflows:** Scripts for cleaning data, inspecting measurement uncertainties, running clustering/anomaly algorithms, and plotting footprints on a lunar map rarely live in an integrated, reproducible pipeline.
- **Loss of scientific context:** Generic dashboards often strip away observation footprint geometry, solar-excitation context, quality flags, and measurement uncertaintyâ€”risking misinterpretation of noisy or uncalibrated points.

See [docs/PROBLEM_STATEMENT.md](docs/PROBLEM_STATEMENT.md) for the complete problem analysis.

---

## 3. Motivation

- **Educational Bridge:** Applying software engineering, data pipelines, and unsupervised ML to authentic Indian space-science data from Chandrayaan-2 provides rigorous, multidisciplinary training.
- **Reproducible Planetary Analytics:** Establishing strict schemas, unit validation, and synthetic-vs-real data isolation demonstrates responsible scientific software engineering.
- **Accessible Exploration:** An interactive 2D lunar map paired with composition charts and region-comparison tools lowers the barrier to inspecting spatial elemental patterns without misrepresenting observation coverage.

---

## 4. Proposed Solution

LunaSpectra proposes a modular two-tier analytical platform:

1. **Offline Data & ML Pipeline (Python):** Acquires verified Chandrayaan-2 elemental-composition products (Approach A MVP), validates coordinates, units, quality flags, and uncertainties, builds a normalized Parquet feature table and SQLite analytical database, and runs reproducible clustering and anomaly-detection experiments tracked via `model_runs`.
2. **Backend Service (FastAPI):** Serves validated observations, raster maps, dataset summaries, analysis results, region comparisons, and export payloads over versioned REST endpoints.
3. **Frontend Explorer (React + TypeScript):** Provides 3D and 2D lunar views, elemental layer controls, observation inspection panels, side-by-side region comparison, and explicit uncertainty/provenance indicators.

---

## 5. Project Objectives

1. Design a reproducible ingestion and validation workflow for Chandrayaan-2 elemental-composition products (implemented for the verified Mendeley and PRADAN inputs).
2. Preserve full scientific metadata: observation coordinates, footprint geometry, uncertainties, quality flags, product versions, and provenance URIs.
3. Compute scientifically justified elemental ratios (e.g., Mg/Si, Al/Si, Fe/Si) with strict denominator and compatibility checks.
4. Apply baseline unsupervised clustering (K-Means, optional DBSCAN comparison) and quality-aware anomaly detection (Z-score, MAD, Isolation Forest, optional LOF comparison).
5. Build an interactive 2D lunar explorer and region-comparison interface backed by a clean REST API contract.
6. Maintain strict separation between synthetic development fixtures and mission observations.

---

## 6. Scope

**MVP Scope (2-Credit Deliverable):**

- Reproducible data-ingestion and validation pipeline
- Analysis-ready geolocated elemental feature table (Parquet + SQLite)
- Dataset summary statistics and quality metrics
- Composition-based clustering and quality-aware anomaly detection
- Interactive 2D lunar map showing actual observation points or footprints
- Elemental layer selection, cluster overlay, and anomaly overlay
- Observation-detail inspector and two-region comparison tool
- Composition charts, provenance, uncertainty, and quality metadata
- Separate FastAPI backend and React/TypeScript frontend with basic automated tests

**Optional Extensions (Out of MVP Scope â€” Future Work Only):**

- Raw CLASS and XSM joint spectral analysis and spectral peak fitting
- Advanced uncertainty propagation
- 3D lunar globe using CesiumJS
- PostgreSQL/PostGIS spatial queries and external geological-unit overlays
- User accounts, saved analyses, exportable formatted reports, or additional Chandrayaan-2 instruments
- Explainable cluster-characterization tools

---

## 7. Non-Goals and Scientific Honesty

LunaSpectra explicitly commits to the following boundaries:

- **Not a mineral-discovery engine:** LunaSpectra does **not** claim to discover new minerals.
- **Not an image-classification or real-time telemetry system:** It is neither a lunar image-classification project nor a real-time satellite-monitoring system.
- **Clusters are mathematical groupings:** An ML cluster is **not** automatically a geological formation, mineral class, or rock type.
- **Anomalies require cautious review:** An anomaly is **not** automatically a valuable resource or scientific discovery; it may reflect unusual composition, measurement noise, poor signal-to-noise ratio, calibration issues, missing solar context, or a processing error.
- **Peak intensity is not abundance:** X-ray peak intensity is not automatically elemental weight percentage; accurate abundance estimation from raw observations requires calibration, background correction, solar-spectrum information, response matrices, spectral fitting, and physical modelling.
- **Raw spectral processing is an optional extension:** The preferred MVP uses processed or derived geolocated elemental-abundance products once verified from downloaded PDS4 bundles and official documentation.
- **No implied global interpolation:** The map displays measured observation points or footprints and must never imply continuous coverage across unmeasured lunar pixels.
- **Strict synthetic separation:** Synthetic data used during early development must remain visibly and technically tagged (`data_origin = "synthetic"`) and separated from mission data.
- **No invented metrics:** No accuracy percentages, latency figures, dataset sizes, observation counts, or test counts are fabricated prior to verification.

See [docs/ETHICS_AND_LIMITATIONS.md](docs/ETHICS_AND_LIMITATIONS.md) for full details.

---

## 8. Scientific Background: X-Ray Fluorescence, CLASS, and XSM

Lunar surface elemental remote sensing on Chandrayaan-2 relies on **X-ray Fluorescence (XRF)** measured jointly by two orbiter payloads:

1. **Solar Emission:** The Sun emits X-rays (particularly during solar flares and active coronal states) across the soft X-ray band.
2. **Surface Excitation:** Incoming solar X-rays strike the lunar regolith and excite inner-shell electrons of surface atoms.
3. **Characteristic Fluorescence:** As excited atoms relax, elements emit characteristic secondary fluorescent X-rays at element-specific energies (for example, lines associated with Mg, Al, Si, Ca, Ti, and Fe).
4. **CLASS Measurement:** The **Chandrayaan-2 Large Area Soft X-ray Spectrometer (CLASS)**â€”an array of Swept Charge Devices with gold-coated copper collimatorsâ€”records the resulting lunar X-ray spectra over defined orbital footprints.
5. **XSM Measurement:** The **Solar X-ray Monitor (XSM)** simultaneously measures the incoming solar X-ray spectrum (1â€“15 keV) at high cadence, providing the incident excitation reference required for quantitative spectral interpretation.
6. **Scientific Processing:** Combining calibrated CLASS spectra, XSM solar spectra, instrument response matrices, and geometric/viewing corrections enables scientists to investigate surface elemental abundances.

See [docs/DATASET_GUIDE.md](docs/DATASET_GUIDE.md) for how LunaSpectra maps these concepts into Approach A (MVP) vs. Approach B (Optional Extension).

---

## 9. Core Proposed Features

- **Geolocated Lunar Explorer:** Interactive 2D lunar basemap displaying measured observation coordinates or footprint polygons with layer toggles.
- **Elemental & Ratio Views:** Inspect Mg, Al, Si, Ca, and Fe abundances (subject to verification in selected products) plus guarded ratios (`Mg/Si`, `Al/Si`, `Fe/Si`).
- **ML Cluster & Anomaly Overlays:** Filter and inspect K-Means/DBSCAN cluster assignments and Isolation Forest / statistical anomaly scores alongside quality indicators.
- **Observation Inspector:** Detailed provenance card showing `source_product_id`, acquisition window, footprint geometry, per-element uncertainties, and quality flags.
- **Two-Region Comparison:** Side-by-side compositional bar charts, ratio comparisons, numerical difference tables, and automatic quality/uncertainty warnings.
- **Methodology & Provenance Views:** Transparent documentation of preprocessing, feature scaling, model-run parameters, and dataset licensing right inside the application.

---

## 10. System Architecture (historical proposal plus current implementation)

> Current status: **Implemented**. The diagram retains the original offline-first separation; see [the deployment architecture](docs/DEPLOYMENT_GUIDE.md) for container/runtime boundaries.

```mermaid
flowchart LR
    subgraph Sources["External Sources (Offline Acquisition)"]
        ISSDC["ISSDC / PRADAN\nChandrayaan-2 Products"]
        LROC["USGS / LROC\nLunar Basemap Tiles"]
    end

    subgraph Pipeline["Offline Python Data & ML Pipeline"]
        Ingest["Ingestion & PDS4/FITS\nMetadata Parser"]
        Validate["Validation, Unit Check\n& Quality Filtering"]
        Parquet[("Processed Parquet\nFeature Table")]
        ML["Clustering & Anomaly\nDetection (scikit-learn)"]
        SQLite[("SQLite Database\nlunaspectra.db")]
        Artifacts[("Model Artifacts\n& Run Metadata")]
    end

    subgraph Backend["Backend Service"]
        API["FastAPI REST API\n/api/v1/*"]
    end

    subgraph Frontend["Frontend Web App"]
        UI["React + TypeScript + Vite\nLeaflet Map & Charts"]
    end

    ISSDC --> Ingest
    Ingest --> Validate
    Validate --> Parquet
    Parquet --> ML
    Validate --> SQLite
    ML --> SQLite
    ML --> Artifacts
    SQLite --> API
    API --> UI
    LROC --> UI
```

See [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) for component boundaries, sequence diagrams, and request lifecycles.

---

## 11. Data Pipeline (implemented workflow; historical heading retained)

> Status: **Implemented for the verified Mendeley/PRADAN workflow.** The diagram is a compact conceptual view; exact commands and product semantics are in [docs/DATA_PIPELINE.md](docs/DATA_PIPELINE.md) and [docs/final/FINAL_INVENTORY.md](docs/final/FINAL_INVENTORY.md).

```mermaid
flowchart TD
    A["1. Download Verified Products\ninto data/raw/ (Immutable)"] --> B["2. Parse Metadata & Coordinates\n(PDS4 / FITS / Derived Tables)"]
    B --> C["3. Validate Ranges, Units,\nDuplicates & Null Semantics"]
    C --> D["4. Preserve Uncertainties,\nQuality Flags & Provenance"]
    D --> E["5. Save Interim Table\nin data/interim/"]
    E --> F["6. Build Guarded Features &\nRatios in data/processed/"]
    F --> G["7. Load Normalized Tables\ninto SQLite"]
    G --> H["8. Run Versioned ML Pipeline\n& Record model_runs"]
```

Detailed rules are specified in [docs/DATA_PIPELINE.md](docs/DATA_PIPELINE.md) and [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md).

---

## 12. Machine-Learning Methodology (Tier A implemented; historical heading retained)

- **Preprocessing:** Duplicate check, coordinate-range validation, missing-value analysis, unit verification, quality-flag filtering, uncertainty preservation, explicit feature selection, and `StandardScaler` / `RobustScaler`.
- **Clustering:** **K-Means** as the interpretable baseline, **DBSCAN** as an optional density-based comparison, **PCA** for 2D projection, evaluated via Silhouette score, Daviesâ€“Bouldin index, and cross-seed/preprocessing stability.
- **Anomaly Detection:** **Z-score** and **Median Absolute Deviation (MAD)** as statistical baselines; **Isolation Forest** as the primary multivariate method; **Local Outlier Factor (LOF)** as an optional comparison; tested with controlled synthetic anomaly injections and interpreted only after quality-flag screening.
- **Guarded Ratios:** `Mg/Si`, `Al/Si`, and `Fe/Si` calculated strictly when denominators are positive, non-null, and scientifically compatible.

See [docs/ML_METHODOLOGY.md](docs/ML_METHODOLOGY.md).

---

## 13. Application Pages & Reference Images

| Page | Status | Primary Purpose |
| --- | --- | --- |
| **Home / Landing (`/`)** | **Implemented (Phase 2)** | Project introduction, real dataset scope summary, XRF workflow overview, and navigation into the explorer |
| **Dashboard (`/dashboard`)** | **Implemented (Phase 2)** | Live summary counts (`2` observations, `8` spectra, `26` line fluxes, `4` abundances), element coverage charts, coordinate status, and missing-field disclosure |
| **Observations (`/observations`)** | **Implemented (Phase 2)** | Filterable/sortable observation registry linked directly to `/api/v1/observations` |
| **Observation Detail (`/observations/:id`)** | **Implemented (Phase 2)** | Acquisition metadata, XSM solar context, native-axis spectrum explorer, asymmetric abundance uncertainty chart, line-flux table, and SHA-256 provenance |
| **Compare (`/compare`)** | **Implemented (Phase 2)** | Side-by-side comparison with strict missing-abundance, multi-row source, and incompatible-unit guards |
| **Lunar Explorer (`/explorer`)** | **Implemented (Phases 3Bâ€“3D)** | NASA LROC textured 3D globe and 2D Leaflet (`CRS.Simple`) with 12 products: five numeric V1 wt% maps, five visual V2 overlays and two ratios. Native-grid sampling, five-element profiles, numeric legends, coordinate search, graticule, fullscreen, history, URL state, PNG/CSV/JSON export and guarded dual-globe comparison. |
| **Methodology (`/methodology`)** | **Implemented (Phase 2 & 3B)** | Mendeley spectral pipeline, PRADAN GeoTIFF/PDS4 ingestion rules, nodata transparency, and deferred ML disclosures |
| **Data Sources (`/sources`)** | **Implemented (Phase 2 & 3B)** | Required ISRO/ISSDC attribution, CC BY 4.0 vs. MIT license separation, and Mendeley vs. ISSDC/PRADAN archive provenance |

### Real Application Screenshots

> [!NOTE]
> The image assets below are retained as reference material for the documented application views. This repository does not claim live browser verification from those assets.

| View | Reference Image |
| --- | --- |
| **Dataset Dashboard (Mendeley + PRADAN Summary)** | ![LunaSpectra Dataset Dashboard](assets/images/dashboard.png) |
| **Lunar Explorer â€” Aluminium (Al v2) PRADAN Overlay** | ![Lunar Explorer Al Layer](assets/images/lunar_explorer_al.png) |
| **Lunar Explorer â€” Iron (Fe v2) PRADAN Overlay** | ![Lunar Explorer Fe Layer](assets/images/lunar_explorer_fe.png) |
| **Lunar Explorer â€” Al/Si Ratio & Coordinate Sample `(10Â°N, 20Â°E)`** | ![Lunar Explorer Al/Si Ratio and Sample](assets/images/lunar_explorer_ratio_sample.png) |
| **Observation Detail (`CLASS_20191118` â€” XSM & withheld abundance notice)** | ![Observation Detail 2019-11-18](assets/images/observation_detail_20191118.png) |
| **Observation Detail (`CLASS_20200529` â€” Verified abundances & 21 line fluxes)** | ![Observation Detail 2020-05-29](assets/images/observation_detail_20200529.png) |
| **Side-by-Side Comparison (`CLASS_20191118` vs. `CLASS_20200529`)** | ![Side-by-Side Observation Comparison](assets/images/comparison.png) |

See [docs/FRONTEND_SPECIFICATION.md](docs/FRONTEND_SPECIFICATION.md) for component design, Zod runtime schemas, and state handling.

---

## 14. Proposed Technology Stack

| Layer | Selected / Proposed Technologies |
| --- | --- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, Three.js (`@react-three/fiber`, `@react-three/drei`), React Leaflet & Leaflet, Recharts, TanStack Query, Zod |
| **Frontend Quality** | Vitest, React Testing Library, ESLint, Prettier |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic, SQLAlchemy, Alembic |
| **Data & ML** | Pandas, NumPy, SciPy, Scikit-learn, Astropy (FITS if required), PyArrow (Parquet), Shapely (footprint geometry if required) |
| **Backend Quality** | Pytest, Ruff, Mypy |
| **Storage** | Immutable local `data/raw/`, Apache Parquet (processed feature tables), SQLite (initial app DB), JSON/GeoJSON, local `models/` (PostgreSQL/PostGIS optional future scaling only) |
| **Workflow & CI** | Git, GitHub, Conventional Commits, GitHub Issues & Projects, Pull Requests, GitHub Actions CI, Docker/Compose validation, Pre-commit hooks |

---

## 15. Repository Structure

```text
lunaspectra/
â”œâ”€â”€ frontend/                   # Implemented React + TypeScript + Vite real-data explorer
â”‚   â”œâ”€â”€ src/                    # API Zod schemas, TanStack Query hooks, pages, UI & charts
â”‚   â””â”€â”€ package.json
â”œâ”€â”€ backend/                    # Implemented FastAPI service, SQLite DB loader, pipeline scripts & pytest suite
â”œâ”€â”€ data/
â”‚   â”œâ”€â”€ raw/                    # Ignored: immutable downloaded Chandrayaan-2 products
â”‚   â”œâ”€â”€ interim/                # Ignored: intermediate cleaned artifacts & API samples
â”‚   â”œâ”€â”€ processed/              # Ignored: Parquet analytical tables
â”‚   â””â”€â”€ sample/                 # Small schema/sample fixtures, where present
â”œâ”€â”€ notebooks/                  # Optional exploratory notebooks (not required by MVP)
â”œâ”€â”€ models/                     # Ignored: serialized model binaries
â”œâ”€â”€ scripts/                    # Production smoke test and PowerShell task wrapper
â”œâ”€â”€ tests/                      # Phase 1 backend & Phase 2 frontend suites live under backend/tests & frontend/src/test
â”œâ”€â”€ docs/                       # Architecture, dataset, ML, API, and governance docs
â”œâ”€â”€ assets/
â”‚   â”œâ”€â”€ images/                 # Reference application images
â”‚   â””â”€â”€ diagrams/               # Exported diagrams if needed
â”œâ”€â”€ .github/
â”‚   â”œâ”€â”€ ISSUE_TEMPLATE/         # Structured issue forms
â”‚   â””â”€â”€ pull_request_template.md
â”œâ”€â”€ .env.example                # Safe environment variable template
â”œâ”€â”€ .gitattributes              # Line-ending and binary rules
â”œâ”€â”€ .gitignore                  # Protects secrets, raw data, binaries, build outputs
â”œâ”€â”€ CODE_OF_CONDUCT.md
â”œâ”€â”€ CONTRIBUTING.md
â”œâ”€â”€ LICENSE                     # MIT License for student-authored code
â”œâ”€â”€ SECURITY.md
â””â”€â”€ README.md
```

---

## 16. Dataset Strategy & Phase 1 Real Dataset

LunaSpectra separates dataset acquisition into two clearly bounded tiers:

- **Phase 1 Active Dataset (`CLASS_CHANDRAYAAN2`, DOI: `10.17632/6mmd96j5bg.1`):** Genuine Chandrayaan-2 CLASS lunar X-ray data (Shyama Narendranath, ISRO, CC BY 4.0) covering **two observation dates** (`2019-11-18` and `2020-05-29`). It includes CLASS source and background spectra (`1024`-channel FITS & ASCII), onboard Fe-55 calibration spectra, **XSM solar X-ray data** (`CH2_XSM_20191118_90853504_90853624.pha` + Chianti solar model), XSPEC modelled line fluxes (`O, Na, Mg, Al, Si` for `2019-11-18`; `O, Mg, Al, Si, Ca-Ka, Ca-Kb, Fe` for `2020-05-29`), and X2ABUNDANCE weight-percent abundances (`Mg, Al, Si, Ca` with asymmetric upper/lower uncertainties for `2020-05-29`; `181120/R2_abundance.txt` element alignment is withheld due to a 5-label vs. 4-value mismatch). **Geospatial coordinates and footprints are absent**, so lunar mapping is marked unavailable (`available: false`) and complete lunar coverage is not claimed. The active backend serves **genuine mission data** (`data_origin = "mission"`), not synthetic data.
- **Approach A (implemented):** Verified geolocated elemental products from ISSDC/PRADAN drive the 12-layer explorer catalogue and native coordinate sampling.
- **Approach B (Optional Future Extension):** Full raw CLASS + XSM joint spectral fitting and physical abundance inversion.

See [docs/REAL_DATA_INVENTORY.md](docs/REAL_DATA_INVENTORY.md), [docs/PRADAN_MAP_INVENTORY.md](docs/PRADAN_MAP_INVENTORY.md), [docs/PRADAN_FIELD_MAPPING.md](docs/PRADAN_FIELD_MAPPING.md), [docs/PRADAN_MAP_PROCESSING.md](docs/PRADAN_MAP_PROCESSING.md), and [docs/DATASET_GUIDE.md](docs/DATASET_GUIDE.md).

---

## 17. API Overview (`/api/v1`)

Phase 1 Mendeley observation endpoints, Phase 3Bâ€“3D PRADAN raster map endpoints, Phase 4 analysis endpoints, Phase 5 report evidence and Phase 6 runtime probes are **Implemented**. Tabular point-observation GeoJSON and broad export endpoints remain outside the current contract (see [docs/API_SPECIFICATION.md](docs/API_SPECIFICATION.md)):

| Method | Route | Status | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | **Implemented (Phase 1)** | Service, DB readiness, active dataset & counts |
| `GET` | `/api/v1/live` | **Implemented (Phase 6)** | Fast process liveness probe |
| `GET` | `/api/v1/ready` | **Implemented (Phase 6)** | Database, directory, catalogue and core-data readiness |
| `GET` | `/api/v1/version` | **Implemented (Phase 6)** | Safe build/schema/catalogue metadata |
| `GET` | `/api/v1/datasets` | **Implemented (Phase 1)** | List registered real datasets and provenance |
| `GET` | `/api/v1/datasets/{dataset_id}` | **Implemented (Phase 1)** | Retrieve dataset metadata & content types |
| `GET` | `/api/v1/dataset/summary` | **Implemented (Phase 1)** | Measurable counts, elements, dates, missing-field summary |
| `GET` | `/api/v1/elements` | **Implemented (Phase 1)** | Available elements, units, and uncertainty availability |
| `GET` | `/api/v1/observations` | **Implemented (Phase 1)** | Paginated, filterable & sortable observations |
| `GET` | `/api/v1/observations/{observation_id}` | **Implemented (Phase 1)** | Metadata, provenance, spectra, fluxes, abundances, missing fields |
| `GET` | `/api/v1/observations/{observation_id}/spectra` | **Implemented (Phase 1)** | Source/background/XSM arrays with optional downsampling |
| `GET` | `/api/v1/observations/{observation_id}/abundances` | **Implemented (Phase 1)** | Elemental abundances (`wt%`) and asymmetric uncertainties |
| `GET` | `/api/v1/observations/{observation_id}/line-fluxes` | **Implemented (Phase 1)** | Modelled X-ray line fluxes (`photons/cm2/s`) |
| `GET` | `/api/v1/map/availability` | **Implemented (Phase 1 & 3B)** | Reports validated PRADAN raster availability & non-geolocated Mendeley observation points |
| `GET` | `/api/v1/maps` | **Implemented (Phase 3B)** | List active validated PRADAN raster layers |
| `GET` | `/api/v1/maps/summary` | **Implemented (Phase 3B)** | Active elements, ratios, coverage %, warnings, & ML readiness |
| `GET` | `/api/v1/maps/{map_id}` | **Implemented (Phase 3B)** | Complete raster metadata, checksums & artifacts |
| `GET` | `/api/v1/maps/{map_id}/image` | **Implemented (Phase 3B)** | Serve deterministic transparent PNG overlay/preview with `ETag` |
| `GET` | `/api/v1/maps/{map_id}/legend` | **Implemented (Phase 3B)** | Unit, colormap, display/valid bounds, ticks, & nodata label |
| `GET` | `/api/v1/maps/{map_id}/sample` | **Implemented (Phase 3B)** | Windowed pixel sampling at lunar `(latitude, longitude)` |
| `GET` | `/api/v1/maps/sample-all` | **Implemented (Phase 3B)** | Sample all active layers cleanly on their native grids |
| `GET` | `/api/v1/maps/sample-elements` | **Implemented (Phase 3D)** | Independently sample Al/Fe/Mg/Na/Si V1 wt%, with native grids, dates, missing-element and scientific warnings |
| `GET` | `/api/v1/map/observations` | Deferred | GeoJSON point observations are not exposed because the Mendeley source is non-geolocated. |
| `GET` | `/api/v1/analysis/summary` | **Implemented (Phase 4)** | Tier, run count, selected methods and deferred Tier B status |
| `GET` | `/api/v1/analysis/runs` | **Implemented (Phase 4)** | Registered run metadata |
| `GET` | `/api/v1/analysis/runs/{run_id}` | **Implemented (Phase 4)** | Configuration, metrics, PCA, limitations and artifact metadata |
| `GET` | `/api/v1/analysis/runs/{run_id}/clusters` | **Implemented (Phase 4)** | Cluster summary and safeguards |
| `GET` | `/api/v1/analysis/runs/{run_id}/anomalies` | **Implemented (Phase 4)** | Bounded dataset-relative anomaly rankings |
| `GET` | `/api/v1/analysis/runs/{run_id}/sample` | **Implemented (Phase 4)** | Coordinate analysis evidence |
| `POST` | `/api/v1/reports/location-data` | **Implemented (Phase 5)** | Validated location-report evidence payload |
| `POST` | `/api/v1/regions/compare` | Deferred | Broad region/GeoJSON comparison is outside the current contract. |
| `POST` | `/api/v1/exports` | Deferred | Broad server-side export requests are outside the current contract. |

---

## 18. Getting Started (Backend, PRADAN Maps & Frontend Implemented)

Raw Chandrayaan-2 data is excluded from Git. To reproduce the Phase 1 (Mendeley) + Phase 3B (PRADAN) setup locally in Windows PowerShell:

1. **Acquire PRADAN Data Legitimately (Not Included in Repo):**
   Sign in to the official ISRO Science Data Archive ([PRADAN](https://pradan.issdc.gov.in/pradan/)), download the CLASS derived GeoTIFF + PDS4 XML pairs (`ch2_cla_l2_map_{al,fe,mg,na,si}_v2` and `ch2_cla_l1-5_map_{al-si,mg-al}_combined_v1`) into git-ignored `data\raw\pradan_class\derived_maps\`, and optionally place `CLASS_USER_MANUAL_v1.1.pdf` under `data\raw\pradan_class_docs\`.

```powershell
# 1. Clone and enter the repository
git clone https://github.com/smruthi006/LunaSpectra.git
cd LunaSpectra

# 2. Optional: create .env from .env.example (or frontend\.env from frontend\.env.example)
Copy-Item .env.example .env
Copy-Item frontend\.env.example frontend\.env

# 3. Backend Setup, Mendeley Ingestion & PRADAN Raster Pipeline (Terminal 1)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend\requirements-dev.txt

python backend\scripts\acquire_class_data.py
python backend\scripts\inspect_class_data.py
python backend\scripts\process_class_data.py
python backend\scripts\seed_database.py

python backend\scripts\inspect_pradan_maps.py
python backend\scripts\process_pradan_maps.py
python backend\scripts\seed_pradan_maps.py

uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload

# 4. Frontend Setup & Live Dev Server (Terminal 2)
cd frontend
npm install
npm run dev
# Opens on http://localhost:5173 (matches backend default FRONTEND_URL CORS origin)

# 5. Quality Checks
# Backend (from root): ruff check backend ; mypy --config-file backend\pyproject.toml backend\app ; pytest backend\tests -v
# Frontend (from frontend/): npm run lint ; npm run typecheck ; npm run test -- --run ; npm run build
```

See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md), [backend/README.md](backend/README.md), and [frontend/README.md](frontend/README.md) for full details. Phase 6 adds platform-neutral Docker/Compose definitions, data verification, health probes, smoke checks and CI; no public deployment is claimed.

---

## 19. Environment Variables Overview

Safe defaults are templated in [.env.example](.env.example). Never commit `.env` or add real credentials.

| Variable | Example Value | Purpose |
| --- | --- | --- |
| `APP_ENV` | `development` | Runtime environment identifier (`production` enables strict validation) |
| `APP_NAME` | `LunaSpectra` | Application display name |
| `APP_VERSION` | `0.1.0` | Safe application/build version |
| `DEBUG` | `false` | Development diagnostics; rejected in production |
| `API_VERSION` | `v1` | REST API version prefix |
| `API_HOST` / `API_PORT` | `127.0.0.1` / `8000` | FastAPI bind address |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated explicit browser origins |
| `TRUSTED_HOSTS` | `localhost,127.0.0.1` | Comma-separated allowed hosts |
| `DATABASE_URL` | `sqlite:///./data/runtime/lunaspectra.db` | SQLAlchemy connection string |
| `SCIENTIFIC_DATA_ROOT` | `./data` | Stable mounted scientific-data root |
| `DATA_RAW_DIR` | `./data/raw` | Immutable raw mission archive directory |
| `DATA_INTERIM_DIR` | `./data/interim` | Intermediate cleaned datasets |
| `DATA_PROCESSED_DIR` | `./data/processed` | Processed Parquet feature tables |
| `ANALYSIS_ARTIFACT_ROOT` | `./data/processed/pradan_class/ml` | Registered Phase 4 artifacts |
| `REPORT_TEMP_DIR` | `./tmp/reports` | Temporary report-generation workspace |
| `PUBLIC_APP_URL` | blank | Public report/QR origin; required by selected production settings |
| `DOCS_ENABLED` | `true` | Enable FastAPI docs; review before public exposure |
| `LOG_LEVEL` | `INFO` | Application logging level |
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | Frontend API base URL |

---

## 20. Team Structure

| Role | Primary Ownership | Member Placeholder |
| --- | --- | --- |
| **Member 1** | Data acquisition, PDS4/FITS parsing, and preprocessing | `[Member 1 Name Placeholder]` (`[Student ID]`) |
| **Member 2** | Machine learning, evaluation, and scientific analysis | `[Member 2 Name Placeholder]` (`[Student ID]`) |
| **Member 3** | Frontend, interactive lunar mapping, and visualization | `[Member 3 Name Placeholder]` (`[Student ID]`) |
| **Member 4** | Backend, database design, integration, and repo maintenance | `[Member 4 Name Placeholder]` (`[Student ID]`) |

---

## 21. Branching Workflow

```mermaid
gitGraph
    commit id: "chore(repo): foundation docs"
    branch develop
    checkout develop
    branch feature/data-pipeline
    checkout feature/data-pipeline
    commit id: "feat(data): parse product metadata"
    checkout develop
    merge feature/data-pipeline
    branch feature/42-observation-endpoint
    checkout feature/42-observation-endpoint
    commit id: "feat(api): add observation detail endpoint"
    checkout develop
    merge feature/42-observation-endpoint
    checkout main
    merge develop tag: "v0.1.0"
```

- Protect `main` and `develop`; merge via pull requests with at least one teammate review.
- Follow Conventional Commits (see [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/TEAM_WORKFLOW.md](docs/TEAM_WORKFLOW.md)).

---

## 22. Testing Strategy

Automated suites verify Mendeley pipelines, React views and PRADAN numeric/visual integration through Phase 3D. Phase 4 Tier A exploratory analysis and Phase 6 runtime checks are implemented. The current results are **63 backend tests and 161 frontend tests across 21 frontend suites**, with all required lint, type, build and format gates passing. See [deployment guide](docs/DEPLOYMENT_GUIDE.md) and [validation evidence](docs/PHASE4_VALIDATION.md).

- **Backend & Pipeline Tests (`backend/tests/`):** FITS/ASCII parsing, GeoTIFF/XML validation, exact sampling, Na transforms, full-precision grid identity, missing products, boundary/nodata handling, deterministic processing, SQLite idempotence, route ordering and path traversal guards (`pytest`, `ruff`, `mypy`).
- **Frontend UI & Contract Tests (`frontend/src/test/`):** Vitest, React Testing Library and Zod cover routing, schemas, unavailable values, spectra, 2D/3D controls, native-coordinate profiles, legends, exports, interpretation, history, URL state and V1/V2 comparison in both directions.
- **ML Baselines Tests:** Deterministic clustering/anomaly runs across fixed seeds are covered by the Phase 4 validation suite.

See [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md).

---

## 23. Roadmap

- [x] **Phase 0 â€” Feasibility and documentation** *(Completed)*
- [x] **Phase 1 â€” Real CLASS data ingestion, database foundation, and FastAPI backend** *(Implemented & merged into `develop`)*
- [x] **Phase 2 â€” React + TypeScript real-data frontend explorer** *(Implemented & merged into `develop`)*
- [x] **Phase 3B â€” Genuine PRADAN CLASS derived GeoTIFF ingestion, map APIs & Leaflet `CRS.Simple` Lunar Explorer** *(Merged into `develop`)*
- [x] **Phase 3C â€” Interactive 3D Lunar Globe Explorer (`feature/3d-lunar-globe`)** *(Core globe, search/fly-to, presets, graticule, visualization modes, fullscreen, history, URL state, PNG export, quality badges & dual comparison implemented; automated validation complete; submitted for review against develop)*
- [ ] **Phase 2B / Phase 3 â€” Geolocated PDS4 tabular observation expansion (`/api/v1/map/observations`)** *(Deferred; current map uses verified PRADAN rasters)*
- [x] **Phase 3D â€” Numeric PRADAN V1 abundance maps** *(12 products; independent native-grid sampling, five-element profiles, numeric legends, and exports; see [verification](docs/PHASE3D_VALIDATION.md))*
- [x] **Phase 4 â€” Tier A exploratory clustering and anomaly ranking** *(Automated verification complete; Na Tier B and manual visual UI review deferred. See [report](docs/PHASE4_VALIDATION.md).)*
- [x] **Phase 5 â€” Product polish, Coordinate Insights and location reports** *(Implemented; manual visual review remains)*
- [x] **Phase 6 â€” Production readiness, deployment architecture & integration hardening** *(Container definitions, Compose, health/readiness/version probes, data verification, smoke tooling and CI implemented; public deployment intentionally deferred.)*
- [x] **Phase 7 â€” Documentation, demonstration, and final submission materials** *(Prepared on `feature/final-academic-delivery`; team sign-off and manual review remain)*
- [ ] **Phase 8 â€” Optional extensions** *(Post-MVP only)*

See [docs/ROADMAP.md](docs/ROADMAP.md) for deliverables, dependencies, acceptance criteria, and owners.

---

## 24. Risks and Limitations

Key technical and scientific risksâ€”including absence of a directly usable abundance table, sparse spatial coverage, missing uncertainties, projection mismatches, accidental mixing of synthetic/mission data, and scope creep beyond 2 creditsâ€”are tracked with likelihood, impact, and mitigations in [docs/RISK_REGISTER.md](docs/RISK_REGISTER.md).

---

## 25. Sustainable Development Goals (SDG) Alignment

| SDG Alignment | Goal | Relevance to LunaSpectra |
| --- | --- | --- |
| **Primary** | **SDG 9 â€” Industry, Innovation and Infrastructure** | Builds open, reproducible geospatial analytics infrastructure and scientific software tooling for planetary datasets. |
| **Secondary** | **SDG 4 â€” Quality Education** | Provides an accessible, scientifically honest learning platform for exploring planetary XRF data and spatial data science. |
| **Supporting** | **SDG 17 â€” Partnerships for the Goals** | Encourages transparent attribution and responsible reuse of open national space-science archives (ISRO/ISSDC, NASA/USGS). |

---

## 26. Data Rights, Licensing, and Acknowledgements

Rights across software, mission data, basemaps, and dependencies are strictly separated:

1. **Student-Authored Source Code:** Licensed under the [MIT License](LICENSE).
2. **Chandrayaan-2 / ISRO Data:** Governed by ISRO / ISSDC data policy. **The MIT License does not relicense ISRO data.** Raw Chandrayaan-2 products are excluded from this repository.
3. **Lunar Basemap & Surface Imagery:** Governed by provider terms â€” Phase 3C uses NASA SVS CGI Moon Kit `lroc_color_2k.jpg` (LROC WAC mosaic) for educational spherical visual context without implying NASA or LRO endorsement.
4. **Third-Party Libraries:** Governed by their respective open-source licenses.

> **Required Mission Data Acknowledgement:**
> "We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC)."
>
> **Phase 1 Mendeley Dataset Attribution (CC BY 4.0):**
> "Shyama Narendranath (Indian Space Research Organisation), *CLASS_CHANDRAYAAN2*, Version 1 (2020), Mendeley Data, DOI: `10.17632/6mmd96j5bg.1`, licensed under CC BY 4.0 (<http://creativecommons.org/licenses/by/4.0>). Source measurements and derived tables remain distinct from student-authored software."

> [!IMPORTANT]
> **TODO (Pre-Publication / Pre-Redistribution):** The team must re-check the latest official ISRO / ISSDC / PRADAN data-use, citation, and redistribution policiesâ€”as well as chosen lunar basemap WMTS/tile termsâ€”before any public release, academic publication, or live deployment.

---

## 27. Contributing

Contributions from team members and reviewers must follow [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [docs/TEAM_WORKFLOW.md](docs/TEAM_WORKFLOW.md).

---

## 28. References

1. Indian Space Research Organisation (ISRO) â€” Chandrayaan-2 Mission & Payloads: <https://www.isro.gov.in>
2. Indian Space Science Data Centre (ISSDC) & PRADAN Archive: <https://www.issdc.gov.in> | <https://pradan.issdc.gov.in/pradan>
3. V. Radhakrishna et al., *"Chandrayaan-2 Large Area Soft X-ray Spectrometer"*, *Current Science*, Vol. 118, No. 2, pp. 219â€“225 (2020), DOI: `10.18520/cs/v118/i2/219-225`.
4. M. Shanmugam, S. V. Vadawale, et al., *"Solar X-ray Monitor onboard Chandrayaan-2 Orbiter"*, *Current Science*, Vol. 118, No. 1, pp. 45â€“51 (2020).
5. USGS Astrogeology Science Center / NASA / LROC Team (Arizona State University) â€” LROC Wide Angle Camera (WAC) Lunar Global Mosaic & planetary mapping services.

See [docs/REFERENCES.md](docs/REFERENCES.md) for full details and verification notes.

---

## 29. Contact & Academic Metadata

| Field | Value |
| --- | --- |
| **Institution** | `[College Name Placeholder]` |
| **Department** | `[Department of Computer Science and Engineering Placeholder]` |
| **Academic Year / Term** | `[Academic Year Placeholder]` (Third-Year CSE, 2-Credit Mini-Project) |
| **Faculty Guide** | `[Faculty Guide Name Placeholder]` |
| **Project Email** | `[Contact Email Placeholder]` |
| **Repository** | <https://github.com/smruthi006/LunaSpectra> |
| **Maintainer Handle** | `[GitHub Organization / User Placeholder]` |

Phase 4 reproduction: `.venv\Scripts\python.exe backend/scripts/run_elemental_analysis.py`. All ML products stay ignored under `data/processed/pradan_class/ml/`. The implemented analysis endpoints use `/api/v1/analysis/*`; legacy `/clusters`, `/anomalies` and `/model-runs` proposals in the historical endpoint table are not separate implemented routes.
