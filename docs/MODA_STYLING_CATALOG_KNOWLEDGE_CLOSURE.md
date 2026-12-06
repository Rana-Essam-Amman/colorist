# Moda&Styling catalog knowledge closure

**Scope:** Elgon Moda&Styling only. This record supersedes broader product-line summaries for decisions within this scoped workstream. It does not claim that every Elgon product line is complete.

**Primary artifact:** *Moda&Styling Cartella Fotografica digitale*, 12-page catalog, source market IT, PDF SHA-256 `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`. Publisher revision is unknown. The source market and revision must remain visible; a project-owner Jordan applicability attestation is not manufacturer confirmation.

## 1. Facts directly recorded from this catalog

| Area | Catalog statement | Locator |
|---|---|---|
| Shade inventory | 95 shade entries and 6 auxiliary Correctors labels. Total 101 printed labels; do not describe all 101 as shades. | PDF pp. 2–10 |
| Correctors labels | `0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, `VIOLET`. | PDF p. 10 |
| Regrowth | `35–45 min`, `MIX 1:1`. | PDF p. 11 |
| Lengths | `5–20 min`, `MIX 1:1`. | PDF p. 11 |
| Ultra Blonde | Up to 4 levels, `45–60 min`, `MIX 1:2 (40 Vol.)`. | PDF p. 11 |
| White hair 0–40% | Target shade `1/4`; the natural-base cell is blank in the supplied chart. | PDF p. 11 |
| White hair 40–70% | Natural base `1/4`; target shade `3/4`. | PDF p. 11 |
| White hair 70–100% | Natural base `1/2`; target shade `1/2`. | PDF p. 11 |
| Corrector percentage scale | Printed shade indices 1–6 map to `1%, 2%, 4%, 6%, 8%, 10%`; the catalog says calculate the percentage on the total mixture. | PDF p. 11 |
| Intensifier totals | Depth 10–8: `4 g`; depth 7–4: `8 g`; separate depth 5 row: `12 g`. | PDF p. 11 |
| Oxi-Cream selector | 9 natural-level rows × 9 desired-lift columns = 81 cells. | PDF p. 12 |
| Selector legend | `R`: re-pigment before applying color; `S`: use highlift; `D`: pre-lighten with bleach. | PDF p. 12 |

### Oxidant units — do not conflate them

The catalog contains two distinct contexts:

- **Ultra Blonde application block, page 11:** `40 Vol` with `MIX 1:2`, up to 4 levels, and 45–60 minutes.
- **Oxi-Cream selector, page 12:** printed selections are `3% / 10 Vol`, `6% / 20 Vol`, `9% / 30 Vol`, and the printed range `3–6% / 10–20 Vol`.

The 9×9 selector transcription currently contains 45 oxidant cells and 36 letter markers: 22 cells `3% / 10 Vol`, 8 cells `3–6% / 10–20 Vol`, 8 cells `6% / 20 Vol`, 7 cells `9% / 30 Vol`, plus 15 `R`, 6 `S`, and 15 `D`. The separate `40 Vol` Ultra Blonde instruction is not an extra cell in this selector.

`Vol` and `%` are preserved as separate printed units. Never relabel `40 Vol` as `40%`, or infer an unprinted selector cell from the Ultra Blonde instruction.

## 2. Gaps closed as explicit source-bounded UNKNOWN/BLOCKED

These are not missing numbers to be guessed. The catalog does not provide enough information to determine them.

| Gap | Current disposition | Exact unblock evidence |
|---|---|---|
| Natural-base fraction for 0–40% white hair | `UNKNOWN / BLOCKED`; preserve the blank cell and target fraction 1/4 as separate observations. | An applicable Elgon manufacturer clarification or revised Moda&Styling chart showing the missing cell. |
| Intensifier at depth 5 | `CONFLICTED / BLOCKED`: depth 5 lies inside the printed 7–4 range (8 g) and also has a separate 12 g row. Do not select either value for depth 5. | Elgon clarification identifying the intended range boundaries and amount. |
| Undertone coloured-dot matrix | `UNKNOWN / BLOCKED`; dots are not textual colour names or calibrated colour values. | Manufacturer legend or calibrated source that explicitly maps each dot to a tone. |
| Corrector numeric index to named product swatch | Keep the 1–6 percentage scale and six printed swatch labels separate; their exact pairing is not established by this transcription. | Clear manufacturer chart/label pairing or Elgon clarification. |
| Human review of Oxi-Cream 81 cells | The technical-chart JSON and assistant comparison test contain a working transcription, but the review manifest still has 81 `NOT_TRANSCRIBED` and 81 `NOT_REVIEWED` cells. This is not an authenticated independent review. | Qualified independent reviewer, authenticated identity, cell-by-cell review events, and exact artifact/page evidence. |
| Current revision and Jordan applicability | Source revision remains unknown and the PDF identifies an Italian source. The project-owner attestation is not manufacturer confirmation. | Current Jordan-market package/technical document or manufacturer evidence tying this exact product and chart revision to Jordan. |
| Recolour interval / AWR-061 | No Moda&Styling recolour interval is supplied in this catalog. Return `UNKNOWN / BLOCKED`; do not invent days. | Exact applicable Elgon Moda&Styling protocol with a reproducible source locator. |

## 3. Out-of-scope evidence

For this workstream, do not use Dolce, 10 MIN, GET THE COLOR, I|LIGHT, other Elgon lines, competitor brands, retailer listings, or other Elgon Sales Tools as a substitute for this Moda&Styling catalog. Existing repository records that derive a reflection or level mapping from Sales Tools or product pages are not proof from this catalog and must not silently be treated as approved Moda&Styling catalog facts.

Trainer videos, salon anecdotes, Meta AI summaries, forums, and social posts may generate research leads only. They are not manufacturer evidence, cannot resolve the rows above, cannot be written into the official Elgon rule set, and cannot authorize a formula. A trainer's statement becomes eligible manufacturer evidence only if the underlying exact Elgon document or authenticated manufacturer clarification is independently retained and checked for product, market, date, and scope.

## 4. Non-negotiable execution state

- `APPROVED_FOR_FORMULA_EXECUTION = false`
- `formulaGenerationAllowed = false`
- `chemicalExecutionAllowed = false`
- `AI chemical prediction = false`
- `manufacturer-rule mutation = false`

This record closes the *classification of knowledge gaps*, not the missing manufacturer facts. A user-facing chemical result depending on any blocked item remains unavailable. No gap may be filled by majority vote, trainer consensus, AI inference, generic salon convention, or a guessed value.

## 5. Acceptance checks

The regression test `tests/catalog/moda-styling-knowledge-closure.test.ts` locks the catalog counts, source-located protocol facts, selector matrix counts, unit separation, and non-executable state. It does not claim human transcription review, current revision, Jordan manufacturer applicability, or formula approval.
