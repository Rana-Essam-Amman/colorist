# Consultation case and formula-request lifecycle contract

**Status:** Proposed engineering contract; implementation is not yet authorized by this document alone.  
**Scope:** Consultation persistence, formula-request linkage, service outcomes, and retention deletion.  
**Current runtime state:** Formula-request API remains default-off. No formula generation or chemical execution is enabled.

## 1. Problem statement

The current product has two separate persistence concepts:

- `app.formula_requests` stores a pseudonymous `client_ref`, diagnosis identity/snapshot, market, service key, and server-stamped catalog/rule-set versions.
- `app.service_cases` stores the completed service record, including diagnosis, planned snapshot, actual work, observed result, and consent history.

The consultation UI is currently session-only. Its own copy says that a page refresh clears the diagnosis. The API client exposes service-case operations, but does not expose formula-request create/read/outcome operations to the frontend.

The formula-request schema has no foreign key to a service case or a durable consultation record. Therefore, deleting a service case cannot safely identify which formula requests and outcomes belong to that exact consultation. Matching by `tenant_id + client_ref` is not an acceptable substitute: a client may have multiple consultations and services, and deleting one service case must not silently erase unrelated history.

## 2. Architectural decision proposed

Introduce a first-class **consultation case** as the durable aggregate root for one consultation lifecycle.

The consultation case is created before any formula request and owns:

- tenant and pseudonymous client reference;
- consultation/diagnosis identifier and schema version;
- minimized structured diagnosis snapshot;
- selected service intent and market;
- consent state and policy version;
- created/updated timestamps and lifecycle state.

A formula request must reference exactly one consultation case using a composite tenant-scoped foreign key. It continues to hold the immutable request-time snapshot and server-stamped product/catalog/rule-set versions. The request is a workflow envelope only; it is not a formula result.

A completed service case must reference the consultation case that produced it. A consultation may have no service case (cancelled/deferred), or one or more service-case records only if the product explicitly supports multiple service executions. That cardinality must be selected before migration; do not infer it from current data.

The proposed ownership graph is:

```text
Tenant
  └── Consultation case (durable diagnosis + consent)
        ├── Formula request (immutable request-time snapshot)
        │     ├── Pending lock (per tenant + requesting stylist)
        │     └── Outcome (append-only applied / not-applied event)
        └── Service case (actual work + observed result)
```

All child relationships must include `tenant_id` in their foreign keys. RLS and verified tenant context remain mandatory; opaque IDs are not authorization.

## 3. Lifecycle and state invariants

1. A consultation is persisted before a formula request can be created.
2. Refresh/re-login restores the consultation from the authenticated server API; browser storage is not the authoritative store for client records.
3. Formula request creation requires an active consultation owned by the same tenant and an authorized active staff member.
4. The formula request snapshots the consultation diagnosis at request time. Later consultation edits do not mutate an existing request.
5. One pending formula request per `(tenant_id, requested_by_user_subject)` remains enforced by the database unique key.
6. An outcome is append-only. Corrections require explicit superseding events; original outcomes are never overwritten.
7. A service outcome must reference its consultation and must preserve the exact diagnosis/request version used for that service.
8. Formula generation, formula recommendation, AI prediction, technical-rule mutation, and chemical execution remain disabled until separate evidence and professional approval.

## 4. Retention and deletion contract

Deletion must be defined at the **consultation/client-record scope**, not inferred from an individual service-case deletion.

The API contract should distinguish:
- deleting one service-case artifact while retaining the consultation and other history, if policy permits; and
- deleting/revoking the entire consultation record and all data derived from it.

For full consultation deletion, one database transaction must:
- revoke the applicable salon-record consent;
- remove pending formula-request locks for the consultation;
- delete formula requests and their outcomes for the consultation;
- delete linked service cases and their consent/operational records;
- retract only learning contributions exclusively derived from deleted source records, while preserving contributions supported by other valid receipts;
- remove or irreversibly de-link audit payloads that contain consultation/client references, while retaining only the minimum legally/policy-required non-identifying tombstone;
- write a minimal idempotent retention tombstone that contains no raw client reference, diagnosis, request payload, or service data.

The deletion function must be a narrowly scoped `SECURITY DEFINER` operation with fixed `search_path`, verified tenant/user context, explicit membership/role checks, advisory locking, idempotency, and least-privilege grants. The API runtime must not receive direct table DELETE privileges.

A service-case-only deletion must not delete formula requests by `client_ref`; that would erase unrelated consultations for the same client.

## 5. Migration and rollout sequence

1. **Contract and data inventory:** confirm whether formula requests or outcomes exist in any environment; inventory existing service-case and consent relationships. Never assume the default-off flag means tables are empty.
2. **Consultation persistence API:** define create/read/update-state endpoints with strict input projection, tenant isolation, consent checks, and idempotency.
3. **Database foundation:** add consultation cases and tenant-scoped relationships. Define migration behavior for any pre-existing formula requests explicitly; fail safely rather than guessing a parent consultation.
4. **Formula-request API:** require consultation-case ID, verify active ownership/consent, and snapshot diagnosis from the server-side consultation record rather than trusting a client-supplied snapshot.
5. **Service outcome API:** link each service case to its consultation and, when applicable, the exact formula-request ID.
6. **Retention transaction:** implement and test full consultation deletion and the distinct service-case-only deletion behavior.
7. **Frontend vertical slice:** persist consultation, restore after refresh, create/recover pending request, record outcome, and show lock/retry/error/not-applied states.
8. **Independent QC:** exercise cross-tenant access, role denial, duplicate/concurrent requests, stale versions, refresh/re-auth, deletion races, replay/conflict, and learning-receipt preservation.
9. **Enablement review:** keep all formula-request gates off until the above acceptance evidence and professional approval are recorded.

No production migration, production database write, feature-gate change, or deployment is included in this contract.

## 6. Required API behavior

The frontend should eventually use explicit typed operations equivalent to:

- create consultation case;
- read consultation case;
- update consultation draft with optimistic version check;
- create formula request for consultation case;
- get the current stylist's pending request;
- record an applied or explicit not-applied outcome;
- create service case linked to consultation and request;
- delete one service case;
- revoke/delete the full consultation record.

Every mutating operation requires an idempotency key. Conflict responses must distinguish stale version, existing pending request, idempotency-key reuse with changed payload, and deleted/retired consultation. All responses containing client data must be `Cache-Control: no-store`.

## 7. Acceptance criteria

- [ ] A consultation can be created and restored after browser refresh and re-authentication.
- [ ] A different tenant cannot read, mutate, request from, or delete the consultation.
- [ ] A viewer cannot create or mutate a consultation or formula request.
- [ ] A request cannot be created without an active consultation and valid consent.
- [ ] The server derives the diagnosis snapshot and market/catalog context from authoritative persisted state.
- [ ] A request replay with the same key/payload is idempotent; changed payload conflicts.
- [ ] Concurrent request attempts for one stylist produce exactly one pending request.
- [ ] Different stylists in the same tenant do not block each other.
- [ ] Outcome replay is idempotent; conflicting outcome payloads do not overwrite the original.
- [ ] Service outcomes link to the exact consultation and request versions they used.
- [ ] Service-case-only deletion preserves unrelated consultations and requests.
- [ ] Full consultation deletion removes every linked operational record and lock atomically.
- [ ] Shared learning contributions are retained only when another valid source receipt still supports them.
- [ ] No raw client data is retained in deletion tombstones.
- [ ] Formula generation and chemical execution remain disabled.

## 8. Explicit non-goals

This work does not approve Elgon technical rules, map diagnosis to correctors, calculate shades/ratios/developer/timing, generate a formula, recommend chemical execution, train or mutate a global technical model, or enable cross-salon learning from identifiable client records.
