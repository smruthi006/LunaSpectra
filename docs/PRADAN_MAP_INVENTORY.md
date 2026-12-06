# PRADAN CLASS Derived Map Inventory

| Field | Value |
| --- | --- |
| **Document** | `docs/PRADAN_MAP_INVENTORY.md` |
| **Status** | `Active — Verified Against Downloaded PRADAN GeoTIFF/XML Files` |
| **Source Directory (git-ignored)** | `data/raw/pradan_class/derived_maps/` |
| **Supporting Manual (git-ignored)** | `data/raw/pradan_class_docs/CLASS_USER_MANUAL_v1.1.pdf` (`8,242,115` bytes, SHA-256 `bbbeb9...` / verified exact copy) |
| **Source Archive** | ISRO Science Data Archive / PRADAN Chandrayaan-2 CLASS (`https://pradan.issdc.gov.in/pradan/`) |
| **Last Verified** | `2026-12-06` |

> [!NOTE]
> **Required Acknowledgement:** "We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC)."
> Raw GeoTIFF, XML, and PDF files reside strictly in git-ignored `data/raw/` and are reproduced locally by running `backend/scripts/inspect_pradan_maps.py`.

---

## 1. Summary Counts

- **Total source files in `derived_maps/`:** `14` (`7` GeoTIFFs + `7` matching PDS4 XML labels)
- **Active validated layers (`valid_with_warnings`):** `7` (`0` silent failures, `0` unverified layers activated)
- **L2 Elemental Abundance Maps (v2):** `5` (`Al`, `Fe`, `Mg`, `Na`, `Si` — **no Calcium `Ca` map downloaded**)
- **L1.5 Line Intensity Ratio Maps (v1):** `2` (`Al/Si`, `Mg/Al`)
- **Total valid pixels across all 7 layers:** `14,355,148`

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
