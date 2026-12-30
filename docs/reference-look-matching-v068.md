# V0.6.8 — Reference Look Matching

## Purpose

This deterministic module retrieves reference evidence for an employee-confirmed target.
It compares the target summary only with confirmed TRAIN labels created by the V0.6.7
reference-look label contract. HOLDOUT labels are always excluded from matching and remain
reserved for evaluation.

The matcher does not accept images, links, source identities, account identities, personal
data, or free-text fields. It does not add or modify reference-look labels.

## Eligibility and result states

Only labels whose split is TRAIN and whose status is CONFIRMED are eligible. The first
record for a look identifier wins. Later records with that identifier are counted as
duplicates. HOLDOUT records, and TRAIN records that are PROPOSED, DISPUTED, or UNLABELED,
are counted separately and never enter the candidate ranking.

The four result states are:

- TARGET_NOT_CONFIRMED: the target summary is not employee-confirmed.
- TARGET_LEVEL_ABSENT: the confirmed target has no level.
- NO_ELIGIBLE_LABELS: no confirmed TRAIN label remains eligible.
- OK: the matcher returns the highest-ranked candidates up to the requested limit.

The exclusion counters are returned for every state.

## Similarity score

The final score is a deterministic weighted sum, rounded to one decimal place:

| Component | Weight |
|---|---:|
| Level | 45 |
| Reflection set and primary reflection | 30 |
| Warmth | 10 |
| Saturation | 7.5 |
| Contrast | 7.5 |

Level similarity decreases linearly by one quarter per level of absolute difference, with
a floor of zero. Reflection similarity combines Jaccard set similarity at 70% and primary
reflection similarity at 30%. Warmth uses exact, adjacent, opposite, and unknown relations.
Saturation and contrast use ordinal LOW, MEDIUM, and HIGH distances; UNKNOWN receives
half credit and has no numeric delta.

Each match includes signed numeric deltas, sorted overlap and set differences, a warmth
relation, and reason codes in their fixed contract order. Ranking is by descending score,
then smaller absolute level delta, then ascending look identifier.

A high score is evidence of similarity only. It is not a ready-made formula, service
recommendation, developer choice, or grams calculation.

## Safety and isolation

An unconfirmed target or a target without a level produces no matches. HOLDOUT labels are
not used for training or candidate matching; they remain evaluation-only.

This slice adds no actual labels, model, network access, user interface, persistent storage,
service decision, formula generation, or developer/grams logic. Dye execution remains
closed.
