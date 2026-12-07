# Ethics, Scientific Honesty, and Limitations

## Phase 5 generated reports

Reports contain deterministic explanations of derived orbital values, never LLM-generated geological claims. Missing values remain null, V2 colours never become abundance, ratios are never wt%, and the subset is never normalized to 100%. Context includes uncertainty/quality-flag absence, Al/Fe boundaries, Na grid/epoch difference, spatial autocorrelation and no geological ground truth. A high rank does not establish scientific importance, mineral identification or resource discovery. Phase 4 science is unchanged.

Reports reproduce the exact ISRO/ISSDC acknowledgement, PRADAN and NASA SVS attribution, student-project context and no endorsement. Mendeley spectra are not used in coordinate reports. Original project branding includes no agency insignia. Evidence checksums establish byte integrity, not scientific certification. Reports are client-generated and session-only; no upload service or sensitive local paths are exposed. HTML preview/evidence supplement an untagged PDF; PDF/UA is not claimed. See [report guide](REPORT_GENERATION.md).

## Phase 4 implemented scope (2026-12-07)

Phase 4 outputs are mathematical clusters and unusual multivariate composition relative to Tier A, not verified geological classes or resource evidence. No ground-truth labels, per-pixel uncertainty or verified quality flags exist. Internal metrics are not predictive performance. Boundary values remain visible but are excluded from flags; threshold percentiles are ranking choices, not anomaly prevalence. Spatial blocks reduce adjacency dominance but do not remove all autocorrelation, latitude weighting or orbital-selection bias. PCA uses complete scaled data and is descriptive; it is not an independent validation result. Na Tier B and geological interpretation remain deferred.

See [Phase 4 validation](PHASE4_VALIDATION.md) for current results and artifact checksums. Earlier proposals below remain planning/history unless explicitly implemented here.

| Field | Value |
| --- | --- |
| **Document** | `docs/ETHICS_AND_LIMITATIONS.md` |
| **Version** | `0.1.0` |
| **Status** | `Active — Updated for Phase 3B PRADAN Derived Maps & Phase 3C 3D Lunar Globe` |
| **Owner** | `[All 4 Team Members Placeholder]` |
| **Last updated** | `2026-12-07` |
| **Reviewers** | `[Faculty Guide Name Placeholder]` |

---

## 1. Scientific Honesty Commitments & Explicit Non-Goals

LunaSpectra handles real planetary-science concepts and must uphold strict academic and scientific integrity:

1. **No Mineral Discovery Claims:** LunaSpectra does **not** claim to discover new minerals, ore deposits, or landing-site resources.
2. **Not Image Classification or Real-Time Telemetry:** LunaSpectra is **not** a lunar image-classification project and is **not** a real-time satellite-monitoring system.
3. **Clusters Are Not Geological Formations:** An unsupervised ML cluster (e.g., from K-Means or DBSCAN) represents proximity in a chosen scaled feature space—it is **not** automatically a geological formation, mineral class, or rock type.
4. **Anomalies Are Not Automatically Scientific Discoveries:** A flagged anomaly in Z-score, MAD, Isolation Forest, or LOF is **not** automatically a valuable resource or physical discovery. An anomalous score can arise from:
   - Genuine compositional variation,
   - Measurement noise or poor signal-to-noise ratio,
   - Instrument calibration or solar-flare flux variations,
   - Missing contextual metadata, or
   - Upstream/downstream processing errors.
5. **X-Ray Intensity Is Not Elemental Weight Percentage:** X-ray fluorescence peak intensity cannot be equated directly to elemental abundance (`wt%`). Quantitative abundance estimation from raw CLASS observations requires detector calibration, background subtraction, simultaneous XSM solar-spectrum inputs, response matrices, spectral fitting, and physical matrix modelling.
6. **Raw Spectral Processing Is Optional Future Work:** Raw spectral inversion (Approach B) is **not** a guaranteed MVP feature. The preferred MVP (Approach A) relies on processed or derived geolocated abundance products once verified from downloaded PDS4 bundles and official documentation.
7. **No Implied Global Lunar Coverage:** Lunar observations must be displayed as discrete measured points or orbital footprints. Visual interpolation or heatmaps that imply every lunar pixel was measured are prohibited.
8. **Synthetic vs. Mission Data Separation:** Synthetic fixtures created for software testing or early UI prototyping must carry `data_origin = "synthetic"`, reside separately (`data/sample/`), and trigger a visible warning banner in the UI.
9. **Zero Fabricated Metrics or Statuses:** No model accuracy, latency, dataset size, observation count, test count, or scientific conclusion may be invented before empirical execution and verification.

### UI Enforcement of Scientific Honesty (Phase 2, Phase 3B & Phase 3C)

The frontend enforces these boundaries directly in rendered components:
- **PRADAN Map Visual Honesty (`/explorer`):** Displays compact expandable notices that transparent/empty map regions represent unavailable or invalid data (never zero abundance), that coverage does not imply direct independent sampling at every screen pixel, that `Al/Si` & `Mg/Al` are line intensity ratios rather than weight percent, and that **no calcium (`Ca`) derived map was downloaded**.
- **3D Globe Constraints:** Uses NASA SVS CGI Moon Kit (`lroc_color_2k.jpg`) strictly as a textured spherical visual reference (no DEM topography, no endorsement implied, and no pixel brightness-to-value conversion). Coverage mask mode colors only pixels with processed overlay `alpha > 0`; Lunar surface mode avoids accidental sampling clicks; PNG export labels itself *"Educational visualization"* and preserves ISRO/ISSDC & NASA attributions; synchronized dual-globe comparison warns against comparing incompatible units/resolutions and prohibits cross-product subtraction.
- **RGBA Display-Only Non-Fabrication (`/explorer` & `/maps/*/sample`):** L2 `v2` GeoTIFFs (`Al, Fe, Mg, Na, Si`) encode RGBA colors without scalar `wt%` lookup tables, so coordinate sampling reports `valid coverage` with `value = null` instead of converting RGB bytes to fake weight percentages.
- When `CLASS_20191118` abundance rows are empty (`181120/R2_abundance.txt` element-label mismatch), `/observations/CLASS_20191118` and `/compare` display the limitation notice instead of guessing values or computing synthetic abundance deltas.
- Multi-row line fluxes (`flux_29may.txt` 3 rows per element) are displayed verbatim as min–max ranges on `/compare` rather than silently averaging rows.
- API failures render visible `ErrorState` / `Backend offline` alerts with zero fallback to mocked frontend datasets.

---

## 2. Data Rights, Licensing, and Attribution Separation

LunaSpectra enforces a four-way separation of intellectual property and data rights:

| Asset Category | Governing Terms | Repository Policy |
| --- | --- | --- |
| **1. Student-Authored Source Code & Docs** | [MIT License](../LICENSE) | Openly hosted in this Git repository. |
| **2. Chandrayaan-2 / ISRO Mission Data & Mendeley Dataset (`10.17632/6mmd96j5bg.1`)** | ISRO / ISSDC archival policy; Mendeley Data `CLASS_CHANDRAYAAN2` v1 under **CC BY 4.0** (Shyama Narendranath, ISRO) | **Not** relicensed by MIT. Never committed to Git (`data/raw/` is ignored). |
| **3. Lunar Basemap Imagery** | Provider terms (e.g., USGS Astrogeology / NASA / LROC public domain & citation guidelines) | Deferred until verified geolocated coordinates are available (currently `map/availability` returns `available: false`). |
| **4. Third-Party Libraries** | Individual open-source licenses (FastAPI, SQLAlchemy, Astropy, PyArrow, Pandas, etc.) | Tracked via [backend/requirements.txt](../backend/requirements.txt). |

### Required ISRO / ISSDC and CC BY 4.0 Attribution

All documentation, reports, and API provenance responses using Chandrayaan-2 data must include:

> "We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC)."

For the Phase 1 Mendeley dataset (`DOI: 10.17632/6mmd96j5bg.1`, CC BY 4.0):

> "Dataset: Shyama Narendranath (Indian Space Research Organisation), *CLASS_CHANDRAYAAN2*, Version 1 (2020), Mendeley Data, DOI: `10.17632/6mmd96j5bg.1`, licensed under CC BY 4.0 (<http://creativecommons.org/licenses/by/4.0>). Source measurements remain distinct from student-authored software."

> [!IMPORTANT]
> **TODO (Mandatory Before Publication or Redistribution):** The team must re-check the latest official ISRO / ISSDC / PRADAN data-use, citation, and redistribution policies—as well as the selected lunar basemap provider's terms—before any public deployment, journal/conference submission, or redistribution of derived outputs.

---

## 3. Responsible Academic Communication

All project presentations, reports, and README updates must describe planned features as **Proposed** or **Planned**, unverified dataset assumptions as **To be verified**, and completed checks strictly by their verified scope.

---

## 4. Related Documents

- [Dataset Guide](DATASET_GUIDE.md)
- [ML Methodology](ML_METHODOLOGY.md)
- [Risk Register](RISK_REGISTER.md)
- [References](REFERENCES.md)
