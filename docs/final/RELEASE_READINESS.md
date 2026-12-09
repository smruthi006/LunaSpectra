# LunaSpectra release-readiness record

**Tested branch:** `feature/final-academic-delivery`  
**Tested commit:** Phase 7 working tree before final commit; commit hash is filled after commit  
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
