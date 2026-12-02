---
name: colorist-identity-access
description: Design, implement, review, and verify Colorist identity, authentication, sessions, account recovery, tenant membership, role-based authorization, salon isolation, immutable approved-formula access, and append-only audit controls. Use before changing any sign-in, session, user, membership, role, permission, tenant context, RLS policy, audit, or protected formula boundary.
---

# Colorist Identity & Access

**Skill status:** REVIEW_REQUIRED

## 1. Mission and security objective

Establish a verifiable identity and access-control system for Colorist's multi-salon workspace.

The product security objective is:

> No principal may read, create, change, delete, export, infer, or otherwise affect salon data or protected records outside the exact authority granted to that principal for the active salon and operation.

Treat this as a testable zero-unauthorized-access requirement, not as a claim that any system is "100% secure." Every security claim must identify the tested boundary, actors, data classes, paths, database roles, bypass paths, and residual privileged/operator risks.

This skill covers:

- Account registration and verified sign-in.
- Session creation, refresh, expiry, logout, and revocation.
- Account recovery and password reset.
- User identity versus salon membership.
- Multi-salon membership and explicit active-salon selection.
- Role/permission decisions and object-level authorization.
- Database and API tenant isolation.
- Private data paths including files, exports, caches, jobs, analytics, and backups.
- Append-only audit records.
- Approved formula/version read and write restrictions.
- Negative testing, security review, incident response, and operational gates.

This skill does not itself authorize a provider migration, live database operation, production deployment, new identity provider, account provisioning, role assignment, tenant creation, formula approval, or feature activation.

## 2. Non-negotiable engineering integrity gate

### 2.1 Evidence-or-UNKNOWN

Every identity/access decision requires both:

1. **Authority:** exact current repository evidence or a current official primary source for the exact provider/product/version.
2. **Verification:** a reproducible test, database assertion, integration test, provider guarantee applicable to the configured product, or approved operational proof.

If either is absent, stale, contradictory, inaccessible, or not reproducible:

- Mark the decision **UNKNOWN**.
- Mark the affected capability **BLOCKED**.
- Record the missing evidence, risk, owner/action, and exact unblock condition.
- Stop the affected path. Do not invent a default, assume a provider feature, or claim a pass.

A skill document, comment, mock, UI label, PR merge, or green unit test does not prove production identity or authorization behavior.

### 2.2 Fail closed

Missing or invalid identity, session, membership, tenant status, permission, policy, transaction context, role mapping, or audit/formula control means deny access.

Never fall back to:

- A default salon or first membership.
- A client-supplied tenant ID as authority.
- A role or permission from browser state, user-editable metadata, query parameters, request JSON, or caller-controlled headers.
- An unscoped database query.
- A public file URL or broad service credential.
- Cached authorization after membership revocation.
- A permissive role when a new role is unknown.
- A successful UI check as a substitute for server/database authorization.

### 2.3 No absolute-security claims

Never state that the system is unhackable, leak-proof by mathematical certainty, or 100% secure. Report the specific defense layers and test coverage. Explicitly identify superuser, database-owner, migration, backup, support, and provider control-plane capabilities that remain outside ordinary tenant RLS.

## 3. Authority and repository inspection

Before changing any identity or access boundary:

1. Read `AGENTS.md` and establish the exact current `main` SHA.
2. Read the current system, architecture, backend security, API, tenant authorization, and frontend authentication documents when present.
3. Inspect the complete path, not only the UI or route:
   - Auth provider and pinned SDK/package versions.
   - Auth configuration and environment variables.
   - Login, registration, verification, recovery, logout, and session UI.
   - API token verification and middleware.
   - Membership resolver and tenant-selection contract.
   - Every affected route, service, SQL query, migration, view, function, trigger, and grant.
   - RLS policies and role attributes.
   - Tests, CI workflows, deployment configuration, and relevant provider settings.
4. Distinguish:
   - Source code merged to Git.
   - Migration file committed.
   - Migration applied to the live database.
   - Auth/provider setting configured.
   - API deployed.
   - Real account/session behavior tested.
   - Feature gate enabled.
5. Check the exact official provider docs and changelog for the version in the lockfile. Do not copy examples for a different framework or provider.
6. Read installed specialist skills as guidance, not proof.
7. Preserve the current identity provider and backend unless an approved ADR authorizes a change.

If a required source is missing, record **UNKNOWN**. Do not silently substitute an old architecture note or memory.

## 4. Verified repository baseline at skill creation

Repository: `Rana-Essam-Amman/colorist`

Main SHA inspected: `5168e410e9528d019729bd4d78f1abc0b39f1d0c`

This section records source facts observed at that SHA, not current live-provider or production claims.

### 4.1 Existing identity architecture

- Frontend: React + TypeScript + Vite PWA.
- Auth provider in source: Neon Managed Better Auth, accessed through the pinned `@neon/auth` client and `BetterAuthReactAdapter`.
- API: Hono on a Neon Function.
- API verifies EdDSA JWT signatures using the configured JWKS URL and exact issuer, and requires `sub` and `exp`. The current source contract does not require `aud`; do not add or remove audience checks without checking the actual token contract.
- Frontend obtains a JWT through the Neon Auth SDK bridge and sends it as a Bearer token to the API.
- Frontend API requests use `cache: no-store`, `credentials: omit`, and `redirect: error`.
- Auth SDK requests explicitly include credentials.
- The frontend does not persist the API token in local storage.
- The auth UI supports email/password sign-in, registration, six-digit email-verification OTP, and resend verification code.
- The frontend supports sign-out through the auth client.
- Registration is enabled for controlled testing; registration does not grant a salon membership.
- Tenant creation and initial owner membership are operator-controlled, not public signup operations.
- Production trusted origins are not established in the inspected source documentation. The production frontend origin was not selected there.

### 4.2 Existing membership and database boundary

- `app.tenant_memberships` stores a tenant ID, provider subject, role, and active/revoked status.
- The source role constraint currently allows exactly `owner`, `admin`, `colorist`, `assistant`, and `viewer`.
- The UI labels these as owner, manager, color specialist, assistant, and viewer respectively.
- A subject may have multiple tenant memberships; the frontend requires an explicit in-session tenant choice when more than one exists.
- The selected tenant ID is a selector only. The API resolves the membership from the verified subject.
- The database has separate NOLOGIN, NOINHERIT, NOBYPASSRLS capability roles for membership resolution and API runtime.
- The API runtime is not the database owner and is intended to remain NOBYPASSRLS.
- Tenant-owned tables use RLS and FORCE ROW LEVEL SECURITY.
- The API establishes `app.user_subject` and `app.tenant_id` transaction-locally on one pooled connection.
- The resolver checks active membership before selected-tenant access. Suspended tenants and revoked memberships are denied by existing SQL tests.
- Existing database tests assert that the API runtime lacks UPDATE/DELETE on selected immutable and audit tables and test cross-tenant denial, forged tenant context, forged actor, revoked membership, suspended tenant, and transaction-local context reset.
- Existing API integration tests exercise valid and missing tokens, membership lookup, selected-tenant access, and cross-tenant denial with disposable PostgreSQL and locally signed test JWTs.

### 4.3 Known gaps and limits in the inspected source

- Product role names do not exactly match the requested owner/manager/employee model. No automatic remapping is authorized by this skill.
- Existing UI role labels are presentation only; they do not prove a complete server-side capability matrix for every route and data class.
- The inspected auth screen does not expose a password-reset/recovery flow. The backend security architecture document states that sessions are revoked on password reset, but this is a repository design assertion, not proof of the current provider setting or a real reset transaction. Provider support, email delivery, token lifecycle, reset configuration, and recovery integration are **UNKNOWN** until verified against the exact Neon Managed Better Auth version and tested.
- A real-account sign-in and recovery test against the configured provider was not established by this source inspection.
- No proof was established that old access JWTs become unusable immediately after sign-out or membership revocation on every protected API path. Do not assume immediate revocation from client sign-out alone.
- No complete role-by-role authorization matrix was found for owner, admin, colorist, assistant, and viewer across all protected endpoints and data fields.
- No evidence in this source inspection proves that every future object-storage, export, search, cache, job, telemetry, backup, and support path has tenant isolation.
- Existing `audit.events` runtime access is append-only at the application-role privilege layer. This does not make the record tamper-proof against database owner/superuser or other privileged operators.
- Existing formula request and outcome records are not an approved immutable formula registry. Formula generation and chemical execution remain disabled.
- A source-level security scan was not completed for this skill baseline: Daybreak Security access returned `access=denied`; therefore security-scan status is **NOT RUN / BLOCKED**, not clean.

Reconfirm all baseline statements against the exact current SHA before implementation. These facts must not be copied forward as live-state proof.

## 5. Identity, authentication, and account lifecycle

### 5.1 Separate identity from salon authorization

Authentication answers **who is this principal?** Authorization answers **what may this principal do to this resource in this salon?**

- Provider subject is the canonical external identity key.
- Salon membership is a separate application-owned relationship.
- A valid provider account does not imply membership in any salon.
- A user may belong to multiple salons.
- Membership status and role are application-owned, server-resolved facts.
- Do not use display name, email address, profile metadata, or user-editable metadata as a stable principal ID.
- Do not auto-link identities using an unverified email.
- Do not allow registration to create a salon or grant an owner role unless a separately reviewed provisioning workflow is approved.

### 5.2 Sign-in and verification

For every sign-in path:

- Use the existing provider SDK and exact pinned version.
- Require the provider's documented credential verification and configured email verification policy.
- Validate the resulting token server-side: signature, allowed algorithm, exact issuer, expiry, not-before when required by the provider contract, key rotation/JWKS behavior, and required subject.
- Do not trust a decoded-but-unverified JWT.
- Do not invent an audience requirement; enforce it only when the exact provider token contract requires it.
- Apply provider-supported rate limiting and abuse protection to sign-in, OTP send/resend, and verification.
- Prevent account enumeration with equivalent outward responses where the provider supports it.
- Never log passwords, OTPs, reset tokens, access tokens, refresh tokens, cookies, or full auth request bodies.
- A failed provider, JWKS, or membership lookup must not open the workspace.

Test valid credentials, invalid credentials, unverified email, expired token, invalid signature, wrong issuer, missing subject, unknown key ID/key rotation, provider timeout, and membership lookup failure.

### 5.3 Sessions and token lifecycle

Document the exact provider configuration and SDK semantics before setting session guarantees.

The implementation contract must specify:

- Access-token lifetime and clock-skew tolerance.
- Refresh-token rotation and reuse detection behavior.
- Session persistence and browser/device storage behavior.
- Idle and absolute lifetime, if supported by the configured plan/provider.
- Concurrent device/session policy.
- Session listing and individual/all-session revocation capabilities.
- Password-change and password-reset revocation behavior.
- How sensitive API operations detect a revoked session when a still-unexpired JWT may remain cryptographically valid.
- Key rotation and JWKS cache behavior.

Do not claim immediate session revocation unless the API checks a current revocation/session authority or the provider contract proves the exact guarantee.

Never store bearer tokens in localStorage or expose refresh tokens to application code without an explicit provider-documented need and threat review. Use the supported SDK session mechanism. Keep private API requests non-cacheable.

### 5.4 Logout

Logout must be treated as a security state transition, not merely a route change.

Required behavior:

1. Call the provider's supported sign-out/revocation API.
2. Clear the local authenticated session and in-memory tenant/workspace state.
3. Ensure protected UI returns to the unauthenticated state.
4. Ensure private cached data, pending tenant state, and sensitive in-memory selections are discarded.
5. Define whether logout affects the current device/session or all sessions; do not imply all-device revocation unless explicitly invoked and verified.
6. Verify that protected API requests after logout fail according to the documented token/session-revocation contract.

Test normal logout, provider logout failure, browser refresh after logout, back navigation, a second tab, a second device/session, and replay of the prior access token. Record any JWT-validity window that remains.

### 5.5 Account recovery and password reset

Recovery is a high-risk identity proof flow.

Before enabling it, establish from exact provider docs/config:

- Recovery channel and ownership verification.
- Token/OTP entropy, expiry, one-time use, and replay protection.
- Rate limits for request, resend, and verification.
- Enumeration-safe response behavior.
- Allowed redirect origins and callback validation.
- Whether password reset revokes current and other sessions.
- Transactional behavior between token consumption, password change, and session revocation.
- Recovery audit events and notification to the account owner.
- Support/manual recovery escalation and proof requirements.

Do not build custom token storage, password hashing, or email delivery around the provider without an approved design. Do not use security questions or knowledge-based questions as the only recovery factor.

Required tests: known and unknown account response parity, expired token, reused token, invalid token, wrong redirect origin, rate limit, successful reset, failed reset, password policy rejection, session revocation, and old-token replay. Until the configured provider path is verified, recovery is **UNKNOWN / BLOCKED**.

## 6. Tenant membership and salon lifecycle

### 6.1 Membership is the only application authority

Every protected request must:

1. Authenticate the provider principal.
2. Resolve the requested tenant as a selector only.
3. Verify that the principal has an active membership in an active tenant.
4. Resolve the effective permission for the exact action/resource.
5. Establish the verified subject and tenant context inside the same database transaction as protected SQL.
6. Apply database RLS and ordinary SQL grants as independent enforcement layers.
7. Return a non-disclosing denial for inaccessible resources.

Do not trust `tenantId`, `role`, `isOwner`, `permissions`, or staff identifiers supplied by the browser.

A user with memberships in salons A and B must not retain A's data, cache, selection, authorization decision, or pending request after switching to B.

### 6.2 Membership lifecycle

Define and test explicit state transitions for:

- Invite created, delivered, accepted, expired, and revoked.
- Membership activated, role changed, suspended, revoked, and reactivated.
- Tenant active, suspended, closed, and restored.
- Owner transfer and last-owner protection.
- Staff departure and access removal.
- Account deletion and identity-provider deletion.
- Pending invitations for an existing identity.
- Rejoining a salon after revocation.

No public endpoint may create an owner membership. Invitations must be bound to the intended salon, invited identity/email proof, expiry, inviter authority, and one-time acceptance. A revoked membership must stop access on the next protected operation; any token or cache delay must be explicitly tested and documented.

### 6.3 Membership and tenant bootstrap

Tenant creation and initial owner assignment are privileged provisioning operations unless a separately reviewed self-service workflow is approved.

For bootstrap:

- Verify the owner's identity subject from the provider, not a client-supplied subject.
- Create tenant and initial owner membership atomically.
- Record operator identity, reason, evidence, and timestamp.
- Keep owner/migration credentials outside API runtime and client environments.
- Test duplicate/replayed provisioning and rollback on partial failure.

## 7. Role and permission model

### 7.1 Do not silently remap role names

The repository currently has `owner`, `admin`, `colorist`, `assistant`, and `viewer`.

The requested business vocabulary is `owner`, `manager`, and `employee`.

Until the Product Owner approves a canonical mapping and tests prove every capability:

| Requested business role | Existing source role candidate | Status |
|---|---|---|
| Owner | `owner` | Name aligns; exact owner capabilities still require a complete matrix |
| Manager | `admin` | Candidate only; not approved as equivalent |
| Employee | `colorist` / `assistant` | Candidate only; do not merge without explicit permission decisions |
| Read-only role | `viewer` | Existing source role; scope and field-level visibility require verification |

Do not alter the database CHECK constraint, seed roles, or UI labels as part of skill creation. A role label is not an authorization policy.

### 7.2 Permission model requirements

Prefer explicit action/resource permissions over scattered role-name conditionals.

For every permission define:

- Principal and active membership requirement.
- Tenant scope.
- Resource type and object-level scope.
- Action: read, create, update, delete, invite, revoke, approve, export, or administer.
- Field-level visibility and redaction rules.
- Whether the action is self-only, assigned-staff-only, or salon-wide.
- Required audit event.
- Database grant/RLS enforcement.
- Positive and negative tests.

Default deny. Unknown role, unknown permission, missing policy, or malformed membership must deny.

Do not let the UI's hidden buttons, route guards, or menu visibility act as the security boundary. Enforce each permission in the API and, where data is queried, again in PostgreSQL.

### 7.3 Required decision matrix

Before a role model is considered approved, complete and test a matrix covering at minimum:

| Capability | Owner | Manager | Employee |
|---|---|---|---|
| Read salon profile/settings | Explicit decision | Explicit decision | Explicit decision |
| Read client directory and history | Explicit decision | Explicit decision | Explicit decision |
| Read all staff records | Explicit decision | Explicit decision | Explicit decision |
| Create consultation/service record | Explicit decision | Explicit decision | Explicit decision |
| Edit ordinary draft data | Explicit decision | Explicit decision | Explicit decision |
| Invite/remove staff | Explicit decision | Explicit decision | Explicit decision |
| Change staff role | Explicit decision | Explicit decision | Explicit decision |
| Suspend/close salon | Explicit decision | Explicit decision | Explicit decision |
| Read audit history | Explicit decision | Explicit decision | Explicit decision |
| Export salon data | Explicit decision | Explicit decision | Explicit decision |
| Approve a formula version | Explicit decision | Explicit decision | Explicit decision |
| Change/delete an approved formula | **Denied** | **Denied** | **Denied** |
| Update/delete an audit event | **Denied** | **Denied** | **Denied** |

"Explicit decision" is not a permission grant. If the owner has not approved the row's behavior, it remains UNKNOWN/BLOCKED. Formula approval itself requires a separately approved professional governance workflow; this matrix does not authorize formula generation or chemical execution.

## 8. Authorization enforcement architecture

### 8.1 Central decision, enforcement at every boundary

Use a documented permission vocabulary and a small, testable authorization decision layer. Every protected handler must enforce the decision for the specific resource and action.

- Authenticate before resolving application data.
- Resolve membership from verified identity and database state.
- Check tenant status and membership status on each protected operation.
- Scope object lookup by tenant and any narrower owner/assignee scope.
- Do not fetch by object ID and rely on a later UI check.
- Re-check authorization on each step of multi-step operations.
- Re-check before asynchronous side effects and before committing sensitive writes.
- Return a consistent non-disclosing 404/denial where revealing resource existence would leak information.
- Ensure all API endpoints, including new endpoints and error paths, are covered by the authorization inventory.

A single shared helper is not enough if callers can bypass it. Tests must exercise real route composition and database permissions.

### 8.2 PostgreSQL tenant isolation

For every tenant-owned table, view, partition, function, and exposed query surface:

1. Enable RLS.
2. Use FORCE ROW LEVEL SECURITY where appropriate.
3. Use command-specific, role-scoped policies.
4. Use both `USING` and `WITH CHECK` for updates that can change ownership or protected fields.
5. Verify the subject, tenant, active membership, and active tenant within the policy or trusted database function.
6. Keep grants separate and least-privilege; RLS does not grant table access.
7. Keep API runtime non-owner, non-superuser, and NOBYPASSRLS.
8. Keep owner/migration credentials out of runtime.
9. Review all permissive policies because PostgreSQL combines permissive policies with OR semantics; an extra broad policy can reopen access.
10. Review views, materialized views, functions, triggers, partitions, foreign-key checks, and any privileged SECURITY DEFINER code separately.
11. Do not grant TRUNCATE, DDL, role administration, REFERENCES, or broad schema rights to API runtime.
12. Use tenant-aware composite foreign keys where cross-tenant parent/child references must be impossible.
13. Test cross-tenant uniqueness and foreign-key behavior for existence side channels.
14. Inspect actual grants, role memberships, role attributes, RLS flags, policies, and function security settings after every migration.

RLS is not an absolute boundary against superusers or BYPASSRLS roles. Table owners normally bypass RLS unless FORCE is enabled. Whole-table operations such as TRUNCATE are not row-filtered. The skill must keep those privileged capabilities separate and audited.

### 8.3 Transaction-local identity context

- Set `app.user_subject` only from a cryptographically verified provider token.
- Set `app.tenant_id` only after server-side membership resolution.
- Set both with parameterized transaction-local settings on the same connection as protected queries.
- Never use session-level tenant context with pooled connections.
- Roll back on all errors and release the connection in a finally path.
- Verify context and role reset on connection reuse.
- Treat PostgreSQL custom settings as trusted only because arbitrary users cannot connect as the restricted API login or issue arbitrary SQL through it. Do not present custom GUCs as cryptographic proof.

### 8.4 API and data-path isolation

Tenant isolation must cover more than primary SQL queries:

- Search, pagination, counts, aggregates, and suggestions.
- File metadata, object keys, signed URLs, and upload/download operations.
- Exports, reports, email attachments, and generated documents.
- Background jobs, retries, dead-letter queues, and scheduled tasks.
- Webhooks and external callbacks.
- Realtime subscriptions and notifications.
- Browser, CDN, server, and application caches.
- Logs, traces, error reports, analytics, and support tooling.
- Backups, restores, snapshots, and operator exports.

No private response may be cached under a key that omits tenant and authorization scope. Prefer no-store for private identity and tenant responses unless a reviewed cache design proves correct partitioning and invalidation.

For any path not implemented or not covered by tests, mark that path UNKNOWN/BLOCKED rather than assuming it inherits RLS.

## 9. Immutable approved formulas

The product invariant is that no ordinary user—including salon owner, manager, or employee—may edit or delete an approved formula version or rewrite its approval evidence.

- Approved formula content is immutable after approval.
- Any proposed change creates a new version with a new identifier and a link to the superseded version.
- Approval is bound to the exact canonical content digest, version, tenant scope, evidence versions, reviewer identity, and approval time.
- Lifecycle events such as revocation, expiry, and supersession are append-only and do not rewrite the approved content.
- API runtime roles must not have direct UPDATE/DELETE privileges on approved formula versions or their approval events.
- Database constraints/triggers and narrowly scoped approval functions must enforce the lifecycle independently of UI controls.
- No role may update a digest to make altered content appear previously approved.
- A new version must not silently inherit approval from its parent.
- Read access is also tenant- and permission-scoped.

Current source formula requests/outcomes are not proof that an approved formula registry exists. Do not rename request/outcome records as approved formulas. Do not enable generation, recommendation, or chemical execution as a side effect of this skill.

Canonical serialization, digest algorithm, signature/key custody, reviewer authority, approval workflow, and revocation semantics remain UNKNOWN until specified by primary sources and approved tests. Do not invent them.

## 10. Append-only audit integrity

Application users and ordinary application runtime roles must not update or delete audit records.

Required controls:

- Separate audit schema and least-privilege writer capability.
- API runtime receives only the minimum required INSERT/SELECT access; no UPDATE or DELETE.
- No owner, manager, or employee route exposes audit mutation.
- Audit actor is derived from verified identity and transaction context, not request payload.
- Tenant scope is checked before append.
- Append events for authentication, membership, role, access denial, formula approval lifecycle, export, and privileged actions, with data minimization.
- Avoid passwords, OTPs, tokens, cookies, raw consultation notes, unnecessary PII, and secrets in audit payloads.
- Add database-level mutation rejection where required by the threat model; do not rely solely on UI or application code.
- Test that UPDATE, DELETE, TRUNCATE, and forged-actor writes fail for application roles.
- Test audit tenant isolation and ensure denied actions cannot forge a success event.

Be explicit about the trust boundary: a database owner, superuser, migration principal, or infrastructure operator may have powers beyond ordinary application roles. If tamper evidence against those actors is required, design and verify a separately controlled export/WORM or cryptographic integrity mechanism. Do not claim that current append-only grants provide tamper-proof storage.

## 11. Threat model and attack cases

At minimum assess:

- Missing/expired/forged JWT, wrong issuer, wrong algorithm, unknown key, key rotation.
- Session fixation, stolen token, refresh-token replay, logout race, reset-token replay.
- Account enumeration and OTP abuse.
- CSRF/cross-origin cookie misuse and incorrect trusted origins.
- User metadata or stale JWT role claims used as authorization.
- Tenant ID tampering and IDOR/BOLA.
- Cross-salon joins, composite-FK gaps, permissive RLS policy OR expansion.
- API login accidentally owning tables or inheriting owner/BYPASSRLS.
- SECURITY DEFINER function exposure, unsafe search_path, PUBLIC EXECUTE.
- Pool connection tenant-context bleed.
- Cache key collision or stale membership after revocation.
- Search, count, export, file, queue, webhook, and realtime tenant leakage.
- Manager/employee vertical privilege escalation.
- Role change or revocation racing with a write/job.
- Approved formula UPDATE/DELETE, approval replay, digest substitution.
- Audit UPDATE/DELETE/TRUNCATE and forged actor.
- Error, timing, uniqueness, and foreign-key side channels.
- Backup restore into the wrong tenant/environment and overbroad operator access.

A threat that has not been tested or bounded remains open.

## 12. Required verification matrix

Use disposable PostgreSQL and synthetic identities/tenants. Never use real salon/customer data in CI.

### 12.1 Authentication and session tests

- Sign-up does not create tenant membership.
- Email verification is required when configured.
- Valid sign-in obtains a valid provider session.
- Invalid password, unverified email, invalid token, wrong issuer, expired token, missing subject, invalid signature, and provider/JWKS outage fail closed.
- Sign-out clears local state and follows the provider revocation contract.
- Old access token behavior after sign-out is measured, not assumed.
- Password recovery tests cover enumeration, expiry, one-time use, replay, rate limits, origin allow-list, reset success/failure, and session revocation.
- Multi-tab and multi-device session behavior matches the documented policy.

### 12.2 Tenant isolation tests

Create at least two active salons A and B, plus a suspended salon and users with:

- Membership only in A.
- Membership only in B.
- Membership in both A and B.
- Revoked membership in A.
- No membership.
- A staff role in A and a different role in B.

For every protected read/write/list/count/search/export/file/job path:

- A principal in A cannot read, mutate, count, infer, or export B records.
- A principal cannot change a row's tenant ID to B.
- A user with both memberships sees only the currently selected tenant.
- Switching A to B discards prior tenant data and authorization state.
- Revoked membership and suspended tenant are denied.
- Unknown tenant, nonexistent resource, and inaccessible resource do not leak cross-tenant existence where that would be sensitive.
- Missing context, malformed context, and pooled connection reuse fail closed.
- No broad permissive policy or accidental grant bypasses the intended policy.

### 12.3 Role and privilege tests

For every matrix cell, test both allowed and denied behavior through the actual API and database role. Include:

- Owner cannot perform unapproved manager-only or platform-operator actions.
- Manager cannot grant owner or platform privileges unless explicitly approved.
- Employee cannot manage membership or role grants unless explicitly approved.
- Viewer/read-only cannot write.
- Unknown role is denied.
- A role change takes effect on the next protected request according to the documented token/cache model.
- Direct SQL under API runtime cannot exceed the role's intended privileges.

### 12.4 Immutable formula and audit tests

- Every application role is denied UPDATE/DELETE on approved formula versions.
- No application role can rewrite approval digest, reviewer, tenant, or evidence references.
- New content creates a new version and preserves the parent record.
- No user can UPDATE/DELETE audit events.
- API roles cannot TRUNCATE audit or approved formula tables.
- Forged actor, forged tenant, and cross-tenant audit writes fail.
- Any privileged exception is explicit, separately authenticated, audited, and tested.

### 12.5 Test quality and evidence

Tests must exercise real route composition and disposable PostgreSQL, not only mocked helpers. Avoid tautological assertions and tests that copy the implementation's own assumptions. Include negative cases and prove they fail at the database boundary even if an application filter is omitted.

For each check record exact command/workflow, target SHA, environment, exit status, and material output. A unit-test pass does not replace database RLS/grant tests; a database test does not prove provider configuration or production deployment.

## 13. CI, security review, and release gates

- Run repository-defined lint, typecheck, unit, API integration, disposable PostgreSQL migration/RLS, browser integration, and build checks relevant to the change.
- Run the Daybreak `security-scan` workflow when available and authorized for the repository. If tool access is denied or unavailable, state NOT RUN / BLOCKED; never substitute a zero-finding claim.
- For a PR/commit diff, use the dedicated diff-review workflow rather than describing a full-repository scan as a diff scan.
- Review exact latest PR head SHA and all checks attached to that SHA.
- Do not merge, deploy, apply live migrations, create real accounts/tenants, or change provider settings without explicit human approval.
- A green CI run does not prove live auth settings, email deliverability, provider session revocation, production origins, live migration state, or production tenant isolation.
- Before production salon data: approve role matrix, account recovery, trusted origins, session policy, tenant negative tests, audit immutability boundary, formula immutability, operational recovery, and a real-provider smoke test using approved synthetic accounts.

## 14. Operational and incident controls

Define ownership and evidence for:

- Provider and database credentials.
- Key/JWKS rotation and emergency token/session revocation.
- Account compromise and staff departure.
- Owner transfer and loss of all owners.
- Tenant suspension and incident containment.
- Membership/role review and expiry.
- Support impersonation (prefer no impersonation; if unavoidable, require explicit approval, time bounds, visible session banner, reason, and append-only audit).
- Audit access and retention.
- Recovery from provider outage.
- Security incident response and cross-tenant exposure investigation.

Do not log secrets or raw personal data. Do not create a shared support login. Break-glass access must be separate from ordinary user roles, time-bound, approved, and audited.

## 15. Implementation workflow

1. Establish exact current SHA and repository instructions.
2. Write the task contract and identify assets, actors, trust boundaries, protected operations, and non-goals.
3. Inventory auth flows, membership state, routes, tables, grants, RLS, functions, caches, files, jobs, and tests.
4. Produce a requirement-to-evidence matrix.
5. Resolve material product decisions or mark them UNKNOWN/BLOCKED.
6. Preserve the existing provider and stack unless a reviewed ADR authorizes a change.
7. Implement one bounded vertical slice at a time; no broad auth rewrite.
8. Add or update positive and negative tests at API and database boundaries.
9. Run proportionate checks and independent security review.
10. Inspect the final diff and map every requirement to evidence.
11. Report exact SHA, CI/check state, test results, scan state, unresolved decisions, and actions deliberately not performed.

## 16. Acceptance checklist

A change is not accepted unless all applicable items are evidenced:

- [ ] Exact provider, package, and version identified.
- [ ] Sign-in, verification, logout, and recovery behavior documented and tested.
- [ ] Token signature, issuer, expiry, and provider-specific claims validated.
- [ ] Session expiry, refresh, revocation, and replay behavior bounded.
- [ ] Identity and salon membership remain separate.
- [ ] Role names and business capabilities have an approved matrix.
- [ ] Every protected API route performs object-level authorization.
- [ ] Every tenant-owned data path has a tenant-isolation design and negative tests.
- [ ] RLS, FORCE RLS, grants, role attributes, functions, views, and pool context inspected.
- [ ] Runtime role is non-owner, non-superuser, NOBYPASSRLS, and least privilege.
- [ ] No user role can mutate approved formula versions or audit history.
- [ ] Audit actor and tenant are server-derived.
- [ ] Cache, file, export, job, realtime, backup, and support paths are covered or explicitly BLOCKED.
- [ ] CI and security-scan status are reported honestly.
- [ ] Live provider settings, migrations, deployment, and real-account checks are not inferred from source merge.
- [ ] Residual privileged/operator risks are disclosed.

## 17. Skills and discovery protocol

Use the installed skills as scoped guidance:

- `supabase`: Postgres/RLS, auth/security pitfalls, current Supabase documentation and changelog discipline. This does not authorize replacing Neon with Supabase.
- `auth`: provider integration concepts and session/recovery guidance. Its Next.js-specific examples must not be copied into this React/Vite + Neon Managed Better Auth project.
- `security-scan`: follow the installed Daybreak scan workflow. If Daybreak access or its required local launcher is unavailable, record NOT RUN / BLOCKED.
- `code-verification`: independent requirement-to-evidence review, fresh checks, negative tests, and explicit verification grades.
- `find-skills`: use the official Vercel Labs discovery protocol: leaderboard first, then CLI search, then evaluate installs, source reputation, and repository stars before recommending/installing a third-party skill. Do not install untrusted skills just to increase the count.

Additional relevant reference material may be consulted, but it does not replace the required skills above or repository evidence.

## 18. Primary references

Record the access date and match each claim to the exact provider/version before implementation.

- Supabase Auth overview: https://supabase.com/docs/guides/auth
- Supabase sessions: https://supabase.com/docs/guides/auth/sessions
- Supabase RLS guidance: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase security product guidance: https://supabase.com/docs/guides/security/product-security
- PostgreSQL Row Security Policies: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- PostgreSQL CREATE POLICY: https://www.postgresql.org/docs/current/sql-createpolicy.html
- PostgreSQL CREATE ROLE: https://www.postgresql.org/docs/current/sql-createrole.html
- Better Auth email/password, verification, password reset, and session revocation: https://better-auth.com/docs/authentication/email-password
- Better Auth sessions: https://better-auth.com/docs/concepts/session-management
- Neon Managed Better Auth overview: https://neon.com/blog/neon-backend-is-ga
- Official find-skills protocol: https://github.com/vercel-labs/skills/blob/main/skills/find-skills/SKILL.md
- Skills leaderboard and discovery: https://skills.sh/

Supabase-specific features, Neon Managed Better Auth features, and generic Better Auth features are not interchangeable. Verify the exact deployed Neon Managed Auth contract and current SDK version before relying on any API, plugin, plan limitation, or session guarantee.

## 19. Required delivery report

Every task using this skill must finish with:

1. Exact repository and base/head SHA.
2. Identity provider and package versions actually verified.
3. Files, migrations, routes, policies, grants, and settings changed.
4. Role/permission matrix and its approval status.
5. Tenant-isolation paths and negative tests executed.
6. Auth/session/recovery tests executed.
7. Formula and audit immutability tests executed.
8. CI and security-scan state, including NOT RUN / BLOCKED reasons.
9. Live database/provider/deployment evidence, or explicit NOT VERIFIED.
10. Remaining UNKNOWN/BLOCKED decisions and exact unblock conditions.
11. Explicit statement of what was not changed or enabled.
