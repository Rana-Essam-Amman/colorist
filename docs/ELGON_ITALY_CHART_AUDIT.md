# Elgon Moda&Styling Italy chart — first-pass source audit

Audit date: 2026-11-28

## Source identity

- Manufacturer product page: https://elgoncosmetic.com/products/moda-e-styling
- Linked photographic chart PDF: https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling_Cartella_Colore_Fotografica_Digitale_new_FINAL.pdf?v=1672736722
- PDF title as served: Moda&Styling_Cartella Colore Fotografica Digitale_new_03
- PDF length: 1 page.
- Manufacturer page states 101 nuances, 125 ml, 1:1 standard mixing, and 1:2 for super-lighteners.
- The chart is a combined shade swatch sheet and technical selector, not merely a list of shade names.

## Important visual structure observed

The one-page chart visibly contains:
- shade families and photographic swatches;
- a corrector percentage table;
- an undertone / neutralising-tone matrix;
- a white-hair grid;
- an Oxi-Cream selector by natural level and target shade;
- regrowth, lengths, and ultra-blonde application/time blocks;
- repigmentation markers (R), high-lift markers (S), and pre-lighten-with-bleach markers (D).

These table relationships must be transcribed from the visual page with coordinates/row-column mapping. Plain text extraction destroys spatial relationships; do not turn a flat OCR text stream into a formula lookup table.

## First-pass shade count reconciliation

The PDF text layer exposed 92 distinct shade/code labels in the first-pass extraction. The manufacturer product page states 101 nuances. This is an unresolved discrepancy of 9 entries.

This is not evidence that the product line contains only 92 shades. The chart contains multiple columns and some OCR labels can be missed or merged. The catalog therefore remains `pending`; no shade record is activated from this extraction alone.

Required next work:
1. Perform a full visual inventory across the entire chart image at sufficient resolution.
2. Transcribe every swatch code and family using image coordinates.
3. Cross-check each transcription against the text layer.
4. Have a second reviewer independently reconcile all 101 claimed nuances.
5. Record any non-shade items separately (correctors/toners) and document the counting convention.
6. Archive the original PDF bytes and SHA-256 before calling the source artifact immutable.

## Rules that must not be auto-enabled yet

Although the chart image visibly contains technical tables, this audit does not certify their individual cell mappings. The OCR output has flattened the rows and columns. In particular, do not activate:
- Oxi-Cream volume selection by starting/target level;
- grey-coverage ratios;
- corrector percentages;
- repigmentation selection;
- high-lift eligibility;
- pre-lightening requirements;
- processing times or zone-specific timing.

These need a coordinate-preserving transcription and a second-person verification against the chart. The chart alone may also need to be reconciled with current package instructions and current Elgon technical guidance for the product sold in Jordan.

## Acceptance status

- Source URL identified: yes.
- PDF opened and page visually inspected: yes.
- Shade catalog complete: no.
- 101 count reconciled: no.
- Technical tables transcribed and independently verified: no.
- Formula rules approved for production: no.
