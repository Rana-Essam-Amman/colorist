# Mixing Calibration Benchmark — Shadow Only

## Scope and safety

- **37 total scenarios:** 18 direct numeric-solver reversals + 13 diagnosis-planner baselines + 6 one-variable sensitivity pairs.
- Layer 1 calls `solveNumericMix`; layers 2–3 call the existing `planDiagnosisMixShadow`.
- The 18 truth mixtures are synthetic mathematical fixtures, not Elgon formulas, manufacturer recommendations, or salon-validated formulas.
- All outputs have `approvedForFormulaExecution: false`; the benchmark remains disconnected from employee UI and `employee-input`.
- No formula execution, oxidant, corrector-dose, or service-protocol changes are made.

## Representation Gap: independent fixture, encoding, and observability

Each sensitivity fixture now declares its intended target independently of the planner input:

- `intendedTarget` is authored by `sensitivityIntendedTargetFixture()` as a standalone level, ten-axis reflection vector, and scalar reflection intensity.
- `scenario.target` is a separate diagnosis-planner input object. The test asserts that the intended reflection-vector object is not the same object as the encoded input reflection object, and independently asserts the intended numeric vector.
- The encoded vector is calculated by applying the solver's documented non-negative weight normalization to `scenario.target.reflection`. The planner does not expose its internal solver target, so this remains a mirrored encoding measurement rather than a planner-emitted runtime trace.
- Level and vector gaps are absolute level difference and ten-axis L1 distance. Scalar reflection intensity is reported separately with its own intended/encoded values and scalar gap; it is not an axis in the reflection vector.

For all six fixtures, the independently authored intended level/vector and the encoded level/vector happen to agree. Therefore the measured zero gaps are not produced by copying the encoded object into the intended field; the fixtures are separate inputs with explicit equal values. The solver result still has reflection L1 error 1.0 against that target, which is solver error, not representation gap.

### Unit tests of the metric

| Case | Intended target | Encoded target | Expected level / reflection gap | Actual level / reflection gap |
|---|---|---|---:|---:|
| Identical | level 6; ash .5, beige .5 | level 6; ash .5, beige .5 | 0 / 0 | 0 / 0 |
| Deliberate difference | level 6; ash .5, beige .5 | level 6.25; ash .25, beige .75 | .25 / .5 | .25 / .5 |

The non-zero reflection distance is `abs(.5-.25) + abs(.5-.75) = .5`. No hardcoded zero assignment remains. The fixture-independence test and the manually calculable non-zero unit test both pass.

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

Source: benchmark JSON emitted by final-code CI Run **#50821017757** (run number 1997), job `verify`, on code Head `87b7a93413486f096d0e4775bc8adfce8c7d9e42`. Percentiles use nearest-rank. Runtime fields are milliseconds. Each row shows level-error median / p90 / max; Reflection L1 median / p90 / max; runtime median / p95 / max.

| Layer / category | n | Level error med / p90 / max | Reflection L1 med / p90 / max | Constraint violations | Runtime med / p95 / max (ms) |
|---|---:|---:|---:|---:|---:|
| Reverse — single | 6 | 0 / 0 / 0 | 0 / .000001 / .000001 | 0 | 305.506597 / 432.279668 / 432.279668 |
| Reverse — same-level | 4 | 0 / 0 / 0 | 0 / .000001 / .000001 | 0 | 275.924912 / 337.230941 / 337.230941 |
| Reverse — cross-level-1 | 4 | 0 / 0 / 0 | 0 / .000001 / .000001 | 0 | 192.995789 / 257.799181 / 257.799181 |
| Reverse — cross-level-2 | 4 | 0 / 0 / 0 | .000001 / .000001 / .000001 | 0 | 190.033965 / 300.091884 / 300.091884 |
| **Reverse total** | **18** | **0 / 0 / 0** | **0 / .000001 / .000001** | **0** | **255.632915 / 432.279668 / 432.279668** |
| Diagnosis — ready-shadow | 9 | 0 / .025 / .025 | .35 / 1 / 1 | 0 | 271.689562 / 397.929086 / 397.929086 |
| Diagnosis — assessment | 4 | N/A (no candidate) | N/A (no candidate) | 0 | .034852 / .117073 / .117073 |
| Diagnosis — blocked | 0 | N/A | N/A | 0 | N/A |
| **Diagnosis total** | **13** | **0 / .025 / .025 (9 candidates)** | **.35 / 1 / 1 (9 candidates)** | **0** | **253.755326 / 397.929086 / 397.929086** |
| **Sensitivity — paired runs** | **6 pairs / 12 observations** | **0 / 0 / 0 vs intended** | **1 / 1 / 1 vs intended** | **0** | **568.904598 / 650.026070 / 650.026070** |

Sensitivity representation gaps are separately measured: level gap median/p90/max **0/0/0**; reflection-vector gap median/p90/max **0/0/0**. Scalar intensity gaps are **0** for all six before/after observations. The 12 sensitivity candidates have level error vs intended **0/0/0** and Reflection L1 vs intended **1/1/1**.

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

## Layer 3 — six sensitivity pairs, actual final-code CI records

Vector shorthand is `N/Ash/Beige/Gold/Copper/Red/Mahogany/Violet/Brown/Olive`; all omitted axes are zero. Every pair is `ready-shadow` `null` reason before and after. Intended and encoded levels are 6→6 and vectors are `0/.5/.5/0/0/0/0/0/0/0`→same for every pair. Both representation gaps are 0→0 for every pair. Intensity is shown as intended / encoded scalar.

| Sensitivity input before → after | Intended level / vector before → after | Encoded level / vector before → after | Representation level / vector gap before → after | Intended / encoded intensity before → after | Status / reason before → after | Movement / liftDelta before → after | Candidate components before → after | Gram L1 | Level error encoded / intended before → after | Reflection L1 encoded / intended before → after | Score / margin before → after |
|---|---|---|---|---:|---|---|---|---:|---|---|---|
| Current level 6 → 5 | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 0/0 → 0/0 | 1.5/1.5 → 1.5/1.5 | ready-shadow/null → same | same-level tone shift/0 → lift/+1 | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | .612372/.001020 → .612372/.001020 |
| Current level 6 → 7 | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 0/0 → 0/0 | 1.5/1.5 → 1.5/1.5 | ready-shadow/null → same | same-level tone shift/0 → deposit/−1 | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | .612372/.001020 → .612372/.001020 |
| Grey 30% → 20% | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 0/0 → 0/0 | 1.5/1.5 → 1.5/1.5 | ready-shadow/null → same | same-level tone shift/0 → same-level tone shift/0 | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | .612372/.001020 → .612372/.001020 |
| Grey 30% → 50% | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 0/0 → 0/0 | 1.5/1.5 → 1.5/1.5 | ready-shadow/null → same | same-level tone shift/0 → same-level tone shift/0 | 6/00 5g + 6/11 15g → 6/00 10g + 6/11 10g | 10 | 0/0 → 0/0 | 1/1 → 1/1 | .612372/.001020 → .707107/0 |
| Reflection intensity 1.5 → 1.0 | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 0/0 → 0/0 | 1.5/1.5 → 1.0/1.0 | ready-shadow/null → same | same-level tone shift/0 → same-level tone shift/0 | 6/00 5g + 6/11 15g → 6 5g + 6/1 15g | 40 | 0/0 → 0/0 | 1/1 → 1/1 | .612372/.001020 → .612372/.001020 |
| Reflection intensity 1.5 → 2.0 | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 6; 0/.5/.5/0/0/0/0/0/0/0 → same | 0/0 → 0/0 | 1.5/1.5 → 2.0/2.0 | ready-shadow/null → same | same-level tone shift/0 → same-level tone shift/0 | 6/00 5g + 6/11 15g → same | 0 | 0/0 → 0/0 | 1/1 → 1/1 | .612372/.001020 → 1.112372/.001020 |

### Numeric resolution of the 1.5 → 2.0 case

The intended and encoded reflection vectors both remain `0/.5/.5/0/0/0/0/0/0/0`; the scalar intensity changes independently from 1.5 to 2.0 in both fixture and planner input, so the vector gap remains zero and scalar intensity gap is also zero. The selected mix remains `6/00 5g + 6/11 15g`. Level error remains 0 and Reflection L1 remains 1.0. The candidate score increases from **0.612372** to **1.112372**, while its margin to the second candidate remains **0.001020**. Thus the scalar is not ignored by scoring; this perturbation changes the score but does not change the top-ranked mixture. This is a measured ranking non-change, not a missing vector representation.

### Other pair interpretations

- Current-level changes affect movement only: `same-level tone shift / 0` becomes `lift / +1` or `deposit / −1`; target level and vector are unchanged, so the candidate remains unchanged.
- Grey 30→20 remains within the `<=40%` band and retains .25 natural minimum. Grey 30→50 crosses the `40%` boundary; minimum share moves .25→.50 and natural-only grams move 5g→10g.
- Intensity 1.5→1.0 changes candidate shade codes but not grams per slot; the code-keyed Gram L1 is 40g. Its scalar score remains .612372 in this measured fixture.
- All 12 paired observations have zero constraint violations. The Reflection L1 of 1.0 is solver deviation against both intended and encoded target, not representation gap.

## Worst 10 scenarios by measured deviation

Ordered by descending level error, then Reflection L1. Leakage columns are the selected candidate's predicted gold / copper / red shares.

| ID / layer | Target level / reflection | First candidate | Level error | Reflection L1 | Gold / copper / red | Numeric cause |
|---|---|---|---:|---:|---|---|
| natural-lift-plus-1 / diagnosis | 6 / ash .5, beige .5 | 5/11 13.5g + 8/27 6.5g | .025 | .566666 | 0 / 0 / 0 | Actual ash .675, beige .216667, violet .108333; score .375198, margin .002250. |
| grey-60-full-coverage / diagnosis | 6 / ash 1 | 6 10g + 6/1 10g | 0 | 1 | 0 / 0 / 0 | Natural-only minimum .50 forces .50 natural although target natural axis is 0. |
| grey-90-full-coverage / diagnosis | 6 / ash 1 | 6 10g + 6/1 10g | 0 | 1 | 0 / 0 / 0 | Same .50 natural-only constraint; actual natural .50 / ash .50. |
| grey-30-full-coverage / diagnosis | 6 / ash 1 | 6 5g + 6/1 15g | 0 | .5 | 0 / 0 / 0 | Required and actual natural-only share .25; target natural axis is 0. |
| natural-lift-plus-3 / diagnosis | 8 / ash .5, beige .5 | 8/11 9.5g + 8/27 10.5g | 0 | .35 | 0 / 0 / 0 | Actual ash .475, beige .35, violet .175; score .231840, margin .000299. |
| previously-lightened-deposit-minus-1 / diagnosis | 8 / ash .5, beige .5 | 8/11 9.5g + 8/27 10.5g | 0 | .35 | 0 / 0 / 0 | Same catalog-vector mix with violet .175; score .231840. |
| natural-lift-plus-2 / diagnosis | 7 / ash .5, beige .5 | 6/11 10g + 8/27 10g | 0 | .333334 | 0 / 0 / 0 | Actual ash .5, beige .333333, violet .166667; score .235703. |
| previously-lightened-deposit-minus-2 / diagnosis | 7 / ash .5, beige .5 | 6/11 10g + 8/27 10g | 0 | .333334 | 0 / 0 / 0 | Same catalog-vector mix with violet .166667; score .235703. |
| single-beige-8-27 / reverse | 8 / beige .666667, violet .333333 | 8/27 20g | 0 | .000001 | 0 / 0 / 0 | Six-decimal card-vector rounding; candidate score 0, truth score 0. |
| same-level-75-ash-beige / reverse | 7 / ash .75, beige .083333, brown .166667 | 7/1 15g + 7/82 5g | 0 | .000001 | 0 / 0 / 0 | Six-decimal card-vector rounding; candidate score 0, truth score 0.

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
| Layer 1 — 18 solver reversals | 255.632915ms | 432.279668ms | 432.279668ms |
| Layer 2 — 13 diagnosis plans | 253.755326ms | 397.929086ms | 397.929086ms |
| Layer 3 — 6 baseline/variant pairs | 568.904598ms | 650.026070ms | 650.026070ms |

No extended timeout was added. The final-code CI test completed under the existing timeout configuration; maximum measured sensitivity-pair runtime was **650.026070ms**.

## Residual measurement and behavior limits

- The intended sensitivity targets are now separately authored fixtures, not references or copies of encoded planner inputs. Tests assert object independence and the expected numeric vector.
- Encoded reflection vector remains benchmark-derived from documented input pass-through and normalization; it is not emitted by the planner as an independently observable internal trace. This is the remaining observability boundary.
- Reflection intensity is a scalar, not a reflection-vector axis. The 1.5→2.0 case changes score by +.5 but preserves the first candidate and its .001020 margin to second place.
- Diagnosis candidates can have Reflection L1 up to 1.0 under the natural-only constraint; for 60% and 90% grey the required .50 independent natural component conflicts with a pure ash target. This is a measured constraint effect, not an undisclosed solver correction.
- Catalog-vector trade-offs also produce violet leakage into some ash/beige targets (up to .175 predicted violet in the worst-10 records).
- No files outside the three benchmark files were changed. `numeric-mix-solver.ts`, `diagnosis-mix-planner-shadow.ts`, `chemical-brain.ts`, Elgon catalog/data, `ADOPTED_WORKING_RULES.md`, and `corrector-policy.ts` remain untouched.
- No employee UI / `employee-input` integration; no O2, corrector-dose, or service-protocol change.
- All outputs remain `approvedForFormulaExecution: false`.

## CI and changed-file scope

The final code-and-test benchmark run is **#50821017757** (run number 1997), `completed/success`, on exact code Head `87b7a93413486f096d0e4775bc8adfce8c7d9e42`. Its `verify` job emitted the 37-scenario benchmark JSON used for the tables above. The documentation synchronization commit receives its own final CI run; that exact Head/run is the acceptance evidence reported with the final PR state.

Changed paths from the PR base are restricted to:
- `docs/MIXING_CALIBRATION_BENCHMARK_SHADOW.md`
- `src/app/mixing-calibration-benchmark-shadow.ts`
- `tests/app/mixing-calibration-benchmark-shadow.test.ts`

This is a mathematical shadow benchmark, not evidence of real-hair outcomes, salon validation, or manufacturer approval.

## CI and changed-file scope

Benchmark measurements in this report are from CI **#50816696480** (run number 1992), `verify`, on code Head `a4f697e3996921027d5adefe6979db583f4607bf`. The final documentation commit is independently validated by its own CI run; the final PR report records that exact Head and run.

Changed paths from the PR base are restricted to:
- `docs/MIXING_CALIBRATION_BENCHMARK_SHADOW.md`
- `src/app/mixing-calibration-benchmark-shadow.ts`
- `tests/app/mixing-calibration-benchmark-shadow.test.ts`

This is a mathematical shadow benchmark, not evidence of real-hair outcomes, salon validation, or manufacturer approval.
