# LunaSpectra 5–7 minute demonstration script

This script assumes the evaluator has supplied the ignored raw Mendeley/PRADAN files, seeded the database and started the backend/frontend locally. It is a manual script; no automated browser capture is part of Phase 7.

## Main path

1. **Purpose (30 seconds).** Open Home. Say that LunaSpectra is an educational, provenance-aware explorer for Chandrayaan-2 data, not an official ISRO/NASA report or a mineral-discovery engine.
2. **Authenticity and source separation (45 seconds).** Open Data Sources. Point out the Mendeley CLASS/XSM archive (real spectra, no usable coordinates) and PRADAN (real geolocated raster products). Explain that only PRADAN supplies map coordinates.
3. **Open the Explorer (45 seconds).** Open `/explorer`, keep the default 3D Moon, and mention 3D/2D switching, camera presets, coverage mode and the validated 12-layer catalogue.
4. **Select a verified example (45 seconds).** Use latitude `29.20853`, longitude `-60.48671` or the repository’s Example Locations control. Confirm the selected coordinate and native pixel metadata.
5. **Read V1 and V2 correctly (60 seconds).** In Overview/Composition, select a V1 element such as Al and show the numeric `wt%` value. Switch to the matching V2 layer and show coverage/colour only; explicitly state that V2 colour is not an exact abundance. If a value is unavailable, show the null/nodata state and say that missing data is not zero.
6. **Composition and All Layers (45 seconds).** Open Composition, then All Layers. Point out five V1 numeric layers, five V2 visual layers and two L1.5 ratios. Explain that ratios are dimensionless line-intensity ratios and the five elements are not normalized to 100%. Mention Na’s shifted grid and shorter period.
7. **Exploratory analysis (60 seconds).** Open Analysis, select the recorded Tier A run if available, and show the coordinate result, cluster and anomaly ranking. Explain spatial-block evaluation, `k=2`, dataset-relative rankings and that clusters are not geological units and anomalies are not discoveries.
8. **Generate a report (60 seconds).** Open Report from the selected location, choose Summary or Technical, keep only available sections, preview, generate/download PDF and evidence JSON. Show the checksum/evidence manifest and explain that the report carries provenance and limitations but is a LunaSpectra educational output.
9. **Close with limitations (30 seconds).** Mention sparse coverage, missing per-pixel uncertainty/quality flags, non-geolocated Mendeley observations, Na period/grid differences, incomplete composition and no public deployment claim.

## Fallback path

If WebGL is unavailable, switch to the 2D Leaflet mode and use the same coordinate and layer workflow. If the ML artifact is unavailable, open Analysis to show the explicit unavailable/deferred state; continue with verified V1/V2/ratio sampling and report provenance. Do not substitute fabricated values, screenshots or model results.

## Before the demonstration

- Run `python backend/scripts/verify_data.py` and confirm the required PRADAN products are present.
- Seed the SQLite runtime database and, if demonstrating ML, confirm the registered run/artifacts are available locally.
- Set `VITE_PUBLIC_APP_URL` only if a genuine reachable public URL exists; otherwise keep the local explorer link.
- Record the exact local commit and test status in the evaluator sheet.
