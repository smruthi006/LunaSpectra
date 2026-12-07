# Authoritative References

## Phase 5 implementation references

- [React PDF documentation](https://react-pdf.org/) — native React document/text/SVG rendering; installed renderer version 4.9.2 is recorded in the lockfile.
- [node-qrcode project](https://github.com/soldair/node-qrcode) — local QR encoding, installed version 1.5.4.
- [Web Crypto digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) — browser SHA-256, secure-context requirement.
- [NASA SVS CGI Moon Kit](https://svs.gsfc.nasa.gov/cgi-bin/details.cgi?aid=4720) and [ISSDC PRADAN](https://pradan.issdc.gov.in/pradan/) — existing imagery/data attribution retained in reports, without endorsement.
- [Report implementation/integrity](REPORT_GENERATION.md), [Phase 5 automated validation](PHASE5_VALIDATION.md), [original logo licence notes](../frontend/src/assets/BRANDING.md). No official agency logo is embedded.

| Field | Value |
| --- | --- |
| **Document** | `docs/REFERENCES.md` |
| **Version** | `0.1.0` |
| **Status** | `Active — Updated for Phase 1 Mendeley & Phase 3B PRADAN CLASS Derived Maps` |
| **Owner** | `[Member 1 & Member 2 Placeholders]` |
| **Last updated** | `2026-12-07` |
| **Reviewers** | `[Faculty Guide Name Placeholder]` |

---

> [!NOTE]
> LunaSpectra prioritizes primary mission agencies, official archive portals, peer-reviewed instrument papers, and verified PDS4 labels. Unverified blog posts and invented citations are excluded.

---

## 1. Active Datasets & Mission Archive Portals

1. **Shyama Narendranath (Indian Space Research Organisation)** — *CLASS_CHANDRAYAAN2* (Version 1, published 30 October 2020), Mendeley Data, DOI: `10.17632/6mmd96j5bg.1`, License: CC BY 4.0. Source: <https://data.mendeley.com/datasets/6mmd96j5bg/1>
2. **ISRO Science Data Archive / PRADAN — CLASS Derived Level-2 Elemental Abundance Maps (v2: Al, Fe, Mg, Na, Si) & Documentation (`CLASS_USER_MANUAL_v1.1.pdf`, Shyama Narendranath, Netra S Pillai, Vaishali Sharan, Space Astronomy Group, URSC, ISRO, 30 December 2021):** Downloaded from PRADAN (`urn:isro:isda:ch2_cho:cla_derived:ch2_cla_l2_map_{al,fe,mg,na,si}_v2`). Portal: <https://pradan.issdc.gov.in/pradan>
3. **PRADAN — CLASS Level-1.5 Combined Line Intensity Ratio Maps (v1: Al/Si, Mg/Al):** Ravi kumar, Y. Rai, S. Srijan, A. Bansal, M. Goyal, Ameya V Singh, A. Kumar, H. Mhatre, S. Patidar (Indian Institute of Technology, Bombay, 2025), *Chandrayaan-2 Orbiter CLASS Payload Data Product - Line Intensity Ratio (Level 1.5) maps*, PDS4 labels (`urn:isro:isda:ch2_cho:cla_derived:ch2_cla_l1-5_map_{al-si,mg-al}_combined_v1`).
4. **Indian Space Research Organisation (ISRO) & Indian Space Science Data Centre (ISSDC):** Official portals <https://www.isro.gov.in> and <https://www.issdc.gov.in>.

---

## 2. Peer-Reviewed Instrument Literature (CLASS & XSM)

4. V. Radhakrishna, A. Tyagi, S. Narendranath, Koushal Vadodariya, Reena Yadav, Brajpal Singh, G. Balaji, Neeraj Satya, Akash Shetty, H. N. Suresha Kumar, S. Vaishali, Netra S. Pillai, S. Tadepalli, Venkata Raghavendra, P. Sreekumar, Anil Agarwal, and N. Valarmathi, **"Chandrayaan-2 Large Area Soft X-ray Spectrometer"**, *Current Science*, Vol. 118, No. 2, pp. 219–225 (January 25, 2020). DOI: `10.18520/cs/v118/i2/219-225`
5. M. Shanmugam, S. V. Vadawale, et al., **"Solar X-ray Monitor onboard Chandrayaan-2 Orbiter"**, *Current Science*, Vol. 118, No. 1, pp. 45–51 (January 10, 2020). *(Exact full author list and DOI to be verified from the downloaded Current Science / ISSDC publication archive in Phase 2.)*
6. **Peer-reviewed CLASS-derived elemental-abundance publications & calibration papers** — *To be verified and appended in Phase 2 once specific derived products are selected from ISSDC / PRADAN.*

---

## 3. Official Lunar Basemap Providers

7. **NASA Scientific Visualization Studio (SVS) & Lunar Reconnaissance Orbiter Camera (LROC) Team** — *CGI Moon Kit* (SVS Visualization ID `4720`, `https://svs.gsfc.nasa.gov/4720/`), asset `lroc_color_2k.jpg` (`2048×1024`, Hapke-normalized LROC WAC mosaic, centered on `0°` longitude), used solely for educational spherical 3D surface visualization in [`frontend/public/textures/moon/lroc_color_2k.jpg`](../frontend/public/textures/moon/lroc_color_2k.jpg) without implying endorsement.
8. **USGS Astrogeology Science Center / NASA / LROC Team (Arizona State University)** — Lunar Reconnaissance Orbiter Camera (LROC) Wide Angle Camera (WAC) Lunar Global Mosaic & planetary mapping services.
8. M. S. Robinson et al., **"Lunar Reconnaissance Orbiter Camera (LROC) Instrument Overview"**, *Space Science Reviews*, Vol. 150, pp. 81–124 (2010).

---

## 4. Technical Standards (To Be Linked as Implemented)

9. **PDS4 Standards Reference** — NASA / Planetary Data System XML label specification (exact version to be matched to downloaded Chandrayaan-2 bundle labels in Phase 2).
10. **RFC 7946 — The GeoJSON Format Specification** (for `/api/v1/map/observations`).
11. **Conventional Commits Specification (v1.0.0)** — Commit message standard used in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Phase 4 method references

- [scikit-learn KMeans API](https://scikit-learn.org/stable/modules/generated/sklearn.cluster.KMeans.html): initialization, convergence and seed parameters.
- [scikit-learn IsolationForest API](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html): scoring and contamination semantics; implementation pins 1.8.0 and records software versions.
- [Adjusted Rand index](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.adjusted_rand_score.html): permutation-invariant comparison of partitions.
- [RobustScaler](https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.RobustScaler.html) and [PCA](https://scikit-learn.org/stable/modules/generated/sklearn.decomposition.PCA.html).
- Source acknowledgements and genuine PRADAN product checksums remain in [PRADAN inventory](PRADAN_MAP_INVENTORY.md). These software references do not constitute geological validation.
