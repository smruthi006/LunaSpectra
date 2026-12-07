# Phase 5 location-report validation

## Corrective PDF layout review (2026-12-07)

This is a new corrective commit after `b783e204d21357b8ec1218d991492f7cde95b8e1` on `feature/location-report-generator`; the original implementation record and its hashes below remain historical. Starting tree was clean and the original Phase 5 commit was present. Backend code, APIs/schemas, scientific values/templates, Phase 4 algorithms/results, source artifacts and hash algorithms are unchanged.

The primary reproduction was the user's eight-page `LunaSpectra_Location_30.070N_116.150E_2026-12-07_8FA6140F3D.pdf`. All eight pages were rendered at 150 DPI and inspected before source changes. Observed defects: duplicate cover title/header, overlapping wordmark/tagline, incorrect image-fallback explanation, raw timestamps/long run IDs, inconsistent brand headers (absent on pages 2/3/5/6/8 in this rendering), repeated ratio warnings, arbitrary hyphenation, raw methodology JSON, provenance hash overflow, tiny artifact hashes, unexplained code paragraphs and unqualified localhost links/QR. Footer numbers/identity existed and were preserved.

Root causes were the cover reusing an internal page template; unconstrained flex sizing in the shared header; mixed-size text inheriting unsuitable line metrics in logo/coordinate-card blocks; unbroken hashes in equal-width cells; generic JSON stringification in visible metadata; unconditional fallback text; and origin-only QR generation. Fixed dimensions/positions, explicit line heights, space wrapping, scoped display helpers and typed public/local URL resolution correct presentation without changing evidence contracts.

### Current quality gates

| Gate | Corrective result |
| --- | --- |
| Ruff / Mypy | Passed; 47 backend app files checked |
| Complete backend Pytest | 60 passed |
| Complete frontend Vitest | 129 passed in 16 files; no tests weakened/skipped |
| ESLint / TypeScript | Passed |
| Production build | Passed; lazy font-bearing renderer size advisory |
| Prettier write/check and `git diff --check` | Passed |
| PDF metadata, font, text, bounds and integrity checks | Passed alongside all-page visual inspection |

New tests cover cover/header/fallback structure, UTC dates, software/preprocessing labels, scientific interpretation deduplication without mutation, short/chunked hash reconstruction, warning meanings, ratio-warning grouping, safe printed labels, local/public URL/QR semantics, default local QR-off/public QR-on, actual public QR data, ASCII normalization and embedded-font resources. Backend regressions still compare report results to original source/analysis APIs. Existing Starlette and jsdom chart diagnostics are non-failing environment warnings.

### Corrected PDF verification

Direct service calls reproduced latitude `30.07010`, longitude `116.14990`, primary run `tier-a-34d4bcf53ee2074c4c8f` and UTC generation instant `2026-12-07T14:39:37.594573+00:00`, without a live server/browser. The supplied cover visualization was extracted from the PDF with `pdfimages`; no new browser capture was made. A Summary without an image additionally exercised the coordinate-card state. All output PDFs/PNGs/evidence/logs stayed in ignored `tmp/pdf-phase5-layout-review/`.

The technical report ID exactly matches the supplied report: `LS-20261207-30N116E-8FA6140F3D`. Its factual payload SHA-256 is unchanged: `7ce1e64eb9b3e5ec6afeba12b40b154cbb094465849d26c8e563234b046c156e`. Al `17.461170196533203`, Fe `5.931389808654785`, Mg `3.512890100479126`, Si `17.836660385131836` wt% remain native values; Na remains null/nodata. Native indices, Cluster 1, score/rank/percentile, all source/model hashes and scientific wording remain from the original evidence.

| Output | Pages | Bytes | Full evidence JSON SHA-256 | Final PDF SHA-256 |
| --- | --- | --- | --- | --- |
| Corrected Technical with supplied image, local QR off | 11 | 1,012,274 | `4cb326e0539bfcd29ae9b30043c9a8ff43cfee6e63e2bd42b4ad5d607c33249e` | `ddbfb7f2131af7ddb073ffec74907e1d24eeb0e7e3c98bff0b7b4a1a77d4a844` |
| Corrected Summary without image/QR | 4 | 57,581 | `61690a77dd41b946040827b73dae3041a8d01d7792d22dec4178ca3238db0bc9` | `ebc4fbaa66234209e31565256e37ddd04398dc30cbe052b7b8baadae77a7b448` |

The factual fingerprint stays identical to the supplied case. Companion-file hashes vary from the supplied generation because its optional QR/image bytes differ; the same corrected evidence options remain stable across layout-only iterations. Final PDF hashes necessarily change when the PDF layout changes. The SHA-256 algorithms/scopes and post-generation PDF/checksum protocol are unchanged.

`pdfinfo` confirms A4 (`595.28 x 841.89 pt`), PDF 1.3, title Lunar Location Analysis Report, author LunaSpectra, creator LunaSpectra reports 5.0.0, original generation instant, no JavaScript/forms/encryption, and untagged output. `pdffonts` confirms all five Noto faces are embedded subsets with Unicode mappings. Upstream TTF weights 400/500/600/700 and mono 400 were inspected; the official OFL and source hashes are bundled. Poppler font warnings were reproduced in the original, then eliminated in the corrected outputs, without silencing stderr or changing system font configuration.

`pdftotext` confirms one primary cover title, human-readable UTC cover time, exact ISO times/full run ID only in the technical appendix, all section headings, exact ISRO/ISSDC acknowledgement, all per-page footer numbers/IDs, grouped full hashes, retained ratio/ML statements, local-only link notices and no printed raw localhost URL or raw methodology JSON. Per-page text bounds supplement the following visual review.

| Corrected technical page | 150-DPI PNG inspection result |
| --- | --- |
| 1: Cover | Single title; separate mark/wordmark/tagline; three-line image caption; no fallback note; readable UTC/run metadata and local link; footer clear |
| 2: Composition | Chart/table aligned; Na omitted from bars and shown unavailable; dates/units/interpretations readable; consistent brand header |
| 3: Ratios and interpretation | One shared Band-2 warning; readable two-column interpretation; no arbitrary word hyphens; clear header/footer |
| 4: ML | Cards, profile table and qualifications fit; values/rank/flag unchanged; readable human UTC registration time |
| 5: Methodology/configuration | Human labels and aligned model/spatial tables; no JSON; parameters retained |
| 6: Software/preprocessing/PCA | Relevant runtime versions, readable settings, PCA variance and metrics table fit without clipping |
| 7: Provenance | Source IDs/dates/grid references legible; shortened hashes stay inside cells with full-hash reference |
| 8: Limits/sources | Exact acknowledgement; safe link label/local status; grouped JSON hash and readable glossary; no URL overflow |
| 9: Appendix metadata/native samples/source hashes | Full IDs/exact times and original sample indices; grouped hashes fit in protected rows |
| 10: Source/artifact continuation | Repeated table headers; full hashes in balanced two-line groups; alternating rows stay inside page bounds |
| 11: Artifact continuation/warnings | Repeated artifact header; explanatory warning table and coordinate context; readable font size and footer separation |

All four final Summary pages were also inspected: the coordinate card's coordinate/convention no longer overlap; composition retains missing-value semantics; ML and both ratio interpretations fit one page; limits/sources/integrity fit the final page after removing duplicate cluster/anomaly paragraphs already on the ML page. No overlap, clipping, overflowing table cells or unreadably small body/table text was observed in either reviewed reproduction. Footer identity text remains a deliberately smaller 7.5 pt; table/hash text is at least 8 pt.

### Hygiene and remaining review

Only source, tests, documentation, example environment configuration and legitimate OFL font assets are committed. Generated reports, rendered page PNGs, QR/evidence/checksum outputs, raw/processed/model/DB/environment/dependency/build/cache/log paths remain untracked/ignored; the temporary Node renderer bundle is removed. Original user PDF, NASA assets and historical screenshots are preserved. No amend, force-push, automatic PR creation or merge is used.

The bundled-font lazy generation chunk is approximately 5.07 MB minified / 2.26 MB gzip; this is a generation-time transfer tradeoff. PDF remains untagged and PDF/UA compliance is not claimed. Further user review may check different PDF viewers, assistive technology, print output, arbitrary custom titles/data combinations, mobile builder behavior and QR reachability after configuring/deploying a public frontend. These are not claims of live browser verification.

All required PDF render-and-inspect work was completed using Poppler page PNGs. No live browser test, browser screenshot, DevTools or computer-use session was performed.

## Original b783e204 implementation validation (historical)

Date: 2026-12-07. Branch: `feature/location-report-generator`. Starting tree was clean at `835261e`, after the Phase 4 analysis UI hotfix was merged into develop. Phase 4 implementation and hotfix ancestry were confirmed before edits. This feature adds reporting; Phase 4 ML source, parameters, data and verified results were not modified.

## Automated quality gates

| Gate | Result |
| --- | --- |
| Ruff `check backend` | Passed |
| Mypy, backend app | Passed, 47 source files |
| Pytest, complete backend suite | 60 passed (28 report cases + 32 existing cases) |
| ESLint | Passed |
| TypeScript | Passed |
| Vitest, complete frontend suite | 103 passed in 14 files (31 new cases + 72 existing cases) |
| Production build | Passed; lazy renderer size advisory remains |
| Prettier write and check | Passed |
| `git diff --check` | Passed |

Commands used the repository `.venv` and `npm.cmd`. Pytest basetemp/cache and logs were placed in ignored workspace `tmp/` because system-temp permissions are restricted. The existing Starlette/httpx deprecation and jsdom canvas/Recharts layout diagnostics are non-failing test-environment warnings; no tests were weakened or skipped.

Backend tests use synthetic dual-version rasters and the unchanged Phase 4 synthetic analysis fixture. Cases cover valid/invalid coordinates, finite bounds, normalization, strict options, unsupported mode, unsafe/oversized/Unicode titles, path/extra-field rejection, unknown run, full/partial/empty/outside coverage, shifted Na grid/epoch, Al/Fe warnings, ratio units/secondary band, V2 null values, deterministic interpretation/fingerprint, provenance privacy, source disappearance and corrupted analysis assignments. Report assignments/scores/ranks/flags match the existing sample API exactly.

Frontend tests cover the coordinate-gated explorer entry, builder opening, Summary/Technical, selected ML run, unavailable sections, plain title validation, preview tables and warnings, progress/download readiness, render/collection retry, keyboard trap/Escape/focus restoration, URL release, missing chart bars, canonical JSON, known SHA-256 test vector, tamper sensitivity, safe filenames/manifests, full-precision URL restoration, local QR and image validation. Four genuine React PDF renderer tests cover Summary, Technical, partial/no-analysis/no-image, and local PNG embedding. Node checks PDF signatures, sizes, final-byte hashes, companion evidence hashes and conventional filename-matched checksum entries.

## Real local-data integration smoke checks

Direct service calls collected the current ignored local catalog at latitude `29.20853`, longitude `-60.48671`, run `tier-a-34d4bcf53ee2074c4c8f`. Generation timestamp was fixed at `2026-12-07T00:00:00+00:00` for these snapshots and origin was `http://localhost:5173`. No live server/browser was used. The installed esbuild CLI bundled the source renderer for Node; resulting PDFs, evidence and checksums stayed under ignored `tmp/`. The temporary bundle was removed before staging.

Native values retained in evidence: Al `8.768030166625977`, Fe `19.939149856567383`, Mg `6.508769989013672`, Na `0.3454900085926056`, Si `17.287559509277344` wt%. Al/Fe/Mg/Si sample at column 329/row 661; Na independently samples column 328/row 665. Source values, 12-product catalog and existing run registry were preserved.

| Mode | PDF bytes | CLI page count | Report ID |
| --- | --- | --- | --- |
| Summary | 24,767 | 4 | `LS-20261207-29N060W-A58987B289` |
| Technical | 48,037 | 8 | `LS-20261207-29N060W-A8A338BDBD` |

SHA-256 results for this generation (future timestamps/renderer versions can change file hashes):

| Scope | SHA-256 |
| --- | --- |
| Summary factual payload | `d40c68ead46a915d7568a5f44bc99c8174d4148ceb2446940458ab2aea6a0502` |
| Technical factual payload | `1e995536379eb7db3c4cdfb3c6f8f48ce37a79a0d8bdf17595c0c646da65c9ef` |
| Summary full evidence JSON | `99b760d9142d5f750a2c6d7ccc454b724a54ae128c4271adfbefa21b18127813` |
| Technical full evidence JSON | `6e69362b571d086f2300fa61bb1431ac421d590fa27cecc7fe4d5fbf924466a6` |
| Summary final PDF | `f6f840b9533bd6e7ad6a443f45c505766d0938862337b89f5329ebdec9d89b3d` |
| Technical final PDF | `7e69f43d4ca0fc586517fd1c986e92571493c3881dba5625eea25dcc12072021` |

Existing `pdfinfo` and `pdftotext -layout` confirmed readable A4 PDF 1.3 documents, title `Lunar Location Analysis Report`, author `LunaSpectra`, creator `LunaSpectra reports 5.0.0`, no JavaScript/forms/encryption and untagged PDFs. Extracted text checks confirmed all mode-specific headings, report IDs, page numbers, educational footer and short evidence hash on every page. Full evidence-file hashes appear in the document; final PDF hashes are supplied only in separate checksum files/UI. Extracted section text/metadata and page counts are structural checks, not visual layout verification.

## Hygiene and remaining manual review

Only code, tests, dependency manifests, documentation and original small SVG identity assets are included. Raw/interim/processed data, model outputs, Parquet, SQLite, dependency/build directories, caches/logs and sample reports remain ignored. Existing NASA assets and historical screenshot evidence were preserved. Existing JSON/CSV/PNG exports and source map/analysis APIs remain covered by the complete regression suites. No PR is created or merged automatically.

Optional ZIP packaging is deferred. Built-in fonts limit custom titles to printable ASCII. The PDF is untagged and PDF/UA compliance is not claimed. The heavy renderer is lazy-loaded but still incurs a generation-time download. Source uncertainty/quality gaps, Na alignment/epoch difference, product boundaries and exploratory unsupervised interpretation remain limitations. Deep links restore the coordinate/source explorer state; analysis-run selection on arrival uses the explorer's selector, while the report/evidence retains the exact run ID.

User-led review remains: check builder responsiveness/contrast/focus at real screen sizes; verify 2D, 3D and native/CSS fullscreen entry; inspect downloaded PDF typography/chart/table wrapping and optional visualization captions; scan QR on another device with an accessible deployment URL; verify downloaded hashes independently and inspect PDF assistive-technology behavior. These are manual review items, not automated failures.

Automated backend, frontend, schema, PDF-generation, evidence-integrity, and production-build checks were completed. Live browser and manual visual PDF verification were intentionally deferred at the user’s request.
