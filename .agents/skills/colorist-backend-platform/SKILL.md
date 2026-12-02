---
name: colorist-backend-platform
description: Design, implement, secure, verify, and operate Colorist's backend platform across PostgreSQL, tenant isolation, authenticated APIs, private files, background jobs, immutable approved formula versions, backups, restore, migrations, and operational controls. Use before changing any backend, database, storage, job, backup, or formula-persistence boundary.
---

# Colorist Backend Platform

## Mission

Define and preserve a verifiable backend platform for Colorist that protects every salon's operational data, manufacturer-backed technical evidence, approved formula records, and service history across database, API, files, background work, backups, and recovery.

This skill governs backend architecture and implementation. It does not itself authorize a provider migration, live database operation, production deployment, real customer data, formula generation, formula approval, chemical execution, or feature-gate activation.

## Non-negotiable engineering integrity gate

These rules override schedule pressure, convenience, prior agent output, provider preference, and implementation fashion.

### Evidence-or-UNKNOWN

Every settled technical or security decision requires both:

1. A traceable authority: exact current repository evidence or a current official primary source for the exact product/version.
2. Reproducible verification: a test, experiment, inspection query, or explicit platform guarantee that supports the exact claim.

If either is absent, contradictory, stale, inaccessible, or not reproducible:

- Mark the decision UNKNOWN.
- Mark the affected workstream BLOCKED.
- State the missing evidence, risk, owner/action, and exact unblock condition.
- Stop the affected operation. Do not infer, guess, substitute a weaker control, or claim a pass.

A documentation statement does not prove that the repository implements it. A green test proves only the behavior it actually exercises. A source merge does not prove a live migration, deployment, provider setting, backup, restore, or feature activation.

Every reported check must record command/workflow, target SHA, environment, actual result, and relevant output/artifact. Never invent test evidence.

### Fail closed

Missing identity, membership, tenant context, policy, storage authorization, job ownership, formula evidence, backup verification, or required provider capability means BLOCKED. Do not continue with a default tenant, permissive policy, public file, local persistence, cached approval, or client-supplied authority.

### No absolute security claims

Do not claim that cross-tenant exposure is mathematically impossible or that any system is 100% secure. State the tested security boundary and residual privileged/operator risks. The required product invariant is zero unauthorized cross-salon access; the engineering report must bound that claim to exact controls, roles, paths, and tests.

## Authority and repository inspection

Before changing any backend boundary:

1. Read AGENTS.md and establish the exact current main SHA.
2. Read COLORIST-SYSTEM.md if present. If absent, record UNKNOWN; never invent its contents.
3. Read the current architecture and backend authorities:
   - docs/PRODUCT_VISION.md
   - docs/PWA_PRODUCT_ARCHITECTURE.md
   - docs/BACKEND_SECURITY_MODEL.md
   - docs/BACKEND_API_CONTRACT.md
   - docs/TENANT_WORKSPACE_AND_HISTORY.md
   - docs/NEON_FUNCTION_DEPLOYMENT.md
   - current migrations, database tests, API source, CI workflows, package manifests, lockfiles, and deployment workflows.
4. Distinguish source implementation, migration checked into Git, migration applied to a live database, API source merged, API deployed, provider configuration, feature-gate state, and production behavior.
5. Check current official provider documentation and changelogs before using product-specific behavior. Record access date, product/version, URL, and the exact behavior established.
6. Read installed specialist skills as process guidance. They are not proof of repository behavior.
7. Inspect the complete dependency and trust boundary for each change. Do not review a table without its grants, RLS, callers, functions, views, storage objects, jobs, tests, and operational lifecycle.

## Verified repository baseline at skill creation

Repository: Rana-Essam-Amman/colorist

Main SHA inspected: 277e7cb52b4ea136093dfc6c266a4c2fe8e790ce

The following are source facts at that SHA, not assertions about current live provider state:

- The browser application is React + TypeScript + Vite and the approved first client is a PWA.
- The backend is a separate Hono API deployed as a Neon Function using Node.js 24 and PostgreSQL.
- The source uses Neon Managed Better Auth identity, EdDSA JWT verification against JWKS, and a server-side membership resolver.
- PostgreSQL source migrations 0001 through 0017 are present.
- Tenant-owned operational records are in the app schema. Learning contributions are separated into the learning schema. Audit and migration records use the audit schema.
- The database design uses PostgreSQL RLS and FORCE ROW LEVEL SECURITY on tenant tables, a non-owner API capability role with NOLOGIN, NOINHERIT, NOBYPASSRLS, and transaction-local app.user_subject and app.tenant_id context.
- The privileged owner role is separate from the API runtime and has BYPASSRLS. It must remain operator-only.
- API source uses a bounded pg Pool and transaction-local context for tenant-scoped operations.
- CI contains disposable PostgreSQL 17 migration and RLS/runtime integration tests, including cross-tenant negative checks and transaction-context reset checks.
- Formula request records and consultation snapshots have immutable/append-only intent in the current schema. Migration 0013 stores a formula request envelope and an append-only actual-work/outcome record; it explicitly does not generate or approve a formula.
- Migrations 0016 and 0017 add a consultation aggregate and idempotency hashes. They do not establish an approved immutable formula-version registry.
- Formula generation and chemical execution remain disabled by the repository's stated release boundary.
- No current source evidence was found for a production file-object storage provider, tenant-scoped file authorization implementation, a durable background-job platform, or an end-to-end backup/restore runbook with a successful restore drill.
- The deployment documentation contains a historical live-state snapshot dated 2026-11-30. It predates current migrations and is not current live-state proof. Recheck the live migration ledger, deployment, provider configuration, and feature gates before operational use.
- No current live backup schedule, retention, recovery point, restore result, or object-storage backup coverage was established by the inspected repository evidence.

Reconfirm all of these against the exact current SHA before future implementation. The baseline above must not be copied forward as if it were a current live-state check.

## Backend platform decision policy

### Preserve the existing backend until a justified ADR changes it

The repository's current backend is Neon PostgreSQL + Neon Managed Auth + Hono on a Neon Function. The Supabase skills are used for Postgres/RLS security principles and for evaluating a possible Supabase implementation path; they do not authorize a migration.

Do not replace Neon with Supabase, introduce Supabase Auth, expose a Supabase Data API, or move API logic to Edge Functions merely because the requested skills include Supabase. A provider change requires:

- A documented unmet requirement in the current stack.
- Current official product evidence for both alternatives.
- A complete comparison of identity compatibility, database roles/RLS, storage, jobs, backups, regions, limits, pricing, operational burden, portability, and migration/rollback.
- A proof-of-concept and reproducible security/integration tests.
- A data migration, reconciliation, rollback, and recovery plan.
- Explicit Product Owner approval.

If any requirement or cost/availability fact is unknown, the provider decision remains UNKNOWN/BLOCKED. Prefer existing infrastructure and free/open-source options unless the Product Owner explicitly approves additional cost.

### Layer ownership

Each layer has one responsibility and a documented contract:

- Client/PWA: renders UI and submits intent. It is untrusted and never owns authorization, tenant selection authority, formula approval, or secrets.
- API/application layer: authenticates, validates, resolves active membership, authorizes operations, orchestrates use cases, establishes transaction boundaries, and returns minimized responses.
- Database: enforces relational integrity, tenant isolation, immutable-record constraints, durable state, and least-privilege access.
- Object storage: stores bytes under private, tenant-scoped access controls. Database metadata and object permissions must agree.
- Background worker: executes only explicitly claimed, authorized, idempotent jobs and revalidates current authorization/evidence before effects.
- External identity/provider services: provide only their contracted capability; their claims and callbacks are verified before changing application state.
- Backup/recovery plane: preserves and restores database and object data under separate, documented controls.
- Release/operations: applies reviewed migrations, deploys pinned artifacts, manages secrets, observes health, and executes approved recovery.

No client-to-database bypass, hidden cross-layer authority, shared global service credential in a public client, or undocumented alternate data path is allowed.

## 1. Database architecture and migration discipline

### Schema and ownership

- Model salon-owned data with an explicit tenant ownership path. Prefer tenant_id on tenant-owned root and high-value child rows when it makes policy and joins clearer.
- Enforce same-tenant relationships with composite tenant-aware foreign keys, not only application checks.
- Use primary keys, unique constraints, CHECK constraints, NOT NULL, and foreign keys for invariants that PostgreSQL can enforce.
- Index tenant-scoped access paths and foreign-key columns based on actual query plans and workload evidence. Do not add indexes by guess.
- Keep operational salon data, globally governed learning data, audit data, identity-provider data, and immutable manufacturer evidence in explicitly separated data domains.
- Do not use a client-supplied tenant_id as proof of membership or authorization.
- Do not store secrets, raw credentials, or unnecessary personal data in application tables.

### Tenant RLS is mandatory defense in depth

For every tenant-owned table, view, partition, function, and exposed API surface:

1. Enable RLS.
2. Use FORCE ROW LEVEL SECURITY where supported and appropriate.
3. Define command-specific policies for SELECT, INSERT, UPDATE, and DELETE only where each operation is intentionally allowed.
4. Scope policies to the intended database role with explicit TO clauses.
5. Bind row visibility and writes to the verified transaction tenant and subject, plus active membership and tenant status where required.
6. Use WITH CHECK for INSERT/UPDATE so a row cannot be reassigned to another tenant or actor.
7. Keep the default-deny behavior when no matching policy exists.
8. Add independent grants. RLS does not grant table access and grants do not replace RLS.
9. Review views for security-invoker behavior and functions/triggers for privilege escalation.
10. Recheck all policies and grants after every migration.

Never use a policy that is effectively true for authenticated users. Authentication alone is not tenant authorization. Never assume a view, function, trigger, partition, or storage object automatically inherits the intended security boundary.

PostgreSQL RLS does not apply to every operation or every role: superusers and BYPASSRLS roles bypass it; table owners normally bypass it unless FORCE is enabled; whole-table operations such as TRUNCATE are outside row-policy filtering; referential-integrity checks can reveal existence through side channels. Therefore:

- API runtime roles must not own tenant tables, be superusers, or have BYPASSRLS.
- Do not grant TRUNCATE, REFERENCES, DDL, role administration, or broad schema privileges to runtime roles.
- Keep owner/migration credentials outside runtime and client environments.
- Review foreign-key and uniqueness behavior for cross-tenant existence leaks.
- Treat backup/export operators and privileged maintenance roles as separate high-trust actors with audited access.

### Identity and tenant context

- Verify token signature, issuer, expiry, not-before when present, and required claims against the actual identity-provider contract.
- Never trust user metadata, request JSON, query parameters, caller headers, or client state for user identity, tenant membership, role, consent, or formula approval.
- Resolve active membership on the server for every selected tenant operation.
- Establish tenant and subject context on the same database connection and inside the same transaction as the protected query.
- Use transaction-local settings only; never use session-level tenant context with pooled connections.
- Roll back on errors and release the connection in a finally path.
- Revalidate membership for sensitive writes and asynchronous execution. Revoked membership and suspended tenants must fail closed.
- Do not assume a user belongs to only one salon. A user may belong to multiple tenants; switching tenant must not reuse prior tenant state.

### Role and privilege model

- Separate migration/owner, membership-resolution, API runtime, narrowly scoped privileged-function owner, worker, read-only reporting, and backup/operator capabilities.
- API runtime must be non-owner, non-superuser, and NOBYPASSRLS, with only explicit table/function grants required by the API.
- Never use the database owner URL or service-role key as the normal API connection.
- Avoid granting UPDATE/DELETE where append-only semantics are required.
- SECURITY DEFINER is exceptional. Require a written threat justification, fixed safe search_path, fully qualified object references, explicit caller identity/tenant checks, narrowly scoped owner role, revoked PUBLIC execute, exact EXECUTE grants, and adversarial tests.
- Never add SECURITY DEFINER to make a permission error disappear.
- Review default privileges for PUBLIC and future objects, not just current grants.

### Migration lifecycle

- Every schema change is a new ordered migration with immutable history; never rewrite an applied migration.
- Use expand → compatible deploy → bounded backfill → verify → switch → contract.
- Test from an empty disposable database and from the supported previous schema state.
- Apply the full ordered migration chain in CI against the pinned PostgreSQL major/minor target.
- Test constraints, grants, RLS flags/policies, functions, triggers, indexes, lock behavior, concurrency, and rollback/recovery.
- Measure lock duration and migration runtime on representative data before production.
- Use explicit transactions where appropriate; do not assume every DDL operation is transactional or non-blocking.
- Use safe index creation strategies for production and verify exact PostgreSQL/provider support before choosing them.
- Record migration checksum and applied state. Never infer live migration state from Git.
- A failed or partially applied migration blocks deployment until reconciled with direct evidence.

## 2. API architecture

### Contract and trust boundary

- The API is the only supported client boundary for private salon operations unless an explicitly reviewed platform feature has an equivalent independently tested authorization model.
- Version public API contracts. Add compatible optional fields/endpoints within a version; breaking changes require a new version or a documented negotiation/deprecation plan.
- Validate path, query, headers, body, content type, size, and response shape at runtime.
- Use parameterized SQL and explicit projections. Avoid SELECT * in security-sensitive APIs.
- Authenticate before tenant-scoped access; authorize each object against tenant, subject, membership status, role, and resource state.
- A resource UUID is not authorization. Prevent BOLA/IDOR by testing object access across tenants and users.
- Return non-enumerating responses where revealing object existence would leak another tenant's data.
- Use HTTPS, exact CORS origins, safe headers, bounded request sizes, and explicit timeouts.
- CORS is not authentication. A hidden endpoint is not authorization.
- Private responses must be non-cacheable unless a separate cache design proves tenant-safe keying, authorization revalidation, invalidation, and no shared-cache leakage.
- Do not log access tokens, cookies, connection strings, secret values, raw request bodies, consultation notes, photos, or identifying customer data.

### Idempotency and transaction safety

- Every externally retried state-changing operation must define an idempotency contract.
- Persist only a one-way digest of idempotency keys where practical; bind the key to a canonical request fingerprint and tenant scope.
- Same key + same request returns the prior outcome; same key + changed request returns a conflict. Test concurrent duplicate requests.
- Keep business writes, audit events, and state transitions atomic when they form one logical operation.
- Do not hold database transactions open while waiting for external network calls.
- Use bounded timeouts, explicit retry classification, and safe retry limits. Never retry a non-idempotent side effect blindly.
- Do not convert an authorization or validation failure into a successful fallback.

### Errors and readiness

- Distinguish liveness from readiness.
- Readiness must verify the minimum dependencies needed to serve safely, without exposing internal connection details.
- Return generic public errors and keep detailed diagnostics in redacted server telemetry.
- Define rate limits and abuse protection from verified identity and a shared enforcement store where cross-instance guarantees are required. Do not trust caller-supplied identity/IP headers or module-local counters for global quotas.
- Define pagination, maximum page size, stable ordering, and cursor binding to tenant and filter context.

## 3. Private file and object storage

### Current repository status

At the inspected main SHA, no production object-storage provider, tenant-scoped object policy set, or verified file-upload lifecycle was established. Treat file storage provider, identity integration, retention, malware scanning, encryption/key ownership, and object backup behavior as UNKNOWN until proved.

Do not invent a storage provider or enable uploads as part of this skill.

### Required storage invariants before implementation

- Private salon/customer files must never be placed in public buckets or publicly readable URLs.
- Every object must have a server-validated tenant ownership record and a deterministic, non-user-controlled object namespace.
- Object authorization must check verified membership and tenant status; a guessed object key or URL must not grant access.
- Database metadata must include tenant ownership, opaque object ID, provider/bucket reference, media type, byte size, checksum, upload state, creator, timestamps, retention class, and deletion state as justified by the approved data model.
- Use allowlisted media types, file size limits, extension/content sniffing, decompression limits, and malware scanning appropriate to the file risk. Client MIME claims are untrusted.
- Uploads must use short-lived scoped upload authorization or a server proxy. Downloads must use authenticated streaming or short-lived signed URLs whose expiry and bearer semantics are documented.
- Signed URLs are bearer capabilities. Do not log them, persist them in analytics, expose them in public caches, or assume they can be revoked before expiry.
- Do not put service-role keys, storage secrets, or privileged provider credentials in browser bundles.
- Define object overwrite policy explicitly. Prefer immutable object keys and new object versions for evidence-bearing files.
- Delete/revoke object access and metadata consistently. Define orphan cleanup, failed multipart upload cleanup, legal hold, retention, and audit behavior.
- RLS on database metadata does not automatically secure bytes in an unrelated object store. Test the object provider's authorization independently.
- Public buckets are prohibited for private salon data even if the URL is difficult to guess.

### Supabase Storage-specific guardrails

If and only if Supabase Storage is selected in a separately approved ADR:

- Recheck current official Supabase Storage documentation and changelog for the exact release.
- Private buckets are required for salon/customer files.
- Policies on storage.objects must independently enforce tenant membership and object namespace for each operation: upload, read, list, move, copy, update, delete, and signed URL creation.
- Upsert requires the provider's required INSERT, SELECT, and UPDATE permissions; avoid upsert entirely for immutable evidence objects unless its semantics are explicitly justified and tested.
- A public object URL bypasses the intended private-bucket read policy. Never use public buckets for private records.
- The Supabase service-role/secret key bypasses RLS. Keep it server-only, minimize its use, and never let it become a general application authorization shortcut.
- The current Colorist identity provider is Neon Managed Better Auth, not Supabase Auth. Do not assume a Neon JWT is accepted by Supabase Storage policies. Prove a supported JWT trust integration or keep storage behind a server authorization proxy; otherwise the integration is UNKNOWN/BLOCKED.
- Database backups do not include Storage object bytes. Back up and restore object data separately and verify referential consistency.

## 4. Background jobs and asynchronous work

### Current repository status

A durable queue/worker provider and an operational job-processing topology were not established by the inspected repository evidence. Provider, delivery semantics, retry guarantees, dead-letter behavior, and operational cost are UNKNOWN.

Do not implement fire-and-forget tasks or assume that a serverless request process remains alive after the response.

### Required job contract

Before any asynchronous operation is enabled, document:

- Job type and versioned payload schema.
- Tenant ID, initiating subject, resource IDs, purpose, and authorization snapshot required to locate work; do not treat stored identity as perpetual authorization.
- Idempotency key and unique deduplication boundary.
- State machine: queued, claimed, running, succeeded, retryable failure, terminal failure, cancelled, and dead-lettered as applicable.
- Atomic claim/lease semantics, lease expiry, visibility timeout, and safe recovery after worker crash.
- Bounded retries with exponential backoff and jitter; classify permanent versus transient failures.
- Dead-letter handling, operator replay, retention, and redacted diagnostics.
- Per-tenant fairness, quotas, concurrency limits, and isolation from noisy-neighbor starvation.
- Data minimization and payload encryption/retention.
- Cancellation and revocation behavior.
- Observability: queue age, attempts, duration, failures, dead letters, and tenant-scoped correlation IDs.

Workers must revalidate current tenant membership, resource ownership, policy versions, consent, evidence validity, and feature gates before performing a sensitive effect. A queued job is not an authorization grant. A retry must not duplicate an email, file, formula artifact, or database mutation.

Use a transactional outbox when a database state change must reliably produce a job/event. Commit the business record and outbox row atomically; dispatch idempotently; mark delivery only after provider acknowledgment. Test the crash windows before and after each external side effect.

Select a queue/workflow provider only after comparing durability, delivery semantics, retry/ordering guarantees, regional availability, limits, observability, recovery, security, and total cost. No provider choice is currently approved.

## 5. Immutable approved formula versions

### Current implementation boundary

The inspected source has immutable formula-request envelopes and append-only outcome records, but it does not establish a generated or professionally approved formula-version registry. Formula generation and chemical execution remain disabled. Do not describe a request, diagnosis snapshot, outcome, or draft as an approved formula.

The approved-formula lifecycle below is a required future architecture contract. It does not enable formula generation or chemical execution.

### Immutable artifact invariant

Once a formula version reaches approved status, its content and provenance are immutable for the lifetime of the retained record. An edit must never update the approved version. It must create a new version with a new immutable identifier and a link to the version it supersedes.

An approved version must bind, at minimum, to the exact:

- Tenant and salon scope.
- Formula family and monotonically ordered revision/version identity.
- Consultation/diagnosis snapshot and schema version.
- Brand, product line, catalog version, and manufacturer-rule-set version.
- Source evidence identifiers and content digests.
- Complete approved formula payload and units/precision.
- Reviewer identity, verified role/credential evidence, approval timestamp, and approval decision.
- Canonicalization algorithm/version and content digest.
- Application/use restrictions and any validity/expiry constraints required by the approved product and professional policy.

The exact payload schema, canonical JSON/serialization algorithm, digest algorithm, signature/key custody, and evidence retention policy are UNKNOWN until formally specified and tested. Do not invent them.

### Required state model

- Drafts may be edited only under explicit draft permissions and versioning rules.
- Submission for review freezes the exact candidate snapshot and digest.
- Approval is an append-only decision bound to that exact digest, tenant, reviewer, evidence versions, and time.
- Approved content rows cannot be UPDATEd or DELETEd by API, client, or worker runtime roles.
- A change creates a new draft/version with a new ID and an explicit supersedes/parent reference. Approval of the new version does not rewrite the prior version.
- Revocation, expiry, suspension, or supersession is recorded as a separate append-only lifecycle event. Historical approved bytes remain unchanged; current usability is derived from the latest valid lifecycle state and current safety gates.
- An approved version may not be silently re-approved after revocation or after source evidence/catalog/rule versions change. A new review and new version are required.
- Every retrieval must return the exact immutable version and its digest, not a mutable "latest formula" projection without version identity.

### Database and API enforcement

- Use tenant-aware composite keys/foreign keys for formula versions, approvals, and lifecycle events.
- Use unique constraints to prevent duplicate revision numbers and duplicate approval decisions for the same immutable digest where policy requires it.
- API runtime roles receive SELECT/INSERT only on immutable artifact and event tables. No UPDATE/DELETE/TRUNCATE.
- Use a separate narrowly scoped privileged function only when atomic lifecycle transitions require it; pin search_path, fully qualify references, revoke PUBLIC execution, grant only exact roles, and independently test its authorization.
- Defensive triggers may reject mutation, but triggers alone are not a security boundary against owners/superusers. Privileged break-glass changes must be separately governed and audited.
- Approval must fail if the candidate digest does not match the stored immutable snapshot or if any bound source evidence is missing, expired, untrusted, or outside the reviewer scope.
- API retries must be idempotent and must not create two approved versions or two approval events.
- Never allow a formula client request, tenant, reviewer, approval status, or manufacturer rule reference to be trusted solely from browser input.

### Required immutability tests

- Attempt UPDATE and DELETE using every normal application/runtime role; each must fail.
- Attempt cross-tenant SELECT, INSERT, revision linking, approval, revocation, and retrieval; each must fail.
- Attempt to change tenant_id, parent version, content, evidence IDs, digest, reviewer, or approval timestamp; each must fail.
- Verify that a new revision preserves the prior version byte-for-byte and points to it explicitly.
- Verify that an approval is bound to the exact digest and cannot be replayed against a changed candidate.
- Verify concurrent submissions and approvals are serialized and idempotent.
- Verify revocation/supersession appends an event without mutating historical content.
- Verify privileged owner access is isolated from runtime and produces the required audit trail.
- Verify backup/restore preserves all versions, events, digests, and references.

If any required test is absent or fails, immutable approved formula persistence is BLOCKED. Formula generation and chemical execution remain separately disabled even after the persistence design passes.

## 6. Backup, restore, and disaster recovery

### Current repository status

A current backup configuration, verified backup inventory, retention setting, recovery point, object-store backup coverage, or successful restore drill was not established by the inspected repository evidence. Live backup posture is UNKNOWN. Do not claim that Neon or any other provider is currently backing up Colorist adequately.

### Required backup scope

Treat these as separate recoverable assets:

1. PostgreSQL data and schema.
2. Object/file bytes and object metadata.
3. Identity-provider configuration and recovery dependencies.
4. API/function deployment artifacts and versioned configuration.
5. Secrets and signing/encryption key material under a separately controlled recovery process.
6. Migration history, policy versions, immutable formula artifacts, and audit events.

A database backup alone is not a complete application backup when file bytes or external configuration live elsewhere.

### Required backup policy

Before production data is accepted, the Product Owner and operator must approve:

- Recovery Point Objective (RPO) and Recovery Time Objective (RTO).
- Backup frequency and retention.
- Encryption in transit and at rest, key custody, and access controls.
- Geographic/region constraints and data residency.
- Off-site or provider-independent export strategy where justified.
- Retention/deletion/legal-hold interactions.
- Backup monitoring, alerting, failure escalation, and evidence retention.
- Cost and provider plan limitations.

Never invent RPO/RTO, retention periods, backup frequency, or plan entitlements.

### Restore is the proof

A backup is not considered verified until a restore drill succeeds in an isolated non-production target. The drill must:

- Identify the exact backup/recovery point and source environment.
- Restore PostgreSQL and required object bytes/configuration separately.
- Verify schema/migration ledger, row counts or independent reconciliation, tenant relationships, RLS/grants, immutable formula digests, audit continuity, and object references/checksums.
- Verify tenant A cannot access tenant B after restore.
- Verify API/worker compatibility with the restored schema and data.
- Record downtime, achieved RPO/RTO, missing data, recovery steps, and the exact commands/results.
- Avoid sending restored personal data to an unapproved environment; use synthetic data where possible or a separately approved protected recovery environment.
- Preserve the original source until the restored target is validated and the cutover is explicitly approved.

For Supabase specifically, current official documentation states that database backups do not include Storage API object bytes. Daily backup availability and retention depend on plan; PITR is a separate capability with plan/cost implications. Re-check the current docs and project plan rather than copying these details into a live operational claim.

For Neon, verify the current project/branch backup and restore capabilities against current official Neon documentation and the actual account configuration. The repository's historical deployment note is not proof of today's backup state.

A failed, partial, or untested restore means disaster recovery is BLOCKED. Do not put real customer/salon data into production until this gate passes.

## 7. Tenant isolation verification matrix

A tenant-isolation pass must cover every data plane, not only one SQL SELECT test.

| Surface | Required negative test |
|---|---|
| Database tables | Tenant A cannot SELECT, INSERT into, UPDATE, DELETE, or infer Tenant B rows |
| Relationships | Tenant A cannot reference Tenant B parent/child rows through foreign keys |
| Views/functions | Views, RPCs, SECURITY DEFINER functions, triggers, and partitions cannot bypass tenant scope |
| API objects | Tenant A cannot fetch Tenant B resource IDs, including nested routes and pagination cursors |
| Membership | No membership, revoked membership, suspended tenant, wrong role, or forged subject is denied |
| Connection pool | Transaction-local tenant/subject/role context does not survive commit, rollback, error, or connection reuse |
| Files | Tenant A cannot list, upload, read, move, copy, overwrite, delete, or mint a signed URL for Tenant B objects |
| Jobs | A job claimed by a worker cannot execute for another tenant or after authorization/evidence revocation |
| Cache/CDN | Tenant A cannot receive Tenant B data through shared caches, stale responses, search indexes, or signed URLs |
| Backups/exports | Restore/export operator paths are separately privileged, audited, and never exposed through salon runtime roles |
| Formula versions | Tenant A cannot read, revise, approve, supersede, revoke, or infer Tenant B formula artifacts |
| Audit/telemetry | Logs and traces do not expose another tenant's private payload or credentials |

Tests must include same human identity belonging to two salons, not only two distinct users. Test spoofed tenant IDs in path/body/header, missing context, empty/invalid context, revoked membership during an operation, tenant suspension, pooled connection reuse, concurrent writes, retries, and object-key guessing.

A single successful query with tenant filtering is not proof of isolation. A green API test is not proof of storage, job, backup, or privileged-operator isolation.

## 8. Required CI and verification gates

For each backend change, create a requirement-to-evidence matrix:

requirement → observable invariant → test/command → target SHA/environment → actual result → verdict

Minimum checks as applicable:

- Apply every migration from an empty disposable PostgreSQL instance at the pinned major version.
- Upgrade from the previous supported schema and verify compatibility.
- Assert every tenant-owned relation has the expected RLS enabled/forced state and policy set.
- Assert runtime role attributes and grants, including negative assertions for UPDATE/DELETE/TRUNCATE/DDL/BYPASSRLS.
- Run cross-tenant SQL integration tests with at least two salons and adversarial forged-context cases.
- Run valid/invalid/revoked-token API integration tests and BOLA/IDOR object tests.
- Run concurrency and idempotency tests for writes, jobs, and lifecycle transitions.
- Run file authorization tests against the actual storage provider or a faithful provider integration environment; mocks alone are insufficient for a security pass.
- Run backup/restore drills in isolated environments.
- Run static analysis, dependency review, API contract checks, typecheck, unit/integration tests, and production build as applicable.
- Verify CI on the exact final PR head SHA. Do not reuse a green result from an earlier commit.
- After merge, verify the merge SHA and post-merge CI. Do not imply deployment or live migration.

If the CI environment cannot execute a required provider/device/restore check, mark that check NOT VERIFIED and the related decision BLOCKED. Do not downgrade it to a unit test or documentation review.

## 9. Operations, privacy, and incident controls

- Keep production secrets in the approved secret manager/provider environment. Never commit or print secret values.
- Separate development, test, staging, and production credentials and data.
- Do not use real salon/customer records in CI, demos, screenshots, issue trackers, or agent prompts.
- Minimize telemetry. Record stable opaque correlation IDs and operational metadata, not private payloads.
- Define security event categories for authentication failures, authorization denials, tenant mismatch, privileged access, immutable-record mutation attempts, file access denial, job replay, backup failure, and restore.
- Alert on repeated cross-tenant denials, unexpected privileged-role use, policy/grant drift, migration mismatch, backup failure, and abnormal job retry/dead-letter rates.
- Define incident containment, credential rotation, session revocation, evidence preservation, tenant notification assessment, and recovery ownership before production.
- Data retention, deletion, consent, jurisdiction, and learning participation are explicit policy decisions. Do not invent legal requirements or retention periods.
- Never allow learning aggregation to become a route for reconstructing salon, client, staff, or formula-level records.

## Workflow for this skill

1. Establish exact current main SHA and repository instructions.
2. Read the approved platform architecture and backend authority documents.
3. Map all backend data flows: browser → API → database/object store/job provider → external provider → backup/restore.
4. Inventory all tenant-owned data, roles, grants, RLS policies, views, functions, triggers, indexes, jobs, files, caches, and backup surfaces.
5. Separate confirmed current behavior from proposed design and live-state UNKNOWNs.
6. Search find-skills ecosystem for relevant specialist skills. Inspect leaderboard/search results, install count, source reputation, stars, security signals, and exact skill source before recommending or installing.
7. Read the required installed skills and current official docs/changelogs. Skills are guidance, not evidence.
8. Define the threat model and tenant-isolation matrix before schema or API changes.
9. Specify the database/API/storage/job/backup contracts and failure behavior.
10. For approved formulas, specify immutable artifact identity, provenance, digest, reviewer binding, version lineage, and append-only lifecycle events before implementation.
11. Implement only the explicitly authorized vertical slice. Never migrate providers or touch live production without separate approval.
12. Run the exact required tests against the exact target revision and environment.
13. Independently inspect the final diff, migrations, grants, RLS, API callers, provider configuration, and CI evidence.
14. Report passes, partials, failures, UNKNOWNs, BLOCKED items, and actions deliberately not performed.
15. Do not create or start the next skill until the Product Owner explicitly requests it.

## Acceptance checklist

- [ ] Exact current main SHA and repository instructions recorded.
- [ ] Existing backend provider and identity boundary confirmed from current source.
- [ ] No provider migration assumed from the presence of Supabase skills.
- [ ] Database schema, migrations, roles, grants, RLS, functions, views, and transaction context reviewed together.
- [ ] Every tenant-owned data path has database-enforced tenant isolation and adversarial negative tests.
- [ ] API authentication, object authorization, runtime validation, idempotency, caching, and error behavior are tested.
- [ ] Private file provider and auth integration are approved and independently tested, or explicitly UNKNOWN/BLOCKED.
- [ ] Background job provider and delivery/retry/idempotency contract are approved and tested, or explicitly UNKNOWN/BLOCKED.
- [ ] Approved formula versions are immutable, digest-bound, tenant-scoped, append-only, and revisioned; no existing implementation is claimed without proof.
- [ ] Database and object backups are separately covered and a restore drill has passed, or production data remains BLOCKED.
- [ ] RPO/RTO, retention, cost, data residency, and recovery ownership are explicit decisions, not guesses.
- [ ] CI is green on the exact final PR head SHA.
- [ ] No real customer data, live migration, production deployment, provider change, or feature-gate activation occurred without separate approval.
- [ ] All unsupported claims are marked UNKNOWN; all missing/failed required checks are BLOCKED.
- [ ] No seventh skill has been created.

## Skills and discovery protocol used

### Installed skills read and applied

- supabase — current Supabase product guidance for Auth, RLS, Storage, Edge Functions, secrets, migrations, and security pitfalls. Applied as provider-specific guardrails only; did not infer that Colorist uses Supabase.
- supabase-postgres-best-practices — PostgreSQL guidance for RLS, role privileges, connection pooling, constraints, foreign-key indexes, and performance verification.
- create-a-backend — choose backend components from workload and operational requirements; preserve an existing framework/provider when adequate; distinguish request/response APIs, durable jobs, storage, and databases.
- code-verification — independent, evidence-led verification; exact target SHA, tests, negative cases, failure classification, and honest verdict.
- sdlc-pm — repository-scoped authority, human approval boundaries, delivery state, and no bypass of required gates.
- research — prefer official primary sources and record uncertainty and decision impact.

### find-skills protocol

- Read the official find-skills instructions: https://github.com/vercel-labs/skills/blob/main/skills/find-skills/SKILL.md
- Followed its sequence: identify relevant domains, inspect the skills.sh leaderboard, search candidate skills, and evaluate install counts/source reputation/GitHub stars before recommending anything.
- Inspected skills.sh database topic and search results. The official Supabase skills are the strongest directly relevant sources already installed and were read in this session.
- Candidate third-party skills included darraghh1/my-claude-setup postgres-expert (23 installs; repository 44 stars), fluxonlab/skillry postgres-supabase-review (6 installs; repository 13 stars), and oakoss/agent-skills database-security (210 installs; repository 31 stars). These were not installed or treated as authority; the source/reputation evidence was weaker than the official installed skills.
- Attempted the official CLI query: npx skills find "postgres multi-tenant RLS storage backup immutable records". It timed out in this environment. No CLI search success or installation is claimed.
- Discovery is not verification. Re-check exact skill source, commit, permissions, scripts, license, and security posture before installing third-party skills.

## Primary research references

Re-check current versions before implementation; provider features, plans, limits, and CLI behavior change.

### Supabase

- Changelog and breaking changes: https://supabase.com/changelog
- Database overview: https://supabase.com/docs/guides/database/overview
- Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Securing the Data API: https://supabase.com/docs/guides/api/securing-your-api
- Storage access control: https://supabase.com/docs/guides/storage/security/access-control
- Storage buckets: https://supabase.com/docs/guides/storage/buckets/fundamentals
- Edge Functions: https://supabase.com/docs/guides/functions
- Edge Function background tasks: https://supabase.com/docs/guides/functions/background-tasks
- Edge Function secrets: https://supabase.com/docs/guides/functions/secrets
- Database backups and PITR: https://supabase.com/docs/guides/platform/backups
- CLI reference: https://supabase.com/docs/reference/cli/introduction

Changelog observations during authoring included the Supabase CLI v3 local-by-default/hosted-change confirmation change, Data API exposure default changes, and Storage security/migration changes. Recheck the current changelog and exact CLI version before running commands.

### PostgreSQL

- PostgreSQL 17 Row Security Policies: https://www.postgresql.org/docs/17/ddl-rowsecurity.html
- PostgreSQL 17 CREATE POLICY: https://www.postgresql.org/docs/17/sql-createpolicy.html
- PostgreSQL 17 CREATE FUNCTION / SECURITY DEFINER safety: https://www.postgresql.org/docs/17/sql-createfunction.html
- PostgreSQL 17 privileges: https://www.postgresql.org/docs/17/ddl-priv.html
- PostgreSQL 17 constraints: https://www.postgresql.org/docs/17/ddl-constraints.html

### Existing Colorist backend

- Repository authority: https://github.com/Rana-Essam-Amman/colorist
- Backend security model: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md
- Backend API contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- Neon Function deployment runbook: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/NEON_FUNCTION_DEPLOYMENT.md
- Current migration directory: https://github.com/Rana-Essam-Amman/colorist/tree/main/backend/db/migrations

## Required delivery report

When this skill is used, report:

1. Exact base SHA and changed files.
2. Confirmed repository architecture versus proposed/UNKNOWN components.
3. Tenant-isolation threat model and negative-test evidence.
4. Database/API/storage/job/backup decisions and their sources.
5. Immutable formula version lifecycle and evidence status.
6. Skills used and find-skills discovery outcome.
7. Commands/workflows and results on exact target SHA.
8. Live migrations, deployments, provider changes, real data, and gates deliberately not touched.
9. Residual risks, BLOCKED items, owners/actions, and exact unblocking criteria.

Do not create the next skill until the Product Owner explicitly authorizes it.
