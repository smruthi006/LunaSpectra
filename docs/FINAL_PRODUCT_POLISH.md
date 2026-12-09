# Phase 5.5 final product polish

LunaSpectra now opens with a product-oriented Home experience: the hero explains the task, the four capability cards lead to the existing routes, the statistics row describes the 12 validated PRADAN products, and verified example locations are available before entering the Explorer. The detailed dual-source explanation remains available under “Scientific scope and data provenance.”

The shell uses a compact expandable mission-data strip and a Help dialog. Help links to the guided tour, Explorer controls, the glossary, interpretation guidance, keyboard shortcuts, Methodology and Data Sources. The strip and Help content are keyboard accessible and do not run tracking or analytics.

The Explorer accepts five deterministic examples from `frontend/src/data/exampleLocations.ts`. They were checked against the local FastAPI backend on the current dataset:

- `Five-element coverage example` — valid Al, Fe, Mg, Na and Si V1 responses.
- `Non-flagged pattern example` — valid Tier A response with `flagged=false`.
- `Dataset-relative unusual pattern` — valid Tier A response with `flagged=true`; this is a relative ranking, not a geological claim.
- `Visual coverage without numeric value` — V2 `display_only_rgba`, with no scalar abundance value.
- `No-data example` — V1 `nodata`; missing data is not zero.

Explorer presentation mode is session-only, keeps the main Moon and Coordinate Insights visible, provides a visible exit action and responds to Escape. The guided tour is available from Help or Explorer, stores only completion preference in session storage, supports Skip/Previous/Next/Finish, and respects reduced-motion CSS.

The report builder keeps the existing native PDF renderer, evidence collection, checksums and scientific content. It now presents a visible three-step indicator, report-type cards, a scroll-contained preview, a sticky action area and a “Generate another report” path. Summary and Technical output contracts remain unchanged.

The Mendeley spectral observations remain explicitly non-geolocated and separate from PRADAN map products. User-facing badges say “Genuine mission data”; internal `data_origin` notation remains an API/schema field only. No scientific values, sampling behavior, model artifacts or API contracts were changed.

Validation for this pass uses formatting, ESLint, TypeScript, Vitest, Pytest, build checks and `git diff --check`. Live browser automation, screenshots and browser launches are intentionally excluded.
