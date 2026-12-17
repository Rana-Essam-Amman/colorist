> Decision status: ADOPTED_INTERNAL_RULE. Decision source: INTERNAL_ENGINEERING_DECISION. This is an adopted internal decision, not an official Elgon instruction.

# Elgon technical evidence gaps — salon-supplied Moda&Styling catalog

**Record date / received:** 2026-12-02  
**Status:** Source transcription and gap register only. No formula, chemical rule, or safety claim is approved for execution.

## 1. Controlling evidence artifact

The user supplied the exact PDF copy stated to be the same copy held at the salon. For Colorist's Moda&Styling technical intelligence, this artifact is the controlling source over previously captured website text where the two directly address the same product and claim. No new Elgon website research was performed for this update.

| Field | Recorded value |
|---|---|
| Uploaded file name | `Moda_Styling__Cartella_Fotografica_digitale_low_copy.pdf` |
| Printed/document title | `Moda&Styling Cartella Fotografica Digitale` |
| Brand / line | Elgon / Moda&Styling |
| Pages | 12 |
| File size | 780,143 bytes |
| SHA-256 | `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e` |
| Received | 2026-12-02 |
| Provenance | User-supplied salon copy; user attests it is the same version held at the salon |
| Controlled publisher revision/date | UNKNOWN — no controlled revision is identified in the PDF |
| Market applicability | PDF is Italian-language/Italy catalog material; Jordan pack/revision equivalence is not independently established by this artifact |
| Execution status | BLOCKED / non-executable |

SHA-256 was recomputed from the received bytes. It matches the already registered catalog artifact hash. This proves byte identity with the previously registered copy, not publisher revision, market equivalence, or manufacturer confirmation of the salon copy.

## 2. Page-by-page extraction

Only information visibly printed in this 12-page PDF is treated as catalog evidence. The shade inventory is cross-referenced to `data/elgon/italy/moda-styling.catalog.json`; technical transcription is cross-referenced to `data/elgon/italy/moda-styling.technical-chart.json`. Both datasets remain `in_review` and `executionEnabled: false`.

| PDF page | Printed content | Extracted facts |
|---|---|---|
| 1 | Moda&Styling / haircolor | Product line named Moda&Styling; permanent cosmetic oxidative cream color; `Silker Complex 3® PLUS`. No mixing ratio, processing time, developer strength, or PPD statement on this page. |
| 2 | Naturals; Intense Naturals | Naturals codes: `1, 3, 4, 5, 6, 7, 8, 9, 10`. Intense Naturals: `5/00, 6/00, 7/00`. |
| 3 | Intense Naturals continuation; Ash; Ash Pearl | Intense Naturals continuation: `8/00, 9/00, 10/00`. Ash: `5/1, 6/1, 7/1, 8/1, 9/1`. Ash Pearl: `8/17, 9/17, 10/17`. |
| 4 | Intense Gray; Olive | Intense Gray: `1/11, 5/11, 6/11, 7/11, 8/11, 9/11`. Olive: `5/9, 6/9, 7/9, 8/9, 9/9`. |
| 5 | Pearl; Golden Blondes; Golden Ash; Golden | Pearl: `8/27, 9/27, 10/27`. Golden Blondes: `6/38, 7/38, 10/38`. Golden Ash: `8/31, 9/31, 10/31`. Golden: `4/3, 5/3, 6/3`. |
| 6 | Golden continuation; Sand; Brown | Golden continuation: `7/3, 8/3, 9/3`. Sand: `10/23`. Brown: `4/85, 5/85, 6/85, 7/85`. |
| 7 | Beige Brown; Intense Brown; Ash Brown | Beige Brown: `5/82, 7/82`. Intense Brown: `4/88, 5/88, 6/88`. Ash Brown: `7/88, 4/81, 5/81, 6/81, 7/81, 9/81`. |
| 8 | Copper; Red | Copper: `6/4, 7/44, 6/41, 7/43, 8/34, 9/42`. Red: `5/5, 6/5, 5/555, 6/55, 7/55, 6/57`. |
| 9 | Mahogany and Violet; Ultra Blondes; Chroma | Mahogany and Violet: `5/6, 5/61, 4/7, 6/7`. Ultra Blondes: `12/0, 12/1, 12/11, 12/13, 12/17, 12/72`. Chroma: `901, 977`. |
| 10 | Toners; Correctors | Toners: `10/105, 10/107, 10/011, 10/112, 10/18, 10/71`. Corrector-section labels: `0/0, BLUE, ANTI-RED, ORANGE, RED, VIOLET`. |
| 11 | Application; white-hair grid; undertone chart; correctors | See exact printed ratios/times and table values below. The undertone chart is represented by coloured dots without textual colour names or calibrated values. |
| 12 | Oxi-Cream selector | 9 natural-level rows × 9 desired-lift columns; exact cell transcription and R/S/D markers are retained by row/column in the technical-chart JSON. See details below. |

### Inventory accounting

The PDF visibly presents **101 printed labels** across pages 2–10. The current classification is **95 shade entries + 6 auxiliary labels** in the Correctors section. The PDF does not itself reconcile the marketing term/count “101 nuances” to the distinction between shades and auxiliary corrector products. That count terminology remains **UNKNOWN / unresolved**; do not silently relabel all 101 as shades.

## 3. Technical facts printed in the catalog

### Page 11 — application and mixing

| Product/service row as printed | Processing time | Printed mix |
|---|---:|---|
| Moda&Styling — Regrowth | 35–45 min | 1:1 |
| Moda&Styling — Lengths | 5–20 min | 1:1 |
| Ultra Blondes — up to 4 levels | 45–60 min | 1:2 (40 Vol.) |

The page does not define the operand order or mass/volume basis of the ratios. Do not invent that interpretation. The page does not state a general developer-strength matrix for ordinary Moda&Styling regrowth/lengths. That choice remains **UNKNOWN / BLOCKED** unless the page-12 selector is applicable and independently reviewed for the exact case.

### Page 11 — white-hair grid

| White hair | Natural base | Desired shade |
|---|---:|---:|
| 0–40% | BLANK in source | 1/4 |
| 40–70% | 1/4 | 3/4 |
| 70–100% | 1/2 | 1/2 |

The natural-base cell for 0–40% is visibly blank. It remains **UNKNOWN / BLOCKED**; do not fill it by convention or inference.

### Page 11 — correctors and intensification

- Neutralisation scale printed by numbered shade: 1 → 1%; 2 → 2%; 3 → 4%; 4 → 6%; 5 → 8%; 6 → 10%.
- The catalog states that the corrector percentage is calculated on the **total mixture**.
- A separate intensification block prints total additions: tone depth 10–8 → 4 g; 7–4 → 8 g; depth 5 → 12 g.
- The six named swatches are `0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, `VIOLET`.

The catalog does **not** explicitly map the numbered neutralisation scale (1–6) to those six named swatches. It also does not fully define how corrector mass interacts with developer mass or the intensification block. Keep those mappings/calculations **UNKNOWN / BLOCKED**. Do not treat the intensification gram totals as neutralisation percentages.

### Page 11 — undertone chart

The chart displays coloured dots for natural levels and neutralising tones, but no textual labels or calibrated colour values. A dot-to-corrector mapping cannot be safely asserted from this source. **UNKNOWN / BLOCKED**.

### Page 12 — Oxi-Cream selector and developer strengths

The page is a 9×9 selector indexed by natural level (rows 1–9) and desired lift (columns 1–9). Its cells print these developer concentration/volume options:

- 3% / 10 Vol
- 3–6% / 10–20 Vol
- 6% / 20 Vol
- 9% / 30 Vol

It also uses three non-numeric markers, whose legend is printed on the same page:

- `R`: re-pigment before applying color
- `S`: use highlift
- `D`: pre-lighten with bleach

The exact 81 intersections are retained in `data/elgon/italy/moda-styling.technical-chart.json` with natural-level and target-lift coordinates. This is a faithful transcription record, **not an authorization to select or execute a developer**. The selector's interpretation, applicability to a particular service/product condition, and independent professional approval remain open gates.

The separate Ultra Blondes row on page 11 explicitly prints 40 Vol with a 1:2 mix and 45–60 minutes. Do not transfer that instruction to other families or shades.

## 4. PPD comparison — catalog versus previously captured site record

**Catalog finding:** Across all 12 pages of this Moda&Styling PDF, no PPD/PPD-free statement, PPD ingredient declaration, INCI list, allergy instruction, or SKU-specific PPD clarification is printed. Therefore the catalog says **nothing determinative about PPD** for Moda&Styling. This is not evidence that the product is PPD-free or that it contains PPD.

**Previously captured website finding (existing repository snapshot dated 2026-11-30; no new website search performed):**
- The earlier site audit records a PPD marketing/INCI conflict for **Get The Color**.
- It separately records a PPD-free marketing statement and an INCI ingredient naming a different phenylenediamine derivative for **Luminuance**.
- Those are different product lines from the Moda&Styling catalog supplied here. They cannot be treated as direct contradictory statements about the same SKU.

**Decision:** For Moda&Styling, PPD status = **UNKNOWN / BLOCKED**. Do not display or claim “PPD-free”; do not infer presence/absence from another product line. For the pre-existing Get The Color and Luminuance website conflicts, the new Moda&Styling PDF does not resolve them because it does not cover those lines. Preserve those prior conflicts as unresolved; obtain current, SKU- and market-specific package INCI/SDS and written manufacturer clarification. No PPD conflict is declared resolved by this PDF.

## 5. What this catalog resolves

- Exact visible Moda&Styling shade-family names and printed labels can be inventoried from pages 2–10.
- The catalog's printed regrowth and lengths time/mix labels are now directly grounded to page 11.
- The Ultra Blondes time/mix/40 Vol label is directly grounded to page 11.
- The three white-hair percentage bands and the blank 0–40% natural-base cell are directly visible on page 11.
- Corrector percentage values and their stated total-mixture basis, plus the separate intensification gram totals, are directly visible on page 11.
- The Oxi-Cream selector's 9×9 layout, printed developer concentration/volume choices, and R/S/D legend are directly visible on page 12.
- The received PDF bytes match the previously registered SHA-256 artifact.

“Resolved” here means **source text/transcription captured**, not that a technical rule has passed independent review or is safe/executable.

## 6. Remaining gaps and questions for the Elgon agent / distributor

1. Confirm the controlled publisher revision/date and whether this exact PDF is the current approved Moda&Styling technical catalog.
2. Confirm in writing that the product/pack in this salon copy is the same SKU, formulation, and instructions supplied in Jordan; identify any Jordan-specific leaflet or label differences.
3. Provide the current Moda&Styling product INCI/package label and SDS, and explicitly clarify PPD status for the exact SKU/market. The current catalog contains no PPD evidence.
4. Explain the blank natural-base cell in the 0–40% white-hair row; provide the intended value in writing.
5. Explain the precise operands and measurement basis for each printed 1:1 and 1:2 ratio.
6. Confirm which Oxi-Cream strengths are allowed for each Moda&Styling service and whether every page-12 selector cell applies as transcribed; explain the 3–6% / 10–20 Vol ranges.
7. Clarify the selector's row/column semantics and exact procedural requirements for R, S, and D, including Ultra Blondes prerequisites.
8. Map the numbered neutralisation scale 1–6 to the named corrector products, if such a mapping is intended.
9. Explain the intensification gram additions, the meaning of the depth bands, and how additions affect total mixture and developer quantity.
10. Provide textual undertone-to-neutralising-tone mapping; the printed dot chart is not machine-readable as named values.
11. Confirm whether the 101 printed labels should be classified as 95 shades plus six corrector/auxiliary products, and how this relates to any “101 nuances” claim.
12. Confirm application order and any additional conditions for regrowth versus lengths, including product-specific developer selection.
13. Provide current allergy alert, patch-test, contraindication, and safe-use instructions for the exact market/pack; these are not established by this color chart.

## 7. Governing rules from this record

- This user-supplied PDF is the controlling catalog source for the Moda&Styling facts it explicitly prints. Where a prior website statement directly conflicts for the same product/SKU/scope, record the conflict and prefer this catalog for catalog-derived instructions, an adopted internal decision cannot establish the exact SKU or revision.
- No new Elgon website, YouTube, retailer, or third-party source may fill a missing catalog fact.
- Facts absent from this PDF remain **UNKNOWN / BLOCKED**.
- Do not create formulas from website text. Do not transfer rules across Elgon product lines.
- Shade identity is not formula authorization. All catalog and technical-chart data remain `in_review`; `executionEnabled: false`.
- Missing, ambiguous, conflicting, or unsafe information blocks the affected formula path. It must not be completed by AI inference.

## Source reconciliation addendum — shade family 7/88 (2026-12-05)

A direct visual re-check of page 7 of the registered 12-page PDF confirms the printed grouping:

- `4/88`, `5/88`, and `6/88` appear under `MARRONI INTENSI | INTENSE BROWN`.
- The next heading is `MARRONI CENERE | ASH BROWN`; `7/88` appears in the swatch row immediately beneath that heading, alongside `4/81` and `5/81`.

The catalog JSON's prior `7/88 → Intense Brown` label was inconsistent with the source page and is corrected to `Ash Brown`. This is a source-label transcription correction only. It does not infer a reflection, formula, compatibility, developer choice, or chemical behavior. Catalog verification remains `in_review`; the entry is not independently reviewed for technical use, and all execution gates remain closed.


## Assistant-only Oxi-Cream page-12 consistency audit (2026-12-05)

The salon-supplied PDF bytes were re-hashed and match the registered SHA-256. An assistant-only visual comparison of page 12 against the repository's 9×9 technical-chart JSON found 81/81 literal cell values matching: 45 oxidant labels and 36 R/S/D markers, with zero mismatches detected. The exact method and test snapshot are recorded in `docs/ELGON_OXI_CREAM_SELECTOR_SOURCE_COMPARISON.md`.

This is a non-authoritative consistency check only. It is not a human transcriber event, independent review event, professional approval, current-revision confirmation, or market applicability approval. The review manifest remains unchanged: all 81 cells are `NOT_TRANSCRIBED`, `NOT_REVIEWED`, and `UNVERIFIED`. No formula or chemical execution is enabled.
