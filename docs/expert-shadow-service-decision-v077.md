# V0.7.7 — Expert Shadow Service Decision

This pure deterministic unit consumes the existing structured
`ExpertDecisionContext`, `TargetObservation`, and the status/warnings from
`ExpertShadowRecommendationPacket`. It reuses the current diagnosis and target
summaries and their validators; it does not duplicate ranking, blend solving,
or developer ranking.

The result selects a service route, zone strategy, strand-test requirement,
session plan, reason/blocker codes, missing inputs, and explicit hypothesis
flags. Missing decision-critical readings remain missing and produce
`UNDECIDED`; no guessed current/target level, grey percentage, porosity,
damage, chemical history, banding, or target confidence is introduced.

## Shadow hypotheses

The thresholds are centralized in `HYPOTHESIS_THRESHOLDS` in the decision
module and are hypotheses for shadow evaluation, not confirmed Elgon policy:

- Same-level tolerance: 0.5 levels.
- Significant lift gap: more than 3 levels.
- Significant deposit gap: more than 2 levels.
- Dark artificial-color base: current level 5 or lower.
- Light base for a deeper target: current level 8 or higher.
- Impactful grey: 30 percent or more.
- Low-grey ceiling for the same-level route: below 30 percent.

Existing context direction and diagnosis summaries remain the source for
level direction, grey band, porosity, damage, elasticity, chemical history,
and zone variation. New thresholds are exposed through hypothesis flags.

## Priority

1. Severe damage, poor elasticity, henna, metallic salts, or a safety-review
   diagnosis defers service with a safety blocker.
2. Dark artificial color with a large lift gap routes to pre-lighten and tone;
   banding routes to correction. Both require a mandatory strand test and
   multiple sessions.
3. A much darker target on a highly porous or moderately damaged base routes
   to filler and color.
4. A same-level, low-grey reflection refresh routes to toner/gloss; otherwise
   it routes to direct color.
5. Impactful or resistant grey routes to direct grey coverage. Unknown grey
   resistance makes the strand test mandatory.
6. Matching lengths with root regrowth prefer roots-only or roots-and-refresh;
   material zone variation prefers a zoned strategy.

The decision is advisory only. `shadowOnly` is always true,
`approvedForFormulaExecution` is always false, and
`developerGramsConfirmed` is always null. No formula, grams, timing,
mixing ratio, UI, persistence, or execution path is created.
