# V0.4.6 — Inference Evidence & Contracts

## Purpose and boundary

This slice defines typed evidence and inference snapshots only. It adds no vision model or inference API, does not execute a service, and does not alter any existing decision engine. These are serializable contracts, not a parallel planner or formula solver.

Execution, Export, and Print remain closed. Every `InferenceCase` is stamped with `approvedForFormulaExecution: false` and `developerGramsConfirmed: null`.

## Reuse map

| Concern | Existing source reused | Treatment |
|---|---|---|
| Confirmed target | `TargetProfile` in `src/app/target-profile-candidate-ranking.ts` | Type-only reuse; no copy |
| Zone vocabulary | Existing `TargetZoneId` | Reused |
| Hair history / condition | `EmployeeHairHistory`, `EmployeeHairCondition` | Imported from employee input model |
| Porosity | `HairPorosity` from Chemical Brain | Imported |
| Diagnosis | `EmployeeInputZoneValues`, `EmployeeMultiZoneResultZone`, four-zone diagnosis flow | Snapshot adds confidence/unprovided/prior-lightening metadata; does not replace diagnosis |
| Candidate reasons | `CandidateReason` from V0.4.5 | Reused |
| Formula boundary | `DyeFormulaSolverComponent`, `DyeFormulaSolverResult`, `ChemicalBrainComponent` | Existing semantics remain source references; no solver calls |
| Numeric planner | `DiagnosisMixPlan`, `NumericMixCandidate` | Read-only architecture context only |
| Developer policy | `decideDyeDeveloper` and existing decision types | Not invoked or modified |

The contracts live in `src/app/inference-evidence-contracts.ts`, alongside current employee and target-profile application contracts. No new architecture layer is introduced.

## Inference lifecycle

1. **Reference Look observation:** neutral `LOOK-###` descriptors store extracted colour attributes by zone only. No source identity, salon/source names, links, photos, or videos. A Reference Look is an internal learning descriptor, not a formula teacher.
2. **Confirmed Target Profile:** reuses the existing employee-confirmed `TargetProfile`. Reference Look is optional and cannot silently become the confirmed target.
3. **Hair Diagnosis:** records current level, grey, dye history, previous lightening, porosity, damage, confidence, unprovided fields, and evidence. Unknowns remain explicit.
4. **Service Plan Decision:** records service kind, ordered steps/roles, reasons, blockers, consultation requirement, and evidence. It is a snapshot, not a new planner.
5. **Formula Candidate:** records shade components, role, ratio, nullable grams/developer, policy reference, reasons, and evidence. It does not solve or authorize a formula.
6. **Estimated Outcome:** a *Directional Estimate*, with directions/ranges, confidence, mandatory assumptions, blockers, estimator version, and evidence. It is not measured, guaranteed, or represented by exact Delta E.
7. **Actual Outcome:** records observed descriptors, stylist rating, deviation, and executed-formula reference with `SALON_OUTCOME` evidence. An actual result never promotes a policy or rule automatically.

## Evidence registry

| Item | Classification | Meaning |
|---|---|---|
| V0.4.5 candidate-ranking policy | `INTERNAL_CALIBRATION / PROVISIONAL` | Internal ranking/ratio calibration only |
| Copper example `7/43 + 6/38 + 0/0` | `EXPERT_HYPOTHESIS / HYPOTHESIS` | Example hypothesis; not Golden Truth or execution rule |
| Balayage + Root Melt + Toner + 10 Vol teaching example | `EDUCATIONAL_EXAMPLE / EDUCATIONAL_ONLY` + `BLOCKED_FOR_EXECUTION` | Educational classification only; policy/calibration unresolved |
| AWR-018 and Dark-base cool-blonde exception | `CROSS_BRAND_CONSENSUS / DISPUTED` | Disagreement retained; Developer Policy unchanged |
| Natural minimum-share difference: Chemical Brain vs Shadow Planner | `INTERNAL_CALIBRATION / DISPUTED` | Divergence preserved; neither engine changed |

The registry is metadata only. Copper mix values remain in the existing V0.4.5 tests and the descriptive ledger; they are not introduced into a production inference algorithm. The Balayage sequence is educational-only, not a recipe.

## Directional estimate restrictions

`EstimatedOutcome` requires non-empty assumptions, confidence in [0,1], and evidence. It has no exact Delta E or guarantee field. A level range or qualitative descriptor is not a precise outcome prediction.

## Deferred decisions

- Canonical Engine and mapping between current engines.
- AWR-018 versus the existing Dark-base cool-blonde exception.
- Different Natural minimum-share behaviour in Chemical Brain and Shadow Planner.
- 10 Vol policy boundaries, including multi-step service examples.
- Calibration protocol and authority to promote evidence/policy.

No deferred decision is resolved by this slice.
