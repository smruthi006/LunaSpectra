# Likely viva questions and evidence-based answers

1. **What problem does LunaSpectra solve?** It makes heterogeneous Chandrayaan-2 products inspectable through one provenance-aware API and explorer while preserving scientific limits.
2. **Why use two data sources?** Mendeley supplies authentic spectra/XSM context but no usable coordinates; PRADAN supplies geolocated raster products. Keeping them separate avoids false map locations.
3. **Why are V1 and V2 different?** V1 Band 1 is numeric float32 scalar data interpreted as derived `wt%`; V2 is pre-rendered RGBA display data with no verified scalar lookup table, so it provides colour/coverage only.
4. **Why is Na sampled on its own grid?** Its affine transform differs and its observation period ends earlier. Sampling by raw row/column would misregister pixels.
5. **Why are the five values not normalized to 100%?** Oxygen and other elements are absent, and the products are not a complete mass balance. Normalization would invent composition.
6. **What does nodata mean?** No valid source measurement or coverage at that pixel. It is represented as null/unavailable, never as zero.
7. **What are L1.5 ratios?** Numeric line-intensity ratios such as Al/Si and Mg/Al. They are dimensionless and are not abundance percentages.
8. **What did Tier A ML use?** 441,039 native Al/Fe/Mg/Si pixels, RobustScaler, PCA, multi-seed K-Means candidate selection, spatial-block holdout evaluation, MAD and Isolation Forest ranking.
9. **Why use spatial blocks?** Nearby pixels are spatially autocorrelated. Holding out disjoint blocks reduces leakage compared with randomly mixing neighbouring pixels.
10. **Why was `k=2` selected?** The recorded composite rule balances separation, inverse Davies–Bouldin, cross-seed stability, size safeguards and simplicity; the primary run selected `k=2`, seed 17.
11. **Does a cluster identify a rock or geological unit?** No. It is a mathematical grouping in the selected feature space without geological ground truth.
12. **What does an anomaly mean?** A dataset-relative ranking under the recorded method. It may reflect composition, noise, boundaries or processing effects and is not a discovery claim.
13. **Why SQLite?** It is transactional, reproducible, inspectable and sufficient for a single-instance course demonstration; a multi-user deployment could adopt PostgreSQL/PostGIS later.
14. **How are scientific files verified?** The manifest checks required/optional presence, TIFF/XML pairs, raster readability, shape, bands, dtype, path containment and optional SHA-256; analysis manifests are checked too.
15. **What is stored in Git?** Code, small metadata manifests, tests and documentation. Raw mission data, databases, generated reports, ML artifacts, dependencies and secrets are ignored.
16. **How is a report trustworthy?** It carries source/product metadata, native pixel/grid evidence, availability, limitations, a canonical evidence payload and separate JSON/PDF checksums. It is educational, not official.
17. **What remains unverified?** Manual visual/device/accessibility review, real GPU/touch behaviour, Docker image builds/Compose startup because the daemon was unavailable, and public deployment.
18. **What would you do next?** Complete team/institutional sign-off, perform manual review, run Docker when available, then consider raw spectral fitting, uncertainty propagation, Na sensitivity and validated geological context as optional work.
