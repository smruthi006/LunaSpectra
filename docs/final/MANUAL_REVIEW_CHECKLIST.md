# Manual review checklist

Complete this checklist locally after starting the services. It is intentionally manual; Phase 7 performed no live browser automation, DevTools, Playwright, Selenium or automatic screenshot capture.

## Pages and responsive behaviour

- [ ] Home, Dashboard, Observations, Compare, Methodology and Data Sources at desktop width.
- [ ] The same pages at mobile width; navigation, tables, charts and focus remain usable.
- [ ] Explorer 3D and 2D modes; no clipped canvas or unexpected reset.
- [ ] Coordinate Insights tabs and panel containment; page scroll moves the whole workspace naturally.
- [ ] Guided tour and presentation mode.

## Scientific states and controls

- [ ] V1 numeric Al/Fe/Mg/Na/Si state shows `wt%` and native metadata.
- [ ] V2 state shows coverage/colour only and never an exact abundance.
- [ ] L1.5 ratio state shows dimensionless ratio semantics.
- [ ] Nodata/outside-coverage state remains null/unavailable, not zero.
- [ ] Na grid and shorter observation period are disclosed.
- [ ] Five-element values are clearly not normalized to 100%.
- [ ] Fullscreen, globe comparison, camera presets, graticule, history and deep-link reload.

## Reports, accessibility and release

- [ ] Report wizard opens from a selected coordinate and preserves the intended state.
- [ ] Summary and Technical PDF downloads render correctly; evidence JSON and checksum agree.
- [ ] Keyboard navigation, visible focus, tab/disclosure semantics and Escape handling.
- [ ] Shareable explorer link reloads at the selected coordinate/layer.
- [ ] Docker build and Compose runtime, if Docker Desktop becomes available.
- [ ] CI results are green after the Phase 7 branch is reviewed in the PR.

Record date, browser/device, reviewer and any issue link in the team’s submission record. Do not add unverified screenshots or claims to the README.
