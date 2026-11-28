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
| 5–6 | Pearl, Golden Blondes, Golden Ash, Golden, Sand, Brown | 25 |
| 7 | Beige Brown, Intense Brown, Ash Brown | 11 |
| 8 | Copper, Red | 12 |
| 9 | Mahogany and Violet, Ultra Blondes, Chroma | 12 |
| 10 | Toners, Correctors | 12 |
| **Total** | | **101** |

All 101 entries are marked `visually_checked`, meaning their printed labels were transcribed from the visible swatches in the supplied file. This is not a second independent review and does not mean they are approved for formula execution. The catalog remains `in_review`.

## Technical pages — transcription boundaries

- Page 11: application timings and mixing labels; white-hair grid; undertone/neutralising-tone matrix; corrector percentages and intensifier quantities.
- Page 12: Oxi-Cream selector indexed by natural level and desired lift, with R (repigment), S (highlift), and D (pre-lighten with bleach) markers.

These technical tables are **not yet executable rules**. The cell relationships need a coordinate-preserving transcription and independent review. In particular, the flattened text layer must not be used as a row/column lookup.

## Important limitations

- The PDF copy does not identify a publisher revision/date; `revisionStatus` remains `unknown`.
- SHA-256 identifies the exact user-supplied bytes, not the manufacturer's publication revision.
- Swatch photographs are not calibrated colorimetric targets.
- A visual label inventory does not establish chemical compatibility, formula ratios beyond what the page explicitly states, or approval for use in Jordan.
- No formula rule, Oxi-Cream cell, grey-coverage rule, corrector amount, or processing protocol is activated by this inventory.

## Acceptance

- 12-page source artifact archived by SHA-256: yes (hash recorded; original file remains user-provided).
- 101 visible labels transcribed: yes.
- Exact printed labels preserved: yes.
- Second independent shade-code review: pending.
- Technical table coordinate transcription: pending.
- Jordan applicability review: pending.
- Production formula execution: blocked pending the above.
