# Staff work-order output contract

## Purpose
Define the exact, staff-facing shape of a salon procedure: separately weighed mixes, shade/corrector/lightener/oxidant lines, strength labels, ratio, zones, and ordered application stages. This is the output contract, not a chemical recommendation engine.

## Formula presentation
- All masses are stored as integer milligrams and rendered as grams to two decimal places.
- Each mix separates non-oxidant ingredients from oxidant, and validates the displayed mass against the explicit ratio.
- A mix can represent roots, mid-lengths, ends, selected sections, or global application independently.
- Correctors and lighteners are explicit weighed lines, never hidden inside a generic "formula" total.
- Multiple batches and multiple processing stages are supported, including pre-lightening followed by rinse and a separate toning/color stage.

## Staff procedure
Every stage has a sequential order, instruction, zones, linked mix IDs, optional sourced duration range, and source-rule IDs. This supports consultation, sectioning, pre-lightening, rinse, toning, color application, processing checks, removal, and aftercare.

## Governance
- Each mix and each procedure stage must cite technical rules evaluated for the exact market, product line, service, zone, and supplied inputs.
- Missing or blocked rules block the work order.
- The contract does not generate product codes, grams, developer strengths, timings, or application instructions.
- Fixture data in tests is explicitly illustrative and is not a salon formula.
- `staffCanExecute` is hard-coded false. This remains so until the Elgon source catalogue, market applicability, product/package equivalence, professional review, and end-to-end authorization policy are completed.

## Next integrations
1. Connect approved rule payloads to the work-order builder.
2. Generate root/lengths/ends batches independently from the zone diagnosis.
3. Build service-specific stage templates for all supported services.
4. Render a printable/mobile staff sheet with warnings and provenance.
5. Add salon outcome capture and compare predicted versus observed results.
