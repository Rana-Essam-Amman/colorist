# V0.7.6 — Expert Shadow Recommendation Assembly

## Scope

This pure assembly layer packages the existing joint blend/developer ranking
for employee review. It adds no chemistry and does not recalculate ranking.
It makes no service, mixing, grams, or processing-time decision.
There is no UI, persistence, network, or production-service integration.

## Request normalization

The original joint request is validated first with the existing joint
validator. The assembly layer then clones it before applying defaults.

- `maxCandidates: 5` is inserted only when the key is absent.
- `availableVolumes: [10, 20, 30, 40]` is inserted only when absent.
- Present values, including invalid null values, are never replaced.

The normalized clone is passed to the existing joint request creator.
That creator validates, clones, and freezes; it does not supply defaults.
Its frozen result becomes `jointRequest` in the created outer request.

## availableVolumes contract

The joint request declares `availableVolumes` optional. Its validator
accepts a list of supported unique volumes. The ranker uses
`[10, 20, 30, 40]` when the property is undefined, as shown by the
`request.availableVolumes ?? [10, 20, 30, 40]` fallback in
`rankJointBlendDeveloperCandidates`. The developer-volume ranker also
uses the same literal fallback. The assembly layer mirrors that default
only when the property is absent.

The packet's list comes from the normalized `jointRequest`, not the
joint ranking result. Explicit partial lists preserve their order in the
packet; an explicit empty list remains empty and produces
`NO_CANDIDATES`.

## Packet behavior

The packet exposes one top candidate and at most two alternatives.
`candidateCount` reports the full ranked candidate count. Aggregated
warnings retain first occurrence: context warnings first, then top
candidate warnings. Alternative warnings are excluded.

Statuses are `READY_FOR_EMPLOYEE_REVIEW`, `NEEDS_SERVICE_REVIEW`,
`NEEDS_EMPLOYEE_INPUT`, `NEEDS_SAFETY_REVIEW`, and `NO_CANDIDATES`.
Safety, employee-input, and no-candidate statuses pass through.
Otherwise, the top candidate's `SERVICE_REVIEW_RECOMMENDED` warning
produces `NEEDS_SERVICE_REVIEW`; other ranked results are ready.

Ready and service-review packets contain all five employee confirmations.
Employee-input packets contain the first three. Safety and no-candidate
packets have an empty checklist. Four unresolved items are always present:
service route, formula grams, processing time, and closed execution.

## Safety boundary

Ready means employee review only, never permission to execute.
Every packet requires employee confirmation. The execution approval
is always `false`, and confirmed developer grams are always `null`.
The packet has no service decision, mixing ratio, numeric developer grams,
or processing-time field.
