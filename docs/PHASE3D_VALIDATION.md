# Phase 3D numeric V1 integration and validation

Validated on 2026-12-07 (Asia/Calcutta), on `feature/numeric-v1-abundances`. This continues the accepted working-tree implementation on top of the Phase 3C merge; `6690f7a` is an ancestor. No existing changes were discarded.

## Product roles and sampling

There are **12 active `valid_with_warnings` products**: five L2 numeric V1 abundance maps (Al, Fe, Mg, Na, Si), five L2 visual V2 RGBA overlays and two L1.5 numeric line-intensity ratios (Al/Si, Mg/Al). V1 Band-1 Float32 values are wt%. V2 RGB bytes are never converted into abundances. Ratios retain dimensionless line-intensity semantics.

V1 rasters are 1000 columns by 2000 rows with nodata 0.0. Al/Fe/Mg/Si share the full native affine transform, with bounds W/S/E/N `[-178.595001, -88.146599, 179.852005, 87.206596]` and pixel steps approximately `0.358447006° × 0.087676598°`. Their observation period is 2021-04-01 through 2022-08-31. Na has bounds `[-178.141998, -86.352303, 179.852005, 86.849100]`, steps `0.357994003° × 0.086600702°`, and a shorter period ending 2022-05-31. Every point query uses each product's own affine transform, without cross-grid resampling or row/column reuse. Grid identifiers fingerprint the full shape, affine transform and CRS, rather than relying on rounded labels.

V2 products are 3000 × 3000 RGBA, spanning 2021-04-01 through 2023-05-31. The two ratio products are 2048 columns × 1024 rows, spanning 2019-11-01 through 2024-07-31. There are four distinct native grid groups. Coordinates are planetocentric lunar latitude and east-positive longitude; embedded Earth CRS tags do not authorize terrestrial interpretation.

| Element | Observed source range (wt%) | Application display p2–p98 (wt%) |
| --- | --- | --- |
| Al | 5.196200–20.000000 | 7.073440–19.244110 |
| Fe | 1.000000–20.000000 | 1.057930–19.998560 |
| Mg | 1.506110–10.678280 | 2.234650–8.205440 |
| Na | 0.173980–2.735590 | 0.246490–1.825700 |
| Si | 6.382770–31.798660 | 10.976030–25.103310 |

The Viridis display stretch improves contrast and does not alter sampled values or normalize composition. Nodata, nonfinite values and outside coverage return null. Possible upper Al saturation near 20 wt% and Fe floor/cap behaviour near 1/20 wt% generate sample-specific warnings; the known coordinate below receives none. No per-pixel uncertainty or verified quality flags are available. These are derived orbital estimates, with incomplete elemental coverage, rather than in-situ measurements or mineral/resource evidence. The five elements must not be rescaled to a 100% mass balance.

## Pipeline and database verification

Commands from the repository root, using the existing `.venv`:

```powershell
python backend/scripts/inspect_pradan_maps.py
python backend/scripts/process_pradan_maps.py
python backend/scripts/process_pradan_maps.py
python backend/scripts/seed_pradan_maps.py
python backend/scripts/seed_pradan_maps.py
```

All 12 TIFF/XML pairs passed inspection with disclosed metadata warnings. The two processing runs produced **66 byte-identical files** by SHA-256 (60 product artifacts plus six shared outputs). Two database seeds retained exactly one raster dataset, 12 raster products and 60 raster artifacts; existing Mendeley counts remained datasets=1, observations=2, spectra=8. No duplicate rows appeared. Hashes for all 24 raw source files and five original V1 candidate inspection artifacts remained unchanged.

Raw, interim, processed and SQLite outputs remain ignored. Only implementation, tests, documentation and genuine screenshots belong in this change.

Phase 4 readiness is assessed only: Al/Fe/Mg/Si have **441,039** jointly valid native pixels. A separately aligned nearest-neighbour Na validity mask gives **102,538** joint pixels, compared with **108,917** native valid Na pixels. This readiness calculation does not create a quantitative aligned feature table. `ml_executed=false`, no `ml_pixel_sample.parquet` is generated, and no clustering or anomaly model has run. Explicit alignment, temporal differences, saturation, uncertainty absence and selection bias still require treatment in Phase 4.

## Live API verification

The local running backend passed 62 JSON requests plus PNG/preview, ETag/304 and CORS checks. Routes checked: health, maps, summary, detail, image, legend, sample, sample-elements, sample-all and map/availability. Every one of the 12 products was checked for detail, legend, image, preview and sampling. Invalid coordinates/version syntax return 422; an unknown product returns 404. Static routes precede `/maps/{map_id}`.

At latitude **29.20853**, longitude **-60.48671**, the API and direct source Rasterio reads were exactly equal at full returned precision:

| Element | API and direct Rasterio value (wt%) | Native pixel (column, row) |
| --- | ---: | --- |
| Al | 8.768030166625977 | (329, 661) |
| Fe | 19.939149856567383 | (329, 661) |
| Mg | 6.508769989013672 | (329, 661) |
| Na | 0.3454900085926056 | (328, 665) |
| Si | 17.287559509277344 | (329, 661) |

Additional checks verified V2 covered samples remain `display_only` with null scalar values; V1 nodata/outside samples return null; real Al/Fe boundary pixels warn appropriately. Independent multi-element sampling preserves native indices, dates, checksums and provenance. Missing or inactive canonical products remain in `missing_elements`, and never make a partial profile appear complete. See [API specification](API_SPECIFICATION.md#phase-3d-implemented-pradan-raster-api).

## Automated gates

| Gate | Result |
| --- | --- |
| `ruff check backend` | Passed |
| `mypy --config-file backend/pyproject.toml backend/app` | Passed, 40 source files |
| `pytest backend/tests -v` | **19 passed** |
| `npm.cmd run format` | Passed |
| `npm.cmd run lint` | Passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run test -- --run` | **54 passed across 10 files** |
| `npm.cmd run build` | Passed |
| `npm.cmd run format:check` | Passed |

Tests were retained and extended. New coverage includes V1 exact/native sampling, nodata, boundaries, database row-count idempotence, absent/inactive products, sub-rounding grid shifts, profile exports and V1/V2 comparison in both directions. Non-failing test output includes the existing Starlette/httpx deprecation, jsdom chart-size warnings and the exercised canvas-export failure path.

## Interface evidence already captured

Before the user requested stopping live browser checks, native Chrome verification observed all 12 grouped layers, V1 in 3D and 2D, genuine wt% interpretation, the numeric legend, a five-element chart/table, Na disclosures, V2 withheld percentages, nodata explanations, full-screen entry/exit, coordinate search, history replay, share-link feedback and URL restoration. A map click sampled the selected raster. The comparison screenshot shows 8.77 wt% for Al V1 and an unavailable scalar for Al V2, with a grid/epoch incompatibility notice and no subtraction.

Downloaded JSON/CSV exports were read and checked for all five values, source metadata, disclaimer, acknowledgement and Na warnings. The exported visualization PNG was opened and visually checked for the numeric value, legend, dates, disclaimer and ISRO/ISSDC/NASA attribution. Temporary downloads are excluded from the repository. Home, Dashboard, Observations, Compare, Methodology and Data Sources loaded. Console inspection at the end showed a non-fatal upstream `THREE.Clock` deprecation warning; no serious CORS, API, texture or WebGL error was observed in that inspected view. This is a local Chrome check, not certification across browsers/devices. Further live browser checks stopped at the user's request; remaining personal UI review belongs to the user.

The genuine screenshots below were captured from the running app and losslessly optimized, without compositing or generating UI content:

| Evidence | Screenshot |
| --- | --- |
| Numeric V1 globe | [globe_v1_numeric.png](../assets/images/phase3d/globe_v1_numeric.png) |
| Selected point and numeric legend | [selected_point_numeric_legend.png](../assets/images/phase3d/selected_point_numeric_legend.png) |
| Five-element profile | [five_element_profile.png](../assets/images/phase3d/five_element_profile.png) |
| V1 versus V2 | [v1_v2_comparison.png](../assets/images/phase3d/v1_v2_comparison.png) |
| Numeric V1 in 2D | [map_v1_numeric_2d.png](../assets/images/phase3d/map_v1_numeric_2d.png) |

URL coordinates use the existing four-decimal serialization; source API queries accept the full coordinate precision. Screenshots display rounded values, whereas JSON retains source precision. The NASA base texture and Phase 3C screenshots are preserved.

## Attribution and related documentation

We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC).

NASA SVS CGI Moon Kit/LROC imagery supplies visual context. It supplies no elemental measurements and implies no endorsement. Source-product details and checksums are in the [inventory](PRADAN_MAP_INVENTORY.md), with [field mapping](PRADAN_FIELD_MAPPING.md), [processing](PRADAN_MAP_PROCESSING.md), [globe integration](THREE_DIMENSIONAL_LUNAR_GLOBE.md) and [decision log](DECISION_LOG.md).
