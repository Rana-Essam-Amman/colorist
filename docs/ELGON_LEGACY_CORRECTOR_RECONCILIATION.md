# Elgon Moda&Styling — legacy corrector manual reconciliation

Audit date: 2026-11-28

## Decision

The older English Moda&Styling manual is useful historical manufacturer-line evidence, but it is **not** treated as a revision-equivalent replacement for the supplied 12-page Italian chart. It does not resolve the current chart's numeric 1–6 corrector table or authorize Jordan formula execution.

## Sources compared

### Current project source — supplied Italian chart

Artifact: Moda_Styling__Cartella_Fotografica_digitale_low_copy.pdf  
SHA-256: c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e

- PDF page 10, CORRETTORI: six visible labels in a 2×3 layout: 0/0, BLUE, ANTI-RED, ORANGE, RED, VIOLET.
- PDF page 11, CORRETTORI: a TONALITÀ / SHADE column numbered 1–6 and percentages 1%, 2%, 4%, 6%, 8%, 10%; the page states that corrector percentage is calculated on the total mixture.
- PDF page 11, intensification block: tone depth 10–8 = 4 g; 7–4 = 8 g; 5 = 12 g.

### Historical English manual

Title: Moda&Styling Color Manual  
URL: https://static1.squarespace.com/static/521f9a0ee4b070b588434e3a/t/5e260f965ec2f06b13649336/1579552717009/Moda%26Styling%2BColor%2BManual.pdf  
Publisher/market shown by source: English-language manual hosted by Elgon Canada distributor; publication revision applicable to the supplied Italian chart is not established.

Relevant printed pages (PDF page index / printed page):
- PDF page 11 / printed page 18: five chromatic correctors are named: Blue, Orange, Red, Violet, Anti-Red. The manual says correctors may be used to obtain the desired reflection.
- PDF page 11 / printed page 18: the manual distinguishes corrector use (1%–10% of total mixture) from reflection intensification (20%–50%); it says only BLUE can be used over 50%.
- PDF page 11 / printed page 19: a table titled Depth Level / % Corrector gives depth 10 = 1%, 9 = 2%, 8 = 4%, 7 = 6%, 6 = 8%, 5 = 10%. It also says to calculate the Oxi-Cream quantity for the corrector percentage used.
- PDF pages 12–16 / printed pages 20–30: 0/0 is separately described as having no pigments and is explained as a shade diluter / lightening enhancer and for other services. It is not listed among the five chromatic corrector swatches on printed page 18.

## Reconciliation findings

1. The five chromatic corrector names in the historical manual broadly correspond by name to five of the six chromatic labels on the current supplied chart. This is corroboration of the product names only; it is not proof of current-market formula equivalence or a dosage mapping.
2. The historical manual treats 0/0 separately from the five chromatic correctors and describes it as pigment-free. The current supplied chart places 0/0 under the page-10 corrector heading. Preserve this classification difference; do not classify 0/0 as a neutralising pigment.
3. The historical manual's corrector percentage table is keyed by depth levels 10–5. The current supplied chart's page-11 table is keyed by printed labels 1–6 under TONALITÀ / SHADE. Although the percentage sequence is the same, the source does not explicitly state that current labels 1–6 map to historical depths 10–5. **Do not reverse-map or otherwise infer this relationship.**
4. The historical manual's intensification guidance (20%–50%, with a special statement for BLUE) is not interchangeable with the current supplied chart's separate gram table (4 g / 8 g / 12 g). Do not merge these dosage systems.
5. The historical manual says Oxi-Cream quantity must be calculated for the corrector percentage used. Retain this as a historical instruction requiring confirmation against current product packaging / current manufacturer instructions before operational use.
6. The owner-confirmed Jordan applicability record establishes that the supplied Moda&Styling product line is used as the Jordan review baseline. It does not establish that this older manual is the current Jordan-market technical revision.

## Engineering disposition

- Keep numericNeutralisationMappingStatus as unresolved.
- Keep the undertone dot matrix descriptive only; do not map dot colors to product codes by visual guess or generic color theory.
- Keep all corrector quantity calculations, developer recalculation, and formula generation disabled.
- Do not convert historical 20%–50% intensification guidance into the current chart's gram values.
- Require a current manufacturer-issued technical confirmation or exact current package insert that explicitly links the current page-11 numeric labels to the named correctors and confirms the dosage / Oxi-Cream calculation rules.
- Require qualified professional review for Jordan before activation.

## Acceptance

This document is an evidence reconciliation record only. It does not enable formula generation, staff execution, or any product quantity recommendation.
