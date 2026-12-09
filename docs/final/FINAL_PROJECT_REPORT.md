# LunaSpectra: academic project report draft

> Adaptable Markdown draft for a four-person, two-credit mini project. Institutional formatting, names, IDs, signatures and page limits are intentionally left for the team to supply.

## Title page fields

| Field | To complete |
| --- | --- |
| College / university | `[College name]` |
| Department | `[Department]` |
| Course and semester | `[Course, semester, academic year]` |
| Project title | **LunaSpectra: Intelligent Analysis and Interactive Mapping of Lunar Elemental Composition Using Chandrayaan-2 Data** |
| Faculty guide | `[Guide name and designation]` |
| Students | `[Student 1 name, ID]`; `[Student 2 name, ID]`; `[Student 3 name, ID]`; `[Student 4 name, ID]` |
| Submission date | `[Date]` |

## Abstract

LunaSpectra is a reproducible educational platform for inspecting Chandrayaan-2 CLASS/XSM observations and geolocated PRADAN-derived lunar raster products. A FastAPI/SQLite backend validates provenance, units, grids, nodata and product semantics before serving a React/TypeScript explorer. The application combines a 2D map, 3D lunar globe, coordinate sampling, composition views, guarded ratios, exploratory Tier A clustering/anomaly ranking and evidence-backed location reports. The final catalogue contains five numeric V1 elemental products, five V2 visual-only products and two L1.5 line-intensity ratios. The project deliberately separates genuine non-geolocated Mendeley observations from geolocated PRADAN rasters and labels scientific limitations instead of presenting educational outputs as official planetary conclusions.

## 1. Problem, objectives and scope

Planetary archives contain valuable measurements but are difficult to inspect because of domain-specific formats, metadata, coordinate conventions and disconnected analysis scripts. LunaSpectra objectives are to (i) build a reproducible ingestion and validation path, (ii) preserve provenance and missing-data semantics, (iii) provide accessible 2D/3D exploration, (iv) expose an interpretable exploratory ML workflow and (v) produce a verifiable educational report for a small course team.

The MVP covers the two real data sources, twelve PRADAN layers, backend APIs, the frontend explorer and Tier A analysis. It does not perform new spectral calibration, geological classification, global interpolation or public deployment.

## 2. Related work and data background

The project uses the `CLASS_CHANDRAYAAN2` Mendeley v1 archive (Shyama Narendranath, ISRO, DOI `10.17632/6mmd96j5bg.1`, CC BY 4.0) for authentic spectra, solar context, line fluxes and selected abundance text. It uses ISRO/ISSDC PRADAN Chandrayaan-2 CLASS GeoTIFF/XML products for geolocated map layers. The X-ray fluorescence context, product interpretation and acknowledgements are documented in [DATASET_GUIDE.md](../DATASET_GUIDE.md), [REAL_DATA_INVENTORY.md](../REAL_DATA_INVENTORY.md), [PRADAN_MAP_INVENTORY.md](../PRADAN_MAP_INVENTORY.md) and [REFERENCES.md](../REFERENCES.md).

## 3. System architecture

Offline acquisition and verification feed normalized metadata, SQLite records and ignored scientific artifacts. FastAPI exposes versioned JSON/raster endpoints. The React client uses typed/Zod contracts, TanStack Query and Three.js/Leaflet renderers. Reports request validated evidence from the API and locally render PDF/JSON files; no external report service is used. Production-style boundaries are described in [SYSTEM_ARCHITECTURE.md](../SYSTEM_ARCHITECTURE.md) and [DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md).

## 4. Data acquisition, provenance and preprocessing

Raw Mendeley and PRADAN files are supplied locally and excluded from Git. Inspection records file formats, hashes, product pairs, dimensions, bands, dtype, transforms, temporal windows and nodata. The manifest verifier checks required/optional files, TIFF/XML pairing, raster readability, expected shape/bands/dtype, path containment, optional hashes and Phase 4 artifact hashes.

The five V1 values are numeric derived estimates in `wt%` and are not a complete composition. V2 is RGBA display data and cannot be converted to abundance by reading colour channels. L1.5 values are dimensionless line-intensity ratios. Missing and transparent pixels remain null/unavailable, never zero. Na is sampled on its own shifted grid and shorter epoch.

## 5. Database and API design

SQLite is appropriate for a single-instance course demonstration: it is reproducible, transactional, easy to inspect and requires no separate service. SQLAlchemy models register datasets, observations, spectra, abundances, line fluxes, raster metadata and analysis runs; large raster/ML outputs remain files with checksums. FastAPI groups health/runtime, datasets, observations/spectra, maps, analysis and reports under `/api/v1`. Pydantic schemas reject unsafe coordinates, titles, paths, unknown fields and invalid run IDs.

## 6. Frontend and explorer design

The SPA provides Home, Dashboard, Observations, Observation Detail, Compare, Explorer, Methodology and Data Sources pages. The Explorer keeps visualization and Coordinate Insights together, supports 3D/2D modes, URL state, native sampling, layer groups, camera controls, history, fullscreen, comparison, guided tour and presentation mode. Overview, Composition, All Layers and Analysis tabs put simple explanations first and technical evidence on demand.

## 7. Coordinates, units and layer semantics

Coordinates are planetocentric lunar latitude in `[-90,90]` and east-positive longitude in `[-180,180]`. V1 uses native pixel row/column and affine-grid metadata. Al/Fe/Mg/Si share a common grid; Na does not. Displayed elements do not sum to 100%. L1.5 ratios are dimensionless X-ray line-intensity ratios, not weight percentages. Per-pixel uncertainty and verified quality flags are unavailable in these products.

## 8. Exploratory ML methodology

Tier A selects a K-Means baseline after RobustScaler preprocessing, PCA diagnostics, three fixed seeds and spatially disjoint fit/holdout blocks. Candidate diagnostics include silhouette, Davies–Bouldin, Calinski–Harabasz, stability and size safeguards. MAD and Isolation Forest provide dataset-relative anomaly rankings; withheld boundary pixels are disclosed. The primary recorded run uses 441,039 Al/Fe/Mg/Si pixels, selects `k=2`, and is not predictive validation. Clusters are mathematical groupings, not geological units; anomalies are not discoveries. Na Tier B, DBSCAN, LOF and alternative spatial sensitivity studies are future work.

## 9. Report-generation methodology

The backend independently samples V1, V2 and ratio layers, reuses registered analysis metadata and returns a versioned evidence payload. The frontend renders a summary or technical PDF, canonical evidence JSON, checksum file and optional local image. Hashes cover distinct payload/file scopes to avoid self-reference. Reports state source provenance, missing coverage, grid/epoch differences, limitations and the educational status of the output.

## 10. Implementation and technology stack

Python 3.11+, FastAPI, Pydantic, SQLAlchemy, Rasterio, NumPy/Pandas, scikit-learn, SQLite and Pytest/Ruff/Mypy form the backend. React 18, TypeScript, Vite, TanStack Query, Zod, Leaflet, React Three Fiber/Three.js, Recharts, Vitest and ESLint form the frontend. Dockerfiles, Nginx and Compose provide a production-style packaging path.

## 11. Testing and actual results

The Phase 7 run passed backend Ruff, repository-root Mypy, the complete backend suite (**63 tests** with a workspace-local basetemp), frontend Prettier, ESLint, TypeScript, the complete frontend suite (**161 tests across 21 files**) and the Vite production build. The scientific verifier reported **12 present, 0 required missing, 0 optional missing, 0 invalid, 0 invalid analysis artifacts**. Compose YAML/configuration validation passed. Docker image builds and live Compose startup were not run because the Docker daemon was unavailable. No live browser automation or screenshots were performed.

Recorded Tier A evidence is in [PHASE4_VALIDATION.md](../PHASE4_VALIDATION.md); map/product evidence is in [PHASE3D_VALIDATION.md](../PHASE3D_VALIDATION.md). Existing warnings are non-blocking chart-size/canvas jsdom notices, a Starlette/httpx deprecation notice and a large lazy report-renderer chunk warning.

## 12. Limitations and ethics

The five-element subset is incomplete; no mass-balance normalization is valid. Source products lack per-pixel uncertainty and verified quality rasters. Coverage is sparse and product periods/grids differ. The Mendeley observations cannot be geolocated from their archive metadata. ML outputs are exploratory and dataset-relative. Reports are educational and not official ISRO/NASA products. Raw data licensing and attribution must be rechecked before redistribution or public hosting.

## 13. Four-person contribution matrix (to be completed)

| Student / ID | Primary responsibility | Commits, PRs or files reviewed | Testing/documentation contribution | Final sign-off |
| --- | --- | --- | --- | --- |
| `[Name / ID]` | `[Data acquisition / provenance]` | `[Evidence]` | `[Evidence]` | `[Initial/date]` |
| `[Name / ID]` | `[ML / scientific analysis]` | `[Evidence]` | `[Evidence]` | `[Initial/date]` |
| `[Name / ID]` | `[Frontend / visualization]` | `[Evidence]` | `[Evidence]` | `[Initial/date]` |
| `[Name / ID]` | `[Backend / integration / release]` | `[Evidence]` | `[Evidence]` | `[Initial/date]` |

Git history documents repository changes, but an agent-assisted commit author is not proof that one person alone performed every task. The team must confirm assignments and sign-off.

## 14. Conclusion and future work

LunaSpectra delivers a reproducible, provenance-aware educational workflow from real Chandrayaan-2 data to interactive exploration and evidence-backed reports. The next responsible steps are manual visual review, institutional formatting, team sign-off, optional Docker execution and only then a reviewed merge/tag. Future scientific work may address raw spectral fitting, uncertainty propagation, Na alignment sensitivity, richer geospatial products and validated geological context.

## References and acknowledgements

Use the verified references in [docs/REFERENCES.md](../REFERENCES.md), the Mendeley DOI above, the PRADAN/ISSDC source notes and the NASA SVS/LROC texture attribution shipped with the frontend. Include the required acknowledgement: “We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC).”

## Final details the team must supply

College/template/rubric, guide name, four student names and IDs, academic year, contribution evidence, approval/signature pages, final screenshots if required, and any institutional citation or formatting rules.
