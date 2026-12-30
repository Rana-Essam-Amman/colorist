# V0.6.7 — Reference Look Label Contract

## Purpose

This pure contract defines a deterministic label record for the existing thirty
reference looks. It adds no labels to those looks. A label must be derived from a target
observation whose summary has been confirmed by an employee. Source identity, a picture,
or a URL is not a label and is not accepted by this contract.

## Label states

- unlabeled has no observation, summary, confidence, provenance, or label timestamp.
- proposed records a candidate summary from an observation. Employee confirmation is
  false, so it never counts as a confirmed label.
- confirmed requires employee confirmation, at least one reviewer, and a known level.
- disputed records an observation with at least two reviewers and agreement below one.
  Employee confirmation is false.

Only confirmed labels count toward coverage and can be selected for either dataset.
The contract stores opaque IDs and bounded values only. It has no free-text field and
does not accept personal data, image bytes, links, account identity, or external source names.

## Train and holdout boundary

LOOK-001 through LOOK-020 are the training split. Training labels are the only labels
eligible for learning and rule tuning. LOOK-021 through LOOK-030 are holdout and are
reserved for evaluation only. Holdout labels must never be used to tune rules, weights,
or candidate selection. The evaluation selector returns confirmed holdout records only;
the training selector returns confirmed train records only.

The split is derived from the look identifier. A supplied split that disagrees with the
derived split is rejected. Duplicate identifiers use the first record for counting and
selection, are listed in duplicateLookIds, and prevent both readiness flags.

## Coverage and readiness

Coverage reports the fixed total of thirty looks, present and absent IDs, duplicates,
confirmed/proposed/disputed/unlabeled counts per split, and rounded confirmed percentages.
Proposed and disputed labels are never counted as confirmed.

trainingReady is true only when all twenty train looks have a first-seen confirmed
label and there are no duplicate IDs. evaluationReady is true only when all ten holdout
looks have a first-seen confirmed label and there are no duplicate IDs. A ready training
set does not imply a ready evaluation set, or vice versa.

## Scope and safety

This slice adds no actual look labels, model, adapter implementation, interface, production
connection, network access, image ingestion, or permanent storage. It does not create a
service, dye formula, developer choice, or gram quantity. Dye execution remains closed.
