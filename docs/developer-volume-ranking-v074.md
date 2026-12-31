# V0.7.4 — Developer volume candidate ranking

## Purpose and safety boundary

This module ranks salon-available developer volumes for one selected shade-blend
candidate. It is a deterministic, shadow-only candidate ranking and requires
employee confirmation. It does not select a service or authorize dye execution.
Dye execution remains blocked.

The ranking is a temporary, uncalibrated heuristic. It is not an adopted
developer-volume policy and must not be treated as a formula recommendation.

## Inputs

The request carries a validated expert decision context and a blend summary
forwarded by the caller from one shade-blend solver candidate. The module trusts
the candidate's `predictedLevel` and `naturalShare`; it does not recalculate
the blend vector.

The caller supplies `availableVolumes` according to salon inventory and policy.
When omitted, all four supported values (10, 20, 30, and 40 Vol) are used.
Excluding 10 Vol is a caller decision, not a decision made by this module.
An empty list is structurally valid and produces `NO_CANDIDATES`.

The module accepts no customer identity, image, URL, source identity, free text,
formula, mix ratio, grams, processing time, or general health information.

## Derived context

The current level is read from the existing expert decision context summary.
The grey band and strategy are read from that summary. Worst porosity and damage
are read from the existing current hair diagnosis summary.

`liftDelta` is the blend's predicted level minus the weighted current level,
rounded to one decimal place. Negative zero is normalized to zero. If the
current level is absent, the delta is null and no developer candidates rank.

Hair is fragile when worst porosity is `HIGH`, or worst damage is `MODERATE`
or `SEVERE`. Grey coverage is needed only for `FULL_COVERAGE` or
`PARTIAL_COVERAGE` with a `MEDIUM` or `HIGH` grey band.

## Base score table

Scores range from 0 to 100. The table is a temporary, uncalibrated ranking
heuristic, not a settled developer policy.

| Raw liftDelta | 10 Vol | 20 Vol | 30 Vol | 40 Vol |
| --- | ---: | ---: | ---: | ---: |
| 0 or below | 90 | 80 | 35 | 15 |
| Above 0 through 1 | 55 | 90 | 60 | 30 |
| Above 1 through 2 | 25 | 85 | 80 | 45 |
| Above 2 through 3 | 10 | 55 | 90 | 65 |
| Above 3 | 5 | 30 | 65 | 80 |

### Grey adjustments

For full coverage with medium or high grey: 20 Vol +10, 10 Vol -15,
30 Vol -5, and 40 Vol -10. When natural share is at least 0.2 in this case,
20 Vol receives another +5.

For partial coverage with medium or high grey: 20 Vol +10, 10 Vol -10,
30 Vol unchanged, and 40 Vol -5.

When neither coverage case applies and liftDelta is zero or below, 10 Vol
receives +5.

### Fragility adjustments

When hair is fragile: 10 Vol receives +5, 20 Vol is unchanged, 30 Vol receives
-15, and 40 Vol receives -25. The final score is clamped to 0–100.

Candidates sort by descending score, then ascending developer volume.

## Reasons and warnings

Reasons and warnings are emitted only from the declared ordered code lists.
Warnings do not remove candidates and do not alter scores.

A liftDelta above 3 emits `SERVICE_REVIEW_RECOMMENDED` for every candidate.
Direct dye lift may be insufficient; any pre-lightening decision is a separate
service decision and is outside this slice.

## Result states

- `VOLUMES_RANKED`: context is ready and at least one volume is available.
- `NEEDS_EMPLOYEE_INPUT`: context needs employee input or current level is null.
- `NEEDS_SAFETY_REVIEW`: the context assessment requires safety review.
- `NO_CANDIDATES`: context is ready but the caller supplied no volumes.

A context that is not ready never ranks developer volumes. Context blockers and
warnings pass through in their existing order.

## Validation and immutability

Unknown fields are rejected at the request, blend, and component levels.
Context validation is delegated to the existing expert decision context
validator. The request factory clones input and deeply freezes the clone.
Validation errors follow the declared error-code order, then lexical path order.

## Scope exclusions

This slice adds no interface, persistent storage, service decision, blend ratio,
grams, processing time, or production wiring. It does not open formula gates.
Developer-volume ranking remains a shadow candidate list requiring employee
confirmation; dye execution remains closed.
