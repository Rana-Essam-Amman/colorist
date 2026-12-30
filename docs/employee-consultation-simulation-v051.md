# V0.5.1 — Employee Consultation Simulation Shadow

## Placement and architecture

The employee-facing simulation is available from the main workspace navigation as **محاكاة الاستشارة**. It is a separate session-local screen and does not reuse the operational employee formula-entry flow.

The screen uses the existing React 19, TypeScript, Vite, Arabic RTL workspace and its CSS surface-card design language. It is responsive for mobile, tablet, and desktop. Inputs are held only in component state; no API, database, client record, browser storage, image upload, or Vision path is used.

## Adapter boundary

`employee-consultation-simulation-adapter.ts` is the only translation boundary. It validates enabled zone inputs, requires employee confirmation of the target profile, creates the existing `TargetProfile` with `source: EMPLOYEE_CONFIRMED`, and creates the existing `HairDiagnosisSnapshot` shape. It forwards explicit `ServicePattern`, optional `GreyCoverageStrategy`, and optional `UnderlyingWarmth` to `inferFourZoneServiceShadow`.

No chemistry, candidate generation, ranking, or estimator logic is duplicated in the component. The component renders the orchestrator's returned status, service decisions, candidate order, rank, score, component code/role/ratio, and directional estimates. It does not sort candidates or recalculate estimates. Editing any input clears the previous result; the employee explicitly runs the simulation again.

## Zone inputs

The four supported zones are roots, mid-lengths, ends, and face-frame. Each can be enabled or left unprovided. Target inputs map to the current `TargetProfile` contract: target level, primary/secondary/muting reflection digits, saturation, and confirmed source. Diagnosis inputs map to the current `HairDiagnosisSnapshot` contract: current level, grey percentage, hair history, previous lightening, porosity, damage, confidence, unprovided fields, and evidence. Grey strategy and underlying warmth are forwarded only when supplied.

The adapter rejects invalid numeric ranges and does not submit partial zone inference. The orchestrator remains responsible for duplicate/mismatched zone checks.

## Presets

Presets populate inputs only and require confirmation and an explicit calculation:
1. General copper target, level 6.8 with reflection digits 4/3/8, natural level 5, no grey.
2. High-grey brown-family consultation with `FULL_COVERAGE`; the Natural component remains unresolved and the family remains incomplete.
3. Balayage with distinct roots, mid-lengths, ends, and face-frame targets; the ends wait for the lightening result.
4. Previously coloured dark hair toward a light blonde target; routed to corrective consultation with zero candidates.

No preset contains a candidate, result, or formula.

## V0.5.2 preset correction

The copper preset is explicitly labelled as an example of healthy natural hair with normal porosity and now supplies `porosity: NORMAL`; manually changing porosity to `UNKNOWN` still preserves the `STRAND_TEST_FIRST` / `POROSITY_UNKNOWN` barrier. The high-grey `FULL_COVERAGE` preset also supplies normal porosity so its intended incomplete-family result is not masked by the independent unknown-porosity barrier. Tests exercise the exported preset definitions used by the screen, rather than parallel copies of their inputs.

## Safety and display

The screen displays SHADOW, UNCALIBRATED, and execution-closed states. It does not display Developer fields or any gram values. Component percentages are labelled as candidate-family shares for consultation, not weight instructions. An incomplete Natural component is explicitly described as unresolved and does not claim confirmed grey coverage. A zone waiting for lightening shows no candidate family or final formula.

No execution, formula approval, export, print, persistence, API, Vision, or image controls are introduced. Existing estimator and orchestrator safety invariants remain authoritative.

## Validation

- Adapter tests cover all four presets, target/diagnosis changes, unprovided zones, invalid inputs, closed execution gates, and component grams remaining null.
- Ranking golden scores remain pinned by the existing V0.4.9 orchestrator test: 93, 83, 78, 72, 60, 50.
- The protected gate file, inventory baseline, and all inference engine files remain unchanged.
