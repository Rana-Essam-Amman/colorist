# Brand-scoped layered color analysis

## Scope and safety boundary

This module is a deterministic, read-only color-analysis pipeline. It is deliberately separate from `evaluateExperimentalFormula`: it does not modify AWR-001, AWR-013, AWR-016, AWR-017, AWR-018, or AWR-019 arithmetic, and it does not authorize formula generation or chemical execution. `APPROVED_FOR_FORMULA_EXECUTION` remains false.

A missing or unknown brand stops the pipeline at AWR-036. No shade parsing, level comparison, reflection mapping, corrector selection, or dose lookup is performed after that gate.

## Brand-specific shade tables

- `GENERIC` and `LILAX` use only the generic/LILAX reflection table transcribed from the owner-provided reel notes.
- `ELGON` uses the Elgon numbering guide only: .1 Ash, .2 Beige, .3 Golden, .4 Copper, .5 Red, .6 Mahogany, .7 Violet, and .8 Brown. Elgon does not identify level 2 in its natural-level scale; that depth label remains UNKNOWN.
- Reflection digits are preserved in order. The first reflection is dominant; the second is secondary. Unknown codes remain explicitly UNKNOWN and are never filled from the other brand's table.

Generic depth labels are populated only for the levels explicitly supplied in the owner-provided chart notes. Missing depth labels are not interpolated.

## Color theory and diagnosis

The primary/secondary mixing and complementary neutralization layer is brand-independent theory. It produces diagnostic labels only, not product compatibility or a chemical recipe. The CRAZY Color Corrector numeric labels are emitted only when the caller explicitly identifies that corrector product and the brand is not ELGON.

An explicit unwanted reflection is required before selecting a complementary corrector. `NONE` means no corrector selection. No corrector is suggested when the diagnosis field is missing.

## Product-specific percentage evidence

Moda&Styling corrector percentages are looked up only when:
- Brand is ELGON;
- product line is exactly `Moda&Styling`; and
- an exact printed corrector number 1–6 is supplied.

The official chart records percentages against total mixture, but its numeric-to-named-corrector mapping remains unresolved in the repository. Therefore a color name alone cannot select a percentage. Any retrieved percentage is labelled `REFERENCE_ONLY`, not converted to grams, and cannot authorize execution. Other Elgon lines and all other brands return UNKNOWN.

## Trace and oxidant ownership

Each layer emits a structured trace entry with its associated AWR identifier. The new analysis does not calculate oxidant strength or grams; those remain owned by the existing AWR-017/AWR-018 engine and are not altered here.

The existing engine's Run #789 trace log was inspected: serialized Step 12 already contained `"rule": "AWR-019"`. The previous omission was in the human transcription of that log, not in runtime output. A regression assertion now verifies that JSON serialization retains the Step 12 rule field.
