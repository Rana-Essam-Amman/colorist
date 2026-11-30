# Diagnosis decision contract

## Purpose

This contract turns the existing zone-based diagnosis assessment into one explicit, fail-closed decision for the next workflow stage. It is not a formula solver and it does not authorize chemical application.

## Decision states implemented in this slice

| State | Meaning | Next action |
|---|---|---|
| `DO_NOT_PROCEED` | Existing diagnosis assessment found a hard safety hold | Stop and obtain an in-person professional assessment |
| `MORE_INFORMATION_REQUIRED` | Diagnosis is incomplete or evidence has not been resolved | Complete missing diagnosis/evidence |
| `MANUFACTURER_CONFIRMATION_REQUIRED` | Evidence is conflicting or requires manufacturer clarification | Obtain traceable manufacturer confirmation |
| `PROFESSIONAL_REVIEW_REQUIRED` | Diagnosis is complete and evidence is marked verified | Submit for qualified professional review |

The later `PROCEED_WITH_CONDITIONS` and `PROCEED` states are deliberately not implemented by this diagnosis-stage contract. They require a separately approved deterministic solver, constraint validation, and an authorized professional decision record.

## Trust requirements

- `evidenceStatus` is an internal domain input. A browser, stylist, AI model, or client must never be allowed to set `verified`.
- Only a future server-side evidence resolver may produce `verified`, based on current manufacturer-primary evidence, product-line scope, market applicability, revision, exact claim match, conflict resolution, and professional review.
- A model report, model consensus, salon outcome, or statistical learning result cannot mark evidence verified.
- A manufacturer-confirmation state must be traceable to an unresolved claim/conflict record; it cannot be selected by user text.
- The supplied `asOfDate` makes time-dependent diagnosis checks deterministic and testable. Production callers must derive it from a trusted server clock, not the browser.
- All outputs keep `formulaGenerationAllowed` and `chemicalExecutionAllowed` literal false.

## Verification

The domain tests cover hard holds, incomplete diagnosis, unresolved evidence, manufacturer confirmation/conflict, professional-review gating, and deterministic date evaluation.

No API route, persistence schema, database migration, feature flag, formula generation, chemical execution, or production release is introduced by this slice.
