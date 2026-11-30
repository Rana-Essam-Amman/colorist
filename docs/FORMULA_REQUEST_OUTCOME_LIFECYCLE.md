# Formula request and mandatory outcome lifecycle

**Status:** Backend foundation implemented behind a default-off gate. Not a formula generator and not production-approved.  
**Scope:** Elgon Moda&Styling 125 ml, Jordan/Italy request metadata only.  
**Database migration:** 0013.

## Product invariant

A stylist cannot start a second formula request in the same salon while their prior request remains pending. The lock is scoped to the verified \`(tenant_id, user_subject)\` pair, so one stylist does not block another stylist in the same salon.

The PostgreSQL unique key is authoritative. UI state is not an authorization boundary.

## State model

\`\`\`text
No pending request
  -> request accepted
  -> pending outcome lock held
       -> applied + complete actual work + observed result
       -> not_applied + explicit reason (terminal exception)
  -> lock released
  -> next request may be accepted
\`\`\`

A request envelope is not a generated formula. The current API stores diagnosis and version metadata only. Formula generation and chemical execution remain disabled.

## Persisted records

### Formula request (immutable)

- Tenant and verified requesting staff subject.
- Pseudonymous client reference.
- Diagnosis ID, schema version, and minimized structured diagnosis snapshot.
- Service key and market.
- Server-stamped product line, catalog version, and rule-set version.
- Hashed idempotency key and canonical request fingerprint.
- Server timestamp.

No client identity, contact data, photographs, raw notes, or formula output is accepted.

### Pending lock

A separate row with a primary key on \`(tenant_id, requested_by_user_subject)\` and a unique request reference. The API runtime may insert/read its own lock but cannot update or delete it.

### Outcome (immutable)

For \`applied\`:
- Actual product codes, measured quantities, purpose, oxidant/developer label, hair zone, application order, and processing minutes.
- Observed shade reference/level, coverage, evenness, hair condition, and target attainment for every worked zone.
- Overall professional assessment and client satisfaction.

For \`not_applied\`:
- One fixed reason code such as client cancellation, professional decline, product unavailable, service deferred, formula not issued, or administrative closure.
- No fake actual-work or result payload.

Outcome rows are append-only. Corrections must be designed as explicit superseding events; they must not overwrite the original record.

## Transaction and security guarantees

- Request creation takes idempotency and per-stylist transaction advisory locks, checks for a prior replay and existing pending request, then inserts the request and lock in one transaction.
- A database unique key prevents two active locks for one stylist even if a future caller bypasses the normal API sequence.
- Outcome recording calls a narrowly scoped SECURITY DEFINER function. The API runtime has EXECUTE only and no direct outcome-table or lock-delete privileges.
- The function validates verified transaction-local tenant/subject context, active membership, requester identity (or owner/admin administrative closure), idempotency, and the active lock.
- The function atomically inserts the outcome, appends an audit event, and removes exactly one lock. Any failure rolls the transaction back.
- Same idempotency key and same payload replay safely. Reuse with a changed payload conflicts.
- RLS is enabled and forced for request, lock, and outcome tables. The API runtime receives no UPDATE/DELETE capability on request/lock rows.

## Release blockers

1. Integrate the API with the real consultation and staff workflow; restore pending state after refresh.
2. Connect completed formula-request outcomes to the private service-case and retention/deletion lifecycle so a client/salon retention deletion cannot leave orphaned request or outcome data.
3. Review correction/amendment handling for immutable outcomes.
4. Independently validate the diagnosis projection and product/market version stamping.
5. Add the user-facing lock, retry, error, and explicit not-applied workflows.
6. Keep the formula-request server gate off until the above controls are accepted. The deployment workflow does not set the gate or version variables.
7. Formula generation, formula execution, AI prediction, and learning-based technical-rule mutation remain disabled until separate evidence and professional approval.

## Verification required

- Migration application against disposable PostgreSQL.
- RLS and least-privilege checks, including viewer denial and cross-tenant isolation.
- Same-stylist duplicate and concurrent request tests.
- Different-stylist independence test.
- Applied outcome completeness and zone matching.
- Not-applied exception and administrative closure.
- Idempotent replay and changed-payload conflict for both request and outcome.
- API runtime integration against disposable PostgreSQL.
- Full repository CI and post-merge CI.
