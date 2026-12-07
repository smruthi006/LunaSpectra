# 3D Lunar Globe Architecture & Explorer Guide

| Field | Value |
| --- | --- |
| **Document** | `docs/THREE_DIMENSIONAL_LUNAR_GLOBE.md` |
| **Version** | `0.1.0` |
| **Status** | `Implemented — Phase 3D numeric integration and live Chrome checks complete` |
| **Last updated** | `2026-12-07` |

---

## 1. Engine Selection & Dual-View Policy

- **Why Three.js + React Three Fiber (`three`, `@react-three/fiber`, `@react-three/drei`):** Lightweight modular WebGL integration directly inside the React 18 TypeScript SPA, allowing custom GLSL shader overlay mapping, deterministic GPU resource disposal (`texture.dispose()`, `geometry.dispose()`, `material.dispose()`), synchronous framebuffer capture, and isolated coordinate math without terrestrial Earth projections.
- **Why the 2D Map Remains Available:** [LunarMapCanvas.tsx](../frontend/src/components/map/LunarMapCanvas.tsx) (Leaflet `CRS.Simple`) stays intact and accessible as a switchable `2D Map` mode—sharing the exact active layer, opacity, and coordinate selection—so screen readers, keyboard users, and non-WebGL browsers retain full scientific parity.

---

## 2. NASA Surface Texture Source & Attribution

- **Source:** NASA Scientific Visualization Studio (SVS) *CGI Moon Kit* (Visualization ID `4720`), derived from Lunar Reconnaissance Orbiter Camera (LROC) Wide Angle Camera (WAC) Hapke-normalized global mosaic (`https://svs.gsfc.nasa.gov/4720/`).
- **Local Asset:** [`frontend/public/textures/moon/lroc_color_2k.jpg`](../frontend/public/textures/moon/lroc_color_2k.jpg) (`2048×1024` px RGB JPEG, `457,942` bytes, SHA-256 `f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170`) with provenance in [`ATTRIBUTION.md`](../frontend/public/textures/moon/ATTRIBUTION.md).
- **Usage Scope:** Educational and informational surface reference only. No endorsement by NASA, GSFC, ASU, ISRO, or ISSDC is implied. Scientific values never read texture RGB pixels.
- **Limitation & Future Work:** The globe is a **textured spherical visualization**, not a 3D topographic terrain model. Digital Elevation Model (DEM / LOLA) displacement mapping remains a documented future enhancement.

---

## 3. Sphere Geometry, UV Mapping & Coordinate Conversion

All coordinate logic is centralized cleanly in [`globeCoordinates.ts`](../frontend/src/components/globe/globeCoordinates.ts):

- **Three.js `SphereGeometry` Convention (`phiStart = 0`, `phiLength = 2π`):**
  - `+Y` = North Pole (`+90°`), `-Y` = South Pole (`-90°`)
  - Equirectangular image center (`u = 0.5`, `0°` longitude) lies on `+X`
  - East-positive `+90° E` lies on `-Z`; `-90° E` lies on `+Z`; `±180°` lies on `-X` (far side seam)
- **Forward & Inverse Formulas:**
  - $x = r \cos(\phi_{lat}) \cos(\lambda_{lon})$
  - $y = r \sin(\phi_{lat})$
  - $z = -r \cos(\phi_{lat}) \sin(\lambda_{lon})$
  - Inverse (`cartesianToLunarLatLon`): $\phi_{lat} = \arcsin(\text{clamp}(y/r, -1, 1))$, $\lambda_{lon} = \operatorname{wrap}(\operatorname{atan2}(-z, x))$ with polar singularity clamping to `0°` when $\sqrt{x^2+z^2} < 10^{-9} r$.

---

## 4. Overlay Alignment & Visualization Modes

Processed PNG overlays are loaded cleanly via `GET /api/v1/maps/{map_id}/image?variant=overlay` using `AbortController` fetches and `URL.createObjectURL` cleanup in [`globeTextures.ts`](../frontend/src/components/globe/globeTextures.ts).

In [`LunarGlobeScene.tsx`](../frontend/src/components/globe/LunarGlobeScene.tsx), a dedicated outer overlay sphere (`radius = 1.003`, `raycast={() => null}`, `NearestFilter`, `NoColorSpace`) uses a custom GLSL fragment shader mapping sphere UVs (`[-180°, 180°] × [-90°, 90°]`) into each layer's exact `bounds.{west, south, east, north}`:

- **Sub-global alignment:** Ensures L2 abundance rasters (`[-179.674°, 179.852°] × [-88.187°, 87.999°]`) match the 2D Leaflet bounds and backend GeoTIFF sampling pixel-for-pixel without stretching across uncovered polar strips.
- **Three Centralized Visualization Modes (`VisualizationMode = 'data' | 'coverage' | 'surface'`):**
  1. `Data overlay`: Displays the genuine PRADAN overlay (`texel.a * opacity`) over the NASA LROC texture; nodata (`alpha == 0`) is discarded.
  2. `Coverage mask`: Renders uniform high-contrast cyan where `texel.a > 0.004`, derived strictly from processed alpha—never RGB brightness—labeled explicitly as spatial availability only (not concentration).
  3. `Lunar surface`: Displays the bare NASA LROC reference sphere without issuing scientific click-sampling requests unless explicitly triggered via Fly-To or switching back to a data layer.

---

## 5. Interactive Controls & Behavior

### 5.1 Coordinate Search & Animated Fly-To ([`GlobeSearchControls.tsx`](../frontend/src/components/globe/GlobeSearchControls.tsx), [`GlobeCameraController.tsx`](../frontend/src/components/globe/GlobeCameraController.tsx))
- Validates finite planetocentric latitude `[-90°, 90°]`; normalizes out-of-range longitudes (e.g., `270° → -90° E`); rejects blanks, `NaN`, and `Infinity` with accessible `role="alert"` errors linked via `aria-describedby`.
- Fly-to smoothly interpolates camera direction via shortest great-circle SLERP across `±180°`, cancels immediately if manually interrupted or superceded, respects `prefers-reduced-motion: reduce` (instant reposition), stops per-frame updates once complete, places the selection marker, triggers backend sampling, and works identically in 2D mode.

### 5.2 Camera Presets
Exact deterministic centers preserving active layer, opacity, and selection without issuing unintended API sample requests:
- **Near side:** `0° N, 0° E` (`distance = 2.75`)
- **Far side:** `0° N, 180° E` (`distance = 2.75`)
- **North pole:** `85° N, 0° E` (`distance = 2.75`, polar-offset avoids OrbitControls gimbal lock)
- **South pole:** `-85° S, 0° E` (`distance = 2.75`, polar-offset avoids OrbitControls gimbal lock)
- **Reset:** Restores the default Phase 3C perspective `[2.65, 0.55, 0.35]`

### 5.3 Lunar Graticule ([`LunarGraticule.tsx`](../frontend/src/components/globe/LunarGraticule.tsx))
- Toggleable planetocentric meridians and parallels at `radius = 1.006` (`raycast={() => null}`), built directly from `lunarLatLonToCartesian`, with sparse cardinal labels hidden automatically on narrow viewports (`< 640 px`) and defaulted off on `< 768 px` screens.

### 5.4 Hover vs. Click Semantics
- **Hover (`onPointerMove`):** Throttled local raycast (`45 ms`) converting pointer intersections into planetocentric coordinates with zero backend network calls; disabled on touch pointers and cleared on `onPointerOut`.
- **Deliberate Click (`onClick` with `<= 5 px` drag guard):** Places the surface beacon and queries `/api/v1/maps/{map_id}/sample` & `/api/v1/maps/sample-all`.

### 5.5 Full-Screen Exploration ([`useFullscreen.ts`](../frontend/src/components/globe/useFullscreen.ts))
- Uses browser `requestFullscreen()` on direct user gesture with automatic `fixed inset-0` CSS viewport fallback when rejected/unavailable, locking page scrolling only during CSS fallback and restoring on `Escape` or unmount.
- Exposes a single floating HUD inside the same container (zero canvas duplication): Exit, Layer selector, Visualization mode, Opacity, Legend, Selected Sample, Grid toggle, and Reset View.

### 5.6 Inspection History & Shareable URL State ([`GlobeLocationHistory.ts`](../frontend/src/components/globe/GlobeLocationHistory.ts), [`useExplorerUrlState.ts`](../frontend/src/components/globe/useExplorerUrlState.ts))
- **Session-only History:** Stores up to 5 newest inspections in `sessionStorage` (`lunaspectra.explorer.history.v1`), Zod-validated on load, deduplicated per layer/coordinate, withholding scalar `wt%` on L2 RGBA layers (`"Covered — scalar value withheld"`), with click-to-restore & resample and `Clear history`.
- **URL Parameter Contract (debounced `replace` updates):**
  - `view=3d|2d`
  - `layer=<verified_product_id>`
  - `lat=<-90..90>`
  - `lon=<-180..180>` *(normalized from external inputs)*
  - `opacity=<0.1..1.0>`
  - `visual=data|coverage|surface`
  - `grid=0|1`
  - `preset=near|far|north|south|custom`

### 5.7 PNG Visualization Export ([`GlobeExport.ts`](../frontend/src/components/globe/GlobeExport.ts))
- Triggers synchronous `gl.render(scene, camera)` right before composition, avoiding permanent `preserveDrawingBuffer: true` memory/compositor overhead.
- Composes an opaque PNG titled **"LunaSpectra — Educational visualization"** with layer metadata, processing level, legend bar, coordinate and status (numeric wt% for L2 V1, scalar withheld for L2 V2, numeric ratio for L1.5, unavailable for nodata), observation dates, educational disclaimer, and verbatim ISRO/ISSDC + NASA SVS attributions. Catches CORS/security errors and revokes temporary Object URLs cleanly.
- Filename format: `lunaspectra_<layer>_<lat>_<lon>_<timestamp>.png`.

### 5.8 Scientific Data-Quality Badges ([`GlobeQualityBadges.tsx`](../frontend/src/components/globe/GlobeQualityBadges.tsx))
Derived strictly from backend metadata/sample payloads with accessible `aria-label` & tooltips:
- **Numeric ratio:** Genuine dimensionless Band-1 line-intensity ratio (`Float32`).
- **Display-only RGBA:** Visual product without a recoverable scalar `wt%` lookup table.
- **L1.5 / L2:** Product processing level.
- **Covered / No data:** Valid source coverage vs. transparent/nodata (never zero).
- **Value withheld:** Coverage exists, but scalar `wt%` abundance cannot be returned.
- **Auxiliary band unlabelled:** Secondary Band 2 array exists, physical meaning unconfirmed.

### 5.9 Synchronized Comparison Globes ([`DualGlobeComparison.tsx`](../frontend/src/components/globe/DualGlobeComparison.tsx))
- Lazy-loaded (`Compare globes`) with two independent layer selectors, shared clicked coordinate sampling, loop-free camera synchronization, semantic/unit compatibility warnings (never subtracting L2 RGBA from L1.5 ratios), responsive grid stacking (`md:grid-cols-2`), and clean GPU disposal upon returning to single-globe view.

### 5.10 Human-Readable Result Interpretation & Legend Scale ([`sampleInterpretation.ts`](../frontend/src/components/globe/sampleInterpretation.ts), [`SelectedLocationInterpretation.tsx`](../frontend/src/components/globe/SelectedLocationInterpretation.tsx))
- **Three PRADAN Result Types:**
  1. **Numeric elemental abundance (`L2 v1`: `Al`, `Fe`, `Mg`, `Na`, `Si`):** Reports unchanged source wt%, explains derived orbital estimates before technical metadata, and distinguishes source range from the application p2–p98 display stretch. No per-pixel uncertainty or verified quality flags are supplied. Possible Al/Fe boundary warnings appear only for applicable samples; Na retains its shifted-grid and shorter-epoch warning.
  2. **Display-only elemental overlays (`L2 v2`: `Al`, `Fe`, `Mg`, `Na`, `Si`):** Reports plain-language map availability (*"<Element> map data is available at this location"* vs. *"No <element> map value is available at this location"*), clearly states that exact numeric weight percentages cannot be recovered from the file, and labels the legend *"Official <element> map colour scale"* with `"Why no exact number?"` and `wt%` glossary tooltips.
  3. **Numeric line-intensity ratios (`L1.5 v1`: `Al/Si`, `Mg/Al`):** Reports the genuine measured X-ray intensity ratio, compares whether numerator line intensity is lower than, similar to, or higher than denominator intensity, and warns that X-ray intensity ratios are not elemental weight percentages, mineral classifications, or resource claims.
- **Layered Visual Hierarchy:** Plain-language availability heading & explanation first -> measured ratio (when available) -> deterministic summary sentence -> *"What this does not mean"* limitation & glossary -> coordinates & source -> collapsed-by-default `Technical details` (raw RGBA channels, unlabelled Band 2 notice, Product ID, resolution, pixel indices, and technical quality badges).
- **Consistency Across Explorer Views:** Reused identically across the standard selection panel, full-screen HUD, location history, synchronized comparison panes, and PNG exports.

---

## 6. User-Facing Glossary

| Term | Plain-Language Meaning in LunaSpectra |
| --- | --- |
| **wt% (Weight percentage)** | How much of a material's total mass is associated with a specific element (for example, `5 wt%` means `5` parts by mass out of `100`). L2 visual overlays do not expose individual pixel `wt%` values. |
| **RGBA** | Red, Green, Blue colour channels plus Alpha transparency stored as image display values rather than numeric physical concentrations. |
| **Lookup table / LUT** | A calibration table that maps display colours back into original numeric measurements. Because PRADAN L2 v2 files omit a scalar LUT, LunaSpectra withholds percentages instead of estimating from colours. |
| **Coverage** | Locations where the source Chandrayaan-2 data product contains valid measured or rendered mission data (`alpha > 0` or non-nodata). |
| **Nodata** | Regions without a valid sample in the downloaded product (rendered transparent). Missing coverage does **not** mean an element has zero abundance. |
| **Line-intensity ratio** | A dimensionless comparison of how strong one element's characteristic X-ray fluorescence signal is relative to another's (for example, `Al/Si`), not a mass percentage or mineral label. |

---

## 7. Known Limitations
- Textured sphere only (no DEM elevation relief).
- In **Phase 3D**, all five L2 **v1 numeric (`wt%`)** maps, all five L2 **v2 RGBA** visual overlays, and both L1.5 Float32 ratio layers are active (`12` total). Numeric `wt%` reporting applies exclusively to **V1** layers; **V2** continues to withhold scalar `wt%`.
- Native Chrome checks verified Phase 3C WebGL rendering, comparison, fullscreen, and export; **Phase 3D** adds Vitest coverage (`54` tests across `10` suites) plus live backend/rasterio spot-checks, interactive multi-element coordinate profiling (`GET /api/v1/maps/sample-elements`), saturation/uncertainty disclosures, and multi-element CSV/JSON export. Other browsers and physical touch devices remain uncertified.


## 8. Phase 3C Validation Evidence

Validation completed on 2026-12-06/07 (Asia/Calcutta) on `feature/3d-lunar-globe`, with the local Vite frontend and FastAPI service using the existing seven PRADAN products. The live run used native Chrome window controls because no DevTools browser connection was available. Screenshots below are actual captures from the running app, not mockups or generated illustrations.

| Check | Result and evidence |
| --- | --- |
| Frontend automated suite | **48 passed across 9 suites** (`npm.cmd run test -- --run`). Includes the existing 44 cases plus shared camera-preset restoration, two texture lifecycle cases, and export text bounds. |
| Frontend quality gates | TypeScript, ESLint, Prettier, and production build pass (`npm.cmd run typecheck`, `lint`, `format:check`, `build`). |
| Backend automated suite | **16 passed across 7 modules** (`.venv/Scripts/python.exe -m pytest backend/tests -q`). |
| Backend quality gates | Ruff passes; documented application mypy scope passes with **40 source files** (`.venv/Scripts/python.exe -m mypy --config-file backend/pyproject.toml backend/app`). |
| Live service/source checks | **40 passed**: active catalog/ML scope; metadata and legends; PNG delivery and ETag/304 for each layer; 21 coordinate samples compared directly with source raster pixels/alpha/bounds; sample-all; invalid coordinates/missing product; CORS; preservation hashes. The ad hoc verification script stays ignored under `tmp/`. |
| NASA base and scientific overlays | Both render in Chrome; alpha-derived cyan availability and bare lunar-surface modes verified. [Coverage](../assets/images/phase3c/globe_coverage.png), [surface](../assets/images/phase3c/globe_surface.png). |
| Human-readable selection | Sodium at `14.5965 N, -103.8655 E` reports coverage and exact percentage unavailable; Al/Si at the same point reports **1.72** (rounded display, source value preserved). [Ratio explanation](../assets/images/phase3c/globe_ratio_result.png), [sodium glossary](../assets/images/phase3c/sodium_interpretation_glossary.png). |
| Nodata and source details | North-pole sample reports no valid ratio and missing data is not zero; raw channels, product metadata, and unlabelled Band 2 remain under Technical details. [Nodata](../assets/images/phase3c/globe_nodata_result.png). |
| Camera, search, hover, grid | Drag/zoom, local hover coordinates, all four presets, reset, and grid toggle exercised. Latitude `91` rejected; `(0, 270)` normalized to `(0, -90)` and sampled. Presets retain the selected coordinate; URL-preset restoration has a regression test. |
| Fullscreen | Native enter/exit and Escape exercised with one canvas and floating controls; live opacity changed from 85% to 55%. CSS rejection fallback and body-scroll cleanup covered by automated hook tests. [Fullscreen HUD](../assets/images/phase3c/globe_sodium_fullscreen.png). |
| URL and history | Copy-link success, reload restoration, five-entry history, and sodium history replay verified in Chrome. Malformed params/storage and clipboard failure are covered by automated tests. |
| Dual-globe comparison | Both real overlays render; dragging the left globe rotates both; clicking either samples one shared coordinate. L1.5/L2 unit mismatch notice shown, and return to single globe succeeds. [Comparison](../assets/images/phase3c/globe_comparison.png). |
| 2D parity | Switching preserves layer, opacity, and coordinate; Leaflet renders the same ratio raster and selected marker. [2D view](../assets/images/phase3c/map_2d_parity.png). |
| Responsive layout | Narrow Chrome window exercised, controls collapsed, and horizontal grid overflow fixed and rechecked. This is a responsive desktop-window check, not a physical touch-device test. [Narrow view](../assets/images/phase3c/globe_narrow.png). |
| PNG export | Real ratio and L2 PNGs downloaded and visually inspected. Long footer text wraps; summary, coordinates, source colour scale, disclaimer, and ISRO/NASA attributions remain readable. [Actual exported sodium PNG](../assets/images/phase3c/globe_export_sodium.png). |

Expected test-environment output includes Recharts zero-size warnings in jsdom and the deliberate unavailable-canvas export path. Backend pytest reports a pre-existing Starlette/httpx deprecation warning. These do not represent failing checks. GPU rendering and actual downloads were separately verified in Chrome.

## 9. Phase 3D V1 Integration Scope

Following approval on `feature/numeric-v1-abundances`, the five verified L2 `v1` numeric GeoTIFFs (`Al, Fe, Mg, Na, Si`, `1000 x 2000` `float32`, `wt%`) are integrated alongside the existing seven Phase 3B/3C layers:

- `/explorer` defaults to the numeric L2 `v1` Aluminium layer (`ch2_cla_l2_map_al_v1`) when available, distinguishes `Numeric abundance — V1` from `Latest visual map — V2` and `Line intensity ratio — L1.5` in the layer selector and badges, renders application `p2–p98` Viridis legend ticks/bounds for V1, displays human-readable `wt%` explanations with possible boundary-saturation and missing-uncertainty/quality-flag caveats, and provides the **Multi-element profile (V1)** panel powered by `GET /api/v1/maps/sample-elements` (with native-affine-grid `Na` and non-`100%` bulk-sum disclosures plus CSV/JSON download).
- Both local `data/raw/pradan_class/derived_maps_v1_numeric_candidate/` and `data/interim/pradan_class/v1_numeric_candidate/` files remain strictly git-ignored and untouched.
- Dual-globe comparison, session history, URL state, PNG export, and 2D/3D parity support all 12 layers cleanly while blocking subtraction across mixed versions, grids, or units.

Phase 3D pipeline, API, automated and already captured Chrome evidence is recorded in [PHASE3D_VALIDATION.md](PHASE3D_VALIDATION.md). Further live browser checks stopped at the user's request; personal UI review remains with the user.
