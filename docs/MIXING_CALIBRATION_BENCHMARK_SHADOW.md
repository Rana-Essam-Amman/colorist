# Mixing Calibration Benchmark — Shadow Only

## Scope and safety

This benchmark measures internal mathematical consistency of the existing numeric shade-card model and diagnosis shadow planner. It does not generate salon-proven formulas, predict a chemical outcome on real hair, or create employee-facing instructions.

- All reverse-layer "truth mixtures" are synthetic mathematical fixtures assembled only from known numeric cards built from the repository's current catalog transcription and reflection digit map.
- A fixture is not an Elgon formula, Elgon recommendation, salon formula, or chemical validation.
- The benchmark calls `solveNumericMix` directly in layer 1 and `planDiagnosisMixShadow` in layers 2–3.
- It does not import employee UI components, alter `employee-input`, call oxidant selection, calculate corrector doses, or modify diagnosis rules.
- Every result exposes `approvedForFormulaExecution: false`; `isMixingCalibrationBenchmarkExecutionApproved()` is statically false.
- No production solver change is authorized by this benchmark unless a feasible truth mixture is demonstrably ranked below a numerically worse candidate under the solver's own score and constraints.

## Source cards and synthetic truth set

The fixtures use only known shade codes returned by `buildNumericShadeCards()` at the Base commit. The 18 cases include single cards, same-level pairs, and pairs whose levels differ by one or two. The matrix covers natural, ash, beige, gold, copper, and violet axes, with 50/50 and 75/25 two-card ratios.

Catalog codes exercised:

- Natural: `6`
- Ash: `7/1`, `6/1`, `5/1`
- Beige: `8/27`, `7/82`
- Gold: `7/3`, `6/3`
- Copper: `6/4`, `8/34`
- Violet: `6/7`
- Red: `5/5`, `6/55`

These codes are used as mathematical card inputs only. The numeric reflection weights and intensity coefficients are repository model coefficients, not manufacturer claims.

Each truth target is computed from the weighted average of the truth cards' current numeric levels, normalized reflection vectors, and model reflection-intensity coefficients. Total batch mass is 20g; every component is a positive multiple of 0.5g, matching the solver's search grid. Component-level distance is capped at ±2.

## Acceptance rules

Layer 1 uses fixed assertions, not a golden snapshot alone:

- absolute predicted-level error ≤ 0.10;
- reflection-vector L1 distance ≤ 0.05;
- exact total grams;
- zero component-distance / gram-step / natural-share constraint violations;
- a solver candidate satisfying the numerical equivalence thresholds must exist;
- truth-mixture rank is recorded only if the exact code/gram combination appears in the solver's current candidate list.

The candidate need not reuse the truth codes to count as numerically equivalent.

Cold-target warm-axis leakage is reported as predicted gold + copper + red share. The metric is descriptive and does not invent a separate acceptance threshold.

## Layer 2 — diagnosis planner baseline

The request labels this layer as 12 scenarios but explicitly enumerates 13 distinct cases. The benchmark retains all 13 listed cases rather than silently dropping one:

1. Natural lift +1, +2, +3.
2. Previously-colored lift blocked.
3. Previously-lightened deposit −1 and −2.
4. Full-coverage grey at 30%, 60%, 90%.
5. Grey without an explicit strategy.
6. Same-level observed warm pigment to ash.
7. High porosity plus clearly damaged hair under lift.
8. Target Level 12 assessment-only.

For every case the test records status, reason, movement, liftDelta, first candidate (codes, grams, total, predicted level/reflection, score), corrector signal, porosity signals, and constraint checks. Assessment cases assert no candidate. Full-coverage grey cases assert the planner's actual dedicated-natural component share; a reflective card with a secondary natural vector does not count as a dedicated natural component.

These are baseline observations of existing planner rules, not salon-success targets and not claims of chemical validity.

## Layer 3 — one-variable sensitivity

Six perturbations change exactly one planner input at a time: current level −1/+1, grey percentage −10/+10 percentage points, and target reflection intensity −0.5/+0.5. The existing `reflectionIntensity` numeric scalar is supported directly by the planner target, so this is a represented input rather than a new employee-input field. Representation gap is measured separately and must remain zero.

The sensitivity records compare status, first-candidate shade codes, per-code gram L1 distance, level-error change, reflection L1 change, and runtime.

## Runtime and aggregation

The Vitest suite is separated into layer-specific scenario tests; there is no single enlarged timeout. Runtime is measured around each solver/planner call using a monotonic clock. Aggregate tables and the worst-case list below are copied from the CI-emitted `MIXING_BENCHMARK_JSON` record after a completed run on the final PR head.

## Actual run results

_Results are populated from the completed CI run on the final PR head. No manual estimates or synthetic result numbers are substituted here._

## Interpretation boundary

This benchmark proves only mathematical self-consistency within the current card vectors, score function, search grid, and existing planner gates. It is not evidence of what a dye mixture will do on real hair. Salon validation requires later controlled samples, documented starting conditions, measured application records, and observed outcomes under a defined protocol.
