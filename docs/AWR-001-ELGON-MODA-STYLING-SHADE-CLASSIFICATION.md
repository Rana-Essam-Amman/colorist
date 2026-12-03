# AWR-001 — Elgon Moda&Styling shade classification

## Scope and authority

This record is limited to **Elgon Moda&Styling**. It does not merge nomenclature from Get The Color, Get The Color Dolce, Primaria, or any other Elgon line.

Primary manufacturer sources inspected on 2026-12-03:

1. [Official Moda&Styling color chart](https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling__Cartella_Fotografica_digitale_low.pdf?v=1662737554)
   - Page 1: Naturals and Ultra Blondes level labels.
   - Pages 2–9: named reflection families and printed shade codes.
   - The PDF exposes no revision date in the inspected copy; revision remains UNKNOWN.
2. [Official Elgon Moda&Styling Sales Tools PDF](https://www.elgoncosmetic.net/public/Area%20Riservata/Documentazione/Dischi_Vendita/ENG/Moda-Styling_Inglese.pdf)
   - Page 2: level-number explanation, omission of level 2, and reflection digits .0–.7.
3. [Official Moda&Styling product page](https://elgoncosmetic.com/en/products/moda-e-styling)
   - Confirms product-line identity and links its downloadable color chart.
   - Market applicability for the chart is not stated by the inspected page.

The source artifacts were inspected through the official Elgon-hosted PDF links. Their revision is unknown; no artifact digest is asserted because the PDF bytes were not downloaded into the repository during this change. Market applicability remains UNKNOWN; no Jordan-specific manufacturer confirmation is inferred.

## Tone levels in the inspected Moda&Styling scale

| Level | Elgon label | Status |
|---:|---|---|
| 1 | Black | Supported |
| 2 | No level: Elgon says it does not identify 2 because it is not sufficiently different from black | Explicitly omitted |
| 3 | Dark brown | Supported |
| 4 | Brown | Supported |
| 5 | Light brown | Supported |
| 6 | Dark blonde | Supported |
| 7 | Blonde | Supported |
| 8 | Light blonde | Supported |
| 9 | Very light blonde | Supported |
| 10 | Platinum | Supported |
| 11 | Not listed in the inspected current Moda&Styling chart | UNKNOWN for this line/chart |
| 12 | Ultra Blondes / high-lift family | Separate special family, not a standard natural depth |

The supported natural-depth labels therefore run from 1 to 10 **with level 2 omitted**. Level 12 is separately printed in the Ultra Blondes family. This document does not generalize level 11 or 12 across other Elgon lines.

## Reflection digits in Elgon Moda&Styling

| Digit | Elgon reflection |
|---:|---|
| .0 | Natural |
| .1 | Ash |
| .2 | Beige |
| .3 | Golden |
| .4 | Copper |
| .5 | Red |
| .6 | Mahogany |
| .7 | Violet |
| .8 | Brown |
| .9 | Olive |

The official Sales Tools page explicitly defines .0–.7 and explains that the first reflection digit is primary and the next is secondary. The current official Moda&Styling chart labels the Olive family with codes 5/9 through 9/9 and the Brown / Intense Brown / Ash Brown families with codes whose primary reflection is 8. This is the line-specific evidence for .9 = Olive and .8 = Brown.

An unlisted digit or code remains UNKNOWN. A known reflection name does not prove that every possible level/reflection combination is an actual shade in the product chart.

## AWR-001 classification boundary

AWR-001 NATURAL/FASHION classification is inferred only when:
- the caller explicitly identifies productLine = MODA_STYLING; and
- the exact normalized shade code appears in the source-backed Natural / Intense Naturals or named Fashion-family lists in `data/elgon/italy/moda-styling-shade-classification.json`.

Natural codes are the exact printed NATURALS and INTENSE NATURALS entries. Fashion codes are the exact printed members of the named fashion families. Ultra Blondes, Chroma, Toners, Correctors, and codes not enumerated for this AWR-001 classifier remain UNKNOWN; they are not forced into NATURAL or FASHION.

The machine classification list is explicitly marked partial where source text extraction does not establish a complete 101-shade reconciliation. A code not in that list remains UNKNOWN even if its reflection digits can be parsed.

## Safety invariants

- `APPROVED_FOR_FORMULA_EXECUTION = false as const` remains unchanged.
- This catalogue transcription does not approve any formula, oxidant, ratio, timing, lift, coverage, or salon execution.
- AWR-019 and all protected AWRs remain unchanged.
- Level 2 remains UNKNOWN / undefined.
- Level 11 remains UNKNOWN for the inspected Moda&Styling chart.
- Level 12 is parsed only for the exact Ultra Blondes suffixes printed in the official chart; it is not classified as NATURAL or FASHION for AWR-001.
- Other Elgon product lines require their own official line-scoped catalogue before shade inference is allowed.
