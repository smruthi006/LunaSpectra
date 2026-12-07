# Frontend Specification

## Phase 5 report builder

The 2D/3D selected-location panel, fullscreen globe and analysis result expose Generate Location Report; no coordinate disables the action with an explanation. A lazy modal receives selection/run/state, offers Summary/Technical, bounded plain title, section/QR/evidence/image options, availability, structured preview and refresh/generate controls. Rendering announces collection/charts/PDF/checksums/ready or actionable failure. Download actions appear only after generation, showing full file hashes. Labels, tables, named status, focus trapping/restoration, Escape and textual warnings support keyboard use. No motion or external report service is introduced; PDF/UA is not claimed.

Composition uses native vector bars and accessible data tables; ML uses recorded cluster/dataset-median comparison tables. Optional images are capped local PNG/JPEG and have a coordinate-card fallback. The 2D image is captioned as a raster overview; 3D reuses framebuffer capture. Full-precision coordinate URL handling fixes rounding during report-link restoration. The link restores source explorer state; the model run remains identified in evidence and can be selected separately. See [report guide](REPORT_GENERATION.md) and [validation](PHASE5_VALIDATION.md).

## Analysis UI hotfix (2026-12-07)

The Phase 4 analysis interface was restyled to match the established LunaSpectra design system. Automated component, accessibility, type, lint, and production-build checks passed. Manual visual verification remains the user’s responsibility.

Root cause: the analysis markup omitted the existing styled controls/table patterns, and SVG text had no explicit application font. The global stylesheet import and Tailwind content scanning were already correct. The fix reuses Card, Badge, Button, Select, DataTable, Alert, EmptyState and LoadingSkeleton; it introduces no framework or global theme changes. Known cluster palette entries use literal Tailwind classes; the opacity track/thumb styling is scoped to `.analysis-opacity`.

The explorer toolbar, layer controls and globe/map remain first. Analysis controls and coordinate results follow the map; detailed PCA, metrics and methodology are collapsed by default. The workspace has a responsive grid, short run labels with full-ID provenance, disabled deferred Tier B option, native keyboard-operable checkbox toggles, an opacity percentage, summary cards and shared scientific warnings. The PCA card uses explicit sans-serif SVG typography, padded axes, grid lines, accessible description, cluster legend and interpretation table. Candidate metrics have selected/eligibility badges, numeric alignment, a keyboard-focusable local scroll region and glossary. Disclosures expose `aria-expanded` and controlled regions. Loading, no-run, API-error and missing coordinate/image-artifact states remain scoped so the source explorer stays usable.

Backend scientific code, APIs, source interpretations, stored model results and all 11 existing primary-run artifact checksums remain unchanged. Repeated cluster disclaimers are displayed once outside the cards; all scientific limitations remain available. No browser automation or screenshot capture was used. Manual review should cover desktop/mobile spacing, select widths, slider focus, local table scrolling, PCA label legibility, and both 2D/3D overlay appearance.

## Phase 4 implemented scope (2026-12-07)

Implemented `AnalysisPanel` in the explorer and `AnalysisDashboard` in the dashboard. Tier/run selection, mutually exclusive cluster/anomaly toggles, independent opacity, neutral legends, bounded SVG PCA chart, candidate metrics, parameter/spatial details, coordinate interpretations and attributed JSON/CSV exports have automated coverage. Both 2D and 3D single-view paths receive run-native bounds and artifact URLs; comparison retains source products. Source PNG export is disabled while an analysis overlay is active to avoid incorrect metadata; use coordinate analysis export or turn the overlay off. Loading, empty, deferred Tier B, API-error and missing-coordinate states are explicit. Existing source V1/V2/ratio, search, history, fullscreen and comparison regressions remain covered. Analysis overlay state is session component state; source URL sharing remains intact. Visual WebGL review is deferred.

See [Phase 4 validation](PHASE4_VALIDATION.md) for current results and artifact checksums. Earlier proposals below remain planning/history unless explicitly implemented here.

| Field | Value |
| --- | --- |
| **Document** | `docs/FRONTEND_SPECIFICATION.md` |
| **Version** | `0.1.0` |
| **Status** | `Implemented — Phase 2 UI, Phase 3B Leaflet CRS.Simple & Phase 3C 3D Lunar Globe (ML Layers Deferred)` |
| **Owner** | `[Member 3 Name Placeholder]` |
| **Last updated** | `2026-12-07` |
| **Reviewers** | `[Member 4 Name Placeholder]`, `[Member 2 Name Placeholder]` |

---

> [!NOTE]
> **Phase 3B & 3C Implementation Status:** All core pages (`Home`, `Dashboard`, `Observations`, `ObservationDetail`, `Compare`, `Methodology`, `DataSources`) and the dual-mode **3D Lunar Globe (default) & 2D Leaflet (`CRS.Simple`) Lunar Explorer (`/explorer`)** are **Implemented** under [`frontend/`](../frontend/README.md) using Zod runtime contract schemas (`frontend/src/api/schemas.ts`) and TanStack Query hooks (`frontend/src/api/queries.ts`). Users can switch between the `5` L2 `v2` RGBA elemental abundance overlays (`Al, Fe, Mg, Na, Si`) and `2` L1.5 `v1` float32 ratio layers (`Al/Si, Mg/Al`), explore the NASA SVS CGI Moon Kit surface with coordinate search & fly-to, camera presets, toggleable graticule, visualization modes (`Data overlay`, `Coverage mask`, `Lunar surface`), full-screen exploration, 5-entry session history, validated URL search-parameter sharing, scientific quality badges, PNG export, and lazy-loaded synchronized dual-globe comparison. See [`THREE_DIMENSIONAL_LUNAR_GLOBE.md`](THREE_DIMENSIONAL_LUNAR_GLOBE.md). Phase 3C live Chrome checks and genuine screenshots are complete; see the globe guide validation evidence. Unsupervised ML cluster/anomaly overlays remain **Deferred/Planned**. Live Phase 3B application screenshots (real captures, not mockups):
> - [`../assets/images/dashboard.png`](../assets/images/dashboard.png)
> - [`../assets/images/lunar_explorer_al.png`](../assets/images/lunar_explorer_al.png)
> - [`../assets/images/lunar_explorer_fe.png`](../assets/images/lunar_explorer_fe.png)
> - [`../assets/images/lunar_explorer_ratio_sample.png`](../assets/images/lunar_explorer_ratio_sample.png)
> - [`../assets/images/observation_detail_20191118.png`](../assets/images/observation_detail_20191118.png)
> - [`../assets/images/observation_detail_20200529.png`](../assets/images/observation_detail_20200529.png)
> - [`../assets/images/comparison.png`](../assets/images/comparison.png)

---

## 1. Frontend Architecture & Stack

- **Framework:** React + TypeScript + Vite
- **Styling:** Tailwind CSS
- **Geospatial Mapping:** React Leaflet & Leaflet (2D lunar basemap + GeoJSON footprint/point layers)
- **Charting:** Plotly.js or Recharts (elemental composition bars, error bars, PCA/cluster scatter plots)
- **Server State & Validation:** TanStack Query + Zod runtime schema validation on API responses
- **Quality & Testing:** Vitest, React Testing Library, ESLint, Prettier

---

## 2. Planned Application Pages (7 Core Views)

### 2.1 Landing Page (`/`)
- Project introduction (*LunaSpectra — Explore the Moon through data.*)
- High-level dataset overview and data-origin notice
- Concise visual explanation of lunar X-ray fluorescence (CLASS + XSM)
- Primary call-to-action button to open the **Lunar Explorer** (`/explorer`)

### 2.2 Dashboard (`/dashboard`)
- Dataset summary cards (total observation count, spatial coverage summary, available elements)
- Quality-flag distribution breakdown (`GOOD`, `CAUTION`, `POOR`, `UNVERIFIED`)
- Active `model_run_id` metadata (algorithm, preprocessing version, random seed, timestamp)
- Explicit notice if synthetic development data is loaded

### 2.3 Lunar Explorer (`/explorer`)
- **2D Lunar Basemap:** Configured with lunar CRS/tile source (e.g., USGS/LROC WAC global mosaic, subject to tile license verification)
- **Layer Controls:**
  - Element selector (`Mg`, `Al`, `Si`, `Ca`, `Fe`, or ratios where available)
  - Cluster overlay toggle (colored by `cluster_label` for selected `model_run_id`)
  - Anomaly overlay toggle (highlight flagged observations with quality caveat)
  - Quality filter (`GOOD` only vs. include `CAUTION`/`POOR`)
- **Map Chrome:** Dynamic color legend, live cursor latitude/longitude readout (`[-90, 90]`, `[-180, 180]`), and clickable observation points/footprints
- **Honest Representation:** Renders discrete points or footprint polygons only; never renders continuous interpolated heatmaps implying unmeasured lunar pixel coverage

### 2.4 Observation Details (`/observations/:observationId` or Slide-Over Inspector)
- `source_product_id`, `dataset_id`, `processing_level`, `product_version`, and `provenance_uri`
- Acquisition start/end timestamps
- Center coordinates and footprint geometry preview
- Elemental abundance bar chart **with visible uncertainty error bars** and explicit `Unmeasured (null)` indicators
- Quality status (`quality_flag`, `quality_score`) and `solar_observation_reference`
- Cluster assignment, anomaly score, and linked `model_run_id`

### 2.5 Region Comparison (`/compare`)
- Dual selector to choose **two observations** or **two bounding regions**
- Side-by-side elemental composition chart and guarded ratio comparison (`Mg/Si`, `Al/Si`, `Fe/Si`)
- Numerical difference table showing deltas and uncertainties
- Automatic **quality and uncertainty warnings** when sample sizes are small, uncertainties overlap, or `CAUTION`/`POOR` records are included

### 2.6 Analysis and Methodology (`/methodology`)
- Transparent breakdown of preprocessing steps, selected features, clustering baselines (K-Means, DBSCAN), anomaly detection (Z-score, MAD, Isolation Forest, LOF), evaluation metrics, and scientific limitations

### 2.7 Data and Sources (`/sources`)
- Dataset origin (`ISSDC / PRADAN`), product versions, required ISRO/ISSDC acknowledgement, basemap attribution, usage conditions, and interactive Data Dictionary summary

---

## 3. UI States, Contracts, and Accessibility

| Requirement | Planned Implementation |
| --- | --- |
| **Synthetic Data Banner** | Whenever API payloads contain `data_origin: "synthetic"`, render a non-dismissible top warning banner: *"Viewing synthetic development data — not Chandrayaan-2 mission observations."* |
| **Runtime API Validation** | Every TanStack Query fetcher parses JSON through **Zod** schemas matching [API_SPECIFICATION.md](API_SPECIFICATION.md) so schema mismatches surface immediately. |
| **Empty / Error / Loading States** | Dedicated skeleton loaders, retryable error cards, and clear empty-filter notices ("No observations match selected quality/bounding filters"). |
| **Accessibility** | Keyboard-navigable controls, ARIA labels on map layer toggles, colorblind-conscious palettes alongside shape/pattern cues, and minimum contrast compliance. |

---

## 4. Related Documents

- [Coordinate Insights workspace](EXPLORER_WORKSPACE.md): bounded globe/insights layout, internal desktop scrolling, essentials versus scientific details, deterministic plain-language summaries, responsive fallback and accessibility. Scientific/API contracts and Phase 4/5 behavior remain unchanged.

- [System Architecture](SYSTEM_ARCHITECTURE.md)
- [API Specification](API_SPECIFICATION.md)
- [Testing Strategy](TESTING_STRATEGY.md)
- [Ethics and Limitations](ETHICS_AND_LIMITATIONS.md)
