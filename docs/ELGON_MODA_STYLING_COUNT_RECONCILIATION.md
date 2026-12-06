# Moda&Styling — printed-label count reconciliation

## Verified from the exact 12-page PDF

- Registered source: `SRC-ELGON-MODA-ITALY-PDF`
- Exact source SHA-256: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- Original Library file bytes were re-hashed during this review and match the registry digest.
- Pages 2–10 contain 101 printed labels in total.
- The inventory classifies 95 labels as shade entries and six labels on page 10 as auxiliary corrector products: `0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, `VIOLET`.
- All 101 labels are unique and are represented in `data/elgon/italy/moda-styling.catalog.json`.

## What is reconciled

The apparent discrepancy between a total of 101 printed labels and the 95 shade entries is structurally reconciled:

`101 printed labels = 95 shade entries + 6 auxiliary corrector products`

This is a classification of the exact PDF labels, not a chemical interpretation.

## What remains unresolved

The English manufacturer product page states “101 nuances”. The PDF contains 95 shade entries plus six auxiliary corrector products. The arithmetic total matches 101, but the source does not explicitly state whether the six correctors are included in the page's use of “nuances”. Therefore:

- `structuralLabelCountStatus = reconciled`
- `manufacturerDeclaredNuanceInterpretation = unresolved`
- `countReconciliationStatus` remains `unresolved`

Do not relabel the six correctors as shades merely to force the manufacturer's phrase to match the catalog structure.

## Governance

- Source revision remains unknown.
- Product-market applicability remains unknown.
- Professional review remains incomplete.
- Catalog remains `in_review`.
- All entries remain non-executable.
- No formula, AWR, oxidant, ratio, dosage, processing time, or application instruction is changed.


## Additional official manufacturer count claim: 86 nuances

The official English Elgon **Moda&Styling Sales Tools** PDF states:

- “COLOR CREAM MODA&STYLING 125 grams tube in 86 nuances” (PDF page 2, section “Elgon and the color philosophy”).
- Its product overview also says “70 nuances + 16 new ones” (PDF page 3, Features / Composition).

Source: https://www.elgoncosmetic.net/public/Area%20Riservata/Documentazione/Dischi_Vendita/ENG/Moda-Styling_Inglese.pdf

This is a separate manufacturer-primary document. Its controlled revision, source date, and market applicability are unknown. It is not safe to assume it is older than the product page or chart PDF, nor to infer that it describes the same catalog revision.

The combined evidence now linked in `CNF-MODA-COUNT-001` is:

1. Sales Tools PDF: 86 nuances.
2. English product page: 101 shades.
3. Supplied 12-page chart: 101 printed labels, structurally classified as 95 shade entries plus six auxiliary correctors.

The numeric 101 match between the page and total printed labels does not resolve the 86-vs-101 manufacturer-source discrepancy or prove that correctors are included in “nuances”. The conflict remains unresolved; no averaging, majority vote, revision inference, or formula execution is permitted.
