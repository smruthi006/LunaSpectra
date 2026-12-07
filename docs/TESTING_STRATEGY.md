# Testing Strategy

## Phase 5 browser-free validation

The PDF layout correction additionally covers single-title cover/brand separation, image/fallback exclusivity, all internal header templates, human-readable timestamps with exact appendix values, structured software/preprocessing, safe full/short hashes, explained warnings, ratio-warning consolidation, glyph normalization and public/local QR/link behavior. Node smoke tests use the actual bundled font bytes and reject base Helvetica/Courier resources. The complete current suites pass **60 backend cases** and **129 frontend cases across 16 files**; previous suites remain enabled.

For the supplied 30.07010 N / 116.14990 E reproduction, render every page with `pdftoppm -png -r 150`, inspect every PNG, and rerender after meaningful corrections. `pdfinfo`, `pdffonts`, `pdftotext -layout` and text bounding-box checks supplement visual inspection. All 11 corrected technical pages and all four no-image Summary pages were inspected; no overlap, clipping, overflowing hashes, unreadably small text or Poppler fallback-font warning remained in these cases. Exact acknowledgement, heading/footer checks, unchanged factual fingerprint and final-file checksums are recorded in [validation](PHASE5_VALIDATION.md). Runtime device/QR usability and PDF/UA remain separate from these checks.

FastAPI TestClient and direct service tests cover request validation, longitude normalization, empty/full/partial/outside coverage, Na's native grid, ratio/V2 separation, boundary warnings, deterministic fingerprints, source privacy, unchanged analysis results and corrupt-artifact fallback. RTL/Vitest cover builder options, availability, validation, preview, retry/download/progress, image rejection and keyboard/focus cleanup; pure tests verify canonical evidence, hashes, filenames, links and QR. Node renders real React PDF documents for Summary/Technical, partial coverage and a local PNG. Existing suites remain enabled.

Run Ruff, Mypy, backend Pytest, frontend format/lint/types/Vitest/build/format-check and `git diff --check`. Use unique ignored `tmp/` pytest basetemp/cache paths on Windows when system-temp permissions are restricted. Optional existing `pdfinfo`/`pdftotext` inspect metadata, page counts, footer text and headings; no new large system dependency is required. PDFs/evidence/checksums used for smoke checks stay ignored. See [exact Phase 5 results](PHASE5_VALIDATION.md).

Automated backend, frontend, schema, PDF-generation, evidence-integrity and production-build checks were completed. The corrective task completed manual visual PDF verification through Poppler PNGs. Live browser testing and browser screenshots remain intentionally excluded at the user's request.

## Analysis UI hotfix coverage (2026-12-07)

The frontend suite now passes **72 tests across 11 files**, including **18 analysis tests**. Existing Phase 4 export/schema/overlay behavior and explorer regressions are retained. Added checks cover the application card/header and disclaimer, compact run labels, disabled Tier B, native keyboard tab/space interactions, opacity announcements, cluster counts/fractions, anomaly boundary-withheld counts, nonduplicated disclaimers, collapsed disclosure state, SVG font and accessible PCA description, interpretation table, selected metrics badges, glossary, methodology, selected-coordinate empty state, missing artifact messages, fallback warnings, and local 2D image-error recovery. A DOM-order assertion checks that the globe precedes analysis. A small style contract checks the root card/font/shrink classes; tests primarily assert semantics, values and interaction rather than CSS snapshots.

The Phase 4 analysis interface was restyled to match the established LunaSpectra design system. Automated component, accessibility, type, lint, and production-build checks passed. Manual visual verification remains the user’s responsibility.

No browser, DevTools, computer-use tool, visual WebGL test or new screenshot was used. Responsive behavior is supported by static CSS inspection, component structure and production CSS generation; it is not claimed as visually certified. Manual review should check desktop/laptop/tablet/mobile layout, keyboard focus, table-local scrolling, PCA labels, coordinate exports and source-layer/analysis overlays in both map views. Scientific backend tests were not rerun for this frontend-only hotfix; backend code and existing run artifact checksums are unchanged.

## Phase 4 implemented scope (2026-12-07)

Phase 4 uses source-fixture ingestion tests, finite/nodata and native-grid guards, checksum repeatability, disjoint spatial sampling, preprocessing/PCA/cluster/forest determinism, MAD zero handling, selection safeguards, raster alignment/transparency, idempotent registration, TestClient routes/sampling, missing/corrupt artifacts and traversal tests. Real Tier A was processed twice with byte comparisons and direct Rasterio/API checks. React Testing Library verifies run/tier selection, state, legends, PCA, exports and actual explorer wiring through both map architectures with only native rendering dependencies mocked. Existing tests are retained. Required Ruff/mypy/Pytest and ESLint/TypeScript/Vitest/build/format gates apply. No browser was launched and no screenshot was created or modified.

See [Phase 4 validation](PHASE4_VALIDATION.md) for current results and artifact checksums. Earlier proposals below remain planning/history unless explicitly implemented here.

| Field | Value |
| --- | --- |
| **Document** | `docs/TESTING_STRATEGY.md` |
| **Version** | `0.1.0` |
| **Status** | `Active — Phase 1, Phase 2, Phase 3B & Phase 3C Automated Suites Implemented (Live Chrome Verified; ML Planned)` |
| **Owner** | `[Member 4 & All Owners Placeholder]` |
| **Last updated** | `2026-12-07` |
| **Reviewers** | `[All Team Members Placeholder]` |

---

> [!NOTE]
> **Verified Test Implementation Status:**
> - **Backend (`backend/tests/`, 7 modules, `16` tests):** Covers Phase 1 spectral/abundance processing and FastAPI routes plus Phase 3B PRADAN GeoTIFF/PDS4 XML pairing, checksum/MD5/bounds/CRS rejection, windowed scale/offset stats, deterministic PNG processing & SQLite seeding idempotence, `/maps/*` routes, ETag/304 caching, path-traversal guards, and graceful missing-file handling (`test_pradan_maps.py`).
> - **Frontend (`frontend/src/test/`, `9` suites, `48` tests):** Covers routing, accessibility, Zod contract validation, live offline/error alerts, spectral/abundance/comparison views, unavailable & WebGL fallbacks, spherical Three.js `SphereGeometry` UV & coordinate math (`globeCoordinates.test.ts`), coordinate search validation, spherical SLERP shortest-arc interpolation across `±180°`, graticule cardinal buffers, URL parameter restoration/normalization, 5-entry session history validation, PNG export metadata/error handling, quality badges, native/CSS fullscreen scroll cleanup (`globeFeatures.test.tsx`), overlay cancellation/disposal and clearing stale pixels (`globeTextures.test.ts`), shared camera-preset restoration, bounded PNG text wrapping, human-readable L2/ratio/nodata/glossary interpretation (`sampleInterpretation.test.tsx`), and full Explorer UI integration (`lunarExplorer.test.tsx`: 3D default, hover, click sampling, presets, visualization modes, history replay, URL copy-link, 2D view parity, and dual-globe comparison).
> - **Live Chrome Verification:** Phase 3C WebGL, sampling, fly-to/presets, native fullscreen/Escape, history replay, URL copying/reload, comparison rotation/shared selection, 2D parity, responsive layout, and PNG downloads were exercised in native Chrome. These are manual/live checks, separate from Vitest/pytest; no attached DevTools E2E runner is claimed. See [the evidence matrix](THREE_DIMENSIONAL_LUNAR_GLOBE.md#8-phase-3c-validation-evidence).
> - **Remaining Planned:** Unsupervised ML tests once aligned quantitative abundance inputs exist.

---

## 1. Testing Principles

1. **Test Against Explicit Synthetic Fixtures:** Unit and integration tests use small, deterministic synthetic fixtures in `data/sample/` (`data_origin = "synthetic"`), never large downloaded mission archives.
2. **Never Fabricate Counts:** Do not claim test counts, pass percentages, or coverage numbers until tests exist and have been executed.
3. **Contract-First Verification:** Both backend Pydantic models and frontend Zod schemas verify the exact shapes specified in [API_SPECIFICATION.md](API_SPECIFICATION.md).

---

## 2. Planned Test Coverage Matrix

| Area | Tooling (Planned) | Specific Scenarios to Verify |
| --- | --- | --- |
| **PDS4 / FITS Metadata Parsing** | `pytest` | Parse sample PDS4 XML / FITS headers; extract `source_product_id`, `product_version`, timestamps, and missing optional fields cleanly. |
| **Coordinate Validation** | `pytest` | Accept `center_latitude` in `[-90, 90]`; reject or quarantine values outside `[-90, 90]` or `NaN` coordinates. |
| **Longitude Normalization** | `pytest` | Normalize `[0, 360)` inputs consistently into canonical `[-180, 180]` East-positive convention (e.g., `270.0 -> -90.0`, `180.0` boundary handling). |
| **Missing Values (`NULL` Semantics)** | `pytest` | Confirm sentinel strings/numbers (`-999`, `"NA"`, empty cells) map to `NULL`/`NaN` and are **never** converted to `0.0`. |
| **Unit Consistency** | `pytest` | Reject or flag mixed measurement units within a single dataset table before ratio or ML computation. |
| **Duplicate Products** | `pytest` | Detect duplicate `source_product_id` or duplicate observation keys during ingestion and avoid silent double-counting. |
| **Footprint Geometry Validity** | `pytest` + `shapely` | Validate WKT/GeoJSON Point and Polygon geometries (`is_valid`, closed rings, coordinate order `[lon, lat]`). |
| **Feature Calculation** | `pytest` | Verify `Mg/Si`, `Al/Si`, `Fe/Si` calculations on known synthetic inputs and confirm provenance preservation. |
| **Division-by-Zero Protection** | `pytest` | Confirm `si_abundance == 0`, negative, `NULL`, or below-threshold denominators yield `NULL` ratio rather than `inf` or crash. |
| **Deterministic Model Runs** | `pytest` | Run K-Means and Isolation Forest twice with identical input and `random_seed` and verify identical assignments/scores. |
| **Synthetic vs. Real Separation** | `pytest` | Assert pipeline and API reject or prevent silent mixing of `data_origin = "synthetic"` with `data_origin = "mission"`. |
| **API Schema Validation** | `pytest` + FastAPI `TestClient` | Verify Pydantic response shapes, `422` validation errors, and `404` error envelopes across `/api/v1/*`. |
| **Pagination** | `pytest` + `TestClient` | Verify `limit`, `offset`, and `total` consistency on `/observations`, `/clusters`, and `/anomalies`. |
| **GeoJSON Validity** | `pytest` | Validate `/api/v1/map/observations` output conforms to RFC 7946 `FeatureCollection` (`type`, `features`, `[lon, lat]` coordinates). |
| **Frontend API Contract Validation** | `vitest` + `zod` | Parse mocked API payloads through frontend Zod schemas to catch backend/frontend contract drift early. |
| **Map Layer Rendering** | `vitest` + RTL | Verify layer selector controls (`element`, `cluster`, `anomaly`, `quality_flag`) update active state cleanly. |
| **Empty States** | `vitest` + RTL | Verify friendly empty-state UI when filters match zero observations. |
| **Error States** | `vitest` + RTL | Verify accessible error UI and retry controls when API returns `404`, `503`, or network failure. |
| **Accessibility** | `vitest` + RTL | Check ARIA labels, keyboard navigation on controls, and semantic headings/tables. |
| **End-to-End Observation Selection** | Planned integration test | Simulate selecting a map observation, fetching `/api/v1/observations/{id}`, and rendering detail + uncertainty metadata. |

---

## 3. Planned CI Checks (GitHub Actions)

Once code scaffolding begins in Phase 1/3, planned CI workflows will run:
- **Backend:** `ruff check`, `mypy`, `pytest`
- **Frontend:** `eslint`, `prettier --check`, `tsc --noEmit`, `vitest run`

---

## 4. Related Documents

- [Data Pipeline](DATA_PIPELINE.md)
- [ML Methodology](ML_METHODOLOGY.md)
- [API Specification](API_SPECIFICATION.md)
- [Frontend Specification](FRONTEND_SPECIFICATION.md)
