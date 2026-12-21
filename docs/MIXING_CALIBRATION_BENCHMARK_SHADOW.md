# Mixing Calibration Benchmark — Shadow Only

## Scope and safety

This benchmark measures internal mathematical consistency of the existing numeric shade-card model and the diagnosis shadow planner. It does not generate salon-proven formulas, predict a chemical outcome on real hair, or create employee-facing instructions.

- All layer-1 "truth mixtures" are synthetic mathematical fixtures assembled only from known numeric cards produced by `buildNumericShadeCards()` from the repository's current Elgon Moda&Styling catalog transcription and reflection digit map.
- A fixture is not an Elgon formula, Elgon recommendation, salon formula, or chemical validation.
- Layer 1 calls `solveNumericMix` directly. Layers 2–3 call the existing `planDiagnosisMixShadow`.
- No employee UI or `employee-input` integration was added. No employee-input screen, UI component, or current formula route imports this benchmark.
- The benchmark does not select oxidant, calculate corrector doses, change service protocols, or modify diagnosis rules.
- Every benchmark result contains `approvedForFormulaExecution: false`; `isMixingCalibrationBenchmarkExecutionApproved()` is statically false.
- `numeric-mix-solver.ts` was not changed. The benchmark did not prove a search/score defect.

## Source cards and synthetic truth set

The 18 direct-reversal cases use the following known catalog codes:

| Group | Truth mixture (grams) | Coverage |
|---|---|---|
| Single | `6` × 20; `7/1` × 20; `8/27` × 20; `7/3` × 20; `6/4` × 20; `6/7` × 20 | Natural, ash, beige, gold, copper, violet |
| Same level | `6` 10 + `6/1` 10; `7/1` 15 + `7/82` 5; `6/3` 10 + `6/4` 10; `6/55` 15 + `6/7` 5 | 50/50 and 75/25 |
| Cross-level 1 | `6/1` 10 + `7/3` 10; `6/4` 15 + `7/1` 5; `5/5` 10 + `6/7` 10; `7/3` 15 + `8/27` 5 | 50/50 and 75/25 |
| Cross-level 2 | `5/1` 10 + `7/3` 10; `5/5` 15 + `7/3` 5; `6/3` 10 + `8/34` 10; `6/7` 15 + `8/31` 5 | 50/50 and 75/25 |

Every batch is 20g. Every component is a positive multiple of 0.5g, matching the current solver's half-gram search grid. Target level, normalized reflection vector, and reflection-intensity coefficient are calculated from the truth cards' own weighted values. The maximum component-level distance is ±2.

The numeric reflection vectors and intensity coefficients are repository model coefficients. They are not manufacturer specifications. The codes are catalog-backed card identifiers used as mathematical inputs only.

## Acceptance rules

Layer 1 has explicit assertions, not a snapshot-only test:

- absolute predicted-level error ≤ 0.10;
- reflection-vector L1 distance ≤ 0.05;
- exact total grams;
- truth components are present in the solver's eligible set, within the level-distance limit, and on the half-gram grid;
- zero total-gram, component-distance, and natural-share constraint violations;
- a solver candidate within the mathematical equivalence thresholds must exist;
- truth-mixture rank is reported when its exact code/gram combination occurs in the solver's current result list.

The returned candidate does not have to reuse the truth codes to count as equivalent. The score margin is reported only where a second candidate is actually returned.

Cold-target warm-axis leakage is predicted gold + copper + red share. Six of the 18 truth targets are cold under this definition; their observed median, p90, and maximum leakage were all 0.

## Actual measured run

The following numbers were emitted by the completed GitHub Actions test run **#50806475111** on benchmark code Head `4fa78a732a2e9cf01eac7be95f6b4112931db9ca`. The final PR Head adds only the measured worst-case report and documentation updates; the benchmark inputs and calculations remain unchanged. The final PR-head CI reran the same tests successfully.

### Layer 1 — direct numeric solver reversal

<text/>

| Category | Scenarios | Reverse success | Level error median / p90 / max | Reflection L1 median / p90 / max | Runtime median / p90 / p95 / max (ms) | Constraint violations |
|---|---:|---:|---:|---:|---:|---:|
| Single component | 6 | 6/6 | 0 / 0 / 0 | 0 / 0.000001 / 0.000001 | 411.391 / 495.768 / 495.768 / 495.768 | 0 |
| Same level | 4 | 4/4 | 0 / 0 / 0 | 0 / 0.000001 / 0.000001 | 302.338 / 395.541 / 395.541 / 395.541 | 0 |
| Cross-level 1 | 4 | 4/4 | 0 / 0 / 0 | 0 / 0.000001 / 0.000001 | 276.998 / 325.948 / 325.948 / 325.948 | 0 |
| Cross-level 2 | 4 | 4/4 | 0 / 0 / 0 | 0.000001 / 0.000001 / 0.000001 | 250.330 / 494.248 / 494.248 / 494.248 | 0 |
| **All layer 1** | **18** | **18/18 (100%)** | **0 / 0 / 0** | **0 / 0.000001 / 0.000001** | **337.688 / 494.248 / 495.768 / 495.768** | **0** |

All 18 truth mixtures were feasible and found as exact code/gram candidates. Fifteen ranked first and three ranked second; in each of the three rank-2 cases the first-ranked candidate was numerically equivalent and had the same score (zero). No selected candidate scored worse than its feasible truth mixture. Truth score and selected score were both zero in all 18 cases. The observed reflection L1 values of 0.000001 are six-decimal card-vector rounding only, far below the 0.05 threshold.

### Layer 2 — diagnosis planner baseline

The request calls this a 12-scenario layer but explicitly lists 13 distinct cases. All 13 listed cases are retained; none was silently omitted. This is a baseline measurement, not a salon-success test and has no invented salon acceptance threshold.

| Scenario | Status / reason | Movement / liftDelta | First candidate (codes and grams; total 20g) | Predicted level / absolute error | Reflection summary; L1 | Score / margin | Corrector signal | Porosity / natural-share check |
|---|---|---|---|---|---|---|---|---|
| Natural +1 | ready-shadow / — | lift / +1 | `5/11` 13.5 + `8/27` 6.5 | 5.975 / 0.025 | ash .675, beige .216667, violet .108333; 0.566666 | .375198 / .002250 | UNKNOWN — underlying pigment not observed | none; no natural component required |
| Natural +2 | ready-shadow / — | lift / +2 | `6/11` 10 + `8/27` 10 | 7 / 0 | ash .5, beige .333333, violet .166667; 0.333334 | .235703 / 0 | UNKNOWN — underlying pigment not observed | none; no natural component required |
| Natural +3 | ready-shadow / — | lift / +3 | `8/11` 9.5 + `8/27` 10.5 | 8 / 0 | ash .475, beige .35, violet .175; 0.35 | .231840 / .000299 | UNKNOWN — underlying pigment not observed | none; no natural component required |
| Previously-colored lift | assessment / `PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED` | lift / +2 | **none** | — | — | — | UNKNOWN — underlying pigment not observed | none |
| Previously-lightened deposit −1 | ready-shadow / — | deposit / −1 | `8/11` 9.5 + `8/27` 10.5 | 8 / 0 | ash .475, beige .35, violet .175; 0.35 | .231840 / .000299 | UNKNOWN — underlying pigment not observed | none |
| Previously-lightened deposit −2 | ready-shadow / — | deposit / −2 | `6/11` 10 + `8/27` 10 | 7 / 0 | ash .5, beige .333333, violet .166667; 0.333334 | .235703 / 0 | UNKNOWN — underlying pigment not observed | none |
| Grey 30%, full coverage | ready-shadow / — | same-level / 0 | `6` 5 + `6/1` 15 | 6 / 0 | natural .25, ash .75; 0.5 | .353553 / .035356 | UNKNOWN — underlying pigment not observed | dedicated natural share required .25; actual .25 |
| Grey 60%, full coverage | ready-shadow / — | same-level / 0 | `6` 10 + `6/1` 10 | 6 / 0 | natural .5, ash .5; 1.0 | .707107 / 0 | UNKNOWN — underlying pigment not observed | dedicated natural share required .5; actual .5 |
| Grey 90%, full coverage | ready-shadow / — | same-level / 0 | `6` 10 + `6/1` 10 | 6 / 0 | natural .5, ash .5; 1.0 | .707107 / 0 | UNKNOWN — underlying pigment not observed | dedicated natural share required .5; actual .5 |
| Grey without strategy | assessment / `GREY_STRATEGY_REQUIRED` | same-level / 0 | **none** | — | — | — | UNKNOWN — underlying pigment not observed | no natural share is applied because strategy is missing |
| Observed warm pigment → ash | ready-shadow / — | same-level / 0 | `6/1` 20 | 6 / 0 | ash 1; 0 | 0 / 0 | POTENTIAL_CONFLICT — `OBSERVED_UNDERLYING_PIGMENT_CONFLICTS_WITH_TARGET_REFLECTION` | none |
| High porosity + clearly damaged under lift | assessment / `HAIR_CONDITION_REQUIRES_ASSESSMENT` | lift / +1 | **none** | — | — | — | UNKNOWN — underlying pigment not observed | `HIGH_POROSITY_DIAGNOSED`, `CLEARLY_DAMAGED_DIAGNOSED` |
| Target Level 12 | assessment / `TARGET_LEVEL_12_REQUIRES_ASSESSMENT` | lift / +7 | **none** | — | — | — | UNKNOWN — underlying pigment not observed | none |

For every grey full-coverage candidate, the natural portion is a separate natural-only card (`6`, whose normalized vector is natural=1); the ash card is separate (`6/1`). The benchmark counts only that dedicated natural component. It does not count a mixed reflective card as natural merely because a vector has a natural secondary axis.

| Layer 2 group | Scenarios | Level error median / p90 / max | Reflection L1 median / p90 / max | Runtime median / p90 / p95 / max (ms) | Constraint violations |
|---|---:|---:|---:|---:|---:|
| ready-shadow | 9 | 0 / .025 / .025 | .35 / 1 / 1 | 316.529 / 413.731 / 413.731 / 413.731 | 0 |
| assessment | 4 | not applicable (no candidate) | not applicable (no candidate) | .037 / .188 / .188 / .188 | 0 |
| blocked | 0 | not applicable | not applicable | not applicable | 0 |
| **All layer 2** | **13** | **0 / .025 / .025** (9 measurable) | **.35 / 1 / 1** (9 measurable) | **283.204 / 389.671 / 413.731 / 413.731** | **0** |

The ready-shadow reflection distances are deliberately reported, not treated as failures against a made-up salon threshold. The dominant actual axis for the 60% and 90% grey cases is natural (a 0.5/0.5 natural/ash tie; the deterministic axis order selects natural), while the requested dominant axis is ash.

### Layer 3 — sensitivity

Each row changes one input only. The baseline is current level 6, grey 30% with FULL_COVERAGE, target level 6, ash/beige vector 50/50, and reflection intensity 1.5.

| Perturbation | Status change | Baseline → changed first-candidate codes | Per-code gram L1 | Absolute level-error change | Reflection L1 change | Representation gap | Runtime (ms) |
|---|---|---|---:|---:|---:|---:|---:|
| Current level −1 (6→5) | none; ready-shadow | `6/00 + 6/11` → same | 0 | 0 | 0 | 0 | 563.331 |
| Current level +1 (6→7) | none; ready-shadow | `6/00 + 6/11` → same | 0 | 0 | 0 | 0 | 719.322 |
| Grey −10 points (30→20) | none; ready-shadow | `6/00 + 6/11` → same | 0 | 0 | 0 | 0 | 716.382 |
| Grey +10 points (30→40) | none; ready-shadow | `6/00 + 6/11` → same | 0 | 0 | 0 | 0 | 709.333 |
| Reflection intensity −0.5 (1.5→1.0) | none; ready-shadow | `6/00 + 6/11` → `6 + 6/1` | 40 | 0 | 0 | 0 | 693.036 |
| Reflection intensity +0.5 (1.5→2.0) | none; ready-shadow | `6/00 + 6/11` → same | 0 | 0 | 0 | 0 | 647.927 |

| Layer 3 aggregate | Count | Level-error change median / p90 / max | Reflection L1 change median / p90 / max | Runtime median / p90 / p95 / max (ms) | Representation gap median / p90 / max |
|---|---:|---:|---:|---:|---:|
| All perturbations | 6 | 0 / 0 / 0 | 0 / 0 / 0 | 701.184 / 719.322 / 719.322 / 719.322 | 0 / 0 / 0 |

The planner accepts the existing numeric `reflectionIntensity` scalar exactly. No new employee-input field or UI control was added. A 0.5 decrease changed the best card codes while preserving the normalized reflection vector; the resulting 40g per-code L1 reflects 20g moving off each of two prior codes and onto two new codes.

## Worst 10 measured deviations

Sorted across measurable layer-1 and layer-2 scenarios by absolute level error descending, then reflection L1 descending. The layer-1 entries at the bottom are six-decimal rounding cases, not solver failures.

| Rank | Scenario | Level error | Reflection L1 | Selected candidate / score | Numeric explanation |
|---:|---|---:|---:|---|---|
| 1 | Natural lift +1 | .025 | .566666 | `5/11` 13.5g + `8/27` 6.5g; score .375198; margin .002250 | Target ash/beige .5/.5; actual ash .675, beige .216667, violet .108333. The available card vectors introduce a non-target violet axis; predicted level 5.975 vs target 6. |
| 2 | Grey 60%, full coverage | 0 | 1.0 | `6` 10g + `6/1` 10g; score .707107; margin 0 | The explicit natural-only minimum is .50 and actual natural share is .50; target natural share is 0, producing L1=1.0. |
| 3 | Grey 90%, full coverage | 0 | 1.0 | `6` 10g + `6/1` 10g; score .707107; margin 0 | Same measured .50 dedicated-natural constraint and L1=1.0. |
| 4 | Grey 30%, full coverage | 0 | .5 | `6` 5g + `6/1` 15g; score .353553; margin .035356 | Required and actual dedicated-natural share .25; target is ash-only, so natural .25 / ash .75 yields L1=.5. |
| 5 | Natural lift +3 | 0 | .35 | `8/11` 9.5g + `8/27` 10.5g; score .231840; margin .000299 | Target ash/beige .5/.5; actual ash .475, beige .35, violet .175; non-target violet share contributes to L1=.35. |
| 6 | Previously-lightened deposit −1 | 0 | .35 | `8/11` 9.5g + `8/27` 10.5g; score .231840; margin .000299 | Same target/card-vector mismatch as natural +3. |
| 7 | Natural lift +2 | 0 | .333334 | `6/11` 10g + `8/27` 10g; score .235703; margin 0 | Actual ash .5, beige .333333, violet .166667; non-target violet share gives L1=.333334. |
| 8 | Previously-lightened deposit −2 | 0 | .333334 | `6/11` 10g + `8/27` 10g; score .235703; margin 0 | Same target/card-vector mismatch as natural +2. |
| 9 | Single beige `8/27` | 0 | .000001 | `8/27` 20g; score 0; truth score 0 | Six-decimal normalization/rounding only. |
| 10 | Same-level 75/25 ash/beige | 0 | .000001 | `7/1` 15g + `7/82` 5g; score 0; truth score 0 | Six-decimal normalization/rounding only. |

Deviation attribution from these measurements:

- **Constraint:** grey 30/60/90 results are explained by the planner's explicit dedicated-natural minimum; this is an existing internal rule, not an Elgon statement.
- **Target/card-vector representation:** the requested ash/beige vector is not exactly reproduced by the selected current card vectors; `8/27` contributes beige and violet. The benchmark reports the resulting non-target-axis share instead of fabricating a pure-beige card.
- **Score objective:** the solver score uses its existing level error, Euclidean reflection-vector error, and intensity error; the benchmark additionally reports L1 distance. A score margin of zero means a tie at the reported precision, not a proof of unique optimum.
- **Rounding:** reverse-layer L1 values up to 0.000001 arise from six-decimal normalized card-vector rounding.
- No measured case demonstrated a selected candidate with a worse score than a feasible truth mixture. No search/filter, rounding, or score defect was proven.

## Solver decision and regression impact

- Mathematical reverse success: **18/18 (100%)**.
- Layer-1 constraint violations: **0**.
- Layer-2 candidate constraint violations: **0**.
- All blocked/assessment cases have no first candidate.
- No change was made to `numeric-mix-solver.ts`; therefore there is no before/after solver patch or changed planner behavior to report.
- PR #348's existing nine-scenario acceptance test remained in the full CI test run and passed. This PR does not modify the planner or those nine cases.
- No extended per-test timeout was added. Scenarios are tested individually by layer; the maximum measured direct solver call was 495.768ms, maximum diagnosis planner call 413.731ms, and maximum sensitivity baseline+variant pair 719.322ms.

## CI and scope verification

- Measurement run: [CI #50806475111](https://github.com/Rana-Essam-Amman/colorist/actions/runs/50806475111), completed/success on code Head `4fa78a732a2e9cf01eac7be95f6b4112931db9ca`.
- The final PR Head has its own full CI run; the PR report links that final run.
- The PR contains only these three new files: this document, `src/app/mixing-calibration-benchmark-shadow.ts`, and `tests/app/mixing-calibration-benchmark-shadow.test.ts`.
- No protected catalog, `chemical-brain.ts`, `ADOPTED_WORKING_RULES.md`, `corrector-policy.ts`, `numeric-mix-solver.ts`, employee UI, or `employee-input` file was changed.

## Interpretation boundary

This benchmark proves only mathematical self-consistency within the current card vectors, score function, search grid, and existing planner gates. It is not evidence of what a dye mixture will do on real hair. Salon validation requires later controlled samples, documented starting conditions, measured application records, and observed outcomes under a defined protocol.
