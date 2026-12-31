# V0.7.0 — Expert Decision Context

## Purpose

This contract gathers five evidence groups before a service decision:
the confirmed target summary, current hair diagnosis, reference-look
match result, the employee's explicit grey strategy, and employee
constraints. The context assesses readiness only; it does not select
a service.

## Evidence groups

- Target summary: the existing `TargetSummary` contract, including
  its nullable opaque `targetReferenceId`.
- Diagnosis: the complete four-zone current hair diagnosis, validated
  and assessed by its existing module.
- Reference match: the existing `ReferenceMatchResult`, including
  its five top-level counters.
- Grey strategy: an explicit employee choice. Grey percentage does
  not infer a strategy.
- Constraints: bleach and permanent-colour permissions, strand-test
  status, and an optional processing-time ceiling.

## Blockers and warnings

Blockers determine readiness. Employee-input blockers produce
`NEEDS_EMPLOYEE_INPUT`; diagnosis safety review or a failed strand
test takes priority and produces `NEEDS_SAFETY_REVIEW`. Every
applicable blocker is retained in the specified order.

Warnings are independent evidence signals and never change readiness.
They include absent or weak reference evidence, undecided permissions,
strand-test status, level gaps, zone variation, chemical history,
resistant grey, and a grey strategy without a grey band.

## Numeric signals

The summary exposes target-minus-current level delta, direction,
root grey percentage and band, reference evidence strength, best
matching look, zone variation, and chemical-history presence.
A positive delta is lift; a negative delta is deposit. The level-gap
and zone-variation thresholds are evidence flags, not service or
formula rules.

Reference evidence thresholds (70 and 85) are provisional display
and ranking signals only. They are not chemical rules and must not
be used to derive a formula, developer, grams, or service.

## Safety and scope

The module is pure and deterministic. It does not add a user
interface, production integration, network dependency, model,
permanent storage, service decision, formula, developer, or gram
calculation. No personal identity, image, URL, or free-text field
is accepted.

Dye execution remains closed. This context is not authorization to
execute a formula or perform a chemical service.
