# V0.7.2: Shade Blend Solver

## Scope and safety

This deterministic, pure shadow solver ranks candidate shade blends only. The caller
supplies the catalogue on every request; no shade catalogue is embedded in this module.
Only the best `poolSize` individual shades from the existing shade-candidate ranking
enter blend generation. The default pool is 12 shades and the default output limit is 10.

The module is not connected to a UI, service planner, formula engine, execution gate,
or production workflow. It accepts no image, URL, customer identity, account, health
record, or free text. It stores nothing and adds no model, dependency, or network access.

Blend percentages are candidate shade shares for shadow ranking only. There is no
developer, grams, processing time, service decision, or executable formula. Dye
execution remains closed.

## Blend generation

The solver enumerates one-, two-, and three-shade combinations from the ranked pool.
Every share is an integer multiple of 10 percent, at least 10 percent, and all shares
sum to exactly 100 percent. A shade cannot appear twice in one blend; components are
selected in catalogue-pool order so permutations are not duplicated.

The simplicity contribution is 5 points for one component, 3.5 for two, and 2 for
three. The full score weights are level 40, reflection profile 35, warmth 10, temporary
grey suitability 10, and simplicity 5.

## Temporary prediction model

Predicted level is the raw percentage-weighted mean of component levels. Reflection
positions use weights 1 for one reflection, 0.65/0.35 for two, and 0.55/0.30/0.15
for three. Natural share is the weighted share of reflection zero. Non-zero reflection
shares are normalized into a profile; predicted reflections retain normalized shares
of at least 0.15, ordered by share and then reflection number.

Warmth maps cool, neutral, and warm to -1, 0, and 1; unknown warmth is excluded from
the weighted mean. The prediction is cool at -0.34 or below, warm at 0.34 or above,
neutral between those thresholds, and unknown when no known warmth is present.

These predictions are provisional, uncalibrated estimates. They have not been calibrated
against real salon outcomes and must not be interpreted as chemical guarantees.

## Grey suitability

Grey suitability is a temporary ranking heuristic only. For full coverage with medium
or high grey band, natural share scores 1 at 0.2 or above, 0.5 above zero and below
0.2, and 0 at zero. For partial coverage with medium or high grey band, the thresholds
are 1 at 0.1 or above, 0.75 above zero and below 0.1, and 0.5 at zero. Other cases
receive 1. This is not a natural-percentage formula or a settled coverage rule.

Transparent shades and correctors are outside this release because catalogue levels
are restricted to 1 through 10.

## Decision readiness and warnings

The solver returns only `BLENDS_RANKED`, `NEEDS_EMPLOYEE_INPUT`,
`NEEDS_SAFETY_REVIEW`, or `NO_CANDIDATES`. An unready context never generates
blends. Blockers and warnings from the existing candidate ranking are passed through.

Blend warnings cover lift consideration, deposit consideration, missing grey coverage
component, high-porosity caution, and level-spread caution. Warnings do not exclude a
blend or change its score.

## Non-goals

This release does not add a user interface, persistent storage, service decision,
formula execution, developer, grams, or processing time. It does not open or bypass
any safety gate. Dye execution remains closed.
