# V0.6.4 — Expert Case Record Foundation

## Purpose and scope

The Expert Case Record is a deterministic, in-memory TypeScript contract. It captures a structured
expert case without connecting the record to employee UI, production workflows, or an execution
service.

This document describes the existing V0.6.4 contract. V0.6.5 changes presentation and maintainability
only; it does not introduce new fields, values, transitions, or runtime behavior.

## Lifecycle

The record uses the following states:

- \`DRAFT\`
- \`TARGET_CONFIRMED\`
- \`DIAGNOSED\`
- \`SHADOW_PLANNED\`
- \`MANUALLY_EXECUTED\`
- \`OUTCOME_RECORDED\`
- \`CORRECTED\`
- \`CLOSED\`
- \`REJECTED\`

Only transitions accepted by \`canTransitionExpertCase\` are permitted. \`CLOSED\` and \`REJECTED\`
are terminal states.

A case progresses through target confirmation, diagnosis, a recorded Shadow decision, and (when
performed outside the application) a manual execution record. The outcome and any correction are
recorded before closure when applicable. Rejection is separately represented by a coded reason.

## Shadow decision and manual execution

The Decision Snapshot records the employee's response to a Shadow proposal. It is a record of a
non-executable decision and must not be interpreted as an executable formula.

The safety fields remain fixed:

- \`approvedForFormulaExecution\` is always \`false\`.
- \`developerGramsConfirmed\` is always \`null\`.

Manual Execution records what the employee actually performed outside application approval. Recording
that activity does not approve the application's decision, authorize formula execution, or open the
execution gate.

## Privacy and data minimization

The contract does not define fields for a client name, phone number, photo, image/source URL,
external source name, or free-text reason. \`targetReferenceId\` is an opaque identifier only.

Runtime validation rejects unknown keys at every modeled object level. Reasons use the coded
\`ExpertCaseReasonCode\` values; \`OTHER_CODED\` does not add a free-text field.

Photo consent is represented independently from learning consent. A photo-consent value does not
replace learning consent or anonymization requirements.

## Dataset governance and learning eligibility

The dataset split has three values:

- \`TRAIN\`: a closed and otherwise eligible case may be considered for training.
- \`HOLDOUT\`: a closed and otherwise eligible case may be considered for holdout evaluation, but
  never for training.
- \`UNASSIGNED\`: the case is eligible for neither training nor holdout evaluation.

Eligibility also requires the applicable consent and anonymization conditions, a complete target and
diagnosis, a valid recorded decision, valid manual execution, and a recorded outcome. A required
correction must be completed. The assessment reports reasons when the requirements are not met.

## Completeness scoring

The completeness weights remain:

| Section | Weight |
| --- | ---: |
| Target | 15 |
| Diagnosis | 20 |
| Decision | 15 |
| Manual Execution | 20 |
| Outcome | 20 |
| Consent and Privacy | 10 |

A complete section receives its full weight. An existing but incomplete section receives half of
its weight, and a \`null\` section receives zero. The consent/privacy score is based on
\`learningConsent\` and \`anonymized\`; \`photoConsent\` does not affect that score.

## Outcome and correction

The outcome records the observed level, observed reflections, grey coverage, uniformity, damage
observation, client satisfaction, and employee assessment.

\`computeOutcomeLevelDelta\` returns the observed level minus the target level. It returns \`null\`
when the outcome is absent or the target level is \`null\`.

A correction is represented by its existing \`needed\`, \`actionCode\`, and \`correctedOutcome\`
fields. When correction is needed, closure requirements continue to apply until a corrected outcome
is recorded.

## Immutability and validation

\`createExpertCaseRecord\` validates the supplied record, creates a cloned record, and deeply freezes
the returned copy. It does not freeze or mutate the caller's input.

Validation retains the existing schema version, field names, allowed values, coded reasons, lifecycle
requirements, and deterministic error results. Update validation retains the existing immutable
identity and timestamp constraints and the dataset-split lock after outcome recording.

## Slice boundary and execution safety

This contract is not connected to:

- Employee UI or production workflows.
- Persistent storage, LocalStorage, SQLite, or network services.
- Vision or AI processing.
- Formula generation, developer selection, or grams generation.

Actual formula execution remains **BLOCKED**. This formatting slice does not alter that boundary.
