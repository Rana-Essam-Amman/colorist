# V0.7.1: add shade candidate ranking

## Scope

This module deterministically ranks individual shade candidates against an already
validated and assessed expert decision context. It does not create a formula or
select a developer. The caller supplies the catalog for every request; no Elgon
shade catalog is embedded in this module.

The module is a pure application contract. It is not connected to a user interface,
service planner, formula solver, execution route, network, or persistent storage.
No image, URL, customer name, account data, health data, or free-form text is
accepted. Hair-color execution remains closed.

## Context reuse

The request carries the complete \`ExpertDecisionContext\`. Validation delegates to
\`validateExpertDecisionContext\`; ranking delegates assessment to
\`assessExpertDecisionContext\` and obtains the shared summary through
\`summarizeExpertDecisionContext\`. Those existing functions and their module are
not modified.

The context summary supplies \`targetLevel\`, \`currentLevel\`, \`greyBand\`, and
\`greyStrategy\`. The target reflection set and warmth are read from the validated
target summary. Worst porosity is read from the existing
\`summarizeCurrentHairDiagnosis\` result (\`worstPorosity\`); the diagnosis module is
not modified.

A context requiring safety review or employee input never ranks candidates.
Its blockers and warnings are passed through in their existing order. A ready
context with an empty caller catalog returns \`NO_CANDIDATES\`.

## Candidate score

Each candidate is a single shade code, level, up to three distinct reflection
numbers, and a warmth enum. Scores are rounded to one decimal place.

| Component | Weight | Rule |
|---|---:|---|
| Level fit | 45 | \`max(0, 1 - abs(candidate level - target level) / 4)\` |
| Reflection fit | 35 | \`0.6 * primary reflection score + 0.4 * Jaccard similarity\` |
| Warmth fit | 10 | Same known warmth = 1; adjacent or unknown = 0.5; opposite = 0 |
| Grey fit | 10 | Temporary strategy-specific adjustment described below |

The primary reflection is the first target reflection. A candidate with that
reflection first receives 1; with it later receives 0.5; without it receives 0.
If the target has no primary reflection, the primary component is 1. Jaccard
similarity is intersection divided by union; two empty sets have similarity 1.

Warmth is \`SAME\` for equal known values, \`OPPOSITE\` for cool versus warm,
\`ADJACENT\` for the other known pairings, and \`UNKNOWN\` if either side is unknown.

### Temporary grey fit

This is a temporary ranking heuristic only. It is not a natural-reflection
percentage, a natural-family ratio, or a settled grey-coverage rule.

- Full coverage with medium or high grey band: 1 when reflection zero is present,
  otherwise 0.
- Partial coverage with medium or high grey band: 0.75 when reflection zero is
  present, otherwise 0.5.
- Every other strategy/band combination: 1 for every candidate.

The band and strategy come from the existing expert-context summary. The ranking
module does not recalculate them independently.

## Candidate reasons and warnings

Reasons explain the score comparison: level exact/close/moderate/far, primary
reflection match/present/mismatch, exact reflection-set match, warmth match or
conflict, and natural reflection present or absent. They are emitted in the
contract's fixed order.

Warnings are non-blocking and do not change scores or remove candidates:
\`LIFT_CONSIDERATION\` for a candidate more than three levels above current level;
\`DEPOSIT_CONSIDERATION\` for more than two levels below; missing natural reflection
for full coverage with medium/high grey; and high-porosity caution when a candidate
is above current level. Level and porosity warnings are omitted when current level
is unavailable. Worst porosity comes from the diagnosis summary described above.

## Result states and ordering

The four result states are \`CANDIDATES_RANKED\`, \`NEEDS_EMPLOYEE_INPUT\`,
\`NEEDS_SAFETY_REVIEW\`, and \`NO_CANDIDATES\`. Safety review takes precedence over
employee input; either takes precedence over an empty catalog.

Candidates sort by rounded score descending, then absolute level delta ascending,
then shade code lexically ascending. The optional limit defaults to 10 and is
applied after sorting.

## Validation and immutability

The request rejects unknown keys, malformed identifiers and timestamps, invalid
catalog values, duplicate shade codes/reflections, and invalid context. Context
errors are prefixed with \`context\`. Errors sort by the declared error-code order
and then lexical path. Validation avoids cascading into absent or incorrectly
typed context/catalog branches and non-object catalog entries.

Request creation clones and deeply freezes a valid request without mutating its
input. Ranking returns a deeply frozen result and candidate arrays. The caller
provides \`createdAt\`; this module does not read the clock or generate randomness.

## Explicit non-goals

This slice does not add a blend, formula, percentages, developer, grams, mixing
solver, service decision, user interface, permanent storage, network dependency,
or production execution path. It ranks individual candidates only. Hair-color
execution remains closed.
