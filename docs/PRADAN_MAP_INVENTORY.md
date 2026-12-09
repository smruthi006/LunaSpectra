# PRADAN CLASS Derived Map Inventory

| Field | Value |
| --- | --- |
| **Document** | `docs/PRADAN_MAP_INVENTORY.md` |
| **Status** | `Active — Verified Against Downloaded PRADAN GeoTIFF/XML Files` |
| **Source Directory (git-ignored)** | `data/raw/pradan_class/derived_maps/` (`7` L2 v2 + L1.5 pairs) & `data/raw/pradan_class/derived_maps_v1_numeric_candidate/` (`5` L2 v1 numeric pairs) |
| **Supporting Manual (git-ignored)** | `data/raw/pradan_class_docs/CLASS_USER_MANUAL_v1.1.pdf` (`8,242,115` bytes, SHA-256 `bbbeb9...` / verified exact copy) |
| **Source Archive** | ISRO Science Data Archive / PRADAN Chandrayaan-2 CLASS (`https://pradan.issdc.gov.in/pradan/`) |
| **Last Verified** | `2026-12-07` |

> [!NOTE]
> **Required Acknowledgement:** "We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC)."
> Raw GeoTIFF, XML, and PDF files reside strictly in git-ignored `data/raw/` and are inspected locally by running `backend/scripts/inspect_pradan_maps.py`.

---

## 1. Summary Counts

- **Total verified source files:** `24` (`12` GeoTIFFs + `12` matching PDS4 XML labels across `derived_maps/` and `derived_maps_v1_numeric_candidate/`)
- **Active validated layers (`valid_with_warnings`):** `12` (`0` silent failures, `0` unverified layers activated)
- **L2 Numeric Elemental Abundance Maps (`v1`):** `5` (`Al`, `Fe`, `Mg`, `Na`, `Si` — genuine Band-1 `float32` `wt%`; **no Calcium `Ca` map downloaded**)
- **L2 Visual Overlay Maps (`v2`):** `5` (`Al`, `Fe`, `Mg`, `Na`, `Si` — finer `3000 x 3000` RGBA orbital-track visuals spanning a longer period; scalar `wt%` intentionally withheld)
- **L1.5 Line Intensity Ratio Maps (`combined_v1`):** `2` (`Al/Si`, `Mg/Al`)
- **Total valid pixels across all 12 active layers:** `16,228,221` (`1,873,073` across L2 `v1` + `14,355,148` across L2 `v2` & L1.5)

---

## 2. File & Checksum Inventory (GeoTIFF + XML Pairs)

| Product ID | GeoTIFF Size (B) | GeoTIFF SHA-256 | GeoTIFF MD5 (matches XML) | XML Size (B) | XML SHA-256 | Status |
| --- | ---: | --- | --- | ---: | --- | --- |
| `ch2_cla_l2_map_al_v2` | `36,024,394` | `8a9a0c836193b10cdbc84b43e98c35710acb0552e3688ad6b85bd2743c7e30df` | `65d6d0d2a041b5af71bb6ac21b39c867` | `4,218` | `e8bdc949e2fd4d8a8cddf43458fe525e28ecf7fddc5e9f6e7e7799f853e14487` | `valid_with_warnings` |
| `ch2_cla_l2_map_fe_v2` | `36,024,394` | `5f96d46f313d640ab07cd8906d4a80dd719555910ea529f23430e6601e3fac6c` | `5b5fa12cf1b8d33f46ceea1ceccc04c1` | `4,213` | `3ed0118dee0d3939ece27741d1479ac25ea18c2174cb7dcf3d13f977d975c24c` | `valid_with_warnings` |
| `ch2_cla_l2_map_mg_v2` | `36,024,394` | `b6dd7027270335e667f8abcf1b7abd54a0bb0e1930be8fac74aa749faf3a3e80` | `02713e503df1c50159e53404e6a2308c` | `4,218` | `3bef15ca8ddb4532434e62fcb198ffe507e4434c5bb613a4a5a965883064ba56` | `valid_with_warnings` |
| `ch2_cla_l2_map_na_v2` | `36,024,394` | `b9fc0fe38cad4e9a539b29ef5db14e4a270903056cba3eae68aa6c4daa39b40b` | `90fb79aff8e11f9e4d816efd6e947b96` | `4,215` | `0066efac735c471104cacd0e7e36f1370883e23cba6c927a6247e882cc4fd08b` | `valid_with_warnings` |
| `ch2_cla_l2_map_si_v2` | `36,024,394` | `7a9d8a4672fd389dc73a108a2839d6430b178efaade6ba4ac8f98a0373f510c1` | `147133fe508d8b0bd05866bc17757f42` | `4,216` | `2b62eb83f08fe1683fcd660d6e252259877ff61c47f851fc5f533b9202ac78d5` | `valid_with_warnings` |
| `ch2_cla_l1-5_map_al-si_combined_v1` | `16,783,755` | `2f022f40fab5459a80593e342fdea591d98fb767ca31293ca6c152355220ab84` | `bdbc13216205158231f2f15d4ce861ff` | `4,751` | `fe61ddb6ab34e3e807db2cfcd221dcf1a12d71f3dc5c7ce9709c2ded0be1dc83` | `valid_with_warnings` |
| `ch2_cla_l1-5_map_mg-al_combined_v1` | `16,783,755` | `264205b0314ce163d5f9fb15ecf8f4b9fe7715e91804d8cceaf831dbb41733ab` | `4117b2e4f4e5c2f25af5ba29e3bd5a02` | `4,751` | `7b8cad532ecfefc3c43c0894de2bbad911accda608be3baa93a301be06f16ac2` | `valid_with_warnings` |
| `ch2_cla_l2_map_al_v1` | `8,006,378` | `f4f3ea6e3a08ff2b12cf335434f21d1d6126284c27e01ec725c9d938099afa9c` | `a290adf3470bf22515f61345f96d101c` | `4,217` | `0eace3fdf73bd8af43b71772d0c52a462162237ea3b3e50f516291853be71021` | `valid_with_warnings` |
| `ch2_cla_l2_map_fe_v1` | `8,006,378` | `1ac8cc5935bd20e254c115f618ad5405e41bb0a480d73b30d5d36f7a866deb0c` | `dc7b9c988a88bf536ff448e2ffeed976` | `4,213` | `1a82f921e551968876751ca2d1d239c29a3adf7c24039a5b9fd718d97061b202` | `valid_with_warnings` |
| `ch2_cla_l2_map_mg_v1` | `8,012,736` | `0727a5e0f287c8c3ed2d4aa9dcebe768edeef093f0fe44ea0cc865615368ed77` | `973c6b653f661de1551a2a57beeffeb7` | `4,218` | `86628686ee3cc92c09fd1c3c9d303e69b2af9bad21b1c7d5a86aa289c0cc1b08` | `valid_with_warnings` |
| `ch2_cla_l2_map_na_v1` | `8,006,378` | `9a51364b064b0929cb5a5fbc9af7f75f05ee0d5c3552b2d9aa1fd78c08a1f8d1` | `50052e0c93b08a53ee54361bea24466f` | `4,214` | `f192e9db5f13678bc37bbef86b1473c9ed1fa922dd0ebba6d1a92c5b4106b015` | `valid_with_warnings` |
| `ch2_cla_l2_map_si_v1` | `8,006,378` | `8500a3ac23d7cf5df0fa7e1e6665ecd63c4efb3a82b54b3633dcf58035886e05` | `afc9c5cfdb4569b5c5ec4170a05ed824` | `4,216` | `8f7668ab8c864368821b6a0694a82cef0a47724fde7d06ed3afcd5e33b56f4b9` | `valid_with_warnings` |

---

## 3. Raster Geometry, Coverage & Statistical Characteristics

### Group 1 — Level 2 (`v2`) Abundance Overlay GeoTIFFs
- **Dimensions & Format:** `3000 x 3000`, `4` bands (`red, green, blue, alpha`), `uint8`, uncompressed strip layout (`block_shape=(1, 3000)`), no overviews.
- **Bounds (`W, S, E, N`):** `(-179.673996, -88.186699, 179.852005, 87.998596)` degrees (`res = 0.119842° x 0.058728°`).
- **Temporal Interval (XML):** `2021-04-01T00:00:00.000Z` to `2023-05-31T23:59:59.999Z`.
- **Nodata Mask:** `nodata_value = None`; Band 4 (`alpha = 0` vs `alpha = 255`) defines invalid vs valid orbital tracks.
- **Critical Encoding Finding:** These GeoTIFFs store **pre-rendered RGBA display colors** rather than scalar `wt%` floats, with no embedded colorbar LUT limits. Quantitative `wt%` values (`valid_min/max/mean/median/stddev`) are therefore stored as `null` in canonical metadata rather than falsely interpreting RGB bytes `[30..252]` as `wt%`.

| Product ID | Valid Pixels | Nodata Pixels | Coverage % | Band-1 Red DN Diagnostics (Min / Max / Mean / Median / Stddev — *display only, not wt%*) |
| --- | ---: | ---: | ---: | --- |
| `ch2_cla_l2_map_al_v2` | `2,206,613` | `6,793,387` | `24.5179%` | `30.0 / 252.0 / 105.88 / 90.0 / 68.96` |
| `ch2_cla_l2_map_fe_v2` | `2,196,024` | `6,803,976` | `24.4003%` | `30.0 / 252.0 / 65.06 / 56.0 / 41.49` |
| `ch2_cla_l2_map_mg_v2` | `2,189,984` | `6,810,016` | `24.3332%` | `30.0 / 252.0 / 69.86 / 47.0 / 52.28` |
| `ch2_cla_l2_map_na_v2` | `1,515,062` | `7,484,938` | `16.8340%` | `30.0 / 251.0 / 63.80 / 56.0 / 38.86` |
| `ch2_cla_l2_map_si_v2` | `2,192,385` | `6,807,615` | `24.3598%` | `30.0 / 252.0 / 103.13 / 90.0 / 60.12` |

### Group 2 — Level 1.5 (`v1`) Combined Line-Intensity Ratio GeoTIFFs
- **Dimensions & Format:** `2048 x 1024`, `2` bands (`float32, float32`), uncompressed (`block_shape=(1, 2048)`), `nodata = 9999.0`.
- **Bounds (`W, S, E, N`):** `(-180.0, -90.0, 180.0, 90.0)` degrees (`res = 0.17578125° x 0.17578125°`).
- **Temporal Interval (XML):** `2019-11-01T00:00:00.000Z` to `2024-07-31T23:59:59.999Z`.
- **Citation (XML):** `Ravi kumar, Y. Rai, S. Srijan, ... Indian Institute of Technology, Bombay` (`2025`, Line Intensity Ratio Level 1.5 maps generated by winning team of IIT Intertech competition from CLASS L1 data).
- **Band Semantics:** Band 1 contains quantitative `float32` line-intensity ratios; Band 2 is an unlabelled `float32` secondary array with an identical nodata mask (preserved on sampling without assuming its physical definition).

| Product ID | Valid Pixels | Nodata Pixels | Coverage % | Valid Min | Valid Max | Mean | Median | Stddev | p2 / p98 (Display) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `ch2_cla_l1-5_map_al-si_combined_v1` | `2,064,603` | `32,549` | `98.4479%` | `0.64987` | `14.78928` | `1.44330` | `1.48815` | `0.27574` | `0.86740 / 1.85469` |
| `ch2_cla_l1-5_map_mg-al_combined_v1` | `1,990,477` | `106,675` | `94.9133%` | `0.27657` | `2.02080` | `0.75624` | `0.70555` | `0.19936` | `0.48490 / 1.27648` |

### Group 3 — Level 2 (`v1`) Numeric Elemental Abundance GeoTIFFs
- **Dimensions & Format:** `1000 x 2000` (columns x rows), `1` band (`float32`), `nodata = 0.0`, genuine scalar weight percentage (`wt%`).
- **Grid Alignment & Temporal Split:**
  - `Al, Fe, Mg, Si` (`2021-04-01` to `2022-08-31`) share an **identical** `1000 x 2000` affine grid (`bounds [-178.595001, -88.146599, 179.852005, 87.206596]`, `res 0.358447° x 0.087677°`), yielding **`441,039`** zero-resampling co-located valid pixels (ML Tier A).
  - `Na` (`2021-04-01` to `2022-05-31`, shorter epoch) uses a **shifted** `1000 x 2000` affine transform (`dx = 0.3580°`, `dy = 0.0866°`, origin `(-178.142°, 86.849°)`), yielding `102,538` coordinate-aligned valid pixels with `Al/Fe/Mg/Si` (ML Tier B). **Never stack `Na` with `Al/Fe/Mg/Si` by raw row/column index.**
- **Known Range Constraints & Missing Metadata:** `Al` may be capped at `20.0 wt%`; `Fe` may be clamped to `[1.0, 20.0] wt%`; neither V1 nor V2 provides per-pixel uncertainty rasters or verified quality-flag rasters. Because Oxygen and unmapped elements (e.g., Ca, Ti) are excluded, these five values are not a complete mass balance and must not be rescaled to `100%`.

| Product ID | Valid Pixels | Coverage % | Observed Valid Range (`wt%`) | Temporal Window | Scientific Notes |
| --- | ---: | ---: | --- | --- | --- |
| `ch2_cla_l2_map_al_v1` | `441,039` | `22.052%` | `5.1962 – 20.0000` | `2021-04-01 – 2022-08-31` | Possible upper saturation cap at `20.0 wt%` |
| `ch2_cla_l2_map_fe_v1` | `441,039` | `22.052%` | `1.0000 – 20.0000` | `2021-04-01 – 2022-08-31` | Possible floor/ceiling clamping at `[1.0, 20.0] wt%` |
| `ch2_cla_l2_map_mg_v1` | `441,039` | `22.052%` | `1.5061 – 10.6783` | `2021-04-01 – 2022-08-31` | Co-aligned with Al/Fe/Si |
| `ch2_cla_l2_map_na_v1` | `108,917` | `5.4459%` | `0.1740 – 2.7356` | `2021-04-01 – 2022-05-31` | Shifted grid (`102,538` joint pixels) & shorter epoch |
| `ch2_cla_l2_map_si_v1` | `441,039` | `22.052%` | `6.3828 – 31.7987` | `2021-04-01 – 2022-08-31` | Co-aligned with Al/Fe/Mg |
