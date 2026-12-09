# Coordinate Insights workspace

The explorer keeps the lunar visualization and coordinate interpretation together. At viewport widths of 1280px and above, the normal grid gives approximately 62% of the usable width to visualization and 38% to insights, subject to readable minimum widths. Smaller screens stack the visualization and insights in normal document flow. Comparison retains its full-width paired globes and insights below.

## Containment and scrolling

The workspace contains exactly the visualization column and Coordinate Insights. Supporting sections are siblings after it, rather than another row inside its grid. The previous combination of page-level sticky positioning and a grid parent containing lower-page sections allowed the panel to follow page scrolling over the catalogue. The corrective layout removes panel stickiness entirely.

On desktop the workspace height is `clamp(740px, calc(100dvh - 240px), 960px)`. The offset accommodates the application shell, release notice and explorer actions; the minimum keeps the globe useful on shorter laptop displays while allowing the whole workspace to scroll out of view. Both columns stretch to the same row height. The visualization renderer fills its flexible viewport. Fullscreen and comparison retain their existing specialized behavior.

Leaflet observes its container size and invalidates its existing viewport after grid resizing, without fitting bounds, setting zoom or replacing the view. The resize observer disconnects when the map unmounts.

The insights shell has `min-height: 0` and clips its contents. Its header and tabs remain outside the one scrollable tab-content region. Only that region uses vertical `overflow: auto`, with `overscroll-behavior-y: contain`. There is no viewport-level fixed or sticky insights wrapper. Scrolling the page past the workspace takes both columns out of view; supporting content cannot scroll underneath the panel. Tables may scroll horizontally when needed.

Below 1280px, the workspace height is automatic and insights use visible overflow and natural page scrolling. There is no bounded nested vertical panel scroller on mobile/tablet. Touch targets remain usable, and tabs can scroll horizontally without clipping their focus rings.

## Essentials first, evidence on demand

| Tab | Default essentials | Collapsed evidence |
| --- | --- | --- |
| Overview | One primary numeric result or availability state, a short deterministic **In simple terms** explanation, one caution, compact provenance, and a cluster/flag summary only when the returned coordinate/run match the selection. | **Scientific details** retains existing interpretation safeguards, observation period, boundaries, uncertainty/quality limitations, and technical source/pixel metadata. |
| Composition | A comparison computed from available V1 values, five exact-value/missing-state cards, the existing chart, non-100% caution, and unchanged JSON/CSV actions. The comparison handles partial/no data and equal values without universal high/low claims. | **Composition scientific details** contains the original native-pixel/date/notes table. **How to read this** retains Na native-grid/epoch and cross-product caveats. |
| All Layers | Counts derived from the current response: products checked, numeric values, visual coverage, and unavailable results. | Three expandable groups expose all five V1 numeric, five V2 visual-only and two L1.5 ratio products. Each summary explains its product meaning before expansion. Source notes and detailed definitions remain in **How to read layer results**. |
| Analysis | **What the model found here**, cluster/flag state, a short model interpretation, report/export actions, and one caution that a non-flagged result is not evidence of scientific unimportance. | Coordinate scores, percentile/rank, source values, cluster pattern, boundary warnings and run ID are in **Coordinate analysis scientific details**. **Analysis settings & overlays** contains run/tier selection and overlay controls after the result. Global diagnostics/PCA remain in **Advanced analysis details**; the full limitation list is separately collapsed. Run selection remains accessible if metadata fails. |

`PlainLanguageSummary` provides accessible, reusable one- or two-sentence explanations with optional learning material. Overview wording distinguishes genuine numeric abundance, visual-only colours, dimensionless X-ray signal ratios, and missing measurements. It does not repeat the primary abundance value in another nearby summary. Analysis wording describes mathematical groups and dataset-relative unusualness, not geological classes or discoveries. No external AI service generates these explanations.

The compact header retains readable coordinates, product/processing identity and availability. Icon controls have accessible names; **Report** invokes the existing Phase 5 action and **Clear** is secondary. A collapsed **Glossary** in each tab defines wt%, versions, processing levels, numeric/visual maps, ratios, nodata, clusters, anomalies, percentiles, orbital estimates and PCA without placing those definitions in the default result.

## Layers, controls and scientific provenance

The compact active-layer selector and **Browse all N validated layers** shortcut remain near the globe. The complete catalogue is ordinary full-width supporting content below the entire workspace, collapsed by default with the same clear label. Its V1/V2/ratio groups, coverage, dates, metadata and selected-layer indication are retained. The shortcut opens the catalogue; it is not a floating drawer or modal and requires no backdrop or focus trap.

**Coordinates & camera** opens the supporting control section for fly-to, presets, opacity, reset and graticule. Compact colour legends remain inside the visualization; their source range, stretch and full caveats are accessible in lower-page **Legend scientific details**. Coverage mode keeps a cyan availability legend without numeric concentration ticks. The 2D source legend remains available after switching from 3D surface mode. Session history and full metadata remain under their own disclosure. ISRO/ISSDC PRADAN and NASA LROC attribution stays visible.

## State, accessibility and scientific invariants

Coordinate selection, fly-to and history replay default to Overview and restore minimized insights. Product and 2D/3D changes retain coordinate and tab state; clearing returns to the intentional **Select a lunar location** state with two numbered instructions. Sampling is disabled before deliberate selection, including validated URL restoration. `insight=overview|composition|layers|analysis` retains its validated behavior and safe fallback. Coordinate precision, exports and Phase 5 report inputs remain unchanged.

Tab contents and query ownership remain mounted across tab and panel interactions. CSS changes panel sizing without replacing the renderer. Page/panel scrolling, tab changes, explanations, minimize/expand and report opening preserve the single-globe canvas. Existing renderer switches and comparison entry/exit retain their existing lifecycle. Query keys still include coordinates/product/run; previous-coordinate results are not placeholders. Request errors offer retry without blocking the globe and remain distinct from valid nodata responses.

Tabs retain `tablist`/`tab`/`tabpanel`, paired IDs, `aria-selected`, roving focus and Left/Right/Home/End navigation. Header and tabs remain inside the panel, outside its content scroller. Minimize/restoration transfer focus between their controls. Disclosure buttons expose expanded state and labelled regions; the glossary supports native button keyboard activation. Layer groups use native expandable sections, and catalog radio groups retain arrow/Home/End navigation. Visible focus and reduced-motion preferences remain supported.

No scientific backend calculation, endpoint, schema, source product, model artifact or report-generation logic changed. V1 values remain genuine unstretched float32 wt% estimates. V2 colours never become exact abundances. Missing/transparent pixels never become zero. Na retains its native transform and epoch. L1.5 ratios remain dimensionless X-ray line-intensity ratios. Five-element values are not normalized to 100%. Phase 4 remains exploratory; Phase 5 uses its existing coordinate/run report workflow.

## Validation and local manual review

Validation uses component/DOM tests, accessibility checks, static responsive stylesheet inspection, formatting, lint, TypeScript, the complete frontend suite (including native PDF smoke tests), production build and backend regression tests. Tests cover bounded workspace/supporting-region structure, internal-scroll semantics, disclosure defaults, all 12 records/counts, deterministic explanations, glossary keyboard activation, unchanged values/exports, request isolation, canvas identity, report opening, fullscreen and comparison. No live browser automation, DevTools attachment or screenshots are used. DOM/static checks do not certify pixel geometry or actual GPU/touch behavior.

Corrective validation baseline: **161 frontend tests across 21 files**, **63 backend tests**, formatting, ESLint, TypeScript and production build pass. The existing PDF-renderer chunk-size warning and backend Starlette/httpx deprecation warning remain; Phase 6 adds runtime-probe/data-verification coverage.

Manual checklist:

- Scroll inside each long insights tab, then scroll the page through the catalogue and footer: the whole workspace should leave naturally, without overlap. Return and check selection/tab state.
- Check aligned desktop column edges, useful globe size, compact header and stable tabs; minimize, restore, expand and normalize without camera resets.
- Select coordinates in 3D and 2D; change layers, use fly-to, switch all four tabs and reload a shared URL.
- Inspect V1, V2, ratio and nodata results; expand scientific evidence, all three product groups and the glossary. Check the one-value Overview hierarchy and partial-data counts.
- Check laptop, tablet and mobile widths: stacked views should use natural page scrolling and unclipped tables.
- Exercise keyboard tabs/disclosures/catalogue, fullscreen, comparison, Phase 5 reports and JSON/CSV downloads.
