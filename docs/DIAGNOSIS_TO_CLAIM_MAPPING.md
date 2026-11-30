# Diagnosis-to-claim mapping foundation

Status: contract and validation foundation only; no operational mappings are approved.

## Purpose

Diagnosis-specific evidence must be selected by an explicit, versioned mapping. Product-line readiness is not enough: a claim must match the server-resolved market and product line, be relevant to the diagnosed service, reference known diagnosis fields, and remain free of unresolved conflicts.

## Current implementation

- `data/elgon/evidence/diagnosis-claim-mappings.json` is intentionally empty.
- The API-side validator accepts only explicit proposal records and validates their shape, service type, diagnosis field paths, exact market/product-line scope, registered claim IDs, and conflict state.
- Every proposal remains `status: proposed`, `reviewStatus: not_reviewed`, and `executionStatus: not_executable`.
- A non-empty proposal registry is reported as valid proposals only. It is not a runtime resolver and cannot influence diagnosis decisions.
- Unknown fields, unknown claims, cross-market claims, conflicted claims, duplicate IDs, and attempts to self-approve or mark a mapping executable are rejected.
- Formula generation and chemical execution remain literal false.

## Why no mappings are seeded

The existing registry contains Italy-scoped Moda&Styling claims, unresolved conflicts, and no approved professional/manufacturer review records. The project owner's Jordan applicability attestation is not a manufacturer confirmation. No diagnosis-to-claim relationship should be inferred from service names or from a claim's broad topic.

Therefore this phase does not guess that a particular diagnosis, grey percentage, shade, hair zone, or service requires a particular Elgon claim.

## Next acceptance gates

1. Establish exact mapping predicates from the diagnosis contract, with explicit handling of missing and unknown fields.
2. Select claim IDs only after each claim has the required market/product scope and no unresolved conflict.
3. Add a server-side approval workflow that authenticates reviewer credentials and binds approval to the exact mapping version, claims, scope, and evidence revision.
4. Integrate the approved mapping resolver into diagnosis preview. An empty, invalid, stale, or unapproved mapping must keep evidence unresolved.
5. Add API contract and integration tests proving the browser cannot submit or override mapping IDs, review status, market, or product line.

No database migration, production data, live Neon operation, deployment, formula calculation, or chemical execution is part of this phase.
