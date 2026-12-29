# V0.4.9 — Four-Zone Inference Orchestrator Shadow

## Scope

The orchestrator composes confirmed target profiles and diagnosis snapshots for the supplied zones. It accepts one or more of roots, mid-lengths, ends, and face-frame. It does not create omitted zones, targets, diagnoses, or default values. Omitted zones are returned in canonical order.

The explicit service pattern is passed once to `planServiceForZoneTargetsShadow`. That call creates one service plan and one role sequence while classifying each supplied zone against its own target profile. The orchestrator passes each resulting zone decision unchanged to the V0.4.8 formula candidate generator, together with the same optional `greyStrategy` value supplied for that zone.

## Dependency direction

```text
FourZoneInferenceInput[]
  -> planServiceForZoneTargetsShadow (one call)
  -> ServicePlannerZoneDecision per zone
  -> generateFormulaCandidatesForZonesShadow
  -> independent zone results + deterministic summary
```

The orchestrator does not import the movement classifier, candidate ranking core, formula solver, Developer policy, or execution gates. It does not reinterpret service actions, remove blockers, or edit `requiredConsultation`.

## Input validation and ordering

- Empty input throws `EMPTY_ZONE_INPUTS`.
- Duplicate zone identifiers throw `DUPLICATE_ZONE`.
- A target/diagnosis zone mismatch throws `ZONE_ID_MISMATCH`.
- Zones outside the four supported zones throw `ZONE_OUTSIDE_SUPPORTED_SET`.
- Service Planner output and orchestrator zone results use roots, mid-lengths, ends, face-frame order, regardless of input order.
- A single supplied zone is valid. Unprovided zones are listed and have no synthetic target or diagnosis.

## Grey strategy ownership

`GreyCoverageStrategy` is defined by Service Planner and re-exported by the formula candidate generator for compatibility only. The per-zone value is forwarded unchanged to both services.

For known grey above 50%:
- Without a strategy, Service Planner retains `GREY_STRATEGY_REQUIRED` and `requiredConsultation`; the generator returns `BLOCKED` with zero candidates.
- With `FULL_COVERAGE` or `GREY_BLENDING`, the unspecified-strategy blocker is absent. If no other consultation blocker exists, the generator may return `GENERATED_INCOMPLETE_FAMILY`, with unresolved `NATURAL`, null ratio, and `NATURAL_RATIO_DISPUTED`.
- Other consultation causes, including damage or corrective conditions, remain authoritative and prevent candidate generation.
- A strategy with low or zero grey creates no synthetic blocker and does not change movement classification.

The legacy `planServiceShadow` entry point remains shared-target and preserves its pre-existing high-grey behavior.

## Overall status precedence

1. `CORRECTIVE_CONSULTATION`
2. `STRAND_TEST_REQUIRED`
3. `INPUT_INCOMPLETE`
4. `LIGHTENING_RESULT_REQUIRED`
5. `INCOMPLETE_FAMILY`
6. `READY_FOR_CONSULTATION_REVIEW`

An unspecified grey strategy for known grey above 50% is materially incomplete. Unprovided zones alone are not an input error; they are explicitly listed.

## Aggregation

Confidence is the rounded arithmetic mean of the per-zone minimum of service and generator confidence. Evidence is deduplicated by provenance identity and keeps `DISPUTED` visible. Assumptions and blockers are deduplicated while preserving first-seen canonical zone order.

## Safety

Every orchestrator and zone result remains Shadow-only:
- `approvedForFormulaExecution = false`
- `developerVol = null`
- `developerGrams = null`
- component grams are `null`
- `developerGramsConfirmed = null`
- execution, export, and print remain false

No formula ratios, Developer decisions, chemical rules, UI, Vision, API, execution, export, or print paths are introduced.
