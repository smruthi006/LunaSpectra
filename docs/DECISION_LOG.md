# Decision Log and Unresolved Placeholders

## Phase 5 PDF layout correction (2026-12-07)

The user supplied an eight-page PDF and explicitly requested Poppler page-image review, while continuing to prohibit live browser testing. All eight original pages were rendered at 150 DPI and inspected before edits. The correction keeps the report architecture, API/schema, scientific templates/data and hashing algorithm unchanged. It adds a separate corrective commit after `b783e204`.

Use one cover title and a dimensioned horizontal logo block with independent wordmark/tagline baselines. The cover omits the internal header; every internal/continuation page has a fixed brand header, and every page retains a fixed identity/hash/page footer. Explicit coordinate-card line heights handle image-absent mode. Structured software/preprocessing and warning tables replace raw dictionaries/codes; ratio warnings are deduplicated and hashes are shortened in main provenance, grouped in full appendix tables with repeating headers. Summary removes duplicate cluster/anomaly paragraphs already present on its ML page while preserving their exact scientific wording there.

ASCII normalization alone did not eliminate the supplied PDF's Poppler font fallbacks. Bundle official Noto Sans weights 400/500/600/700 and Noto Sans Mono under SIL OFL, with verified upstream hashes/licence. Split explicit multiline cells into separate native text lines: React PDF otherwise created an empty base-Helvetica run for newline markers. The final PDFs contain only embedded Unicode-mapped Noto subsets and render without fallback warnings. Fonts increase the lazy generator chunk to roughly 5.07 MB minified / 2.26 MB gzip; initial explorer/preview remains separate.

`VITE_PUBLIC_APP_URL` controls public explorer/QR targets. Missing/invalid/local configuration produces explicitly local links, QR disabled by default, and local-only QR labelling when enabled. Public configuration never deploys the app itself. Exact evidence bytes/hash functions are preserved; only display and the requested URL/render options affect outputs. See [layout validation](PHASE5_VALIDATION.md) for the 11-page technical/four-page Summary render review, fingerprints and checks.

## Original Phase 5 reporting decisions (b783e204, historical)

- Aggregate existing evidence through a versioned POST endpoint; reuse native raster/analysis services without retraining or changing verified Phase 4 results.
- Render PDF text, vectors, charts and tables locally with `@react-pdf/renderer`; use `qrcode` locally. Lazy-load the heavyweight renderer only at generation. Use built-in fonts and original MIT project vectors, no agency insignia or external reporting/AI service.
- Keep backend factual fingerprint, canonical evidence payload fingerprint and full evidence-file hash distinct. Embed only the full JSON-file hash in the PDF; hash final PDF bytes afterward in a separate manifest. Defer optional ZIP.
- Retain full coordinate precision through existing explorer URL parsing/serialization to support report reproduction. Keep V1 numeric, V2 visual-only and ratios separate; missing inputs remain null.
- Accept only capped app-generated PNG/JPEG. Use a coordinate card without an image; honestly label 2D raster overviews. Preserve structured preview/evidence alternatives without claiming PDF/UA.
- Honor explicit user request for no browser checks, screenshots or manual visual PDF inspection. Validate with tests, builds and existing PDF CLI tools. See [report guide](REPORT_GENERATION.md) and [validation](PHASE5_VALIDATION.md).

## Analysis presentation hotfix (2026-12-07)

On `fix/analysis-panel-ui`, reuse the existing LunaSpectra component/token system for Phase 4 presentation rather than introducing a UI framework or modifying global theme values. Move analysis after the map, collapse detailed PCA/metrics/methodology, retain native select/checkbox/range semantics, show deferred Tier B as disabled, and keep full run IDs in provenance while shortening select labels. Separate presentation components and pure formatting/palette helpers; preserve analysis APIs, algorithms, interpretation meaning, results and artifact bytes. Error messages identify the unavailable analysis artifact while leaving source exploration available.

The Phase 4 analysis interface was restyled to match the established LunaSpectra design system. Automated component, accessibility, type, lint, and production-build checks passed. Manual visual verification remains the user’s responsibility.

## Phase 4 implemented scope (2026-12-07)

2026-12-07: Phase 4 uses native Al/Fe/Mg/Si Tier A only; preserves source wt% and boundary indicators; fits RobustScaler/K-Means/Isolation Forest on equal-block samples with disjoint held-out metric blocks; evaluates k=2–8 with seeds 17/29/43 and a fixed composite rule. Boundary pixels retain ranks but are withheld from flags. Artifacts remain ignored and run registration is content-addressed. Optional Na Tier B is deferred. All verification is automated/direct; live browser work and screenshot changes are expressly excluded by user instruction.

See [Phase 4 validation](PHASE4_VALIDATION.md) for current results and artifact checksums. Earlier proposals below remain planning/history unless explicitly implemented here.

| Field | Value |
| --- | --- |
| **Document** | `docs/DECISION_LOG.md` |
| **Version** | `0.1.0` |
| **Status** | `Active — Living Governance Log` |
| **Owner** | `[Member 4 & All Team Members Placeholder]` |
| **Last updated** | `2026-11-26` |
| **Reviewers** | `[Faculty Guide Name Placeholder]` |

---

## 1. Architectural & Scope Decisions

| ID | Date | Decision | Rationale | Status |
| --- | --- | --- | --- | --- |
| **DEC-01** | `2026-11-24` | Prioritize **Approach A** (processed/derived geolocated abundance products) over raw spectral fitting for MVP | Fits a 2-credit CSE mini-project without claiming unverified X-ray response modelling. | Proposed (Confirm in Phase 2) |
| **DEC-02** | `2026-11-24` | Separate `elemental_measurements` from `cluster_results` and `anomaly_results` via `model_runs` | Preserves scientific provenance and supports reproducible ML experiments. | Proposed |
| **DEC-03** | `2026-11-24` | Standardize internal canonical longitude to **East-positive `[-180.0, 180.0]`** | Aligns directly with GeoJSON RFC 7946 and Leaflet coordinate expectations while supporting normalization from `[0, 360)`. | Proposed (Confirm in Phase 1/2) |
| **DEC-04** | `2026-11-24` | Use **SQLite + Apache Parquet** for local MVP storage instead of PostgreSQL/PostGIS | Zero-ops local workflow for 4-student academic development; PostGIS remains a Phase 8 scaling path. | Proposed |
| **DEC-05** | `2026-11-24` | Enforce mandatory `data_origin` (`mission` \| `synthetic`) across pipeline, DB, API, and UI | Prevents accidental mixing of synthetic development fixtures with Chandrayaan-2 mission observations. | Enforced Policy |
| **DEC-06** | `2026-11-24` | License student-authored code under **MIT**, keeping ISRO data and basemaps separate | Complies with open-source academic practice without relicensing third-party space-agency assets. | Active |
| **DEC-07** | `2026-11-24` | Adopt genuine Mendeley Data `CLASS_CHANDRAYAAN2` (`DOI: 10.17632/6mmd96j5bg.1`, CC BY 4.0) for Phase 1 backend vertical slice | Provides real CLASS FITS/ASCII spectra, XSM solar data, modelled line fluxes, and derived abundances without synthetic placeholders. | Implemented (Phase 1) |
| **DEC-08** | `2026-11-24` | Withhold element mapping for `181120/R2_abundance.txt` (`warning` status) rather than guessing | Header lists 5 elements (`Na, Mg, Al, Si, Ca`) while arrays contain 4 values `[2.0, 5.0, 8.0, 18.0]`; guessing would risk misattributing abundances. | Implemented (Phase 1) |
| **DEC-09** | `2026-11-24` | Return `available: false` on `/api/v1/map/availability` instead of fake GeoJSON | Mendeley v1 files lack verified latitude, longitude, and footprint corner fields; geospatial mapping awaits geolocated ISSDC/PRADAN products. | Implemented (Phase 1) |
| **DEC-10** | `2026-11-24` | Update `LICENSE` copyright holder to `Smruthi and LunaSpectra Contributors` | Resolved before initial foundation commit on `main`. | Resolved |
| **DEC-11** | `2026-11-26` | Build Phase 2 React + TypeScript real-data UI strictly against Phase 1 FastAPI contracts with Zod runtime validation | Surfacing live spectra, asymmetric uncertainties, and multi-row line fluxes transparently without altering backend contracts or falling back to mock data. | Implemented (Phase 2) |
| **DEC-12** | `2026-11-26` | Gate Lunar Explorer behind `/api/v1/map/availability` and refuse synthetic abundance deltas or multi-row flux averaging on Compare | Prevents misleading spatial markers or fabricated differences across incompatible observation products. | Implemented (Phase 2) |
| **DEC-13** | `2026-11-26` | Configure Vite dev server default `host: 'localhost'` in `frontend/vite.config.ts` | Aligns frontend dev origin `http://localhost:5173` cleanly with backend default CORS `FRONTEND_URL=http://localhost:5173` verified during live browser integration testing. | Implemented (Phase 2) |
| **DEC-14** | `2026-12-06` | Keep Mendeley `CLASS_CHANDRAYAAN2` observations and PRADAN derived GeoTIFFs in separate SQLite table families | Mendeley files provide non-geolocated spectra/fluxes/abundances; PRADAN GeoTIFFs provide planetary derived raster layers without raw pixel dumps into SQLite. | Implemented (Phase 3B) |
| **DEC-15** | `2026-12-06` | Render PRADAN L2 `v2` GeoTIFFs (`Al, Fe, Mg, Na, Si`) as transparent RGBA overlays while withholding scalar `wt%` on click-sampling | Inspection proved L2 `v2` TIFFs are 4-band uint8 RGBA images lacking embedded colorbar LUTs; RGB bytes must not be misrepresented as `wt%`. | Implemented (Phase 3B) |
| **DEC-16** | `2026-12-06` | Treat GeoTIFF degree coordinates strictly as planetocentric lunar (`CRS.Simple`) despite embedded `EPSG:4326` tags | All 7 PDS4 XML labels specify Target `Moon`; Earth datum assumptions and Web Mercator / terrestrial web tiles are rejected. | Implemented (Phase 3B) |
| **DEC-17** | `2026-12-06` | Initially withhold `ml_pixel_sample.parquet` (`ml_sample_ready=false`) during Phase 3B | L2 V2 RGBA arrays lacked calibrated `wt%` scalars and differed in grid/epoch from L1.5 ratios. Superseded in Phase 3D by **DEC-18 / DEC-19** once V1 numeric rasters were verified. | Superseded (Phase 3D) |
| **DEC-18** | `2026-12-07` | Activate PRADAN L2 `v1` numeric `wt%` GeoTIFFs alongside L2 `v2` RGBA overlays (`12` total active layers) | `v1` (`2021-04..2022-08`, `1000x2000` float32) provides quantitative `wt%` abundances (`Al, Fe, Mg, Na, Si`), whereas `v2` (`2021-04..2023-05`, `3000x3000` RGBA) provides finer visual orbital tracks; both stay separate with explicit `representation_kind`. | Implemented (Phase 3D) |
| **DEC-19** | `2026-12-07` | Sample each raster using its own native affine transform (`/maps/sample-elements`) and report Tier A / Tier B ML readiness without running ML | V1 `Na` uses a shifted `1000x2000` grid and shorter `2021-04..2022-05` window (`102,538` aligned pixels), whereas `Al, Fe, Mg, Si` share `441,039` identical-grid pixels (Tier A). Clustering/anomaly ML awaits Phase 4. | Implemented (Phase 3D) |

---

## 2. Unresolved Human & Institutional Placeholders

All placeholders below appear across repository files and **must be replaced by the project team** before academic submission or public release:

| Placeholder Token | Where Used | Owner to Fill | Current Status |
| --- | --- | --- | --- |
| `[Member 1 Name Placeholder]` & `[Student ID]` | `README.md`, `docs/TEAM_WORKFLOW.md`, `docs/PROJECT_PROPOSAL.md`, `docs/*` Owners | Member 1 | Pending team input |
| `[Member 2 Name Placeholder]` & `[Student ID]` | `README.md`, `docs/TEAM_WORKFLOW.md`, `docs/PROJECT_PROPOSAL.md`, `docs/*` Owners | Member 2 | Pending team input |
| `[Member 3 Name Placeholder]` & `[Student ID]` | `README.md`, `docs/TEAM_WORKFLOW.md`, `docs/PROJECT_PROPOSAL.md`, `docs/*` Owners | Member 3 | Pending team input |
| `[Member 4 Name Placeholder]` & `[Student ID]` | `README.md`, `docs/TEAM_WORKFLOW.md`, `docs/PROJECT_PROPOSAL.md`, `docs/*` Owners | Member 4 | Pending team input |
| `[College Name Placeholder]` | `README.md`, `CODE_OF_CONDUCT.md`, `docs/PROJECT_PROPOSAL.md` | All Members | Pending team input |
| `[Department Placeholder]` | `README.md`, `CODE_OF_CONDUCT.md`, `docs/PROJECT_PROPOSAL.md` | All Members | Pending team input |
| `[Faculty Guide Name Placeholder]` | `README.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `docs/*` Reviewers | All Members | Pending team input |
| `[Academic Year Placeholder]` | `README.md`, `docs/PROJECT_PROPOSAL.md` | All Members | Pending team input |
| `[Contact Email Placeholder]` / `[Security Contact Email Placeholder]` | `README.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` | Member 4 | Pending team input |
| `[GitHub Organization / User Placeholder]` | `README.md`, `CODE_OF_CONDUCT.md` | Member 4 | Pending confirmation (`smruthi006` currently in remote) |
| `[LunaSpectra Project Team — Student Contributors Placeholder]` | `LICENSE` | All Members | Resolved (`Smruthi and LunaSpectra Contributors`) |
| Phase 2 Reference Images (`assets/images/*.png`) | `README.md`, `docs/FRONTEND_SPECIFICATION.md` | Member 3 | Historical reference assets for the Phase 2 views (`dashboard`, `observation_detail_20191118`, `observation_detail_20200529`, `comparison`, `lunar_explorer_unavailable`); not current browser verification |
| Deployment URL (if hosted later) | `README.md`, `docs/DEPLOYMENT_GUIDE.md` | Member 4 | Not applicable in Phase 0 |

---

## 3. Verification Queue Status (`VER-01` – `VER-06`)

| Item | Verification Outcome in Phase 3B | Owner |
| --- | --- | --- |
| **VER-01** | **Resolved for Derived Maps:** Inspected 7 GeoTIFF + 7 PDS4 XML pairs (`5` L2 `v2` RGBA + `2` L1.5 `combined_v1` Float32) and `CLASS_USER_MANUAL_v1.1.pdf`; tabular PDS4 point bundles remain optional future expansion. | Member 1 |
| **VER-02** | **Resolved:** Derived maps cover `Al, Fe, Mg, Na, Si` (L2 RGBA display overlays) and `Al/Si, Mg/Al` (L1.5 Float32 line-intensity ratios); no Ca map exists in this bundle; Band 2 on L1.5 is unlabelled. | Member 1 & Member 2 |
| **VER-03** | **Resolved:** All 7 GeoTIFFs use East-positive `[-180, 180]` deg lon and `[-90, 90]` deg lat; embedded `EPSG:4326` tags are ignored as Earth datums in favor of lunar `CRS.Simple`. | Member 1 |
| **VER-04** | **Resolved:** L1.5 uses `nodata = 9999.0`; L2 uses Alpha Band 4 (`0` = invalid); XML `<Special_Constants>` absent. | Member 1 & Member 2 |
| **VER-05** | **Resolved (Offline Graticule):** Leaflet `CRS.Simple` uses a local self-contained planetocentric graticule SVG without external terrestrial or third-party tile servers. | Member 3 |
| **VER-06** | **Ongoing Mandatory Pre-Release Check:** Re-verify official ISRO / ISSDC / PRADAN redistribution terms before any public hosted deployment; raw data stays git-ignored. | All Members |
| **3D-01** | **Three.js / React Three Fiber over CesiumJS for 3D Globe:** Lightweight React 18 bundle split cleanly into lazy chunks; custom GLSL fragment shader honors sub-global PRADAN GeoTIFF `bounds` and `alpha=0` nodata without Earth projections or recoloring L2 RGBA rasters. | Member 3 / Team |
| **3D-02** | **Synchronous Framebuffer Capture over Permanent `preserveDrawingBuffer`:** Export triggers synchronous `gl.render(scene, camera)` immediately before 2D composition, avoiding permanent WebGL compositor buffer overhead while keeping PNG export reliable and cleanly textured over `#070b14`. | Member 3 / Team |
| **3D-03** | **Lazy Dual-Globe Comparison with Compatibility Guard:** Implemented as an opt-in lazy chunk unmounted whenever inactive; enforces non-subtraction / incompatible-unit notices across L2 RGBA and L1.5 Float32 layers. | Member 3 / Team |
| **3D-04** | **Human-readable selected-location interpretation:** Distinguish L2 v2 coverage from L1.5 measured ratios, expose glossary help, collapse raw technical metadata, and reuse deterministic summaries across history, comparison, fullscreen, and PNG export. Ratio colour normalization is an application display scale, not an official mission colourbar. | Member 3 / Team |
| **3D-05** | **Phase 3C validation complete (2026-12-07):** Automated suites and state-contract checks completed; reference captures are retained as historical evidence. Clear stale textures on layer change, restore camera presets from shared URLs, wrap export text, and constrain the responsive grid. See the globe guide evidence matrix. | Member 3 / Team |
| **3D-06** | **Phase 3D V1 numeric `wt%` integration:** Integrated the five L2 `v1` numeric rasters on `feature/numeric-v1-abundances` with application-rendered `p2–p98` Viridis overlays, `/api/v1/maps/sample-elements`, human-readable abundance explanations, multi-element CSV/JSON export, and explicit `Al` (`<=20 wt%`), `Fe` (`[1,20] wt%`), missing-uncertainty/quality-flag, and `Na` grid/epoch warnings. | User-directed scope |
