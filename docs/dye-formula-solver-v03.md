# V0.3 DYE formula solver core — explicit-input extraction boundary

Base: `0ed1f51aa7823cb3f178427b23af1dbc0911efb0`.

## Existing derivation and decision paths

- Employee's `deriveEmployeeInput` is the authoritative orchestration path. It validates service/history/level/catalog eligibility, calls `deriveChemicalBrain` in whole- and fractional-level branches, presents fractions as grams, then applies the existing employee developer decision, anticipated/diagnosed correctors, and 0/0 handling.
- The actual typed Employee inputs now represented by the solver are `hairHistory`, `greyPercentage`, `greyCoverageStrategy`, `stubbornGrey`, `porosity`, `hairCondition`, `correctorReinforcement`, `unwantedReflection`, `unwantedReflectionSeverity`, `zeroZeroUse`, and `colourRemovalAssessmentPending`, in addition to service, current shade, target, and grams. The last field is the narrow external post-removal assessment trigger already present in Employee; it is not an arbitrary decision object.
- Corrector purpose is determined by the existing Employee model: anticipated undertone, diagnosed neutralization, or intensification. The solver does not invent a second Corrector mapping or dosage policy.
- 0/0 selection is represented by the existing `EmployeeZeroZeroUse` values. Existing Employee sequencing enforces Corrector + 0/0 as an assessment with no formula components.
- Repigmentation is derived from existing hair history, current shade level, and target level. No precomputed status/reason is accepted.
- `colourRemovalAssessmentPending=true` is the only external assessment trigger in this contract; Employee maps it to `NEEDS_POST_REMOVAL_ASSESSMENT` / `COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED`.

## Status and component mapping

The solver calls the existing Employee DYE orchestration with those explicit inputs, which in turn calls Chemical Brain and the existing Corrector/0/0 policies. It maps `DIRECT_MATCH` and `DERIVED_FRACTIONAL_LEVEL` to `selected`; existing repigmentation, high-lift, corrector, condition, 0/0, and post-removal assessment statuses to `assessment_required`; catalog and invalid derivations to `blocked`. Existing formula fractions and grams are surfaced without a new chemistry policy. Missing catalog codes remain blocked; no shade substitution is performed.

## Parity matrix

The tests compare solver status, reason/warning codes, component code, percentage, provisional grams, and component totals against Employee for:
- no-grey target;
- grey 20%, 55%, and 85% with explicit strategies;
- Natural /0 at each of those bands;
- explicit /00;
- fractional target;
- duplicate Natural merge;
- unavailable catalog code;
- Corrector + 0/0;
- repigmentation assessment;
- post-removal assessment;
- 30g, 45.7g, and 60.1g totals.

Chemical Brain direct parity is also asserted for base shade fractions, percentages, and grams. Employee is the comparison surface for Corrector/0/0/repigmentation because those policies are post-Chemical-Brain orchestration and are not outputs of Chemical Brain itself.

## Shadow and Diagnosis Mix Planner boundaries

Shadow's `decideShadowDyeDeveloper` produces a developer decision, not a shade formula. A representative DYE input proves the solver's selected state is compatible with Shadow's selected developer decision; no formula parity is asserted for Shadow.

Diagnosis Mix Planner uses `solveNumericMix`, numeric shade cards, reflection-vector scoring, component-count limits, and a Natural-share candidate filter. For the shared target level 7, Ash/Beige reflection vector (0.5/0.5), intensity 1.5, and 30g, the catalog-code Employee/Chemical-Brain path selects the exact catalog code `7/12`; the numeric Planner's established candidate is `6/11 15g + 8/27 15g`. This is an intentional algorithmic difference: exact code selection versus scored numeric candidate search. Planner remains unchanged.

## Fraction arithmetic and totals

Each component's provisional grams is the Employee formula's existing gram value, which is produced by the current fraction multiplication and the existing post-selection policies. For the base Chemical Brain path, this is `totalDyeGrams * numerator / denominator`; no per-component decimal rounding rule is introduced by the solver. The solver checks that selected component grams sum to the supplied total within 0.000001g. Corrector and 0/0 post-processing retain their existing rounding/allocation behavior; this extraction does not introduce a new scale or balance policy.

## Inventory audit evidence

The first CI's three unsupported/conflict findings were not fixed by deleting or renaming decision language. The current CI inventory still reports the same `totalSearchHits=1010`, `totalClassifiedHits=274`, `unclassifiedHits=736`, and exact baseline 736. The three earlier findings were resolved by the precise rule classifications already present in the audit rule set, while the later run's search corpus and hit count remained unchanged. No baseline expansion and no catch-all were introduced. The final run is required to re-confirm F=0/G=0 and exact aggregate hash after this contract change; this document does not claim those post-change CI values in advance.

## Closed safety fields

`developerGramsConfirmed` remains `null`; `approvedForFormulaExecution` remains `false`. Execution, export, and print remain closed. TONER, CHROMA, oxygen policy, and main are untouched.
