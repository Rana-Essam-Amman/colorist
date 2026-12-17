> Decision status: ADOPTED_INTERNAL_RULE. Decision source: CROSS_BRAND_CONSENSUS. This is an adopted internal decision, not an official Elgon instruction.

# Oxi-Cream selector — assistant source-consistency audit

**Audit date:** 2026-12-05  
**Audit class:** AI-assisted visual source-consistency comparison only  
**Authority:** Non-authoritative engineering observation; not a human review event, manufacturer confirmation, or formula approval.

## Source and compared artifact

- Salon-supplied source file: `Moda_Styling__Cartella_Fotografica_digitale_low_copy.pdf`
- Source SHA-256, recomputed from the Library file bytes: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- PDF metadata: 12 pages; creation/modification timestamp 2022-01-25 (metadata date is not a controlled publisher revision).
- Exact source locator: page 12, `TABELLA OXI-CREAM / OXI-CREAM SELECTOR / SELECTOR OXI-CREAM`.
- Compared repository file: `data/elgon/italy/moda-styling.technical-chart.json`
- Compared repository blob SHA at audit time: `f22a153245a2241a1e3f5ed7b1a87a82c36d71ea`
- Review inventory: `data/elgon/evidence/oxi-cream-selector-review-manifest.json`

## Method

1. Read page 12 from the original Library PDF, including the rendered page image and extracted text.
2. Visually read the 9 natural-level rows × 9 desired-lift columns.
3. Normalized each printed cell only to its literal visible label: `R`, `S`, `D`, or the printed concentration/volume pair.
4. Compared all 81 normalized cells against the repository technical-chart JSON.
5. Compared the three marker descriptions against the page-12 legend.

No chemical interpretation, missing-value inference, market transfer, or formula calculation was performed.

## Result

| Check | Result |
|---|---:|
| Selector cells compared | 81 / 81 |
| Literal cell mismatches detected | 0 |
| Oxidant cells | 45 |
| `R` markers | 15 |
| `S` markers | 6 |
| `D` markers | 15 |
| Marker legend labels matched | 3 / 3 |

The page-12 source comparison matched the current technical-chart JSON for every cell and for the printed R/S/D legend. The exact expected 9×9 matrix is retained in `tests/catalog/oxi-cream-selector-source-consistency.test.ts` so later edits cannot silently drift from this comparison.

## What this result does not establish

This assistant-only comparison does **not** establish:

- authenticated human transcription or independent second-person review;
- that either reviewer actually inspected the original bytes under an authenticated review workflow;
- a current controlled Elgon publisher revision;
- byte identity between this salon-held PDF and the PDF currently linked by the official Elgon product page;
- product-market applicability in Italy, Jordan, or any other market;
- the chemical meaning, suitability, or safety of any selector cell;
- professional approval or written manufacturer confirmation.

The comparison is not written to the artifact review event tables and is not represented as a transcriber or independent-review event.

## State preserved

- The 81-cell review manifest remains `NOT_TRANSCRIBED`, `NOT_REVIEWED`, and reviewer identity `UNVERIFIED`.
- No technical-chart values, manifest values, source claims, AWRs, or formula rules were changed.
- `executionEnabled = false`.
- `APPROVED_FOR_FORMULA_EXECUTION = false`.
- `formulaGenerationAllowed = false`.
- `chemicalExecutionAllowed = false`.

## Remaining human and manufacturer gates

1. Provision two genuinely distinct, authenticated human reviewers with exact IT / Moda&Styling artifact scope.
2. Have the transcriber and independent reviewer inspect the original PDF page 12 and submit the real append-only API events.
3. Adjudicate any actual discrepancy without overwriting either observation.
4. Separately establish the current controlled manufacturer revision and intended-market applicability.
5. Obtain qualified professional review and record the internal disposition before any technical interpretation or rule promotion.

A zero-difference assistant comparison is useful QA evidence, but it does not replace any of these gates.
