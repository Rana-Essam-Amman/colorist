# Diagnosis Mix Planner — Shadow Only

## Scope and safety

This module consumes existing salon diagnosis fields and the existing numeric shade solver to create a per-zone comparison plan. It is not connected to employee-input screens or the current formula path. The current formula path is invoked only by the explicit comparison helper, after a caller supplies the legacy reflection selector.

Every plan returns `approvedForFormulaExecution: false`. This module does not select oxidant, calculate corrector doses, or create application instructions.

## Reused repository contracts

The planner accepts `EmployeeInputZoneValues` and reuses:
- `hairHistory`: `NATURAL`, `PREVIOUSLY_COLORED`, `PREVIOUSLY_LIGHTENED`;
- `currentShadeCode`;
- `greyPercentage`, `greyCoverageStrategy` (`FULL_COVERAGE` / `GREY_BLENDING`), and `stubbornGrey`;
- `porosity` (`HairPorosity`) and `hairCondition`;
- `unwantedReflection` and `unwantedReflectionSeverity`;
- existing `EmployeeServiceType`.

The planner uses the existing `HairZone` identifier and derives numeric `currentLevel` from the existing `currentShadeCode` via `catalogShadeLevel`; it surfaces the derived level in each plan. It also accepts the existing `ZoneDiagnosis.pigmentObservation` field using the existing `PigmentObservation` type. Shadow-only additions are the numeric target vector / intensity / total grams and optional `legacyTargetReflection` for comparison. No parallel current-level or pigment-diagnosis field is introduced in employee input.

## Gates and their sources

- Previous artificial colour or previous lightening cannot be lifted by dye: mirrored from `lighteningBlock` in `src/app/employee-input-model.ts`.
- Natural lift greater than three levels requires lightening assessment: mirrored from the existing `NATURAL_LIFT_EXCEEDS_THREE_LEVELS` gate in `src/app/employee-input-model.ts`.
- Previously lightened hair darkened by more than two levels requires repigmentation assessment: mirrored from `deriveEmployeeInputBase` in `src/app/employee-input-model.ts`.
- Grey above zero requires explicit strategy: mirrored from `deriveChemicalBrain` in `src/domain/formula/chemical-brain.ts`.
- Level 12 remains assessment-only in this planner; the current formula path has a separate, constrained `deriveLevel12UltraBlonde` branch in `src/app/employee-input-model.ts`. The shadow planner does not bypass that branch or the numeric solver's supported level range.
- Elastic/breaking hair and clearly damaged hair under lift require assessment, consistent with the existing employee-input condition gate.
- Unknown porosity remains assessment-only, consistent with the existing chemical-brain porosity gate. Hair condition must be explicit; the planner does not inherit the employee-input path’s healthy fallback for a missing condition.
- Solver component distance defaults to ±2, from `src/domain/formula/numeric-mix-solver.ts`; it is an internal planning constraint, not Elgon manufacturer guidance.
- Grey allocation uses the existing internal `greyNaturalSharePercentage` bands from `src/domain/formula/chemical-brain.ts` (25% or 50%, depending on grey band, strategy, and stubborn-grey flag). The planner counts only dedicated natural shade components (natural-only normalized vector), not a reflective shade that merely contains a secondary natural axis. This is an adopted internal rule, not an Elgon manufacturer specification.

## Underlying pigment and corrector signals

The repository skill `.agents/skills/underlying-pigment-mapping/SKILL.md` explicitly marks depths 1–10 UNKNOWN / BLOCKED until exact Elgon product/process evidence, independent scientific evidence, and controlled observations exist. It forbids populating a conventional universal level-to-undertone chart from memory. Therefore this planner does not add a generic level-to-pigment table and does not infer pigment from level.

If a zone supplies the existing `PigmentObservation`, it is surfaced as an observation only. Otherwise the result remains UNKNOWN. Only the two explicitly modeled pairs (observed orange with an ash target; observed yellow with a violet target) can produce `POTENTIAL_CONFLICT`. Other observed-pigment / target pairs remain `UNKNOWN`, not `NONE`, because no complete supported mapping is available. The signal never emits a corrector code or dose and does not call or modify `corrector-policy.ts`.

## Porosity / grey interaction

The planner applies a conservative internal assessment gate when grey is present, porosity is not NORMAL, and the numeric target includes a red or copper axis. This is a broader numeric-axis approximation of the existing grey / porosity stacking concern in `src/domain/formula/chemical-brain.ts`, not an exact reproduction of its shade-code predicate and not an Elgon rule. The planner does not modify reflection intensity for porosity.

## Comparison semantics

`compareDiagnosisMixWithCurrentPath` runs `deriveEmployeeInput` only when the exact legacy reflection selector is supplied. Otherwise it returns `NOT_RUN / LEGACY_TARGET_REFLECTION_NOT_SUPPLIED`. A legacy result without a formula is reported with its returned status and no invented grams. When both sides have components, the comparison reports differing shade codes, shared-code gram deltas, and total gram delta.

## Known evidence gaps

- No supported universal or Elgon-specific underlying-pigment-by-level table is available; absent a measured zone observation, underlying pigment stays UNKNOWN.
- The grey natural-share allocation in the existing chemical-brain is an adopted internal rule. The planner applies its existing 25% / 50% share as a filter over dedicated natural-only components; this is not an Elgon manufacturer specification.
- Numeric target vectors are model inputs. A mapping from a salon's target words to a numeric reflection vector must be supplied by a caller; this module does not invent the mapping.
- Legacy comparison requires an explicit `legacyTargetReflection` because the current formula path uses its own shade-code selector, not the numeric vector.

## Explicit non-integration

This module is not imported by the employee-input UI or current formula derivation. The only import of `deriveEmployeeInput` is inside the opt-in comparison helper. No formula output from this module is executable or approved.
