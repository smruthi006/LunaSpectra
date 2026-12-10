# LunaSpectra release-readiness record

**Tested branch:** `feature/final-academic-delivery`  
**Tested commit:** `4068d40` (`docs(release): finalize LunaSpectra academic delivery`)  
**Phase 6 ancestor:** `ef7aa381522ece4fb9955077a77d9613ece0310f`  
**Decision:** release candidate for team review; not fully verified until the manual checklist and institutional details are complete.

## Validation record

| Check | Result |
| --- | --- |
| Backend Ruff | Passed. |
| Backend Mypy | Passed with `mypy --config-file backend/pyproject.toml backend/app` (50 source files). |
| Backend Pytest | Passed: **63 tests**, one Starlette/httpx deprecation warning, using a repository-local basetemp. |
| Frontend Prettier | Passed. |
| Frontend ESLint | Passed. |
| Frontend TypeScript | Passed. |
| Frontend Vitest | Passed: 161 tests across 21 files. |
| Frontend production build | Passed; Vite reports an existing large lazy report-renderer chunk warning. |
| Scientific data verifier | Passed: 12 present, 0 required missing, 0 optional missing, 0 invalid, 0 invalid analysis artifacts. |
| Non-browser smoke | Passed: **11/11** checks against temporary local backend/frontend services. No browser automation used. |
| Docker Compose config | Passed. |
| Docker image builds | Not executed: Docker daemon unavailable. |
| Live Compose runtime | Not executed: Docker daemon unavailable. |
| `git diff --check` | Passed before final documentation edits; rerun before commit. |
| Tracked-file hygiene | No raw mission data, databases, generated reports, build output, dependencies, credentials or `.env` files tracked; `.gitkeep` sentinels are intentional. |

## Manual checks still required

Complete [MANUAL_REVIEW_CHECKLIST.md](MANUAL_REVIEW_CHECKLIST.md): desktop/mobile pages, 2D/3D explorer, coordinate tabs/panel containment, V1/V2/ratio/nodata states, guided tour, presentation mode, fullscreen/comparison, report downloads/checksums, keyboard/focus, deep-link reload, Docker runtime if available and CI after the PR is opened.

## Known limitations and blockers

- Raw data must be supplied separately and is not redistributed by this repository.
- Public deployment, DNS/TLS, external secrets and remote reachability are not claimed.
- Mendeley observations have no usable coordinates; PRADAN products have sparse coverage and differing grids/epochs.
- No per-pixel uncertainty or verified quality flags are available.
- Tier A is exploratory; clusters and anomalies are not geological discoveries.
- Institutional template, guide, four student identities, IDs, contribution evidence and signatures are still required.

## Data and secrets hygiene

`.env` files, raw/interim/processed data, runtime SQLite, ML artifacts, report output, node modules and virtual environments are ignored. The committed manifest is metadata-only. Before release, inspect `git status`, `git diff --cached --stat`, `git ls-files` and the final diff for credentials or local paths.

## Release checklist

- [ ] Team fills the report title page, contribution matrix and acknowledgements.
- [ ] Team completes manual visual/accessibility review and records issues.
- [ ] Team reruns any available non-browser smoke and Docker checks.
- [ ] Team reviews the staged file list and confirms no generated/private files are included.
- [ ] Team opens the PR targeting `develop`; no PR, merge, tag or protected-branch push is created by this phase.
- [ ] After review/merge on `main`, an authorized maintainer may decide whether to create a release tag.

## Local Docker validation — 10 December 2026

The following validation was completed locally on Windows using Docker Desktop,
Docker Compose, the transferred scientific runtime dataset and the registered
Tier A analysis artifacts.

| Check | Result |
| --- | --- |
| Docker backend and frontend image builds | Passed |
| Docker Compose configuration | Passed |
| Live backend and frontend startup | Passed |
| Backend readiness after data provisioning | HTTP 200 |
| Production smoke test after seeding | Passed: 11/11 |
| Scientific data verification | 12 present, 0 missing required, 0 invalid |
| PRADAN database seeding | Passed |
| Tier A analysis registration | Complete; existing artifacts reused, no retraining |
| Explorer 3D globe and coordinate selection | Manually verified |
| Composition and All Layers panels | Manually verified |
| Analysis panel | Manually verified |
| Summary PDF generation | Successfully downloaded and inspected |
| Browser refresh and analysis persistence | Manually verified |
| Backend and frontend logs | Reviewed; no persistent startup errors observed |

Registered analysis run:
`tier-a-34d4bcf53ee2074c4c8f`

The successful smoke test was run against:
- API: `http://127.0.0.1:8000/api/v1`
- Frontend: `http://127.0.0.1:5173`

The data verifier reported:
`present=12 missing_required=0 invalid=0 analysis_invalid=0`

The application was subsequently stopped using `docker compose down`.
Persistent project data was preserved.

### Remaining checks

- Complete manual review of all pages, mobile layouts and accessibility.
- Verify the complete handover on a separate teammate machine.
- Review Git repository provenance and establish the correct branch before committing.
- Public hosting, DNS/TLS, external secrets and remote reachability remain unverified.

This record establishes successful local Docker validation only. It does not
claim public deployment or completion of the entire institutional submission.
