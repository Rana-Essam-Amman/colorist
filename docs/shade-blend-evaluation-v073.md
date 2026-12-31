# V0.7.3 — Shade Blend Evaluation

## Purpose and boundary

This module evaluates the existing deterministic Shade Blend Solver against expert-labelled cases.
The caller supplies numeric levels, numeric percentages, and shade codes only. No source identity,
customer name, image, URL, account, health information, or free-text field is accepted.

The evaluator is a pure measurement tool. It does not tune solver weights, change the ten-point
solver grid, learn from labelled cases, or persist evaluation data. Any later weight adjustment
is a separate decision and requires independent review. Holdout cases must not be used to tune
weights; the caller is responsible for keeping holdout cases separate from tuning datasets.

The module is not connected to the interface, service engine, formula gates, or a production
decision path. It does not produce developer selection, grams, processing time, or a service
decision. Dye execution remains closed.

## Request contract

The request contains schemaVersion (exactly 1), evaluationId, caller-supplied ISO createdAt,
one to fifty cases, and optional topK and poolSize. Defaults are topK 5 and poolSize 12.
topK is limited to 1–20 and poolSize to 1–12.

Each case contains an opaque caseId, a complete ExpertDecisionContext, a solver-shaped shade
catalog, and one to three expected components. Each expected component contains only shadeCode
and percentage. Expected percentages are integers from 1 to 100 and must sum to 100. They need
not be multiples of ten. Expected shade codes may be absent from the catalog; that is an
evaluation outcome, not a validation error.

Unknown keys are rejected at the request, case, and expected-component levels. Context and
catalog validation are delegated to the existing Shade Blend Solver request validator. The
evaluation module does not copy those validation rules.

## Statuses

Overall status values are EVALUATION_COMPLETE and NO_EVALUABLE_CASES. A request is complete
when at least one case has status EVALUATED.

Case status values are EVALUATED, NEEDS_EMPLOYEE_INPUT, NEEDS_SAFETY_REVIEW, NO_CANDIDATES,
and EXPECTED_SHADE_ABSENT. Solver safety, employee-input, and no-candidate outcomes take
precedence. An expected shade absent from the catalog is reported after those solver outcomes.
Non-evaluable cases retain solver status, blockers, warnings, and generatedCount; their metrics
are null.

## Metrics

- exactMatchRank is the first candidate rank whose shade codes and percentages exactly match
  the expert components. Component order does not affect equality.
- Overlap is the Jaccard ratio: intersecting shade codes divided by the union of shade codes.
  bestOverlap and its first rank identify the highest overlap among the returned topK candidates.
- Percentage error is the mean absolute percentage-point difference across the union of shade
  codes. A shade missing from either side contributes zero on that side. The best value and
  first rank identify the smallest error among the returned candidates.
- Expected level is the raw weighted mean of catalog levels using expert percentages.
  bestOverlapLevelError is the absolute difference between that value and predictedLevel for
  the first candidate with the best overlap.
- topCandidateScore is the score of the first returned solver candidate.

Overlap is rounded to three decimal places. Percentage and level errors are rounded to two.
Aggregate rates and mean overlap are rounded to three places; aggregate mean percentage and
level errors are rounded to two. Aggregates use raw per-case metrics before rounding.

## Interpretation and limitations

Expert percentages can be more precise than the solver's ten-percent grid. Therefore, a missing
exact match does not by itself mean the expert blend is wrong. Review overlap, percentage error,
level error, the candidate pool, and the expert case context together.

The evaluator reports only what the current solver returned within topK. It does not change
solver weights or policies automatically. Evaluation results, including holdout results, are
not a training signal. The caller must segregate holdout cases from any future tuning set.

No database, network service, model, new dependency, or permanent storage is introduced.
Dye execution remains closed.
