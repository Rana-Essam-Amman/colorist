# Elgon Moda&Styling Italy technical chart transcription

Source artifact: `Moda_Styling__Cartella_Fotografica_digitale_low_copy.pdf`  
SHA-256: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`  
Publisher revision: unknown  
Source market: Italy  
Locators: PDF pages 11–12

## What was transcribed

- Page 11 application blocks: regrowth 35–45 min, 1:1; lengths 5–20 min, 1:1; Ultra Blondes up to four levels, 45–60 min, 1:2 with 40 Vol.
- Page 11 white-hair grid: three printed percentage bands and the displayed natural-base / target-shade fractions. The 0–40% row's natural-base cell appears blank while the target-shade cell shows 1/4; the missing value is deliberately null and must not be inferred.
- Page 11 correctors: printed shade labels 1–6 map to 1%, 2%, 4%, 6%, 8%, 10%; the page says this percentage is calculated on the total mixture.
- Page 11 intensification block is represented separately: tone depth 10–8 = 4 g; 7–4 = 8 g; 5 = 12 g. These are not conflated with neutralisation percentages.
- Page 12 Oxi-Cream selector: all 81 intersections are stored with explicit natural-level row and desired-lift column. R, S, and D remain categorical markers as printed.

## Page 12 visual audit

The 9×9 Oxi-Cream selector was visually checked against the supplied PDF page 12 image. The transcription matches all 81 row/column intersections, including the 3% / 10 Vol, 3–6% / 10–20 Vol, 6% / 20 Vol, and 9% / 30 Vol entries and every R/S/D marker position. The regression suite now asserts every cell rather than a small sample. This is a first-pass visual audit, not independent second-person approval or confirmation that the current Jordan-market packaging is equivalent.

## Important non-inferences

- The undertone/neutralising-tone chart uses coloured dots without textual labels. No colour names or corrector mapping are invented from those dots.
- A printed Oxi-Cream cell is a transcription, not a complete formula for a client. Hair history, zone, product packaging and manufacturer instructions still matter.
- The table is an Italian source; it is not automatically approved for Jordan.
- No gram formula, developer recommendation outside the exact printed cells, or processing decision is calculated by this dataset.

## Execution and review status

`verificationStatus` is `in_review`; `executionEnabled` is always false in this PR.
Before activation, require independent cell-by-cell review, current package/instruction equivalence, resolution of ambiguous cells, and explicit professional approval for the intended market.

## Page 10 corrector swatch inventory

The six manufacturer labels are transcribed in their printed 2-by-3 layout: `0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, and `VIOLET`.

The page 11 neutralisation table separately uses numeric printed shades `1` through `6` with percentages. The source does not explicitly connect those numeric labels to the six named page 10 swatches. Therefore `numericNeutralisationMappingStatus` remains `unresolved`; no positional or colour-theory mapping is inferred. This inventory is descriptive only and does not enable formula execution.
