# Elgon Moda&Styling — 101-entry engine coverage audit

- Catalog: `elgon-moda-styling-italy`
- Catalog SHA-256 declared in source: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- Inventory: **101 entries** = 95 shade entries + 6 auxiliary color products.
- Exact-code coverage: **93/101**
- Fractional interpolation coverage: **62/101** (a code is counted when it is emitted as one component of an adjacent-level interpolation).
- Overall coverage: **93/101**
- Scope: read-only audit/test coverage. No calculation logic, catalog data, AWR, skills, Gate, or UI changed.
- Safety: `APPROVED_FOR_FORMULA_EXECUTION = false`; every derived result remains non-executable.

## Method

1. Every one of the 101 catalog entries is exercised as `targetColor`.
2. For shade entries with numeric depth, the exact-code probe uses a different catalog shade as `currentHairColor`, grey 0%, and NORMAL porosity. It records only the engine's exact `DIRECT_MATCH`; this is lookup coverage, not a claim that the current shade chemically transforms into the target.
3. The fractional probe searches only catalog-supported adjacent pairs. For each shade code it tries a half-level target where that code is one of the two emitted components, preserving the catalog suffix. It records `DERIVED_FRACTIONAL_LEVEL` only when the actual engine emits that code.
4. Auxiliary products and shade entries without numeric depth are retained in the 101-entry report and marked BLOCKED when the shade engine cannot derive them.
5. No grey blending, porosity adjustment, grams, oxidant, timing, or application quantities are introduced.

## Per-code results

| Code | Entry type / family | Current code for exact probe | Exact-code result | Fractional probe | Fractional result | Overall | Reason when blocked |
|---|---|---:|---|---|---|---|---|
| `1` | shade / Naturals | `3` | COVERED | — | BLOCKED | **COVERED** | — |
| `3` | shade / Naturals | `1` | COVERED | `3.5` | COVERED | **COVERED** | — |
| `4` | shade / Naturals | `1` | COVERED | `3.5` | COVERED | **COVERED** | — |
| `5` | shade / Naturals | `1` | COVERED | `4.5` | COVERED | **COVERED** | — |
| `6` | shade / Naturals | `1` | COVERED | `5.5` | COVERED | **COVERED** | — |
| `7` | shade / Naturals | `1` | COVERED | `6.5` | COVERED | **COVERED** | — |
| `8` | shade / Naturals | `1` | COVERED | `7.5` | COVERED | **COVERED** | — |
| `9` | shade / Naturals | `1` | COVERED | `8.5` | COVERED | **COVERED** | — |
| `10` | shade / Naturals | `1` | COVERED | `9.5` | COVERED | **COVERED** | — |
| `5/00` | shade / Intense Naturals | `1` | COVERED | `5.5/00` | COVERED | **COVERED** | — |
| `6/00` | shade / Intense Naturals | `1` | COVERED | `5.5/00` | COVERED | **COVERED** | — |
| `7/00` | shade / Intense Naturals | `1` | COVERED | `6.5/00` | COVERED | **COVERED** | — |
| `8/00` | shade / Intense Naturals | `1` | COVERED | `7.5/00` | COVERED | **COVERED** | — |
| `9/00` | shade / Intense Naturals | `1` | COVERED | `8.5/00` | COVERED | **COVERED** | — |
| `10/00` | shade / Intense Naturals | `1` | COVERED | `9.5/00` | COVERED | **COVERED** | — |
| `5/1` | shade / Ash | `1` | COVERED | `5.5/1` | COVERED | **COVERED** | — |
| `6/1` | shade / Ash | `1` | COVERED | `5.5/1` | COVERED | **COVERED** | — |
| `7/1` | shade / Ash | `1` | COVERED | `6.5/1` | COVERED | **COVERED** | — |
| `8/1` | shade / Ash | `1` | COVERED | `7.5/1` | COVERED | **COVERED** | — |
| `9/1` | shade / Ash | `1` | COVERED | `8.5/1` | COVERED | **COVERED** | — |
| `8/17` | shade / Ash Pearl | `1` | COVERED | `8.5/17` | COVERED | **COVERED** | — |
| `9/17` | shade / Ash Pearl | `1` | COVERED | `8.5/17` | COVERED | **COVERED** | — |
| `10/17` | shade / Ash Pearl | `1` | COVERED | `9.5/17` | COVERED | **COVERED** | — |
| `1/11` | shade / Intense Gray | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `5/11` | shade / Intense Gray | `1` | COVERED | `5.5/11` | COVERED | **COVERED** | — |
| `6/11` | shade / Intense Gray | `1` | COVERED | `5.5/11` | COVERED | **COVERED** | — |
| `7/11` | shade / Intense Gray | `1` | COVERED | `6.5/11` | COVERED | **COVERED** | — |
| `8/11` | shade / Intense Gray | `1` | COVERED | `7.5/11` | COVERED | **COVERED** | — |
| `9/11` | shade / Intense Gray | `1` | COVERED | `8.5/11` | COVERED | **COVERED** | — |
| `5/9` | shade / Olive | `1` | COVERED | `5.5/9` | COVERED | **COVERED** | — |
| `6/9` | shade / Olive | `1` | COVERED | `5.5/9` | COVERED | **COVERED** | — |
| `7/9` | shade / Olive | `1` | COVERED | `6.5/9` | COVERED | **COVERED** | — |
| `8/9` | shade / Olive | `1` | COVERED | `7.5/9` | COVERED | **COVERED** | — |
| `9/9` | shade / Olive | `1` | COVERED | `8.5/9` | COVERED | **COVERED** | — |
| `8/27` | shade / Pearl | `1` | COVERED | `8.5/27` | COVERED | **COVERED** | — |
| `9/27` | shade / Pearl | `1` | COVERED | `8.5/27` | COVERED | **COVERED** | — |
| `10/27` | shade / Pearl | `1` | COVERED | `9.5/27` | COVERED | **COVERED** | — |
| `6/38` | shade / Golden Blondes | `1` | COVERED | `6.5/38` | COVERED | **COVERED** | — |
| `7/38` | shade / Golden Blondes | `1` | COVERED | `6.5/38` | COVERED | **COVERED** | — |
| `10/38` | shade / Golden Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `8/31` | shade / Golden Ash | `1` | COVERED | `8.5/31` | COVERED | **COVERED** | — |
| `9/31` | shade / Golden Ash | `1` | COVERED | `8.5/31` | COVERED | **COVERED** | — |
| `10/31` | shade / Golden Ash | `1` | COVERED | `9.5/31` | COVERED | **COVERED** | — |
| `4/3` | shade / Golden | `1` | COVERED | `4.5/3` | COVERED | **COVERED** | — |
| `5/3` | shade / Golden | `1` | COVERED | `4.5/3` | COVERED | **COVERED** | — |
| `6/3` | shade / Golden | `1` | COVERED | `5.5/3` | COVERED | **COVERED** | — |
| `7/3` | shade / Golden | `1` | COVERED | `6.5/3` | COVERED | **COVERED** | — |
| `8/3` | shade / Golden | `1` | COVERED | `7.5/3` | COVERED | **COVERED** | — |
| `9/3` | shade / Golden | `1` | COVERED | `8.5/3` | COVERED | **COVERED** | — |
| `10/23` | shade / Sand | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `4/85` | shade / Brown | `1` | COVERED | `4.5/85` | COVERED | **COVERED** | — |
| `5/85` | shade / Brown | `1` | COVERED | `4.5/85` | COVERED | **COVERED** | — |
| `6/85` | shade / Brown | `1` | COVERED | `5.5/85` | COVERED | **COVERED** | — |
| `7/85` | shade / Brown | `1` | COVERED | `6.5/85` | COVERED | **COVERED** | — |
| `5/82` | shade / Beige Brown | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `7/82` | shade / Beige Brown | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `4/88` | shade / Intense Brown | `1` | COVERED | `4.5/88` | COVERED | **COVERED** | — |
| `5/88` | shade / Intense Brown | `1` | COVERED | `4.5/88` | COVERED | **COVERED** | — |
| `6/88` | shade / Intense Brown | `1` | COVERED | `5.5/88` | COVERED | **COVERED** | — |
| `7/88` | shade / Ash Brown | `1` | COVERED | `6.5/88` | COVERED | **COVERED** | — |
| `4/81` | shade / Ash Brown | `1` | COVERED | `4.5/81` | COVERED | **COVERED** | — |
| `5/81` | shade / Ash Brown | `1` | COVERED | `4.5/81` | COVERED | **COVERED** | — |
| `6/81` | shade / Ash Brown | `1` | COVERED | `5.5/81` | COVERED | **COVERED** | — |
| `7/81` | shade / Ash Brown | `1` | COVERED | `6.5/81` | COVERED | **COVERED** | — |
| `9/81` | shade / Ash Brown | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `6/4` | shade / Copper | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `7/44` | shade / Copper | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `6/41` | shade / Copper | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `7/43` | shade / Copper | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `8/34` | shade / Copper | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `9/42` | shade / Copper | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `5/5` | shade / Red | `1` | COVERED | `5.5/5` | COVERED | **COVERED** | — |
| `6/5` | shade / Red | `1` | COVERED | `5.5/5` | COVERED | **COVERED** | — |
| `5/555` | shade / Red | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `6/55` | shade / Red | `1` | COVERED | `6.5/55` | COVERED | **COVERED** | — |
| `7/55` | shade / Red | `1` | COVERED | `6.5/55` | COVERED | **COVERED** | — |
| `6/57` | shade / Red | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `5/6` | shade / Mahogany and Violet | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `5/61` | shade / Mahogany and Violet | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `4/7` | shade / Mahogany and Violet | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `6/7` | shade / Mahogany and Violet | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `12/0` | shade / Ultra Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `12/1` | shade / Ultra Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `12/11` | shade / Ultra Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `12/13` | shade / Ultra Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `12/17` | shade / Ultra Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `12/72` | shade / Ultra Blondes | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `901` | shade / Chroma | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Shade entry has no numeric depth; the engine cannot determine its target level. No numeric depth is recorded for this shade. |
| `977` | shade / Chroma | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Shade entry has no numeric depth; the engine cannot determine its target level. No numeric depth is recorded for this shade. |
| `10/105` | shade / Toners | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `10/107` | shade / Toners | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `10/011` | shade / Toners | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `10/112` | shade / Toners | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `10/18` | shade / Toners | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `10/71` | shade / Toners | `1` | COVERED | — | BLOCKED | **COVERED** | — |
| `0/0` | auxiliary_color_product / Correctors | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. |
| `BLUE` | auxiliary_color_product / Correctors | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. |
| `ANTI-RED` | auxiliary_color_product / Correctors | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. |
| `ORANGE` | auxiliary_color_product / Correctors | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. |
| `RED` | auxiliary_color_product / Correctors | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. |
| `VIOLET` | auxiliary_color_product / Correctors | `5` | BLOCKED | — | BLOCKED | **BLOCKED** | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. |

## Interpretation

- `COVERED` means the current engine emitted the exact catalog shade or emitted the shade as a component of a valid fractional interpolation.
- `BLOCKED` means neither supported path emitted the entry; the reason is recorded per entry.
- A code being covered does not establish a salon formula or approve execution.
