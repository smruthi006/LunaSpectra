# Phase 4 validation report

Completed 2026-12-07 (Asia/Calcutta) on `feature/elemental-ml-analysis`; Phase 3D `bd8397a` is an ancestor. Primary run: **`tier-a-34d4bcf53ee2074c4c8f`**, pipeline `4.0.1`.

Automated pipeline, backend, frontend, schema, component, and production-build checks were completed. Live browser and visual WebGL verification were intentionally deferred at the user’s request.

## Scope and actual pipeline evidence

Tier A contains **441,039** native Al/Fe/Mg/Si wt% rows on the common 1000×2000 grid and 2021-04-01–2022-08-31 epoch. Tier B is deferred pending explicit Na alignment and epoch sensitivity work. All source values and Al/Fe boundary flags are preserved. No forced composition sum, imputation or clipping occurs.

Two full primary runs produced identical bytes across **11 run files**, including run JSON, feature tables, preprocessing, PCA, assignment Parquet, GeoTIFFs and PNGs. All **24 raw TIFF/XML files** retained their hashes. Repeated registration retained one row per ID; the local registry has **2 rows**, including earlier pipeline 4.0.0 run `tier-a-1b314f7ea83aabc1e6d0` and the primary 4.0.1 run above. No pixel assignments are SQLite rows.

## Configuration, candidate metrics and stability

RobustScaler fits the 60,000-point equal-block fit sample in feature order `al_wt_pct, fe_wt_pct, mg_wt_pct, si_wt_pct`. The 64×64 native raster blocks yield **479 occupied blocks**, **383 fit blocks** and **96 held-out blocks**. Metrics use **1,200** deterministically stratified held-out pixels; no full-data pairwise silhouette is computed. Seeds: 17, 29, 43. Five initializations, Lloyd K-Means, max_iter=300; all recorded candidate fits converged.

| k | Mean inertia (fit sample) | Silhouette | Davies–Bouldin | Calinski–Harabasz | Mean ARI | Minimum fraction | Selection score |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 77387.879 | 0.366028 | 1.107265 | 838.140 | 1.000000 | 0.465444 | 0.783447 |
| 3 | 61959.310 | 0.278059 | 1.238753 | 672.398 | 0.922308 | 0.279041 | 0.729969 |
| 4 | 52712.842 | 0.271329 | 1.203347 | 621.042 | 0.845390 | 0.111979 | 0.692865 |
| 5 | 45952.722 | 0.278163 | 1.135882 | 622.216 | 0.926244 | 0.141003 | 0.700178 |
| 6 | 40771.528 | 0.286971 | 1.064604 | 577.295 | 0.925767 | 0.078678 | 0.686251 |
| 7 | 36417.774 | 0.277494 | 1.148577 | 540.605 | 0.973953 | 0.066470 | 0.672815 |
| 8 | 33986.766 | 0.275797 | 1.139247 | 516.527 | 0.843174 | 0.032371 | 0.629754 |

The fixed composite rule combines silhouette, inverse Davies–Bouldin, mean ARI, size entropy and a simplicity term; minimum fraction ≥1% and mean ARI ≥0.75 are eligibility safeguards. See [methodology](ML_METHODOLOGY.md) for the exact equation. Selected **k=2**, seed=17, with pairwise ARIs **1.0, 1.0, 1.0**. Cluster sizes are **235,760** and **205,279**. IDs are unordered and carry no geological labels. This single spatial partition does not establish predictive performance.

## PCA and anomaly results

PCA explained variance ratios: PC1 **63.9943%**, PC2 **21.8627%**, PC3 **8.8701%**, PC4 **5.2728%**. The first two components explain **85.8571%**. Full loadings and 1,200 sampled coordinates are in checksummed `pca.json`; PCA fit scope is complete scaled Tier A.

Isolation Forest: 150 trees, 4,096 samples per tree, seed 17, one worker. Threshold: percentile ≥99, with average tied percentiles. **2,820** non-boundary pixels are flagged; **1,622** high-ranking boundary pixels are withheld. This is a display/ranking threshold, not an estimated anomaly prevalence. The robust baseline uses median/MAD, explicit zero-MAD IQR/1.349→1 wt% fallback and RMS combination. All original scores/ranks remain available, including boundaries.

## Known-coordinate direct comparison

At latitude 29.20853, longitude -60.48671, analysis API values equal source Rasterio reads exactly: Al 8.768030166625977, Fe 19.939149856567383, Mg 6.508769989013672, Si 17.287559509277344 wt%. Native pixel (column,row)=(329,661), Cluster 2, Isolation Forest score 0.5176366616399678, percentile 87.52570634342995, rank 54,919; flagged=false, boundary=false.

## Artifacts and checksums

Ignored root: `data/processed/pradan_class/ml/tier-a-34d4bcf53ee2074c4c8f/`. Both rasters are 2000 rows ×1000 columns and exactly preserve the source affine transform and validity mask; PNG nodata remains transparent. Feature table SHA-256: `e980287038bf497824fc1a8ddd5f3c5dfa807e01c47d531296e8ae2f9dd962c1`.

| File | SHA-256 |
| --- | --- |
| `anomalies.png` | `afa99b6cf51cd279ff1198ce4e1037bf15a58d71cc75cb8e9401d9f9bfea6be9` |
| `anomalies.tif` | `abdb75c5aa6532c7996be492362e17aa2a89c58784f6a462d991fe58ddaaae6f` |
| `assignments.parquet` | `0aa8ac04aca83040c580b31288a428cb0fab0152357fb8c6b91eddafdd804745` |
| `clusters.png` | `597ae99df7e4b9c1cd4c85b32524c449201d7498759522383a8ef85518b64cca` |
| `clusters.tif` | `63caa98413d5b6704286cc180bedbb351aa9b3e5a9c2315c6e8079988635bcf3` |
| `feature_manifest.json` | `7c4ea47729bdea09cab70af78f7f06bfa93eb4283aeaab12946357a905254e4b` |
| `legend.json` | `f6953e73554abd60ee82090edd660013c10c251eb44d7fa2c75704f4afa442f5` |
| `pca.json` | `eb3b9327746bdc0ae2773f98a3f4268674a5b75bcca60da250eb8d64bd6123bf` |
| `preprocessing.json` | `48fd71f72be91b07dafe54503efd15221fc47c427fe97112276a1b87223a3b78` |
| `run.json` | `b46a9bcafe3fc0599f05fa3995525bd14e3f376e03ac9109074396a2f155d2eb` |
| `tier_a_native_al_fe_mg_si.parquet` | `e980287038bf497824fc1a8ddd5f3c5dfa807e01c47d531296e8ae2f9dd962c1` |

### Input product SHA-256

| Product | SHA-256 |
| --- | --- |
| `ch2_cla_l2_map_al_v1` | `f4f3ea6e3a08ff2b12cf335434f21d1d6126284c27e01ec725c9d938099afa9c` |
| `ch2_cla_l2_map_fe_v1` | `1ac8cc5935bd20e254c115f618ad5405e41bb0a480d73b30d5d36f7a866deb0c` |
| `ch2_cla_l2_map_mg_v1` | `0727a5e0f287c8c3ed2d4aa9dcebe768edeef093f0fe44ea0cc865615368ed77` |
| `ch2_cla_l2_map_si_v1` | `8500a3ac23d7cf5df0fa7e1e6665ecd63c4efb3a82b54b3633dcf58035886e05` |

## API, frontend and automated verification

FastAPI TestClient checked summary, run list/detail, clusters, cluster image, bounded anomalies, anomaly image and coordinate sampling. Missing/corrupt artifact and traversal guards are tested. Actual full API detail and coordinate output were also parsed with frontend Zod contracts. No live backend or browser server was needed.

The explorer analysis panel implements tier/run selection, exclusive overlay toggles, independent opacity, legends, coordinate summaries, PCA and candidate metrics, methodology/limitations and small JSON/CSV exports. The dashboard lists run count, features, rows, selected k, method and creation time. React component tests exercise the real explorer passing image URL, bounds and opacity through 3D and 2D paths; WebGL/Leaflet native render dependencies are mocked. The source full-resolution tables are never exported through the browser. Source PNG export is intentionally disabled while a model overlay is active, since it would otherwise carry source-product metadata. Source export, fullscreen, history, search and comparison remain covered by their existing regressions.

| Gate | Result |
| --- | --- |
| Ruff | Passed |
| mypy | Passed, 44 source files |
| Backend Pytest | **32 passed** |
| Frontend Vitest | **61 passed, 11 files** |
| ESLint / TypeScript | Passed |
| Production build | Passed |
| Prettier write/check | Passed |
| Git whitespace | Passed |

The backend suite retains the non-failing Starlette/httpx deprecation warning. Frontend tests may emit existing jsdom chart-size and exercised export-failure diagnostics. No tests were removed, skipped or weakened.

## Limits and remaining manual review

Live browser verification was intentionally not performed at the user’s request. No browser was launched, no browser automation or computer-use tools were used, no frontend server was started for visual checks, and no screenshots were created or modified. Review the actual 2D and 3D overlays, opacity, legends, PCA layout, responsive controls, coordinate interaction, full-screen behavior and download usability manually. Automated wiring checks do not certify visual WebGL rendering.

Scientific limits: This is a mathematical grouping of derived abundance values, not a verified geological or mineral class. Anomaly ranking describes unusual multivariate composition relative to this dataset; it does not establish scientific importance or ground-truth validation. Derived orbital abundance estimates lack per-pixel uncertainties and verified quality flags. Al near 20 wt% and Fe near 1 or 20 wt% may reflect product boundaries; boundary pixels retain scores but are excluded from flagged candidates. Spatial autocorrelation and orbital-track selection bias remain; metrics are exploratory. O, Ca, Ti and minor elements are absent. Values are never normalized to 100%. Tier B, alternative scalers, spatial buffer/sensitivity studies and additional anomaly methods are deferred.

## Attribution

We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC). NASA base imagery remains visual context only. See [references](REFERENCES.md) and [methodology](ML_METHODOLOGY.md).
