# Diagnosis-to-claim mapping resolver

Status: server-side service/scope selector implemented; all proposals remain non-resolvable and no mappings are approved.

## Runtime behavior

The API preview returns a separate `diagnosisClaimMapping` result. The resolver uses the server-resolved tenant market/product-line scope and diagnosis service type. It never accepts mapping IDs, claims, market, or product line from the browser.

Possible states:

- `scope_unavailable`: no trustworthy server-resolved scope is available.
- `invalid_registry`: the mapping or trusted evidence registry fails strict validation.
- `not_configured`: the mapping registry is empty.
- `no_service_match`: no proposal targets the diagnosis service.
- `ambiguous_proposals`: more than one proposal targets the same service and scope.
- `proposal_pending_review`: one matching proposal exists, but it remains a proposal and cannot resolve evidence.

The resolver does not evaluate chemical rules, does not alter the safety decision, and does not change `evidenceStatus`. Product-line evidence readiness remains separate from diagnosis-specific evidence.

## Why no mappings are seeded

The existing registry contains Italy-scoped Moda&Styling claims, unresolved conflicts, and no approved professional/manufacturer review records. The project owner's Jordan applicability attestation is not a manufacturer confirmation. No diagnosis-to-claim relationship should be inferred from service names or broad claim topics.

## Next acceptance gates

1. Establish exact mapping predicates from the diagnosis contract, with explicit handling of missing and unknown fields.
2. Select claim IDs only after each claim has the required market/product scope and no unresolved conflict.
3. Add a server-side approval workflow that authenticates reviewer credentials and binds approval to the exact mapping version, claims, scope, and evidence revision.
4. Only then allow a separately versioned approved mapping to resolve diagnosis-specific evidence in preview.
5. Add API contract and integration tests proving the browser cannot submit or override mapping IDs, review status, market, or product line.

Formula generation and chemical execution remain disabled. No database migration, production data, live Neon operation, deployment, or feature activation is part of this phase.
