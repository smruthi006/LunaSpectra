# Machine-Learning Methodology

Phase 4 implements exploratory unsupervised analysis of genuine CLASS V1 derived orbital abundance estimates. It provides mathematical clusters and anomaly rankings, without supervised classification or ground-truth geological validation. Run-specific numerical evidence is in [PHASE4_VALIDATION.md](PHASE4_VALIDATION.md).

## Dataset tiers and source guards

Tier A is primary: native Al, Fe, Mg and Si wt%, 441,039 jointly valid pixels, common 2021-04-01 through 2022-08-31 observation period, identical full affine grid, no resampling. Source TIFF/XML validation and checksums are prerequisites. Nodata and nonfinite pixels cannot enter analysis: invalid source pairs fail validation; feature construction additionally intersects finite/nonzero masks. Original wt% values are preserved. The four selected elements are not a complete composition and are never normalized to 100%.

Tier B is deferred. Its future label is “Exploratory five-element analysis with spatially aligned Na”. Na has a shifted grid and shorter epoch ending 2022-05-31. The readiness count of 102,538 aligned pixels is not a Phase 4 feature table. Na must never be stacked by another raster's row/column indices.

## Preprocessing and spatial blocks

Feature order is `al_wt_pct, fe_wt_pct, mg_wt_pct, si_wt_pct`. RobustScaler fits only the spatially balanced fit sample. No clipping or imputation occurs. Al within 0.001 wt% of 20 and Fe within 0.001 wt% of 1/20 retain explicit boundary indicators. Numeric preprocessing center/scale and their artifact checksum are persisted as JSON; executable serialized models are never loaded.

Blocks are 64 rows × 64 columns on the native raster. In sorted occupied-block order, every fifth block is held out. Fit and evaluation block sets are disjoint. Seeded within-block permutations and equal-block round-robin selection prevent dense adjacent tracks from dominating samples. The fit cap is 60,000 pixels; expensive metrics and PCA projections use at most 1,200 spatially balanced held-out pixels. Scaled features are still produced for all 441,039 pixels. Spatial autocorrelation is reduced, not eliminated: blocks have no buffer and this is a single spatial partition, not independent planetary validation.

## PCA and K-Means

PCA uses the complete scaled Tier A matrix with the deterministic full SVD solver. Persisted outputs include feature order, loadings, variance ratios, cumulative variance, sampled projections and preprocessing reference. The sampled points come from the held-out metric sample. Axes describe feature variation, not geological units. A rule-based summary names the two features with largest absolute loadings per component.

K-Means evaluates k=2 through 8 with seeds 17, 29 and 43, five k-means++ initializations per seed, Lloyd's algorithm, max_iter=300 and tolerance 1e-4 (scikit-learn default). Each model fits the same block-balanced 60,000-point sample and predicts the complete native table. Inertia is for the fit sample; silhouette, Davies–Bouldin and Calinski–Harabasz use the bounded held-out sample. Sizes and occupied blocks are measured on all assigned pixels. Convergence is recorded conservatively as n_iter < max_iter. Cross-seed adjusted Rand index compares labels on the identical held-out sample; ARI is permutation-invariant and does not require numeric label matching.

Candidate eligibility requires minimum full-data cluster fraction ≥1% across seeds and mean pairwise ARI ≥0.75. Selection maximizes:

`0.35 × (silhouette+1)/2 + 0.20/(1+Davies–Bouldin) + 0.20 × meanARI + 0.15 × normalized cluster-size entropy + 0.10 × (8-k)/6`.

This fixed rule considers separation, compactness, stability, balance and simplicity. Ties prefer smaller k. If no candidate is eligible, metadata explicitly marks fallback selection and the interface warns. The final model uses the selected k and first seed (17) on the same fit sample. Cluster numbers are arbitrary identifiers with no natural order; names remain Cluster 1, Cluster 2, etc. Cluster summaries compare original-unit medians to complete Tier A medians and always state that the grouping is not a verified geological or mineral class.

## Anomaly methods and boundary safeguards

The robust baseline uses complete-data feature medians and MAD. Absolute per-feature scores divide deviations by MAD/0.67448975; zero MAD falls back to IQR/1.349 and then 1 wt% if both dispersions vanish. The combined score is the root mean square of the four scores. This fallback is explicit and is not an uncertainty estimate.

Isolation Forest fits the spatial fit sample with 150 trees, max_samples=min(4096, fit_count), seed=17, max_features=1.0, bootstrap=False and n_jobs=1. Higher negative `score_samples` means more unusual composition. `contamination=auto` is retained only as estimator configuration; flags use a separate configurable percentile threshold (default 99). Percentiles use average ranks for ties, so the displayed fraction need not be exactly 1%. Descending ranks use minimum tied rank. No known anomaly prevalence is assumed.

Al/Fe boundary pixels retain original values, raw scores, robust scores and ranks, but are excluded from flagged candidates. Counts of suppressed high-rank boundary pixels are recorded. This prevents a possible product floor/cap from being presented as a scientifically rare discovery. Other processing effects can still affect rankings. Human summaries include top-rank fraction, strongest robust feature deviation, product limits, processing effects and missing uncertainty context.

## Reproduction and artifacts

```powershell
.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.venv\Scripts\python.exe backend/scripts/run_elemental_analysis.py
# Optional ranking threshold; creates a distinct content-addressed run:
.venv\Scripts\python.exe backend/scripts/run_elemental_analysis.py --threshold-percentile 98
```

Tables and raster/model artifacts live only under ignored `data/processed/pradan_class/ml/`. The feature table and manifest are copied into each run directory. A run ID hashes input manifest, feature-table checksum, pipeline version, configuration and software versions. A run directory contains feature table, feature manifest, assignments Parquet, clusters/anomalies GeoTIFFs and transparent PNGs, legend JSON, PCA JSON, preprocessing JSON and run JSON. Every artifact except the self-referencing run JSON is checksummed in metadata; the validation report separately records the run JSON checksum. Geotransform, dimensions and nodata are retained. PNG nodata stays transparent.

SQLite stores one `analysis_runs` metadata row per content-addressed run, with registration time and relative artifact references. Pixel assignments are not database rows. Registration of identical metadata is idempotent; conflicting metadata under an existing ID is rejected. API requests neither fit models nor load pickle/joblib files. Paths are confined under the configured analysis root and checked for existence and SHA-256 before access.

## Limits and verification

There are no per-pixel uncertainties or verified quality flags, and no ground-truth validation. Small pixel spacing does not imply independent observations. Cluster IDs, PCA variance and internal metrics do not verify minerals, rock types, deposits, resources or scientific importance. Tier A has orbital-track selection bias and possible source saturation. V2 RGB products and line-intensity ratios are excluded from feature vectors. DBSCAN, LOF, alternative scalers and Tier B sensitivity analyses remain future work.

Automated pipeline, backend, frontend, schema, component, and production-build checks were completed. Live browser and visual WebGL verification were intentionally deferred at the user’s request.
