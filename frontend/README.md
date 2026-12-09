# LunaSpectra Frontend (Phase 2, Phase 3B & Phase 3C)

## Phase 5 location reports

Select a coordinate in the explorer and choose Generate Location Report. The lazy builder offers Summary/Technical modes, bounded plain title, available sections, structured preview, QR, optional local PNG/JPEG and PDF/evidence/checksum downloads. `@react-pdf/renderer` 4.9.2 supplies native documents and charts; `qrcode` 1.5.4 supplies local QR, with `@types/qrcode` for TypeScript. No external font/report/AI service or API key is needed. Install with `npm.cmd install` in PowerShell. ZIP packaging is deferred.

Backend snapshot collection requires the normal configured backend, but component/renderer tests need no server. `npm.cmd run test -- --run` includes Node PDF render tests and evidence-integrity contracts. The generator chunk is loaded only on generation; Vite reports a size advisory. HTTPS/localhost is required for browser Web Crypto. Keyboard/focus/status support and structured HTML/JSON alternatives are provided; PDF/UA is not claimed. Optional 2D images are raster overviews, not viewport screenshots. See [report guide](../docs/REPORT_GENERATION.md) and [Phase 5 validation](../docs/PHASE5_VALIDATION.md).

Automated backend, frontend, schema, PDF-generation, evidence-integrity, and production-build checks were completed. Live browser testing remains excluded; the PDF layout correction completed all-page Poppler render inspection. See the Phase 5 validation record.

React + TypeScript + Vite planetary data explorer integrated with both the Phase 1 Chandrayaan-2 CLASS Mendeley FastAPI endpoints (`DOI: 10.17632/6mmd96j5bg.1`) and the Phase 3B/3C PRADAN derived GeoTIFF maps (`/explorer`):

- **3D Lunar Globe (Default View — `three`, `@react-three/fiber`, `@react-three/drei`):** Spherical visualization over NASA SVS CGI Moon Kit `lroc_color_2k.jpg` with bounds-accurate PRADAN shader overlays, coordinate search & spherical SLERP fly-to (`Near side`, `Far side`, `North pole`, `South pole`, `Reset`), toggleable lunar graticule, three visualization modes (`Data overlay`, `Coverage mask`, `Lunar surface`), throttled local hover readout, full-screen exploration with CSS fallback, 5-entry session-only history, validated URL search-parameter sharing, scientific quality badges, educational PNG export, lazy-loaded synchronized dual-globe comparison, and automatic fallback to 2D Map if WebGL is unavailable.
- **2D Map Mode (Leaflet `CRS.Simple`):** Accessible planetocentric cylindrical viewer sharing the active layer, opacity, and coordinate selection.

See [docs/THREE_DIMENSIONAL_LUNAR_GLOBE.md](../docs/THREE_DIMENSIONAL_LUNAR_GLOBE.md) and [frontend/public/textures/moon/ATTRIBUTION.md](public/textures/moon/ATTRIBUTION.md) for architecture and NASA asset attribution.

## Prerequisites

- **Node.js 20+ / 24+** and `npm`
- Phase 1 FastAPI backend running at `http://127.0.0.1:8000` (see [backend/README.md](../backend/README.md))

## Windows PowerShell Setup & Commands

```powershell
# From repository root
cd C:\dev\LunaSpectra\frontend

# 1. Configure environment variable (optional; defaults to http://127.0.0.1:8000/api/v1)
Copy-Item .env.example .env

# 2. Install packages
npm install

# 3. Run development server (http://localhost:5173)
npm run dev
```

## Quality Gates & Verification

```powershell
cd C:\dev\LunaSpectra\frontend
npm run lint
npm run typecheck
npm run test -- --run
npm run build
```

Phase 3C validation: **48 tests in 9 suites**, ESLint, Prettier, TypeScript, and production build pass. Automated state and API checks cover WebGL-related controls, sampling, fullscreen, comparison, 2D parity, responsive controls, and PNG export contracts; no live browser verification is claimed. See the [evidence matrix](../docs/THREE_DIMENSIONAL_LUNAR_GLOBE.md#8-phase-3c-validation-evidence). Use `npm.cmd` in PowerShell if execution policy blocks `npm.ps1`.

Selected-location explanations distinguish L2 v2 display-only coverage from genuine dimensionless L1.5 ratios. Numeric L2 V1 ingestion is integrated; ignored local raw files and inspection reports are preserved.

## Phase 4 elemental analysis

The explorer AnalysisPanel selects Tier A runs, displays PCA/metrics/limitations, toggles cluster or anomaly overlays with independent opacity, samples coordinates and exports attributed JSON/CSV. AnalysisDashboard summarizes registered runs. Native source V1/V2 and ratios remain available. Analysis overlay URLs/bounds are wired into both map architectures and verified through component tests, schemas, TypeScript and the build. No browser, frontend visual server or screenshots were used for Phase 4. Review 2D/3D rendering, responsive layout, fullscreen and export usability manually after starting the app.

See [Phase 4 validation](../docs/PHASE4_VALIDATION.md).
