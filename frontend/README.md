# LunaSpectra Frontend (Phase 2, Phase 3B & Phase 3C)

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

Phase 3C validation: **48 tests in 9 suites**, ESLint, Prettier, TypeScript, and production build pass. Native Chrome checks include WebGL rendering, real sampling, fullscreen, comparison, 2D parity, responsive controls, and PNG downloads; see the [evidence matrix](../docs/THREE_DIMENSIONAL_LUNAR_GLOBE.md#8-phase-3c-validation-evidence). Use `npm.cmd` in PowerShell if execution policy blocks `npm.ps1`.

Selected-location explanations distinguish L2 v2 display-only coverage from genuine dimensionless L1.5 ratios. Numeric L2 V1 ingestion is integrated; ignored local raw files and inspection reports are preserved.

## Phase 4 elemental analysis

The explorer AnalysisPanel selects Tier A runs, displays PCA/metrics/limitations, toggles cluster or anomaly overlays with independent opacity, samples coordinates and exports attributed JSON/CSV. AnalysisDashboard summarizes registered runs. Native source V1/V2 and ratios remain available. Analysis overlay URLs/bounds are wired into both map architectures and verified through component tests, schemas, TypeScript and the build. No browser, frontend visual server or screenshots were used for Phase 4. Review 2D/3D rendering, responsive layout, fullscreen and export usability manually after starting the app.

See [Phase 4 validation](../docs/PHASE4_VALIDATION.md).
