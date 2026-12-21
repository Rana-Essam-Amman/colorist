# Mixing Calibration Benchmark — Shadow Only

## Scope, safety, and scenario count

This benchmark measures mathematical consistency of the current numeric shade-card solver and diagnosis shadow planner. It does not validate salon outcomes, predict chemical behavior on real hair, or create employee-facing instructions.

- **37 scenarios total:** 18 direct reversals + 13 diagnosis baselines + 6 one-variable sensitivity comparisons.
- All 18 truth mixtures are synthetic mathematical fixtures built from known numeric shade cards. They are not Elgon formulas, Elgon recommendations, or salon-validated formulas.
- Layer 1 calls `solveNumericMix`; layers 2–3 call the existing `planDiagnosisMixShadow`.
- No employee UI or `employee-input` integration is present.
- No oxidant selection, corrector dosage, service protocol, or diagnosis rule is changed.
- Every result retains `approvedForFormulaExecution: false`; `isMixingCalibrationBenchmarkExecutionApproved()` remains statically false.
- This PR changes only the three benchmark files listed at the end.

## Representation Gap: definition and observability

For each sensitivity pair, the benchmark distinguishes:

- **intendedTargetLevel / intendedReflectionVector:** the continuous target requested by the fixture author, before solver-input encoding.
- **encodedTargetLevel / encodedReflectionVector:** the target represented by the actual numeric inputs passed to the planner/solver, after reflection-vector normalization.
- **representationLevelGap** = `abs(intendedTargetLevel - encodedTargetLevel)`.
- **representationReflectionGap** = L1 distance, `sum(abs(intendedAxis - encodedAxis))`, over all ten reflection axes.

The planner does not expose its internal `solverTarget` as a result field. The benchmark therefore does **not** claim to observe an encoded vector from the planner output. It calculates the encoded vector from the exact input passed through by `planDiagnosisMixShadow`: target level and reflection are copied unchanged into `solverTarget`; the solver's `normalizeReflectionVector` divides each non-negative axis by the sum, with no quantization. The benchmark mirrors that documented normalization. This is a source-derived fixture-encoding measurement, not a runtime-observed planner field.

A separate, residual observability limitation remains: this PR does not add a planner trace or expose its internal target. Doing so would require a fourth, out-of-scope file. The current measurement is valid for the existing pass-through/normalization contract, but cannot detect an unreported future internal transformation that violates that contract.

### Unit tests for the metric

| Test | Intended level / vector | Encoded level / vector | Expected | Actual |
|---|---|---|---|---|
| Exact match | 6; ash .5, beige .5 | 6; ash .5, beige .5 | level gap 0; reflection L1 0 | 0; 0 |
| Deliberate mismatch | 6; ash .5, beige .5 | 6.25; ash .25, beige .75 | level gap .25; reflection L1 |.5−.25|+|.5−.75| = .5 | 0.25; 0.5 |

Both tests assert exact values. The previous hard-coded `representationGap = 0` assignment and old aggregate field have been removed.

## Layer 1 — direct numeric solver reversal

### Truth fixtures (all 18)

Each batch totals 20g; each component is a positive multiple of 0.5g.

| Scenario ID | Synthetic truth mixture |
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

### Measured results

Measurements below were emitted by GitHub Actions CI run **#50812549473**, job `verify`, on code/test Head `2664659e448e9ca20bffca3020e5d63af79bed8f`. Percentiles use the benchmark's nearest-rank implementation.

| Category | Count | Level error median / p90 / max | Reflection L1 median / p90 / max | Runtime median / p90 / p95 / max (ms) | Constraint violations |
|---|---:|---:|---:|---:|---:|
| Single component | 6 | 0 / 0 / 0 | 0 / .000001 / .000001 | 417.919849 / 497.513717 / 497.513717 / 497.513717 | 0 |
| Same level | 4 | 0 / 0 / 0 | 0 / .000001 / .000001 | 366.951352 / 433.998866 / 433.998866 / 433.998866 | 0 |
| Cross-level 1 | 4 | 0 / 0 / 0 | 0 / .000001 / .000001 | 179.923605 / 342.467061 / 342.467061 / 342.467061 | 0 |
| Cross-level 2 | 4 | 0 / 0 / 0 | .000001 / .000001 / .000001 | 252.582847 / 387.423501 / 387.423501 / 387.423501 | 0 |
| **All layer 1** | **18** | **0 / 0 / 0** | **0 / .000001 / .000001** | **334.133614 / 451.480440 / 497.513717 / 497.513717** | **0** |

Reverse success was **18/18 (100%)**. Fifteen truth mixtures ranked first; three ranked second. No selected candidate scored worse than its feasible truth mixture. The maximum observed L1 of .000001 is six-decimal card-vector normalization rounding and is below the .05 acceptance threshold.

## Layer 2 — diagnosis planner baselines

All 13 explicitly enumerated diagnosis scenarios are retained. This is intentionally not reduced to 12.

| Status group | Count | Level error median / p90 / max | Reflection L1 median / p90 / max | Runtime median / p90 / p95 / max (ms) | Constraint violations |
|---|---:|---:|---:|---:|---:|
| ready-shadow | 9 | 0 / .025 / .025 | .35 / 1 / 1 | 318.993223 / 478.678439 / 478.678439 / 478.678439 | 0 |
| assessment | 4 | N/A (no candidate) | N/A (no candidate) | .045210 / .130184 / .130184 / .130184 | 0 |
| blocked | 0 | N/A | N/A | N/A | 0 |
| **All layer 2** | **13** | **0 / .025 / .025** (9 measured) | **.35 / 1 / 1** (9 measured) | **286.914851 / 401.818011 / 478.678439 / 478.678439** | **0** |

The four assessment scenarios returned no candidate. No blocked status occurred in this 13-case set. Ready-shadow reflection error is reported as measured, not judged against an invented salon threshold.

### Grey coverage and natural-only components

The planner's existing `naturalComponentMinimumShare` rule is the source of the thresholds: for FULL_COVERAGE, grey ≤40% requires .25; grey >40% through 70% requires .50; above 70% requires .50.

| Grey | Required natural-only share | Actual independent natural component | Candidate | Predicted reflection (natural / ash) | Target | Reflection L1 |
|---:|---:|---:|---|---|---|---:|
| 30% | .25 | 5g / 20g = .25 | 6 × 5g + 6/1 × 15g | .25 / .75 | ash 1.0 | .5 |
| 60% | .50 | 10g / 20g = .50 | 6 × 10g + 6/1 × 10g | .50 / .50 | ash 1.0 | 1.0 |
| 90% | .50 | 10g / 20g = .50 | 6 × 10g + 6/1 × 10g | .50 / .50 | ash 1.0 | 1.0 |

Only the standalone natural shade code `6` is counted as the natural-only component; a reflective card with a secondary natural axis is not counted. At 60% and 90%, the natural/ash tie makes natural the deterministic dominant axis, while the requested dominant axis is ash.

## Layer 3 — six one-variable sensitivity pairs

The baseline is current shade `6/00` (level 6), grey 30% with FULL_COVERAGE, target level 6, intended reflection ash .5 / beige .5, reflection intensity 1.5, and 20g total.

For all six pairs, intended target level is 6 before and after; intended vector is ash .5 / beige .5 before and after. The encoded level and encoded vector are the same values because the planner passes level/reflection unchanged and solver normalization preserves this already normalized vector. Thus measured representation gaps are 0 / 0 in every pair. This is not a claim that the candidate reproduces the target: final candidate reflection L1 remains 1.0 in these cases.

| Pair / changed input | Intended vector before → after | Encoded vector before → after | Representation gap level / L1 before → after | Status / reason before → after | Movement / liftDelta before → after | First candidate before → after | Gram L1 | Level error vs encoded (also intended) before → after | Reflection L1 vs encoded (also intended) before → after | Runtime ms |
|---|---|---|---|---|---|---|---:|---|---|---:|
| Current level −1: `6/00` level 6 → `5/00` level 5 | ash .5, beige .5 → same | ash .5, beige .5 → same | 0/0 → 0/0 | ready-shadow/— → ready-shadow/— | same-level/0 → lift/+1 | 6/00 5g + 6/11 15g → same | 0 | 0 → 0 | 1 → 1 | 693.401167 |
| Current level +1: `6/00` level 6 → `7/00` level 7 | ash .5, beige .5 → same | ash .5, beige .5 → same | 0/0 → 0/0 | ready-shadow/— → ready-shadow/— | same-level/0 → deposit/−1 | 6/00 5g + 6/11 15g → same | 0 | 0 → 0 | 1 → 1 | 813.589954 |
| Grey −10 points: 30% → 20% | ash .5, beige .5 → same | ash .5, beige .5 → same | 0/0 → 0/0 | ready-shadow/— → ready-shadow/— | same-level/0 → same-level/0 | 6/00 5g + 6/11 15g → same | 0 | 0 → 0 | 1 → 1 | 699.992916 |
| Grey +20 points: 30% → 50%, crosses natural-share threshold | ash .5, beige .5 → same | ash .5, beige .5 → same | 0/0 → 0/0 | ready-shadow/— → ready-shadow/— | same-level/0 → same-level/0 | 6/00 5g + 6/11 15g → 6/00 10g + 6/11 10g | 10 | 0 → 0 | 1 → 1 | 651.048807 |
| Reflection intensity −0.5: 1.5 → 1.0 | ash .5, beige .5 → same | ash .5, beige .5 → same | 0/0 → 0/0 | ready-shadow/— → ready-shadow/— | same-level/0 → same-level/0 | 6/00 5g + 6/11 15g → 6 5g + 6/1 15g | 40 | 0 → 0 | 1 → 1 | 853.016556 |
| Reflection intensity +0.5: 1.5 → 2.0 | ash .5, beige .5 → same | ash .5, beige .5 → same | 0/0 → 0/0 | ready-shadow/— → ready-shadow/— | same-level/0 → same-level/0 | 6/00 5g + 6/11 15g → same | 0 | 0 → 0 | 1 → 1 | 680.487350 |

Interpretation of unchanged results:

- **Current level:** the input genuinely changes movement/liftDelta, but target level/reflection are held constant; the solver target therefore does not change. Candidate grams and score errors remain stable.
- **Grey 30→20:** both values are in the planner's FULL_COVERAGE `grey <= 40` band, so the natural-only minimum remains .25 and the candidate is unchanged.
- **Grey 30→50:** crosses the actual `grey <= 40` / `grey <= 70` boundary. The minimum rises .25→.50 and the natural component rises 5g→10g; same shade codes, changed grams, gram L1 10.
- **Reflection intensity 1.5→1.0:** the intended and encoded reflection vectors do not change because intensity is a separate scalar, not a vector encoding. The score's intensity term changes the selected card codes; vector error remains 1.0. This is existing solver scoring behavior, not a hidden vector gap.
- **Reflection intensity 1.5→2.0:** the scalar input changes, but the first candidate remains the same. The measured candidate and vector errors are unchanged; this is a genuine observed non-effect on the selected result for this perturbation, not a zeroed metric.

The six-pair aggregate representation level gap and reflection gap are each median/p90/max **0 / 0 / 0**. Across the 12 baseline/changed candidate observations, level error vs intended target was median/p90/max **0 / 0 / 0**; reflection L1 vs intended target was **1 / 1 / 1**. Sensitivity constraint violations were **0** across all 12 observations. Aggregate sensitivity pair runtime was median **696.697042ms**, p90/p95/max **853.016556ms**.

## Worst 10 measured deviations

Sorted across candidate-bearing layer-1 and layer-2 cases by absolute level error, then reflection L1. These are measured mathematical deviations, not salon-outcome errors.

| Rank | ID / layer | Target | First candidate | Level error | Reflection L1 | Gold / copper / red leakage | Numeric explanation |
|---:|---|---|---|---:|---:|---|---|
| 1 | `natural-lift-plus-1` / diagnosis | level 6; ash .5, beige .5 | 5/11 13.5g + 8/27 6.5g | .025 | .566666 | 0 / 0 / 0 | Actual ash .675, beige .216667, violet .108333; card vectors add a non-target violet axis. Predicted level 5.975. |
| 2 | `grey-60-full-coverage` / diagnosis | level 6; ash 1 | 6 10g + 6/1 10g | 0 | 1.0 | 0 / 0 / 0 | Natural-only minimum .50 forces natural .50 / ash .50 against ash-only target. |
| 3 | `grey-90-full-coverage` / diagnosis | level 6; ash 1 | 6 10g + 6/1 10g | 0 | 1.0 | 0 / 0 / 0 | Same .50 natural-only minimum and .50 natural share as measured. |
| 4 | `grey-30-full-coverage` / diagnosis | level 6; ash 1 | 6 5g + 6/1 15g | 0 | .5 | 0 / 0 / 0 | Required natural share .25 produces natural .25 / ash .75. |
| 5 | `natural-lift-plus-3` / diagnosis | level 8; ash .5, beige .5 | 8/11 9.5g + 8/27 10.5g | 0 | .35 | 0 / 0 / 0 | Actual ash .475, beige .35, violet .175; violet contributes .175 to L1. |
| 6 | `previously-lightened-deposit-minus-1` / diagnosis | level 8; ash .5, beige .5 | 8/11 9.5g + 8/27 10.5g | 0 | .35 | 0 / 0 / 0 | Same catalog-vector representation as natural +3; non-target violet .175. |
| 7 | `natural-lift-plus-2` / diagnosis | level 7; ash .5, beige .5 | 6/11 10g + 8/27 10g | 0 | .333334 | 0 / 0 / 0 | Actual ash .5, beige .333333, violet .166667. |
| 8 | `previously-lightened-deposit-minus-2` / diagnosis | level 7; ash .5, beige .5 | 6/11 10g + 8/27 10g | 0 | .333334 | 0 / 0 / 0 | Same catalog-vector representation as natural +2; non-target violet .166667. |
| 9 | `single-beige-8-27` / reverse | level 8; beige 2/3, violet 1/3 | 8/27 20g | 0 | .000001 | 0 / 0 / 0 | Six-decimal normalized card-vector rounding only; selected and truth scores both 0. |
| 10 | `same-level-75-ash-beige` / reverse | weighted truth target | 7/1 15g + 7/82 5g | 0 | .000001 | 0 / 0 / 0 | Six-decimal normalized card-vector rounding only; selected and truth scores both 0. |

## Cold-target warm-axis leakage

Cold-target set size: **6/18**. Leakage is reported separately as predicted gold, copper, and red share; all six measurements were zero.

| Cold-target scenario | Gold | Copper | Red | Gold+copper+red |
|---|---:|---:|---:|---:|
| single-natural-6 | 0 | 0 | 0 | 0 |
| single-ash-7-1 | 0 | 0 | 0 | 0 |
| single-beige-8-27 | 0 | 0 | 0 | 0 |
| single-violet-6-7 | 0 | 0 | 0 | 0 |
| same-level-50-natural-ash | 0 | 0 | 0 | 0 |
| same-level-75-ash-beige | 0 | 0 | 0 | 0 |

Median / p90 / maximum for combined warm-axis leakage: **0 / 0 / 0**. Since each component axis is non-negative and the combined sum is zero, each individual axis is also zero in every cold-target record.

## Three truth mixtures ranked second

All three truth mixtures and selected first candidates had exact level error 0, reflection L1 0, and score 0. The first-ranked alternatives are mathematically equivalent under the measured target representation; rank 2 does not indicate a worse score.

| Scenario | Truth mixture (20g) | First candidate (20g) | Truth error (level / L1 / score) | First candidate error (level / L1 / score) | Why equivalent |
|---|---|---|---|---|---|
| `same-level-75-red-violet` | 6/55 15g + 6/7 5g | 6/5 5g + 6/57 15g | 0 / 0 / 0 | 0 / 0 / 0 | Both card mixtures encode the same modeled target level, reflection vector, and intensity to solver precision. |
| `cross-2-50-ash-gold` | 5/1 10g + 7/3 10g | 6/1 10g + 6/3 10g | 0 / 0 / 0 | 0 / 0 / 0 | Same weighted level and modeled reflection/intensity; score tie at 0. |
| `cross-2-75-red-gold` | 5/5 15g + 7/3 5g | 4/3 5g + 6/5 15g | 0 / 0 / 0 | 0 / 0 / 0 | Same weighted target representation and score 0 despite different codes. |

## Runtime and test timeout

| Layer | Runtime median | p90 | p95 | Maximum |
|---|---:|---:|---:|---:|
| Layer 1 — 18 direct solver calls | 334.133614ms | 451.480440ms | 497.513717ms | 497.513717ms |
| Layer 2 — 13 diagnosis planner calls | 286.914851ms | 401.818011ms | 478.678439ms | 478.678439ms |
| Layer 3 — 6 baseline+variant pairs | 696.697042ms | 853.016556ms | 853.016556ms | 853.016556ms |

No extended per-test timeout was added. Tests execute individual scenarios and the measured maximum pair time was 853.016556ms.

## Regression and decision boundary

- Layer 1 reverse success: **18/18**; layer-1 constraint violations: **0**.
- Layer 2: **9 ready-shadow, 4 assessment, 0 blocked**; constraint violations: **0**; assessment cases have no candidate.
- Layer 3: **6/6** distinct non-identical input perturbations; status remained ready-shadow in all pairs.
- The sensitivity target representation gaps are now measured, not hard-coded. The unit tests prove both zero and non-zero metric behavior.
- A measured limitation remains: planner-internal encoded target is not exposed in the planner result. The benchmark derives it from the inspected pass-through and solver-normalization contract; a future internal transformation would require an observable planner trace, explicitly outside this three-file PR.
- Reflection intensity is a scalar objective input, not part of the reflection vector. A changed scalar may change selected codes or may leave the candidate unchanged; both outcomes are reported without treating them as vector encoding gaps.
- No changes were made to `numeric-mix-solver.ts`, `diagnosis-mix-planner-shadow.ts`, `chemical-brain.ts`, Elgon catalog/data, `ADOPTED_WORKING_RULES.md`, or `corrector-policy.ts`.
- No employee UI or `employee-input` path imports this benchmark.
- No O2, corrector dose, or service protocol changes.
- No extended timeout and no solver/planner behavior change.
- All results retain `approvedForFormulaExecution: false`.

## CI and changed-file scope

- Measurement CI: [Run #50812549473](https://github.com/Rana-Essam-Amman/colorist/actions/runs/50812549473), completed/success on source/test Head `2664659e448e9ca20bffca3020e5d63af79bed8f`.
- This PR is shadow-only and is not a production formula approval.
- Changed files are limited to:
  - `docs/MIXING_CALIBRATION_BENCHMARK_SHADOW.md`
  - `src/app/mixing-calibration-benchmark-shadow.ts`
  - `tests/app/mixing-calibration-benchmark-shadow.test.ts`

## Interpretation boundary

This benchmark establishes mathematical self-consistency only within the current shade-card vectors, score function, search grid, and planner gates. It is not evidence of real-hair results or manufacturer approval. Salon validation requires separately controlled, documented sample testing.
