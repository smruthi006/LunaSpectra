# Coordinate Insights workspace

The explorer keeps the lunar visualization and selected-coordinate interpretation together. At viewport widths of 1280px and above, its normal grid allocates approximately 62% of the workspace to the visualization and 38% to Coordinate Insights (subject to a readable panel minimum). The existing application navigation remains separate. At smaller widths, the full-width visualization is followed by the insights panel. Tables can scroll horizontally without widening the page.

The panel header contains readable coordinates, current source availability, active product/version/processing level, the existing Phase 5 report action, and clear/minimize/expand controls. Coordinates retain full precision in state, sampling, share links and exports. Desktop header and tabs stay outside the panel's single vertical content scroller. The panel is sticky beside the visualization; smaller screens use a bounded content region in the stacked layout.

## Tabs and explanations

| Tab | Contents |
| --- | --- |
| Overview | Existing Selected Location Result interpretation, source value or availability state, units, V1/V2 and processing identity, uncertainty/quality limitations, and a compact analysis summary only when the returned coordinate and run match the selection. |
| Composition | Existing five-element V1 chart, exact-value table, deterministic summary and unchanged JSON/CSV exports. A brief warning remains visible; **How to read this** opens native-grid/Na epoch and non-100% disclosures. |
| All Layers | All 12 validated product results, grouped into five numeric V1 abundances, five visual-only V2 products and two dimensionless L1.5 line-intensity ratios. Loading/error/retry are local to this tab. A disclosure defines product differences and retains response notes. |
| Analysis | Selected tier/run, coordinate cluster and anomaly results, rank/percentile/score, boundary warnings, existing report and JSON/CSV actions, and overlay controls. **What this analysis means** explains mathematical grouping, dataset-relative anomalies, missing uncertainty/ground truth, and why a non-flagged result is not evidence of scientific unimportance. **Advanced analysis details** contains global cluster summaries, PCA (principal component analysis), selection metrics and full methodology. |

The compact active-layer selector remains near the globe. **Layers** opens the full catalog with coverage, dates, processing levels and scientific distinctions. **Coordinates & camera**, next to the visualization, exposes existing fly-to, preset, opacity, reset and graticule controls. Session history and complete metadata/provenance remain available under their own disclosure. ISRO/ISSDC PRADAN and NASA LROC attribution remains visible.

## State and accessibility

Deliberate globe/map selection, fly-to-and-sample, or history replay selects Overview and restores a minimized panel. Changing product, switching 2D/3D, opening explanations and changing tabs retain the coordinate. Clearing returns to **Select a lunar location**. Before a coordinate is deliberately selected (including URL restoration), coordinate sample requests remain disabled. The Analysis tab still exposes model/overlay controls without requiring a source-coordinate selection.

`insight=overview|composition|layers|analysis` is validated URL state; unsupported values fall back to Overview. No result objects are serialized. Source, multi-element, all-layer and analysis requests remain in the existing page/query ownership paths. Tabs consume those results instead of starting duplicate requests. Query keys include product/run and coordinates; previous-coordinate results are not used as placeholders. Overview's optional ML summary also checks returned coordinate and run identity.

Tabs use `tablist`, `tab`, `tabpanel`, paired IDs, `aria-selected`, roving tab stops, and Left/Right/Home/End navigation with wrapping. Panel bodies support keyboard scrolling. Minimize moves focus to **Open insights**; restoring returns focus to the minimize control. Native disclosures and selectors remain keyboard accessible, and catalog radio groups support arrow/Home/End selection. Existing visible focus styles and reduced-motion preferences apply.

Panel modes change CSS grid sizing, without conditional replacement of the visualization or tab contents:

- **Normal:** globe-dominant two columns on desktop.
- **Minimized:** a compact coordinate/status rail with **Open insights**, returning width to the visualization.
- **Expanded:** wider insights and a narrower visualization, with **Normal panel** to restore.

Panel sizing is local to the mounted explorer session. Comparison retains its full-width paired-globe layout with insights below. Fullscreen retains the existing isolated globe and HUD. Tabs, minimize/expand, scientific disclosures and report opening do not remount the single-globe canvas; deliberately switching renderer or entering/leaving comparison retains its existing renderer lifecycle.

## Unchanged scientific contracts

No backend algorithms, schemas, endpoints, source products, model artifacts or report-generation logic change. V1 uses genuine unstretched float32 wt% samples; V2 RGBA colours do not become numeric abundances. Nodata/transparent pixels are not zero. Na retains its native affine grid and observation window. L1.5 values remain dimensionless X-ray line-intensity ratios. Five-element values are not normalized to 100%. Phase 4 remains exploratory and Phase 5 reuses the current coordinate/run through its existing report workflow.

## Validation and manual review

Validation uses component/DOM tests, static responsive CSS inspection, lint, TypeScript, formatting, production build and the backend regression suite. Existing PDF-generation tests remain in the complete frontend suite. No live browser automation or screenshots are used for this change. Automated tests cover tab semantics/focus, panel modes, canvas DOM identity, duplicate-request counts, URL restoration, late-response isolation, 2D/3D selection, product changes, report opening, all 12 results, V2/nodata safeguards and existing exports/comparison/fullscreen behavior. DOM tests do not certify actual GPU rendering, touch behavior or downloaded artifacts.

Automated validation for this change: **143 frontend tests in 17 files**, **60 backend tests**, TypeScript, ESLint, Prettier and the production build pass. The build retains the existing large lazy PDF-renderer chunk warning; backend tests retain a Starlette/httpx deprecation warning. No backend source or scientific artifacts were changed.

Local manual checklist:

- Select coordinates in both 3D and 2D; inspect all four tabs.
- Minimize, restore, expand and return to normal; check the camera and marker persist.
- Change layers and use coordinate fly-to; inspect V1, V2, ratio and nodata locations.
- Generate a Phase 5 location report and check JSON/CSV downloads.
- Exercise fullscreen and paired-globe comparison.
- Review laptop, tablet and mobile widths and keyboard tab/disclosure navigation.
