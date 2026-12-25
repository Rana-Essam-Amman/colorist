# V0.3 DYE formula solver core — extraction boundary

Base: `0ed1f51aa7823cb3f178427b23af1dbc0911efb0`.

## Current executable DYE derivation paths

- Employee: `src/app/employee-input-model.ts` validates service/history/level/catalog eligibility, calls `deriveChemicalBrain`, converts fractions to grams in `presentEmployeeInputResult`, then layers hair-condition warnings, employee DYE developer decision, automatic/diagnosed correctors, and 0/0 handling. The same base call exists in whole-level and fractional-level branches.
- Shadow developer decision: `src/app/shadow-dye-developer-decision.ts` maps diagnosis fields and calls `decideDyeDeveloper`; it is a developer policy path, not a shade formula solver.
- Diagnosis Mix Planner: `src/app/diagnosis-mix-planner-shadow.ts` calls `solveNumericMix` in `src/domain/formula/numeric-mix-solver.ts`, filters candidates by Natural share, and may run separate two-/three-component candidate searches. It is not equivalent to the employee's catalog-code derivation.
- Shared base formula logic: `src/domain/formula/chemical-brain.ts` owns exact catalog selection, rational fractional interpolation, grey-band allocation, Natural component merging for Natural targets, reflective grey allocation, porosity-sensitive reflection adjustment, and NOT IN CATALOG outcomes.

## Duplication and parity boundaries

- Employee owns two call sites to the same Chemical Brain (whole and fractional target branches); both then pass through the same post-processing chain.
- Employee catalog preflight independently checks target shade eligibility before Chemical Brain checks required output codes. Diagnosis Mix Planner uses a different numeric shade-card solver and Natural-share filter.
- Employee's Corrector, 0/0, repigmentation, and assessment gates are post-selection orchestration; Shadow's developer decision is separately mapped from diagnosis data. V0.3.1 must explicitly decide how to move these existing gates into the solver contract before any adapter is switched.
- No employee, Shadow, or planner path imports the new solver in this slice.

## Solver scope

The new pure `solveDyeFormula` boundary delegates shade math to Chemical Brain without changing its chemical rules. It receives service, current code/level context, target level/reflection, grey inputs, porosity, estimated total dye grams, explicit catalog availability, and optional upstream decision status/reasons. It returns selected/assessment_required/blocked, unique output codes from the delegated formula, percentages and provisional grams, reason/warning codes, and closed execution fields.

## Gram and rounding observation

Chemical Brain stores rational fractions. Employee's existing presentation multiplies entered total grams by numerator then divides by denominator; it does not apply a dedicated decimal rounding step to each shade component. V0.3 preserves that direct arithmetic and tests fractional and decimal totals. No new rounding policy is introduced.

## Deliberate limitations

Corrector dose composition, 0/0 composition, repigmentation step composition, and employee-specific assessment presentation are not silently reconstructed here. Existing upstream outcomes can be passed through with their original status and codes. This slice does not wire any existing path to the new module; parity of the complete employee-vs-Shadow pipeline remains a later gated task.
