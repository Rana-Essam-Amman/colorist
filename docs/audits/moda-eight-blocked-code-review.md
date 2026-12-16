# Review of the 8 BLOCKED Moda&Styling catalog entries

## Scope and source

This is a documentation-only review of the eight entries marked `BLOCKED` in the merged PR #307 report.

- Base: current `main`, after PR #307 was merged.
- Catalog: `data/elgon/italy/moda-styling.catalog.json`
- Catalog ID: `elgon-moda-styling-italy`
- Catalog SHA-256: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- The catalog contains all eight codes reviewed below.
- No engine, test, catalog, AWR, skill, Gate, or UI changes are included in this PR.
- `APPROVED_FOR_FORMULA_EXECUTION` remains `false`.

## Classification summary

| Code | Present in catalog? | Why #307 marked it BLOCKED | Classification |
|---|---|---|---|
| `901` | Yes | Shade entry has no numeric depth; the engine cannot determine its target level. No numeric depth is recorded for this shade. | Engine cannot derive: target depth metadata is absent. |
| `977` | Yes | Shade entry has no numeric depth; the engine cannot determine its target level. No numeric depth is recorded for this shade. | Engine cannot derive: target depth metadata is absent. |
| `0/0` | Yes | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. | Engine scope/type limitation: auxiliary product, not a shade. |
| `BLUE` | Yes | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. | Engine scope/type limitation: auxiliary product, not a shade. |
| `ANTI-RED` | Yes | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. | Engine scope/type limitation: auxiliary product, not a shade. |
| `ORANGE` | Yes | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. | Engine scope/type limitation: auxiliary product, not a shade. |
| `RED` | Yes | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. | Engine scope/type limitation: auxiliary product, not a shade. |
| `VIOLET` | Yes | Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation. | Engine scope/type limitation: auxiliary product, not a shade. |

## Item-by-item review

### 1. `901` — Chroma

**Reason in #307 report (verbatim):**

> Shade entry has no numeric depth; the engine cannot determine its target level. No numeric depth is recorded for this shade.

**Catalog check:** Present. It is recorded as a `shade` in the `Chroma` family, but its `depth` is not a number.

**Why blocked:** This is not a missing catalog code. The current engine needs a numeric target depth to run its level-based derivation. A color-science level cannot safely be inferred from the identifier `901` alone.

**Missing rule/data:** An authoritative Elgon source would need to identify the shade's depth/level and how this Chroma item maps to the level system. The catalog currently supplies no numeric depth. This review does not infer one.

**Disposition:** Keep `BLOCKED`. No substitute shade or other-brand alternative is proposed.

### 2. `977` — Chroma

**Reason in #307 report (verbatim):**

> Shade entry has no numeric depth; the engine cannot determine its target level. No numeric depth is recorded for this shade.

**Catalog check:** Present. It is recorded as a `shade` in the `Chroma` family, but its `depth` is not a number.

**Why blocked:** Same classification as `901`: the code exists, but the level-based engine cannot determine a target depth from the available catalog fields. The numeric meaning must not be guessed from the code.

**Missing rule/data:** An authoritative Elgon depth/level assignment for this Chroma shade, plus any official mapping needed to place it in the engine's level model. No such numeric depth is recorded in the catalog.

**Disposition:** Keep `BLOCKED`. No substitute shade or other-brand alternative is proposed.

### 3. `0/0` — Auxiliary color product / Correctors

**Reason in #307 report (verbatim):**

> Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation.

**Catalog check:** Present. Its catalog entry type is `auxiliary_color_product`, not `shade`.

**Why blocked:** This is not a missing code and not a missing numeric depth for a shade. The current derivation engine is explicitly shade-only; it accepts and derives catalog shade entries, while this entry is classified as an auxiliary color product.

**Missing rule/model capability:** A separate, source-backed product-role model would be needed to represent auxiliary products and their permitted purpose. The current shade interpolation model does not define such a role. No correction ratio, mixing instruction, or use is inferred here.

**Disposition:** Keep `BLOCKED` in the shade derivation engine. No replacement is proposed.

### 4. `BLUE` — Auxiliary color product / Correctors

**Reason in #307 report (verbatim):**

> Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation.

**Catalog check:** Present. Its catalog entry type is `auxiliary_color_product`, not `shade`.

**Why blocked:** The code exists, but the shade-only engine excludes auxiliary products from exact shade derivation and fractional shade interpolation.

**Missing rule/model capability:** A separate, Elgon-source-backed auxiliary-product role and permitted-use model would be required. The word `BLUE` alone does not establish a product's authorized color-correction use, compatibility, amount, or mixing method.

**Disposition:** Keep `BLOCKED`. No substitute from another brand and no mixing suggestion.

### 5. `ANTI-RED` — Auxiliary color product / Correctors

**Reason in #307 report (verbatim):**

> Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation.

**Catalog check:** Present. Its catalog entry type is `auxiliary_color_product`, not `shade`.

**Why blocked:** This is a product-type boundary, not a missing catalog code. The engine's current derivation path models shade codes, not auxiliary products.

**Missing rule/model capability:** A distinct product-role model supported by official Elgon documentation would be needed to define the product's exact role and permitted use. The product name is not enough to infer a correction formula, dosage, or compatibility.

**Disposition:** Keep `BLOCKED`. No substitute or other-brand alternative is proposed.

### 6. `ORANGE` — Auxiliary color product / Correctors

**Reason in #307 report (verbatim):**

> Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation.

**Catalog check:** Present. Its catalog entry type is `auxiliary_color_product`, not `shade`.

**Why blocked:** The entry is in the catalog, but the shade-only engine does not derive auxiliary product entries or treat them as shade interpolation components.

**Missing rule/model capability:** An official Elgon product-role definition and permitted-use model would be needed before the platform could reason about this auxiliary item. No color-correction target, proportion, or mixture is inferred from its name.

**Disposition:** Keep `BLOCKED`. No substitute or other-brand alternative is proposed.

### 7. `RED` — Auxiliary color product / Correctors

**Reason in #307 report (verbatim):**

> Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation.

**Catalog check:** Present. Its catalog entry type is `auxiliary_color_product`, not `shade`.

**Why blocked:** The code exists, but it belongs to the auxiliary-product category. The current engine's supported derivation is limited to shade entries and cannot treat this product as a shade.

**Missing rule/model capability:** An authoritative Elgon definition of this product's role and allowed use would be needed in a separate auxiliary-product model. The name alone cannot authorize a correction method, amount, or mixture.

**Disposition:** Keep `BLOCKED`. No substitute or other-brand alternative is proposed.

### 8. `VIOLET` — Auxiliary color product / Correctors

**Reason in #307 report (verbatim):**

> Auxiliary color product, not a shade entry; the shade-only engine excludes it. Not a shade entry; excluded from fractional shade interpolation.

**Catalog check:** Present. Its catalog entry type is `auxiliary_color_product`, not `shade`.

**Why blocked:** This is not an absent catalog code. The shade-only engine excludes auxiliary color products from shade derivation and fractional interpolation.

**Missing rule/model capability:** A separate, Elgon-source-backed product-role model would be needed to define its approved purpose and permitted use. No neutralization rule, ratio, amount, or mixture can be derived from the label alone.

**Disposition:** Keep `BLOCKED`. No substitute or other-brand alternative is proposed.

## Final determination

- Catalog-missing entries among these eight: **0**.
- Catalog-present entries the current engine cannot derive: **8**.
- Chroma entries blocked for missing numeric depth: **2** (`901`, `977`).
- Auxiliary products excluded by the shade-only engine: **6** (`0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, `VIOLET`).
- No alternate-brand products, manual blends, ratios, quantities, or application instructions are proposed.
- No engine behavior is changed by this review.
- `APPROVED_FOR_FORMULA_EXECUTION` remains `false`.

This document classifies the existing blocks; it does not authorize implementation of any new derivation behavior.
