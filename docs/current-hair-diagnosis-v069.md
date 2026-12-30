# V0.6.9 — Current Hair Diagnosis Contract

## Purpose and boundary

This module describes the observed condition of hair in four explicit zones. It is
a deterministic, pure contract for a later expert-decision stage. It does not choose
a service, dye formula, developer, or grams, and it does not authorize chemical work.

The module is not connected to a user interface, production service path, external
model, network, persistent storage, or image pipeline. Inputs are supplied by the
caller. Timestamps are supplied by the caller; this module reads no system clock and
creates no random identifiers.

## Four diagnostic zones

- **root** records the scalp-side area and is the source for root grey percentage,
  resistant-grey assessment, and natural root level.
- **mid** records the middle lengths independently, so a root reading cannot conceal
  a different level, porosity, damage, or chemical history along the shaft.
- **ends** records the oldest lengths independently, where condition and level can
  differ from the root and mid lengths.
- **faceFrame** is separate because the front hairline may have a distinct level,
  color history, porosity, or damage pattern from the rest of the head.

Each zone records current and natural level, grey percentage, resistant grey,
existing color, porosity, elasticity, damage, banding, and a confidence value.
Unknown readings remain explicit rather than being inferred.

## Current level, natural level, and grey

The currentLevel field describes the observed present level of that zone, including
its existing cosmetic or chemical state. The naturalLevel field describes the
natural level where it can be identified; it is not substituted for current level.

greyPercent is recorded per zone, while resistantGrey records whether grey
resistance is known. Missing root grey percentage remains unknown and is surfaced
as a readiness reason. The diagnosis does not infer a grey strategy.

## Provenance and employee confirmation

provenanceKind identifies how the observation was produced. Human employee
observations use null adapter metadata. Other provenance kinds require an opaque
adapter identifier; adapter version is optional.

A model or other adapter may provide an unconfirmed proposal. Such a proposal is
not an employee-confirmed diagnosis. employeeConfirmed must be explicitly true
and accompanied by a caller-supplied confirmedAt timestamp before the assessment
can be ready for expert decision.

## Chemical history

previousChemicalServices records known prior service categories. The array must
not be empty and must not contain duplicates. NONE and UNKNOWN are exclusive
single-value states. When either is present, lastChemicalServiceWeeksAgo must be
null. For an actual known service, elapsed weeks may remain null when timing is
not known.

The history is descriptive. It does not calculate compatibility or select a
chemical process.

## Readiness assessment

The assessment returns one of three statuses:

- READY_FOR_EXPERT_DECISION means the contract contains the required readings
  and no listed safety-review reason.
- NEEDS_EMPLOYEE_READING means confirmation or one or more diagnostic readings
  are missing or unknown.
- NEEDS_SAFETY_REVIEW means at least one of the six safety reasons is present.
  Safety review takes precedence over ordinary reading gaps, while all applicable
  reasons remain in their fixed contract order.

NEEDS_SAFETY_REVIEW is a review alert only. It is not a service decision and does
not independently approve or prohibit a chemical action.

## Numeric summary

The summary calculates current level from available zone levels using these weights:
root 0.30, mid 0.30, ends 0.25, and faceFrame 0.15. Weights are redistributed over
the zones that have a current level. The result is rounded to one decimal place.
Level spread is the highest available level minus the lowest, or null when fewer
than two levels are present.

greyBand is a descriptive bucket from root grey percentage: zero is NONE, values
above zero and below 30 are LOW, 30 through below 70 are MEDIUM, and 70 through 100
are HIGH. A missing root grey percentage produces UNKNOWN.

Worst-known condition fields ignore UNKNOWN when at least one known value exists.
Presence summaries use true when evidence exists, null when evidence is uncertain
and no positive evidence exists, and false only when the inspected inputs establish
absence.

## Privacy and execution boundary

The contract has no client name, image, URL, account, general health, source link,
or free-text field. Unknown keys are rejected at every object boundary.

This slice adds no interface, permanent storage, model dependency, network access,
service decision, dye formula, developer selection, or gram calculation. Dye
execution remains closed. The employee must review and confirm any proposed
diagnosis before it can be treated as confirmed input to a later expert decision.
