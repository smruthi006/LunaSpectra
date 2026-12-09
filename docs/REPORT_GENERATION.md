# Lunar location reports (Phase 5)

Select a location in the 2D map or 3D globe and choose **Generate Location Report**. The builder receives the coordinate, source layer, selected analysis run and explorer state without coordinate re-entry. The selected analysis panel and fullscreen globe also expose the action. With no selection it is disabled with an explanation. Existing PNG, JSON and CSV exports remain available.

Configure the title, mode, evidence sections, QR and optional visualization; refresh the structured preview or generate a fresh snapshot. Download the PDF, evidence JSON and conventional `.sha256` checksum file. Files remain in the current browser session. ZIP packaging is optional and deferred; no ZIP dependency was added.

## Modes and document identity

| Mode | Default content | Verified local-data smoke scope |
| --- | --- | --- |
| Summary | Cover/executive summary, location and composition, exploratory ML/ratios, two-column interpretation, limitations and sources | 4 A4 pages |
| Technical | Summary evidence plus ratio/V2 coverage, recorded methodology/model parameters/spatial sampling, PCA variance, candidate-k metrics, detailed source provenance, glossary and optional technical appendix | 11 A4 pages in the corrected 30.07010 N / 116.14990 E reproduction |

Page counts depend on available evidence, title, options and optional image; pages are not padded to meet a quota. Technical options can omit methodology or the appendix. Unavailable ML produces a concise availability statement. Summary mode condenses provenance; full records remain in evidence JSON.

`LocationReportDocument.tsx` renders native text, vector artwork, charts and tables with `@react-pdf/renderer`. It uses A4 margins, consistent section headers, numbered footers, report ID, short evidence-file hash, navy/cool-grey/cyan/violet styling and amber warnings. Composition bars carry raw wt% values, a zero origin, labels, units and warning markers. No elements are normalized to 100%. Technical tables compare selected values to verified source medians/ranges and cluster/dataset medians without inventing abundance percentiles.

The original transparent crescent/spectral-line wordmark is in `frontend/src/assets/lunaspectra-logo-{light,dark}.svg`; [branding notes](../frontend/src/assets/BRANDING.md) document its MIT project licence. The PDF draws the same motif with native vectors. It includes no official ISRO/NASA insignia and no endorsement claim. Locally bundled Noto Sans Regular/Medium/SemiBold/Bold and Noto Sans Mono are embedded under the separate [SIL OFL licence](../frontend/src/assets/fonts/OFL.txt), with [source/weight/checksum records](../frontend/src/assets/fonts/README.md). No external runtime font request is made in production. Titles retain the existing printable-ASCII validation. Unsupported punctuation is normalized only for display; evidence preserves source text and precision.

The builder and PDF renderer are separate lazy imports. The renderer is loaded when generating a report. Embedded fonts increase its minified chunk to approximately 5.07 MB (2.26 MB gzip), producing Vite's size advisory. This cost is paid at generation, outside initial explorer/preview loading, and enables deterministic offline font embedding without the Poppler base-font fallbacks observed in the supplied PDF.

## Corrected layout and typography

The cover has one primary title, one horizontal crescent/wordmark block and a separately positioned tagline. It omits the repeating internal header. Its UTC timestamp is human-readable, and the run ID is shortened; exact timestamps and full run ID remain in evidence/technical appendix. A visualization has a three-line caption; the coordinate-card fallback and explanation are rendered only without an image. The coordinate card reserves an explicit line height for its large coordinate text.

Every internal page, including appendix continuations, uses the same fixed-width brand header and a two-line section identity. Every page reserves bottom space for the fixed educational footer, report ID, grouped short hash and page count. Text wraps at spaces with automatic hyphenation disabled. Section headings reserve space for following content; table rows do not split, and column headers repeat on continuation pages. Summary uses a wider ratio-interpretation column and avoids repeating the same cluster/anomaly paragraphs on its limitations page; scientific wording and evidence are preserved.

Methodology presents relevant recorded software versions and preprocessing as labelled tables; scaler arrays/raw dictionaries remain in JSON. Main provenance shows the first 16 hash characters plus ellipsis. Appendix source/artifact tables use full hashes grouped into eight-character chunks, four chunks per line, at readable monospaced size. Codes are paired with explanations, and identical ratio auxiliary-band warnings are shown once with their product scope. Long explorer URLs are link targets rather than printed text. Page count may increase for readable provenance/appendices; tables are not shrunk to force eight pages.

## Evidence endpoint and schema

`POST /api/v1/reports/location-data` aggregates evidence, never renders HTML or trains models. It uses the existing database dependency, native raster sampling and analysis service. No backend report file or report table is created. Pydantic validates requests/responses and Zod validates the frontend boundary.

```json
{
  "latitude": 29.20853,
  "longitude": -60.48671,
  "analysis_run_id": "tier-a-34d4bcf53ee2074c4c8f",
  "report_type": "technical",
  "title": "Lunar Location Analysis Report",
  "include_abundances": true,
  "include_ratios": true,
  "include_analysis": true,
  "include_methodology": true,
  "include_technical_appendix": true,
  "explorer_state": {
    "view": "3d", "layer": "ch2_cla_l2_map_al_v1", "opacity": 0.85,
    "visual": "data", "grid": true, "preset": "custom"
  }
}
```

Latitude is finite in `[-90,90]`; longitude is finite in `[-360,360]` then normalized to `[-180,180)` (180 maps to -180). Required fields are latitude/longitude. Other backend defaults are summary mode, the standard title, all section options true, no run and default explorer state. The UI defaults technical appendix off in Summary and ML off without a run. Booleans are strict; extra fields, markup/control characters, script URI titles and local Windows paths are rejected. Title length is 1–100 after trimming (raw length also bounded). Layer IDs are bounded identifiers. A malformed request is 422; an unknown well-formed run ID is 404, including when its section is disabled.

The response has `schema_version: "1.0.0"` and `report_data_version: "5.0.0"`. Its contracts are [Pydantic](../backend/app/schemas/report.py) and [Zod](../frontend/src/reports/reportModel.ts). It includes coordinate/convention, validated request/state, deterministic executive interpretation, availability counts, abundance/ratio/visual profiles, analysis/PCA, methodology, source/model provenance, limitations, acknowledgements, glossary and evidence manifest.

Each numeric sample retains full validated source precision, unit, validity/coverage status, source product/version/level, observation window, native row/column, grid fingerprint, source SHA-256, source median/range and boundary/uncertainty/quality metadata. Visual samples always have `value: null`; coverage is separate from numeric validity. Model metadata contains small configuration, metrics, software versions, artifact basenames/checksums and sampled PCA coordinates only if the coordinate was already in the recorded projection sample. No full raster, assignment table, fitted model or full PCA point array is returned.

## Scientific rules and deterministic interpretation

- Al, Fe, Mg, Na and Si come only from numeric V1 Band 1. Missing products, nodata and unavailable sources remain null; missing chart bars are omitted and availability tables retain the missing rows. Na is independently sampled on its native affine transform and shorter epoch.
- Al/Si and Mg/Al are dimensionless X-ray line-intensity ratios, never wt%. Valid ratios have their own table and explanation; missing ratios produce a concise availability statement. The secondary ratio band is not verified uncertainty.
- V2 RGBA provides visual coverage only. It never supplies scalar abundance, calibration by colour or V2-minus-V1 differences.
- Run evidence reuses Phase 4 values and algorithms unchanged. Clusters are mathematical groups, ranks are dataset-relative, and product-boundary candidate flags can be withheld. Missing/corrupt assignment artifacts produce an explicit warning and withheld coordinate results while other report sections remain usable.
- Templates describe only available values, source boundaries, cluster-relative medians and verified anomaly rank/percentile. No LLM, external AI service, invented mineral/resource claim, supervised accuracy or scientific-importance score is used.
- Derived orbital measurements lack per-pixel uncertainty and verified quality flags. The element subset is incomplete and does not sum to 100%; Na grid/epoch differences, Al/Fe boundaries, spatial autocorrelation and lack of geological ground truth remain contextual limitations.

## Integrity protocol

Three distinctly scoped hashes avoid self-reference:

1. Backend `evidence_manifest.factual_payload_sha256`: sorted compact UTF-8 JSON of the validated factual response, excluding `report_id`, `generated_at_utc` and `evidence_manifest`. It remains stable for the same evidence/options. Report ID combines UTC time, coordinate and this fingerprint; time/ID are the only intentionally variable response fields.
2. Frontend evidence wrapper `evidence_hash.value`: SHA-256 of canonical `payload`, excluding the wrapper's `evidence_hash`. Payload includes the full backend response, render options, explorer link and optional visualization kind/caption/hash (never the image bytes). Recursive lexicographic key order, compact JSON, UTF-8, preserved array order and finite numbers are required. This is a payload fingerprint, not the full-file hash.
3. **Evidence JSON file SHA-256**: hash of the final wrapper bytes, embedded in the PDF in full, shortened in footers and shown in the UI. After PDF generation, SHA-256 of the final PDF bytes is shown in the UI and placed in a separate checksum file. The PDF never embeds its own final hash.

The generated checksum file uses the actual safe download filenames:

```text
<PDF_SHA256>  LunaSpectra_Location_...pdf
<JSON_SHA256>  LunaSpectra_Location_..._evidence.json
```

Names use fixed coordinate decimals/cardinals, UTC date and a bounded report-ID suffix, independent of the user title. To verify downloaded files, run `Get-FileHash -Algorithm SHA256 -LiteralPath '<filename>'` in PowerShell and compare the hexadecimal values to the checksum file. Recompute the wrapper payload fingerprint from canonical JSON separately if needed. PDF bytes/hashes may change across renderer versions; file checksums establish byte identity, not scientific validation or a digital signature.

The explorer URL whitelists view/layer/lat/lon/opacity/visual/grid/preset and strips unrelated query credentials. Set `VITE_PUBLIC_APP_URL=https://your-public-app.example` in `frontend/.env` before starting/building to use a configured public frontend origin for both QR and explorer link. Blank, malformed, credential-bearing and loopback/private-network configuration falls back to the current application origin with the label **Local explorer link** and a running-on-this-computer explanation. Local QR is off by default; explicitly enabled local QR is labelled **Local-only QR**. Public QR is enabled by default when a valid public origin is configured. The printed public link label is **Open this location in LunaSpectra**; no long raw localhost URL is printed. The example environment files document the setting; real environment files remain ignored.

`qrcode` encodes the selected URL locally. Coordinates retain full precision when explorer URLs are parsed/serialized so a report link does not silently round its sampling location. The model run is identified in report/evidence; the explorer currently uses its own run selector on arrival. The deep link remains available when QR is disabled. HTTPS or localhost is needed for Web Crypto in browsers. Configuring a public URL does not itself deploy the app or prove remote reachability.

## Optional images, privacy and accessibility

Generation succeeds without an image using a coordinate card. Optional captures are local application-generated PNG/JPEG, limited to 4 MiB, 8192 pixels per dimension and 16 million pixels total. Type/magic/declared dimensions are validated before rendering; malformed decoding fails with an actionable retry path. A 3D image comes from the existing framebuffer export. A 2D image is explicitly captioned as a raster overview, not a capture of the current map viewport. Images never provide scientific values, are not uploaded or persistently stored, and their bytes are omitted from evidence. Download object URLs are revoked after use.

No arbitrary HTML, `dangerouslySetInnerHTML`, external report uploader, report SaaS, API key or serialized model is introduced. Source paths are whitelisted out; nested metadata filters remove path/secret/token/auth/environment keys and redact local path text. Existing analysis artifact confinement/checksum guards remain in force. Backend errors expose safe messages, not internal traces. The browser origin supplies the local explorer link; it is not sent to a third-party QR service.

The modal has labelled controls, title error association, focus entry/trapping/restoration, Escape/return controls, scroll-lock cleanup, disabled-section explanations, named live progress and retry errors. Structured HTML preview, labelled tables and evidence JSON supplement PDF charts. Warnings use text/markers as well as colour. No motion is introduced. PDF/UA and tagged-PDF accessibility are **not** claimed; CLI metadata confirms the current PDF is untagged.

## Acknowledgements and verification

Every report includes exactly:

> We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC).

It also includes PRADAN, NASA SVS CGI Moon Kit/LROC attribution, the LunaSpectra repository, student-project context and no endorsement. Mendeley's separate non-geolocated spectra are explicitly not used in these coordinate reports.

See [Phase 5 validation](PHASE5_VALIDATION.md) for exact test counts, smoke hashes, all-page Poppler render review and remaining accessibility/device checks. No browser screenshot, review PNG or sample PDF is tracked.

Automated backend, frontend, schema, PDF-generation, evidence-integrity and production-build checks were completed. The corrective task rendered and visually inspected all 11 technical pages and all four Summary pages at 150 DPI. Live browser testing and browser screenshots remain intentionally excluded at the user's request.
