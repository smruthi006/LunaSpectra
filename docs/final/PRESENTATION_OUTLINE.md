# LunaSpectra presentation outline (8–12 slides)

Suggested duration: 8–10 minutes. Replace bracketed presenter labels with the team’s confirmed names.

| # | Main message | Evidence or visual needed | Speaker / note |
| ---: | --- | --- | --- |
| 1 | Why LunaSpectra exists | Title, one sentence, real-data scope | **Presenter 1:** Introduce the educational problem and four-person team. |
| 2 | Data provenance is part of the result | Two-source diagram: Mendeley non-geolocated observations vs PRADAN geolocated rasters | **Presenter 1:** Explain why the sources are intentionally not merged. |
| 3 | The verified product catalogue | Table showing 5 V1, 5 V2 and 2 L1.5 products | **Presenter 2:** Explain numeric, visual-only and ratio semantics. |
| 4 | From files to API | Architecture flow: verifier → SQLite/files → FastAPI → React | **Presenter 2:** Mention hashes, nodata and native grids. |
| 5 | Explore the Moon | Existing repository image only, accurately captioned, or live local app if manually reviewed | **Presenter 3:** Demonstrate 3D/2D modes, search, layer controls and coverage. |
| 6 | Read a coordinate scientifically | Verified sample coordinate `29.20853, -60.48671`; V1 numeric card, V2 coverage, ratio and nodata caveats | **Presenter 3:** Stress that colour is not abundance and missing is not zero. |
| 7 | Tier A exploratory analysis | Existing Phase 4 artifact/plot and run ID `tier-a-34d4bcf53ee2074c4c8f` | **Presenter 4:** Explain spatial blocks, `k=2`, rankings and non-geological interpretation. |
| 8 | Evidence-backed reports | Report workflow diagram, evidence JSON/checksum/PDF | **Presenter 4:** Show provenance, limitations and educational status. |
| 9 | Engineering quality | Test counts, verifier result, CI/Docker configuration status | **Presenter 1:** State exact current results and that Docker daemon/runtime remain unverified. |
| 10 | Limits and responsible next steps | Limitations list and Phase 8 optional work | **All:** No public deployment, no mineral discovery claim, manual review and team sign-off remain. |

## Presenter handoff

- Presenter 1: context, provenance and conclusion.
- Presenter 2: data products, pipeline and backend.
- Presenter 3: explorer interaction and coordinate interpretation.
- Presenter 4: ML, reports, validation and limitations.

Do not invent presenter names, screenshots, performance metrics or geological interpretations. Use only repository images with their existing capture labels; otherwise capture visuals manually after the team reviews the local build.
