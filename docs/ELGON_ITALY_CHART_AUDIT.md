# Elgon Moda&Styling Italy chart — visual inventory audit

Audit date: 2026-11-28

## Source artifact

- User-supplied PDF: `Moda_Styling__Cartella_Fotografica_digitale_low_copy.pdf`
- Pages: 12
- File size: 780,143 bytes
- SHA-256: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- Manufacturer product page: https://elgoncosmetic.com/products/moda-e-styling
- Manufacturer chart URL: https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling_Cartella_Colore_Fotografica_Digitale_new_FINAL.pdf?v=1672736722
- Publisher revision/date: not identified in the supplied copy.

## Visual inventory

The supplied 12-page PDF was inspected page by page. The visible swatch labels have been transcribed into `data/elgon/italy/moda-styling.catalog.json`, preserving the printed code (including natural-series labels `1`, `3` … `10`, numeric Chroma labels, and named correctors).

| PDF pages | Content | Entries |
|---|---|---:|
| 2–3 | Naturals, Intense Naturals, Ash, Ash Pearl | 23 |
| 4 | Intense Gray, Olive | 11 |
| 5–6 | Pearl, Golden Blondes, Golden Ash, Golden, Sand, Brown | 20 |
| 7 | Beige Brown, Intense Brown, Ash Brown | 11 |
| 8 | Copper, Red | 12 |
| 9 | Mahogany and Violet, Ultra Blondes, Chroma | 12 |
| 10 | Toners, Correctors | 12 |
| **Total** | | **101** |

All 101 printed entries are marked `visually_checked`, meaning their labels were transcribed from the visible chart. The data now classifies the six labels in the printed Correctors section (`0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, `VIOLET`) as `auxiliary_color_product`; the other 95 labels are catalog shade entries. This classification follows the chart section heading and does not establish a chemical compatibility or dosage rule. The manufacturer's stated 101 nuances have **not** yet been reconciled to the 95 shade entries or to the chart's 101 total labels, so `countReconciliationStatus` remains `unresolved`. This does not approve any entry for formula execution.

## Technical pages — transcription boundaries

- Page 11: application timings and mixing labels; white-hair grid; undertone/neutralising-tone matrix; corrector percentages and intensifier quantities.
- Page 12: Oxi-Cream selector indexed by natural level and desired lift, with R (repigment), S (highlift), and D (pre-lighten with bleach) markers.

The technical transcription is coordinate-preserving: the Oxi-Cream selector stores each intersection by natural-level row and desired-lift column. The undertone chart uses coloured dots without textual labels or calibrated colour values, so no undertone-to-corrector mapping is inferred.

## Independent source-to-data verification — 2026-11-30

A separate source-to-data verification pass was performed against the exact user-supplied PDF bytes materialized from the Library:

- SHA-256 recomputed as `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`; this matches the catalog and technical-transcription source hash.
- File size and page count reconfirmed as 780,143 bytes and 12 pages.
- PDF metadata reports creation/modification on 2022-01-25. This is embedded file metadata, **not** a controlled publisher revision; `revisionStatus` remains `unknown`.
- All 101 printed shade/corrector labels from pages 2–10 were independently transcribed into an expected ordered inventory and compared with the catalog JSON: no missing, extra, duplicate, or out-of-order labels were found.
- Page 11 was checked against the source for the regrowth and lengths timings/mix labels, Ultra Blonde timing/mix/developer label, all three white-hair bands (including the blank natural-base cell at 0–40%), the six neutralisation percentages and their total-mixture basis, and the separate intensification gram values.
- All 81 page 12 Oxi-Cream selector intersections were checked by row and column against the technical JSON: no cell mismatches were found.
- The regression suite now asserts the exact 101 printed labels in order, source SHA/revision status, non-empty source locators, unique labels, and the existing non-executable review state.

This is an independent assistant verification pass, not a second human review, qualified colorist sign-off, manufacturer confirmation, or regulatory assessment. It verifies the transcription against the supplied artifact only. It does not establish that the supplied PDF bytes are identical to the current CDN object: the official CDN download remains unavailable for byte-for-byte comparison.

## Important limitations

- The PDF copy does not identify a controlled publisher revision; `revisionStatus` remains `unknown`.
- SHA-256 identifies the exact user-supplied bytes, not the manufacturer's current publication revision.
- Swatch photographs are not calibrated colorimetric targets.
- The owner-confirmed Jordan product-line applicability decision is recorded separately; it is not a manufacturer letter, regulatory certificate, or qualified professional review.
- Numeric neutralisation labels `1`–`6` are not mapped to the six named corrector swatches because the source does not establish that relationship.
- No formula rule, Oxi-Cream cell, grey-coverage rule, corrector amount, or processing protocol is activated by this inventory.

## Acceptance

- 12-page source artifact SHA-256 reverified: yes.
- 101 visible labels independently compared with catalog JSON: yes; no discrepancies.
- Catalog-entry classification: 95 shade entries and 6 auxiliary labels from the printed Correctors section; manufacturer's 101-nuance count reconciliation: unresolved.
- Page 11 transcription source cross-check: yes; no discrepancies identified.
- Page 12 coordinate-preserving 81-cell source cross-check: yes; no discrepancies identified.
- Second human shade-code review: pending.
- Qualified professional technical review: pending.
- Controlled manufacturer revision/current CDN byte comparison: pending.
- Jordan owner confirmation: recorded; qualified professional applicability review: pending.
- Production formula execution: blocked pending the above and all separate safety/release gates.
