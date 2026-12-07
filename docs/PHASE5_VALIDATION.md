# Phase 5 location-report validation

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
