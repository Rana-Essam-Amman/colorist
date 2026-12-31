# V0.7.6 — Expert Shadow Recommendation Assembly

## Scope

This deterministic, pure assembly layer packages the existing joint blend/developer ranking result for employee review. It does not add chemistry, recalculate ranking, choose a service, calculate a mix, grams, or processing time, and has no UI, persistence, network, or production-service integration.

## Request normalization

The assembler validates the caller's original joint request with the existing joint validator before normalization. It clones the request, supplies `maxCandidates: 5` only when that property is absent, and supplies `availableVolumes: [10, 20, 30, 40]` only when that property is absent. Those defaults are explicit in this assembly layer and mirror the current joint ranker's defaults. Present values, including invalid null values, are never replaced. The resulting clone is passed to the existing joint request creator and its frozen result is stored as `jointRequest`. The creator itself does not provide these defaults.

The packet's `availableVolumes` is taken from the normalized `jointRequest`, not from the joint ranking result. The joint request contract makes this field optional; the ranker defaults it to `[10, 20, 30, 40]`. An explicit partial or empty list is preserved in the request and packet. The empty list yields `NO_CANDIDATES`.

## Packet behavior

The packet exposes one top candidate and at most two alternatives while `candidateCount` reports all ranked candidates. Aggregated warnings preserve first occurrence: context warnings first, then top-candidate developer warnings; alternative warnings are excluded.

Statuses are `READY_FOR_EMPLOYEE_REVIEW`, `NEEDS_SERVICE_REVIEW`, `NEEDS_EMPLOYEE_INPUT`, `NEEDS_SAFETY_REVIEW`, and `NO_CANDIDATES`. Safety review, employee input, and no-candidate ranking statuses pass through. Otherwise the top candidate's `SERVICE_REVIEW_RECOMMENDED` warning yields `NEEDS_SERVICE_REVIEW`; remaining ranked results are ready for employee review.

The employee checklist contains all five confirmations for ready/service-review packets, the first three for employee-input packets, and none for safety/no-candidate packets. Four unresolved items are always present: service route, formula grams, processing time, and closed formula execution.

## Safety boundary

Ready means employee review only, never permission to execute. Every packet requires employee confirmation, `approvedForFormulaExecution` is always `false`, and `developerGramsConfirmed` is always `null`. The packet does not expose service decisions, mixing ratios, numeric developer grams, or processing time.
