---
name: colorist-security-privacy
description: Govern privacy-by-design, salon/client data protection, tenant isolation, consent, retention, access, export, and verified deletion across Colorist. Use before changing or reviewing any sensitive data flow, storage, telemetry, file, consent, retention, deletion, or privileged operation.
---

# Colorist Security & Privacy

**Skill status:** REVIEW_REQUIRED

## 1. Mission and authority

Protect salon workspaces and the people whose information is processed by Colorist. The security objective is to prevent unauthorized access, disclosure, alteration, inference, retention, or reuse of salon/client data, and to make approved access, export, withdrawal, and deletion requests verifiable.

This skill governs security/privacy engineering and verification. It is not legal advice, a privacy notice, a data-processing agreement, or proof of regulatory compliance. Do not invent a lawful basis, jurisdictional rule, retention period, consent wording, or customer right. Those require an identified jurisdiction, current authoritative legal review, and explicit Product Owner approval.

**No absolute-security or absolute-erasure claims.** State exactly which data stores, replicas, caches, logs, backups, providers, and privileged access paths were tested.

## 2. Evidence-or-UNKNOWN / BLOCKED

Every material decision requires both:
1. **Authority:** current repository policy, approved product/legal decision, applicable official standard, or current official provider documentation for the deployed version.
2. **Verification:** reproducible evidence at the real boundary being claimed (API, database, object store, browser, provider, backup, or operational workflow).

If either is missing, stale, contradictory, inaccessible, or not applicable to the exact environment, mark **UNKNOWN** and the affected capability **BLOCKED**. Record the missing evidence, impact, owner, and exact unblock condition. Stop the affected path; do not infer a pass from code comments, mocks, screenshots, a merged PR, or this skill.

Use per-check states only: `passed`, `failed`, `blocked`, `not_tested`.

## 3. Mandatory repository and source intake

Before changing a privacy/security boundary:

1. Record repository, exact base SHA, head SHA, environment, and complete diff.
2. Read `AGENTS.md`, `COLORIST-SYSTEM.md` when present, `docs/PWA_PRODUCT_ARCHITECTURE.md`, `docs/BACKEND_API_CONTRACT.md`, `docs/BACKEND_SECURITY_MODEL.md`, and `docs/TENANT_WORKSPACE_AND_HISTORY.md`.
3. Inspect the actual source and tests for every affected route, SQL function, migration, role/grant, browser persistence path, service worker, upload/download path, log/analytics path, export, scheduled job, and backup.
4. Re-check the current provider contract and product version; distinguish source committed, migration applied, provider configured, deployment live, and real-account behavior verified.
5. Read applicable installed skills (security policy/threat modeling, code verification, QA, and backend/provider guidance) as procedures, not as evidence.
6. Build a data-flow inventory and threat model before proposing controls.

The repository architecture currently describes an Arabic-first responsive PWA and Neon/Hono/PostgreSQL backend. Confirm this against the exact checked-out SHA; do not assume future native apps, object storage, analytics, or additional providers exist.

## 4. Data inventory and classification

Create/maintain an inventory for each data element with: purpose, source, subject, sensitivity, tenant scope, legal/policy authority, recipients, storage location, retention trigger, deletion behavior, and test evidence.

Treat at least the following as sensitive salon/client data until an approved classification says otherwise:

- Names, phone numbers, email addresses, contact details, account identifiers, and any identifying free text.
- Client photographs, before/after images, photo URLs, metadata, and face/body imagery.
- Consultation notes, hair/scalp observations, diagnosis, desired result, service history, and outcome details.
- Formula requests, product use, measured quantities, stylist work records, and any data that could reveal a client's service.
- Consent choices, withdrawal/deletion requests, support messages, and audit/security events that can be linked to a person or salon.
- Authentication tokens, cookies, recovery codes, API keys, connection strings, signing material, and provider credentials (secrets).

Pseudonymous references are **not anonymous**. A structured code, rare combination, timestamp, or salon context can still identify a person. Do not label data anonymous merely because direct identifiers are omitted.

For each data flow, document:
- Browser → API → database/object store/provider → logs/telemetry/backups/export.
- Actor and authorization decision at every hop.
- Trust boundary, tenant key, purpose, consent scope, encryption boundary, retention, and deletion propagation.
- Whether data is copied, derived, cached, indexed, queued, replicated, or sent to a third party.

If any destination or copy is unknown, the affected processing is BLOCKED until inventoried.

## 5. Core security controls

### 5.1 Identity, authorization, and tenant isolation

- Authentication establishes identity; it does not grant salon membership.
- Resolve principal, active membership, role, tenant, consent, and operation permission server-side from verified identity and authoritative records.
- Never trust tenant IDs, roles, membership, consent, actor IDs, or privileged flags supplied by browser state, URL, headers, or request JSON.
- Enforce authorization at API and database boundaries. UI hiding is not authorization.
- Preserve PostgreSQL RLS, runtime-role grants, transaction-local tenant/user context, and explicit API authorization as independent layers.
- Fail closed on missing identity/context, revoked membership, disabled tenant, unknown role, or policy failure.
- Keep service/owner credentials out of browser bundles and runtime API roles. Never use database-owner credentials for normal application traffic.
- Apply object-level checks to every record, attachment, export, history item, job, and download—not only list endpoints.
- Prevent cross-tenant inference through counts, search, pagination, timing, error messages, exports, filenames, and storage paths.

### 5.2 Minimize collection and exposure

- Collect only fields required for a documented salon workflow and approved purpose.
- Prefer allow-listed request/response projections over passing arbitrary objects.
- Reject or safely handle unknown fields at trust boundaries.
- Keep free-text notes and direct identifiers out of analytics, learning contributions, URLs, telemetry, and logs.
- Do not silently add photo upload, contact fields, offline drafts, client profiles, or secondary processing.
- Do not treat consent for salon recordkeeping as consent for secondary learning, marketing, analytics, or photography. Each purpose needs its own explicit, versioned decision where applicable.
- No real client/salon data until identity, tenant isolation, consent, retention/deletion, and release gates are approved and tested.

### 5.3 Browser and PWA storage

Preserve the current PWA contract:
- Service worker may precache only the approved static application shell and versioned non-sensitive assets.
- Never cache client profiles, consultation notes, photos, formula records, authentication responses, outcome data, or private API responses.
- Do not place sensitive records or bearer tokens in localStorage, sessionStorage, IndexedDB, Cache Storage, URLs, browser history, or unapproved client persistence.
- Use non-cacheable responses for private records and verify actual service-worker/cache behavior, not only request options.
- Clear in-memory sensitive views on logout, tenant switch, expiry, and relevant navigation lifecycle; do not claim secure memory erasure.
- Offline capture of sensitive client/formula data is BLOCKED until a separately approved encryption, consent, retention, conflict, device-loss, and deletion design exists.

### 5.4 Transport, storage, and secrets

- Require HTTPS for production API and provider traffic; validate exact origins and CORS allow-lists.
- Verify provider-supported encryption-at-rest and key-management settings for the actual deployed plan/region. If configuration evidence is inaccessible, mark UNKNOWN.
- Use managed secrets or protected environment configuration; never commit secrets or expose them through Vite `VITE_*` variables, source maps, logs, screenshots, or CI artifacts.
- Rotate exposed credentials and assess historical exposure; deleting a secret from the latest commit does not undo prior disclosure.
- Restrict database roles, function grants, object-store permissions, backup access, support access, and CI credentials by least privilege.
- Do not claim encryption, key rotation, deletion, or provider isolation without current provider configuration evidence and tests.

## 6. Consent, purpose, and withdrawal

For every consent-controlled operation, define:
- Exact purpose and data scope.
- Who can grant/change/withdraw it and how authority is verified.
- Consent text/version, timestamp source, actor, and evidence.
- Whether the operation is blocked when consent is absent, expired, ambiguous, or withdrawn.
- What already-processed copies, derived records, learning contributions, backups, and third-party copies do after withdrawal.
- A tested state transition and audit record that avoids retaining unnecessary personal data.

Requirements:
- No pre-checked or bundled optional consent.
- No consent inferred from continued use, account creation, salon membership, or consent to another purpose.
- No retroactive application of a later consent to earlier records.
- Withdrawal must stop future processing for the withdrawn purpose and trigger the approved downstream retraction/deletion workflow.
- Preserve only the minimal evidence legally/policy approved to demonstrate the decision; its content and retention period are UNKNOWN until approved.
- A tombstone or request-key hash is not automatically harmless; review re-identification risk, access, and retention.
- If the consent policy/version or legal basis is missing, the affected data write/secondary use remains BLOCKED.

## 7. Retention, export, and deletion by request

Deletion is a workflow across all copies, not a single SQL DELETE statement. Before implementing it, map primary rows, dependent rows, attachments, derived data, search indexes, caches, queues, logs, analytics, exports, replicas, backups, and subprocessors.

### 7.1 Request lifecycle

Use an explicit, auditable state model appropriate to the approved policy, for example:
`received → identity/authority verified → scope resolved → deletion/retraction executing → independently verified → completed`
with terminal `rejected` or `blocked` states and a reason that does not expose protected data.

- Verify the requester is authorized for the exact subject, salon, and scope. Do not reveal whether another tenant has a matching record.
- Make retries idempotent and protect against duplicate, concurrent, and partial execution.
- Define behavior for legal holds, disputed identity, inaccessible providers, failed object deletion, and backup expiry before enabling the workflow.
- Return a truthful status. Do not report completion while any required store is unverified.
- Provide a privacy-safe receipt/reference that does not encode client identity.
- Require explicit Product Owner approval before enabling production deletion or changing retention policy.

### 7.2 Database and derived data

- Delete or irreversibly de-link only the exact approved scope; use tenant-scoped transactions and verify dependent foreign keys/records.
- Preserve referential integrity and approved audit evidence without retaining unnecessary identifiers or payloads.
- If a record contributed to a secondary dataset, retract that contribution when policy requires; verify aggregate outputs cannot continue to reveal withdrawn records.
- Test partial failure, transaction rollback, retries, concurrent requests, repeated requests, and a request that targets another tenant.
- Do not claim cryptographic erasure unless key scope, key hierarchy, key destruction, provider behavior, and verification are evidenced.

### 7.3 Backups, logs, and provider copies

- Document backup retention, restore behavior, deletion propagation, and whether deleted data can reappear after restore.
- If backups cannot be selectively edited, document the approved expiry/rotation and restore-time re-deletion procedure. Until the policy is approved, final erasure claims are BLOCKED.
- Distinguish logical deletion from media sanitization. NIST SP 800-88 Rev. 2 addresses media sanitization; it does not by itself prove a cloud application's logical deletion across provider-managed copies.
- Identify each processor/subprocessor and verify its deletion/export contract for the configured product and region.
- Define retention for security logs separately from business records; never silently retain personal data indefinitely for debugging.

### 7.4 Export

- Verify requester authority and tenant scope before export.
- Export only the approved data classes and formats; exclude secrets, unrelated tenants, internal security metadata, and third-party personal data.
- Use short-lived, access-controlled download delivery; prevent public URLs and cache persistence.
- Audit the export event without logging its payload.
- Test wrong-tenant, expired link, replay, partial export, and content completeness using synthetic fixtures.

## 8. Logging, telemetry, and incident privacy

- Never log passwords, tokens, cookies, authorization headers, secrets, connection strings, full request/response bodies, photos, free-text consultation notes, or direct client identifiers.
- Use allow-listed structured event fields and bounded identifiers; prefer opaque correlation IDs that cannot be resolved by unauthorized users.
- Separate security audit events from diagnostic/error/performance logs. Protect audit access and define retention.
- Redact before data leaves the process. Downstream masking is not sufficient if raw data already reached a vendor.
- Review browser telemetry, crash reports, session replay, analytics, support tooling, and third-party SDKs as data processors.
- Do not enable session replay or capture DOM/input/photo content from sensitive screens without an approved privacy design.
- Incident reports must use synthetic/redacted examples and must not reproduce customer content in public issues or PRs.

## 9. Threat model and abuse cases

At minimum, assess:
- Cross-tenant IDOR/BOLA, forged tenant/role/actor, revoked membership, stale session, and transaction-pool context bleed.
- Bulk enumeration, search/count inference, export abuse, credential stuffing, account recovery abuse, and privilege escalation.
- Cache/service-worker leakage, browser history, screenshots, clipboard, URL/referrer leakage, and offline device loss.
- Malicious uploads, content-type confusion, oversized files, metadata leakage, public object URLs, and unauthorized downloads.
- Injection, unsafe redirects, SSRF, CSRF/CORS mistakes, rate/resource exhaustion, and sensitive error disclosure.
- Insider/operator access, CI/release credentials, database-owner privileges, backup restore, and support/vendor access.
- Consent bypass, purpose creep, retroactive consent, failed withdrawal, deletion race conditions, and resurrection after restore.
- Logging/telemetry leakage, high-cardinality identifiers, and third-party data sharing.

Map each threat to an asset, actor, trust boundary, attack path, preventive control, detection, recovery, and a negative test. Use OWASP ASVS 5.0.0 as a structured verification source; do not claim full ASVS compliance unless its scope/level and every required control are explicitly tested.

## 10. Required verification matrix

Use synthetic identities and disposable environments only.

| Risk | Required test evidence |
|---|---|
| Tenant isolation | At least two tenants and principals; read/write/list/count/search/export/attachment attempts across tenants are denied |
| Forged authority | Client-supplied tenant, role, consent, actor, and privileged flags are ignored/rejected |
| Revocation | Revoke membership/session; subsequent API and object access fails, including stale client state |
| RLS | Verify enabled/forced policies, grants, function execution rights, transaction context reset, and pool reuse |
| Browser leakage | Inspect Cache Storage, service-worker caches, local/session storage, IndexedDB, URLs, browser history, and network cache |
| Logging leakage | Inject sentinel secrets/PII in synthetic requests and prove they do not appear in logs, traces, metrics, CI artifacts, or alerts |
| Consent | Missing/false/withdrawn/wrong-purpose/version-mismatch choices block the correct processing |
| Deletion | Exact scope, dependencies, idempotency, concurrency, partial failure, derived contribution retraction, backup restore behavior |
| Export | Authorization, completeness, exclusion, expiry, replay, and cache-control checks |
| Provider boundary | Inspect real configured retention/encryption/access controls; mocks are not provider proof |

A passing unit test does not prove live RLS, provider settings, backup deletion, or real account behavior. Keep each evidence class separate.

## 11. Operational and release gates

Before real salon/client data is enabled, require:
- Approved data inventory, purpose, jurisdiction, consent text/version, retention, deletion, export, and backup policy.
- Verified tenant isolation across API, database, files, jobs, logs, exports, and support paths.
- Verified production auth/origin/provider configuration and least-privilege roles.
- Tested deletion/retraction workflow and restore-time handling.
- Privacy-safe observability, incident owner, and response procedure.
- Independent QA evidence for exact candidate SHA and environment.
- Explicit Product Owner approval for the exact production data/feature action.

A source migration is not a live migration. A committed deletion endpoint is not an operational deletion workflow. A green CI run is not proof of provider settings or production readiness.

## 12. Sources and installed skills

Re-check versions and applicability before each use.

### Repository authorities
- https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/TENANT_WORKSPACE_AND_HISTORY.md

### Primary standards and provider authorities
- OWASP Application Security Verification Standard 5.0.0: https://asvs.owasp.org/
- OWASP ASVS V14 Data Protection: https://github.com/OWASP/ASVS/blob/master/5.0/en/0x23-V14-Data-Protection.md
- OWASP ASVS V16 Security Logging and Error Handling: https://github.com/OWASP/ASVS/blob/master/5.0/en/0x25-V16-Security-Logging-and-Error-Handling.md
- NIST SP 800-88 Rev. 2, Guidelines for Media Sanitization (published 2025-09-26): https://csrc.nist.gov/pubs/sp/800/88/r2/final
- Neon documentation and exact configured product references: https://neon.com/docs/

### Installed skills used as procedures
- `code-verification`: independent evidence, exact target, negative tests, no invented passes.
- `sdlc-qc`: requirement-to-test traceability, blocked/not-tested evidence, independent retest.
- `threat-model` and `define-security-policy`: threat-driven asset/trust-boundary analysis and policy scope.
- `check-skills`: inspect any candidate third-party skill before installing or trusting it.
- `neon`: provider-specific operational guidance, including branch-scoped logs and configuration; verify against actual deployment.

Third-party skill discovery must follow the official find-skills process (leaderboard, CLI search, then source/reputation/security review). If CLI/network access or quality evidence is unavailable, state that and do not claim a third-party skill was vetted or install one merely to satisfy a count.

## 13. Completion checklist

- [ ] Exact repository/base/head SHA and changed surface recorded.
- [ ] Data inventory and end-to-end data-flow map current.
- [ ] Sensitive fields, pseudonymous identifiers, copies, and processors classified.
- [ ] Server-side identity, tenant authorization, RLS, grants, and object-level controls tested.
- [ ] Browser/service-worker/cache/URL/storage leakage tests pass.
- [ ] Consent is purpose-specific, versioned, explicit, and fails closed.
- [ ] Retention, export, deletion, derived data, logs, backups, and provider copies are covered.
- [ ] Deletion retries, concurrency, partial failure, and restore-time behavior are tested.
- [ ] Logs/telemetry/alerts contain no sensitive payloads or direct identifiers.
- [ ] Production provider configuration and live state are independently verified.
- [ ] All UNKNOWN/BLOCKED items have owners and exact unblock conditions.
- [ ] Product Owner explicitly approved the exact production data/feature action.

If any required control or evidence is missing, report **UNKNOWN / BLOCKED** for the affected data flow and keep it disabled.
