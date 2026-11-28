# Staff work-order presentation model

## Purpose

Provide a read-only projection for the future mobile/print staff sheet. The repository currently contains domain logic only; this PR does not claim to add a working visual screen.

## Display contract

- Separate each mix by hair zone.
- Display every shade, corrector, lightener, additive and oxidant as its own line.
- Convert integer milligrams to grams with exactly two decimal places.
- Display the ratio, oxidant strength, and source-rule identifiers supplied by the work order.
- Display stages in ascending order, including the supplied zones and linked mix IDs.
- A missing duration remains absent; the presenter never estimates processing time.
- Surface every assessment issue as a blocker and show a professional-review warning.

## Safety

This is a read-only presentation adapter. It does not calculate a formula, infer product codes, complete missing data, approve evidence, or authorize staff execution. Fixture data in tests is explicitly illustrative and not a usable salon formula.
