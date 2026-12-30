# V0.6.4 — Expert Case Record Foundation

This module defines a deterministic, in-memory TypeScript contract only. It is not connected to UI, production workflows, persistence, LocalStorage, SQLite, network services, Vision, or AI.

## Lifecycle

The states are DRAFT, TARGET_CONFIRMED, DIAGNOSED, SHADOW_PLANNED, MANUALLY_EXECUTED, OUTCOME_RECORDED, CORRECTED, CLOSED, and REJECTED. Only the transitions exposed by canTransitionExpertCase are permitted. CLOSED and REJECTED are terminal.

## Shadow decision versus manual execution

Decision Snapshot records the employee's response to a Shadow proposal. It is not an executable formula. approvedForFormulaExecution is always false and developerGramsConfirmed is always null. Manual Execution records what the employee actually performed outside application approval; it does not approve the application decision or open execution.

## Privacy

The contract contains no client name, phone, photo, image/source URL, external source name, or free-text field. targetReferenceId is an opaque identifier only. Runtime validation rejects unknown keys at every modeled object level. Reasons are coded; OTHER_CODED has no accompanying free text.

## Dataset governance

TRAIN cases may be eligible for training only after closure and all consent, anonymization, target, diagnosis, decision, manual execution, and outcome requirements are met. HOLDOUT cases may be eligible for holdout evaluation under the same requirements and are never eligible for training. UNASSIGNED cases are eligible for neither.

## Completeness

Target 15, Diagnosis 20, Decision 15, Manual Execution 20, Outcome 20, Consent and Privacy 10. A complete section earns its full weight, an existing incomplete section earns half, and a null section earns zero. photoConsent does not affect the consent/privacy score; learningConsent and anonymized must both be true for full credit.

## Safety boundary

This slice adds no persistence, UI, Vision, formula generation, developer selection, or grams generation. Actual formula execution remains BLOCKED.
