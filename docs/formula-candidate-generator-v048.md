# V0.4.8 — Formula Candidate Generator Shadow

## Scope and authority boundaries
Deterministic candidate snapshots are for review and consultation only. No Developer is selected, no grams are calculated, and execution/export/print remain closed. Every component has `grams: null`; every candidate has `developerVol: null` and `developerGrams: null`; every zone has `approvedForFormulaExecution: false` and `developerGramsConfirmed: null`.

The only catalog source is `data/elgon/italy/moda-styling.catalog.json`: 101 entries, 95 Shade entries and six auxiliary products including `0/0`. No copy of the catalog is introduced; all output codes are validated against it.

## Dependency map
```text
Moda & Styling catalog -> target-candidate-ranking-core.ts
                               |                 |
                               v                 v
             target-profile-candidate-ranking.ts  formula-candidate-generator-shadow.ts
                               |                 ^
                               v                 |
                  simulateTargetCandidates       service-planner-shadow.ts
                                                 |
                               HairDiagnosisSnapshot + ServicePlanDecision
                                                 |
                                                 v
                                  FormulaCandidateSnapshot (V0.4.6)
```
The extracted core imports only catalog data and pure logic. It has no Developer, Solver, Service Planner, or execution-gate dependency. The original V0.4.5 module re-exports its prior public policy/types and delegates ranking, Support choice, and ratio selection to the core. `simulateTargetCandidates` keeps its signature, output shape, and existing Developer path. V0.4.8 imports the core directly and never imports the original module.

## V0.4.5 compatibility
Scoring weights, six reference scores (93, 83, 78, 72, 60, 50), reason codes/messages, ratios (60/25/15, 70/20/10, 75/20/5, 85/15/0), muting adjustments, and deterministic tie-break (score desc, level distance asc, catalog code asc) remain unchanged. Characterization tests pin scores, relative order, reason details, Support choice, and ratios. Existing V0.4.5 tests remain unchanged.

## Candidate structure and bounded diversity
The original V0.4.6 `FormulaCandidateSnapshot` contract is unchanged. The Shadow result decorates it with rank, score, main code, and Shadow component role. Contract roles remain `MAIN`, `SUPPORT`, `DILUTER`, or `OTHER`; `shadowRole` distinguishes `MUTING` and `NATURAL`. At most six candidates are emitted and no main code has more than two variants. Ordering: score descending, V0.4.5 rank ascending, template order, main code, component-code signature.

Ratio templates are internal calibration hypotheses marked `PROVISIONAL`, not official Elgon rules or measured outcomes: main-only, main+support, main+muting, and main+support+0/0. Low/medium-low saturation may include 0/0 dilution; high saturation prefers reflection support and less dilution. No hypothetical copper recipe is a mandatory template.

## Service action gates
- `DEPOSIT_ONLY`, `DEEPEN_ROOT`, `LOWLIGHT`: catalog shades around the confirmed target.
- `LIFT_AND_DEPOSIT`: candidate basis is `PROVISIONAL`.
- `TONE_ONLY`: catalog Toners; low saturation may include 0/0. 10 Vol policy stays `DISPUTED`, with no Developer choice.
- `LIGHTEN_AND_TONE`: no final formula; require achieved lightening level and return conditional toner codes only.
- `STRAND_TEST_FIRST`, `CORRECTIVE_CONSULTATION`: zero candidates and preserve safer alternative.

## Reflection and catalog gaps
Compound suffixes such as 43 and 34 are parsed as numeric digits. No reflection counterpart is invented. When no primary-reflection code is available, the zone is blocked with `NO_CATALOG_REFLECTION_MATCH`; excluded-family counts summarize unavailable families without listing every code.

## Grey and Natural
An unprovided explicit strategy, when required, blocks `DEPOSIT_ONLY`, `LIFT_AND_DEPOSIT`, `DEEPEN_ROOT`, and `LOWLIGHT` generation. With an explicit strategy and an otherwise eligible decision, the result status is `GENERATED_INCOMPLETE_FAMILY`; each ranked candidate has `completionStatus: INCOMPLETE_CONDITIONAL_FAMILY` and `unresolvedComponents: [{ role: NATURAL, ratio: null, reason: NATURAL_RATIO_DISPUTED }]`. The candidate contains only a provisional color family: it is not a completed formula, the Natural component and ratio are unresolved, full coverage is not confirmed, and its rank is not a final-formula ranking. The Natural ratio is never guessed or inserted into `FormulaCandidateSnapshot.components`. No grey candidate is marked complete or confirmed for coverage. `TONE_ONLY` on previously lightened hair remains `GENERATED` and does not add unresolved Natural automatically.

## Safety
All candidates are consultation/calibration material, never application instructions. No execution, export, or print path is opened.

## Upstream note
V0.4.7 currently classifies a Balayage root deposit as `DEPOSIT_ONLY`; this generator also accepts a separately supplied `DEEPEN_ROOT` decision. The planner's classification is not changed in this slice.
