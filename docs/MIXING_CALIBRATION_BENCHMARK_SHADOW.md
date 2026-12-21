# Mixing Calibration Benchmark — Shadow Only

## Scope and safety

- **37 total scenarios:** 18 direct numeric-solver reversals + 13 diagnosis-planner baselines + 6 one-variable sensitivity pairs.
- Layer 1 calls `solveNumericMix`; layers 2–3 call the existing `planDiagnosisMixShadow`.
- The 18 truth mixtures are synthetic mathematical fixtures, not Elgon formulas, manufacturer recommendations, or salon-validated formulas.
- All outputs have `approvedForFormulaExecution: false`; the benchmark remains disconnected from employee UI and `employee-input`.
- No formula execution, oxidant, corrector-dose, or service-protocol changes are made.

## Representation Gap: definition, calculation, and observability

For each sensitivity case:

- `intendedTargetLevel` / `intendedReflectionVector`: continuous fixture target before input encoding.
- `encodedTargetLevel` / `encodedReflectionVector`: target represented by the actual numeric level/reflection inputs after normalization.
- `representationLevelGap = abs(intendedTargetLevel - encodedTargetLevel)`.
- `representationReflectionGap = sum(abs(intendedAxis - encodedAxis))` over all ten reflection axes.

The encoded vector is **calculated by the benchmark from the documented fixture-input encoding**, not observed from a planner output field. `planDiagnosisMixShadow` builds its internal solver target by passing the target level and reflection through; the numeric solver normalizes non-negative reflection weights by their sum and does not quantize them. The benchmark mirrors this pass-through plus normalization. The planner does not expose its internal `solverTarget`, so the benchmark cannot independently observe that vector at runtime. This observability limitation remains; exposing an internal planner trace would require changing a fourth file, which is outside this PR.

The benchmark separately reports (a) representation gap, (b) solver error against the encoded target, and (c) final-result error against the intended target. In these six current fixtures, intended and encoded targets coincide; the solver's reflection L1 error is nevertheless 1.0, so zero representation gap must not be misread as a correct solution.

### Unit tests of the metric

| Case | Intended target | Encoded target | Expected level / reflection gap | Actual level / reflection gap |
|---|---|---|---:|---:|
| Identical | level 6; ash .5, beige .5 | level 6; ash .5, beige .5 | 0 / 0 | 0 / 0 |
| Deliberate difference | level 6; ash .5, beige .5 | level 6.25; ash .25, beige .75 | .25 / .5 | .25 / .5 |

The second reflection distance is `abs(.5-.25) + abs(.5-.75) = .5`. No direct `representationGap = 0` assignment remains.

## Layer 1 — 18 direct solver reversals

### Full synthetic truth fixture table

| ID | Truth mixture |
|---|---|
| `single-natural-6` | 6 × 20g |
| `single-ash-7-1` | 7/1 × 20g |
| `single-beige-8-27` | 8/27 × 20g |
| `single-gold-7-3` | 7/3 × 20g |
| `single-copper-6-4` | 6/4 × 20g |
| `single-violet-6-7` | 6/7 × 20g |
| `same-level-50-natural-ash` | 6 × 10g + 6/1 × 10g |
| `same-level-75-ash-beige` | 7/1 × 15g + 7/82 × 5g |
| `same-level-50-gold-copper` | 6/3 × 10g + 6/4 × 10g |
| `same-level-75-red-violet` | 6/55 × 15g + 6/7 × 5g |
| `cross-1-50-ash-gold` | 6/1 × 10g + 7/3 × 10g |
| `cross-1-75-copper-ash` | 6/4 × 15g + 7/1 × 5g |
| `cross-1-50-red-violet` | 5/5 × 10g + 6/7 × 10g |
| `cross-1-75-gold-beige` | 7/3 × 15g + 8/27 × 5g |
| `cross-2-50-ash-gold` | 5/1 × 10g + 7/3 × 10g |
| `cross-2-75-red-gold` | 5/5 × 15g + 7/3 × 5g |
| `cross-2-50-gold-copper` | 6/3 × 10g + 8/34 × 10g |
| `cross-2-75-violet-golden-ash` | 6/7 × 15g + 8/31 × 5g |

All totals are 20g. The truth candidate was feasible in all 18 fixtures. The first-ranked candidate matched in 15; three equivalent candidates tied at score 0 and the truth candidate ranked second.

### Measured layer and category metrics

Source: benchmark JSON emitted by CI Run **#50816696480** (run number 1992), job `verify`, on final Head `a4f697e3996921027d5adefe6979db583f4607bf`. Percentiles use the benchmark's nearest-rank implementation. Runtime fields are milliseconds.

| Layer / category | n | Level error median / p90 / max | Reflection L1 median / p90 / max | Runtime median / p95 / max | Constraint violations |
|---|---:|---:|---:|---:|---:|
| Reverse — single | 6 | 0 / 0 / 0 | 0 / .000001 / .000001 | 292.295022 / 326.795693 / 326.795693 | 0 |
| Reverse — same-level | 4 | 0 / 0 / 0 | 0 / .000001 / .000001 | 223.243525 / 290.606562 / 290.606562 | 0 |
| Reverse — cross-level-1 | 4 | 0 / 0 / 0 | 0 / .000001 / .000001 | 154.877445 / 215.787442 / 215.787442 | 0 |
| Reverse — cross-level-2 | 4 | 0 / 0 / 0 | .000001 / .000001 / .000001 | 206.005213 / 302.339198 / 302.339198 | 0 |
| **Reverse total** | **18** | **0 / 0 / 0** | **0 / .000001 / .000001** | **228.889946 / 326.795693 / 326.795693** | **0** |
| Diagnosis — ready-shadow | 9 | 0 / .025 / .025 | .35 / 1 / 1 | 228.789330 / 326.351223 / 326.351223 | 0 |
| Diagnosis — assessment | 4 | N/A / N/A / N/A (no candidate) | N/A / N/A / N/A | .039096 / .176041 / .176041 | 0 |
| Diagnosis — blocked | 0 | N/A | N/A | N/A | 0 |
| **Diagnosis total** | **13** | **0 / .025 / .025 (9 candidates)** | **.35 / 1 / 1 (9 candidates)** | **196.314230 / 326.351223 / 326.351223** | **0** |
| Sensitivity — paired runs | 6 pairs | **0 / 0 / 0** vs intended (12 observations) | **1 / 1 / 1** vs intended (12 observations) | **464.117979 / 494.387451 / 494.387451** | **0** |

Sensitivity representation gaps were separately measured: level gap median/p90/max **0/0/0**; reflection gap median/p90/max **0/0/0**. Sensitivity level error vs intended was **0/0/0**; reflection L1 vs intended was **1/1/1**.

## Layer 2 — diagnosis cases and grey coverage

Status totals: **9 ready-shadow, 4 assessment, 0 blocked**. All four assessment cases had no candidate. Candidate-bearing cases had zero constraint violations.

The actual rule is in `src/app/diagnosis-mix-planner-shadow.ts`, function `naturalComponentMinimumShare`:
- grey `<= 40`: .25 for FULL_COVERAGE (or stubborn grey);
- grey `> 40 and <= 70`: .50 for FULL_COVERAGE, .25 otherwise;
- grey `> 70`: .50.

Only the independent natural shade code `6` counts as natural-only grams; the reflective shade `6/1` does not.

| Grey | Required natural-only share | Independent natural component | Full candidate | Predicted natural / ash | Target reflection | Reflection L1 |
|---:|---:|---:|---|---|---|---:|
| 30% | .25 | 5g / 20g = .25 | 6 × 5g + 6/1 × 15g | .25 / .75 | ash 1.0 | .5 |
| 60% | .50 | 10g / 20g = .50 | 6 × 10g + 6/1 × 10g | .50 / .50 | ash 1.0 | 1.0 |
| 90% | .50 | 10g / 20g = .50 | 6 × 10g + 6/1 × 10g | .50 / .50 | ash 1.0 | 1.0 |

## Layer 3 — six sensitivity pairs, actual CI records

Vector shorthand below is `N/Ash/Beige/Gold/Copper/Red/Mahogany/Violet/Brown/Olive`; all omitted axes are zero. Every pair changes its named input. Every pair remains `ready-shadow` with null reason code. Intended and encoded target are level **6**, vector **0/.5/.5/0/0/0/0/0/0/0**, before and after; both representation gaps are **0** before and after.

| Pair: actual input before → after | Intended vector before → after | Encoded vector before → after | Representation level / reflection gap before → after | Status / reason before → after | Movement / liftDelta before → after | First candidate before → after | Gram L1 by code | Level error encoded / intended before → after | Reflection L1 encoded / intended before → after | Runtime ms |
|---|---|---|---|---|---|---|---:|---|---|---:|
| Current level 6 → 5 | 0/.5/.5 → same | 0/.5/.5 → same | 0/0 → 0/0 | ready-shadow/null → same | same-level tone shift/0 → lift/+1 | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | 494.387451 |
| Current level 6 → 7 | 0/.5/.5 → same | 0/.5/.5 → same | 0/0 → 0/0 | ready-shadow/null → same | same-level tone shift/0 → deposit/−1 | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | 444.767471 |
| Grey 30% → 20% | 0/.5/.5 → same | 0/.5/.5 → same | 0/0 → 0/0 | ready-shadow/null → same | same-level tone shift/0 → same | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | 490.664038 |
| Grey 30% → 50% (crosses 40% threshold) | 0/.5/.5 → same | 0/.5/.5 → same | 0/0 → 0/0 | ready-shadow/null → same | same-level tone shift/0 → same | 6/00 5g + 6/11 15g → 6/00 10g + 6/11 10g | 10 | 0/0 → 0/0 | 1/1 → 1/1 | 431.363840 |
| Reflection intensity 1.5 → 1.0 | 0/.5/.5 → same | 0/.5/.5 → same | 0/0 → 0/0 | ready-shadow/null → same | same-level tone shift/0 → same | 6/00 5g + 6/11 15g → 6 5g + 6/1 15g | 40 | 0/0 → 0/0 | 1/1 → 1/1 | 479.981124 |
| Reflection intensity 1.5 → 2.0 | 0/.5/.5 → same | 0/.5/.5 → same | 0/0 → 0/0 | ready-shadow/null → same | same-level tone shift/0 → same | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | 448.254833 |

Interpretation:

1. **Current level pairs:** the input changes movement and liftDelta (0→+1; 0→−1), but the requested target level/reflection remain fixed. The candidate codes and grams therefore remain unchanged; status remains ready-shadow.
2. **Grey 30→20:** both values are in the `<=40` band; minimum natural share stays .25 and candidate grams do not change.
3. **Grey 30→50:** this genuinely crosses the `<=40` to `>40 and <=70` boundary. Minimum natural share changes .25→.50 and independent natural grams change 5g→10g. Codes remain the same; the gram L1 difference is 10g.
4. **Intensity 1.5→1.0:** encoded vector does not change because intensity is a separate scalar, not an axis in the target reflection vector. Candidate codes change from `6/00, 6/11` to `6, 6/1`; gram L1 by code is 40g. This is not a representation gap.
5. **Intensity 1.5→2.0:** encoded vector again does not change; the selected candidate and grams also remain unchanged. This is an observed non-effect of this scalar perturbation on this fixture, not a successful output sensitivity. It remains a limitation of this test pair.

The unchanged reflection L1 of 1.0 in all pairs is solver error against both the represented and intended vector, not a representation gap. All 12 paired candidate results had zero measured constraint violations.

## Worst 10 scenarios by measured deviation

Ordered by absolute level error then reflection L1. Leakage columns are candidate predicted shares for gold/copper/red.

| ID / layer | Target level / reflection | First candidate | Level error | Reflection L1 | Gold / copper / red | Numeric cause |
|---|---|---|---:|---:|---|---|
| `natural-lift-plus-1` / diagnosis | 6 / ash .5, beige .5 | 5/11 13.5g + 8/27 6.5g | .025 | .566666 | 0 / 0 / 0 | Candidate vector ash .675, beige .216667, violet .108333; score .375198, margin .00225. |
| `grey-60-full-coverage` / diagnosis | 6 / ash 1 | 6 10g + 6/1 10g | 0 | 1 | 0 / 0 / 0 | Required natural share .50, target natural axis 0; actual natural .50 / ash .50. |
| `grey-90-full-coverage` / diagnosis | 6 / ash 1 | 6 10g + 6/1 10g | 0 | 1 | 0 / 0 / 0 | Same .50 natural-only constraint and .50 actual natural share. |
| `grey-30-full-coverage` / diagnosis | 6 / ash 1 | 6 5g + 6/1 15g | 0 | .5 | 0 / 0 / 0 | Required and actual natural share .25; target natural axis 0. |
| `natural-lift-plus-3` / diagnosis | 8 / ash .5, beige .5 | 8/11 9.5g + 8/27 10.5g | 0 | .35 | 0 / 0 / 0 | Actual ash .475, beige .35, violet .175; score .231840, margin .000299. |
| `previously-lightened-deposit-minus-1` / diagnosis | 8 / ash .5, beige .5 | 8/11 9.5g + 8/27 10.5g | 0 | .35 | 0 / 0 / 0 | Same catalog-vector mix and non-target violet .175. |
| `natural-lift-plus-2` / diagnosis | 7 / ash .5, beige .5 | 6/11 10g + 8/27 10g | 0 | .333334 | 0 / 0 / 0 | Actual ash .5, beige .333333, violet .166667. |
| `previously-lightened-deposit-minus-2` / diagnosis | 7 / ash .5, beige .5 | 6/11 10g + 8/27 10g | 0 | .333334 | 0 / 0 / 0 | Same catalog-vector mix and non-target violet .166667. |
| `single-beige-8-27` / reverse | 8 / beige 2/3, violet 1/3 | 8/27 20g | 0 | .000001 | 0 / 0 / 0 | Six-decimal normalized card-vector rounding; selected and truth score both 0. |
| `same-level-75-ash-beige` / reverse | 7 / ash .75, beige .25 | 7/1 15g + 7/82 5g | 0 | .000001 | 0 / 0 / 0 | Six-decimal normalized card-vector rounding; selected and truth score both 0. |

## Warm-axis leakage on cold targets

The cold-target subset contains six cases. Each of gold, copper, and red predicted shares was zero in all six; combined warm-axis leakage median/p90/max is **0/0/0**.

| Cold target | Gold | Copper | Red | Combined |
|---|---:|---:|---:|---:|
| `single-natural-6` | 0 | 0 | 0 | 0 |
| `single-ash-7-1` | 0 | 0 | 0 | 0 |
| `single-beige-8-27` | 0 | 0 | 0 | 0 |
| `single-violet-6-7` | 0 | 0 | 0 | 0 |
| `same-level-50-natural-ash` | 0 | 0 | 0 | 0 |
| `same-level-75-ash-beige` | 0 | 0 | 0 | 0 |

## Three truth mixtures ranked second

All three truth mixtures and first-ranked candidates have level error 0, reflection L1 0, and score 0. They are distinct shade-code mixtures but mathematically equivalent in the solver's modeled level/reflection/intensity representation.

| Scenario | Truth mixture | First candidate | Truth error (level / L1 / score) | First-candidate error (level / L1 / score) |
|---|---|---|---|---|
| `same-level-75-red-violet` | 6/55 15g + 6/7 5g | 6/5 5g + 6/57 15g | 0 / 0 / 0 | 0 / 0 / 0 |
| `cross-2-50-ash-gold` | 5/1 10g + 7/3 10g | 6/1 10g + 6/3 10g | 0 / 0 / 0 | 0 / 0 / 0 |
| `cross-2-75-red-gold` | 5/5 15g + 7/3 5g | 4/3 5g + 6/5 15g | 0 / 0 / 0 | 0 / 0 / 0 |

## Runtime and timeout

| Layer | Runtime median | p95 | Maximum |
|---|---:|---:|---:|
| Layer 1 — 18 solver reversals | 228.889946ms | 326.795693ms | 326.795693ms |
| Layer 2 — 13 diagnosis plans | 196.314230ms | 326.351223ms | 326.351223ms |
| Layer 3 — 6 baseline/variant pairs | 464.117979ms | 494.387451ms | 494.387451ms |

No extended test timeout was added. The CI test completed successfully using the existing timeout configuration; the maximum measured pair runtime was 494.387451ms.

## Residual measurement and behavior limits

- Encoded reflection vector is benchmark-derived from the documented input pass-through and normalization; it is not a planner-emitted observation. An internal planner transformation not reflected by that contract would not be visible until a separate traceability change.
- Reflection intensity is a scalar score input, not a reflection-vector axis. Both intensity perturbations leave the encoded vector unchanged; the 1.0 case changes codes, while the 2.0 case leaves the candidate unchanged.
- The diagnosis solver can return a candidate with reflection L1 up to 1.0 under the natural-only constraint or catalog-vector/score trade-offs. This benchmark measures that behavior; it does not alter the planner to hide it.
- No files outside the three benchmark files were changed. In particular, `numeric-mix-solver.ts`, `diagnosis-mix-planner-shadow.ts`, `chemical-brain.ts`, Elgon catalog/data, `ADOPTED_WORKING_RULES.md`, and `corrector-policy.ts` remain untouched.
- No employee UI / `employee-input` integration; no O2, corrector-dose, or service-protocol change.
- All outputs remain `approvedForFormulaExecution: false`.

## CI and changed-file scope

Benchmark measurements in this report are from CI **#50816696480** (run number 1992), `verify`, on code Head `a4f697e3996921027d5adefe6979db583f4607bf`. The final documentation commit is independently validated by its own CI run; the final PR report records that exact Head and run.

Changed paths from the PR base are restricted to:
- `docs/MIXING_CALIBRATION_BENCHMARK_SHADOW.md`
- `src/app/mixing-calibration-benchmark-shadow.ts`
- `tests/app/mixing-calibration-benchmark-shadow.test.ts`

This is a mathematical shadow benchmark, not evidence of real-hair outcomes, salon validation, or manufacturer approval.
