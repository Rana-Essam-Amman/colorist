---
name: colorist-api-contracts
description: Design, document, implement, review, and verify Colorist HTTP API contracts so every operation has explicit input schemas, authentication, authorization, tenant scope, bounded database access, response guarantees, safe errors, and reproducible negative tests. Use before adding or changing any API route, request/response schema, API client contract, middleware, error mapping, pagination, idempotency, or externally callable backend operation.
---

# Colorist API Contracts

**Skill status:** REVIEW_REQUIRED

## 1. Mission

Make every Colorist API operation an explicit, versioned, testable contract between an untrusted client and the backend.

The required request invariant is:

> No business-data query, mutation, external side effect, or response containing private data may occur until the request has passed the required authentication, syntactic and semantic input validation, server-side authorization, and tenant-scope checks for that exact operation and resource.

A narrowly scoped membership/tenant authorization lookup is itself a database operation. It may occur only after cryptographic authentication and validation of the tenant selector, and it must use a restricted resolver that returns only the minimum membership decision. It is not permission to run business queries before authorization is complete.

This skill governs:

- HTTP operation inventory and contract-first API design.
- Path, query, header, body, and content-type validation.
- Authentication and server-side authorization integration.
- Tenant and object-level scope.
- Request-size, complexity, and resource limits.
- Database access ordering and transaction boundaries.
- Response schemas, property-level disclosure, and cache policy.
- Error taxonomy and non-disclosing error responses.
- Idempotency, pagination, concurrency, and retries.
- OpenAPI/JSON Schema documentation and implementation conformance.
- API contract, negative, authorization, integration, and regression testing.
- Compatibility, versioning, deprecation, observability, and release gates.

This is a documentation and engineering-governance skill. It does not authorize implementation changes, live database operations, deployment, provider migration, feature-gate activation, real salon data, formula generation, or chemical execution.

## 2. Non-negotiable engineering integrity gate

### 2.1 Evidence-or-UNKNOWN

Every API contract decision requires both:

1. **Authority:** exact current repository evidence or a current official primary source/standard applicable to the exact runtime, library, protocol, and version.
2. **Verification:** a reproducible test or inspection proving the exact behavior at the relevant boundary.

If either is missing, stale, contradictory, inaccessible, or not reproducible:

- Mark the decision **UNKNOWN**.
- Mark the affected endpoint or behavior **BLOCKED**.
- State the missing evidence, risk, owner/action, and exact unblock condition.
- Stop the affected operation. Do not invent status codes, schema behavior, role permissions, tenant guarantees, or provider capabilities.

A TypeScript type is not runtime validation. A route description is not proof of enforcement. An OpenAPI document is not proof that the implementation conforms to it. A passing mock test is not proof of database isolation. A merged PR is not proof of deployment or live behavior.

### 2.2 Fail closed

Any missing or invalid condition must stop the request before business-data access or side effects:

- Invalid/missing authentication.
- Invalid path, query, required header, content type, or body.
- Unknown fields where the contract is closed.
- Invalid enum, range, format, encoding, or cross-field invariant.
- Missing, inactive, or ambiguous salon membership.
- Tenant mismatch or inaccessible object.
- Missing permission for the exact action and resource.
- Missing/invalid feature gate or server-owned policy version.
- Failed authorization context or transaction setup.
- Invalid idempotency key or conflicting replay.
- Unavailable required dependency or policy evidence.

Never fall back to a default tenant, permissive role, empty validation result, unscoped query, partial write, or public cache.

### 2.3 No absolute-security claims

Do not claim that an API is "100% secure", impossible to bypass, or leak-proof. State the exact operations, trust boundaries, test cases, database roles, bypass paths, and residual risks covered by evidence.

## 3. Authority and repository inspection

Before changing any API contract or handler:

1. Read `AGENTS.md` and establish the exact current `main` SHA.
2. Read current authoritative docs:
   - `docs/BACKEND_API_CONTRACT.md`
   - `docs/BACKEND_SECURITY_MODEL.md`
   - `docs/TENANT_WORKSPACE_AND_HISTORY.md`
   - `docs/PRODUCT_VISION.md`
   - `docs/PWA_PRODUCT_ARCHITECTURE.md`
   - `docs/NEON_FUNCTION_DEPLOYMENT.md` when deployment is in scope.
3. Inspect the complete route and caller path:
   - API app registration, global middleware, not-found and error handlers.
   - Authentication verifier and request principal.
   - Tenant membership resolver and authorization enforcement.
   - Route-specific path/query/header/body parsing.
   - Service/use-case functions and SQL callers.
   - Database transaction/context and role switching.
   - RLS, grants, functions, views, and migrations used by the endpoint.
   - Response projection/serialization and cache headers.
   - Frontend API client and typed consumers.
   - Tests, CI workflows, package versions, lockfile, and deployment settings.
4. Inventory every route registration and every alternate path to the same data. Search for direct database calls, background work, webhook handlers, and internal callers that bypass the HTTP route.
5. Distinguish source implementation, migration committed, migration applied, API deployed, provider configured, feature gate enabled, and live behavior tested.
6. Verify current official documentation for Hono, Ajv, OpenAPI, HTTP/IETF standards, Neon, PostgreSQL, and any external provider actually used. Pin claims to the current installed version.
7. Do not replace the current backend or validation library merely because a different tool appears in an example or skill.
8. Preserve existing user changes and make the smallest coherent documentation or implementation change authorized by the task.

If an authority document or required source is missing, record **UNKNOWN**. Do not reconstruct it from memory.

## 4. Verified repository baseline at skill creation

Repository: `Rana-Essam-Amman/colorist`

Main SHA inspected: `300330d79e100bea017ac0c656019aa3165a1c06`

The following are source facts at that SHA, not assertions about production deployment or live database state.

### 4.1 API architecture and dependencies

- Browser client: React + TypeScript + Vite PWA.
- Backend: Hono API deployed as a separate Neon Function.
- Database: Neon PostgreSQL through `pg` Pool.
- Authentication: Neon Managed Better Auth; API verifies EdDSA JWT signatures using JWKS and exact issuer, and requires subject/expiry according to the current token contract.
- Current dependencies include Hono `^4.10.6`, Ajv `^8.17.1`, jose `^6.1.0`, pg `^8.16.3`, and Neon Function packages. Reconfirm exact resolved versions in the lockfile before relying on library behavior.
- API app construction is separated from production dependency wiring, enabling route tests through Hono's request interface.
- API requests use a bounded database pool; the API runtime uses transaction-local tenant context and a restricted database role according to the backend security model.
- The API contract is primarily documented in `docs/BACKEND_API_CONTRACT.md`; no committed OpenAPI document was found in the inspected repository tree.
- The current API error shape is generally JSON `{ "error": "<stable_code>" }`, not RFC 9457 Problem Details. Do not silently change this wire format; any migration requires a compatibility decision and tests.

### 4.2 Existing request boundary

Source modules include:

- `backend/api/src/app.ts`
- `backend/api/src/index.ts`
- `backend/api/src/auth.ts`
- `backend/api/src/request-auth.ts`
- `backend/api/src/request-validation.ts`
- `backend/api/src/tenant-transaction.ts`
- Route modules for auth, cases, clients, retention, learning governance, learning quality review, learning ingestion, learning insights, formula requests, diagnosis decisions, and tenant catalog context.

Observed controls include:

- Bearer token verification before route dependency calls.
- Tenant UUID syntax validation on tenant-scoped routes.
- JSON content-type checks and bounded streamed body reading in shared request validation.
- Exact top-level key checks for selected request contracts.
- Safe JSON shape/depth/string/array checks and common direct-identifier field-name rejection in selected case payloads.
- Route-specific query pagination and cursor parsing.
- Idempotency-key validation and canonical request fingerprints for selected writes.
- Feature-gate checks for sensitive endpoints.
- Generic database-failure responses in many route handlers.
- `Cache-Control: no-store` on many private responses.
- Tenant transaction setup uses parameterized transaction-local subject/tenant context and `SET LOCAL ROLE colorist_api_runtime`.

These controls are endpoint-specific. Their presence does not prove that every route applies them in the same order or with equivalent coverage.

### 4.3 Existing API surface

The current API contract documents, among other routes:

- `GET /health/live`
- `GET /health/ready`
- `GET /v1/me`
- `GET /v1/tenants/{tenantId}/access`
- `GET /v1/tenants/{tenantId}/catalog-context`
- Case create/list/read routes under `/v1/tenants/{tenantId}/cases`
- Client directory/history routes under `/v1/tenants/{tenantId}/clients`
- Consent, retention deletion, learning governance, quality review, and learning ingestion routes.
- `GET /v1/learning/insights`
- Formula request/pending/outcome routes.
- `POST /v1/tenants/{tenantId}/diagnosis-decisions/preview`.

The complete route list and exact request/response contracts must be refreshed from the current source and `docs/BACKEND_API_CONTRACT.md` before each change. This list is a baseline index, not a substitute for the live route inventory.

### 4.4 Known limitations and unverified areas

- No committed OpenAPI description was found in the inspected tree. Whether one should be introduced, which format/version should be canonical, and how it should be generated or validated are decisions for an ADR or documented project decision.
- The existing API contract document is detailed but is not yet demonstrated to be mechanically synchronized with every route and response schema.
- The app-level `onError` handler returns a generic 500 response and logs the error name; verify all route and framework error paths, headers, and log redaction independently.
- Many route handlers perform explicit validation, but a complete endpoint-by-endpoint proof that no business query occurs before validation, membership/tenant authorization, and action authorization has not been established by this source inspection.
- No complete API operation inventory with method, path, authentication, role/action, tenant source, input schema, output schema, error responses, limits, cache policy, idempotency, and side effects was established as a machine-checked artifact.
- No global or route-specific rate-limit policy was proven from the inspected source. Do not assume one exists.
- Response schemas are not proven to be runtime-validated on every route. TypeScript return types do not guarantee runtime response shape or property-level minimization.
- No automated conformance test between an OpenAPI contract and all actual Hono routes was established.
- The current JSON error shape and existing status/error codes must be preserved unless an approved compatibility plan changes them.
- No production API behavior, deployment version, production CORS allowlist, live Neon state, or feature-gate state is proven by this source inspection.

Reconfirm every baseline statement against the exact current SHA before implementation. Do not copy these source facts forward as live-state proof.

## 5. Contract-first API design

### 5.1 One canonical contract per operation

Before implementing or changing an endpoint, define:

- Stable operation identifier.
- HTTP method and canonical path.
- Purpose and data classification.
- Authentication requirement and principal type.
- Tenant selector and server-side tenant-resolution rule.
- Required role/permission and object-level authorization rule.
- Path parameters and constraints.
- Query parameters, defaults, bounds, duplicate-parameter behavior, and cursor semantics.
- Required headers, accepted media types, and header syntax.
- Request body schema, size limit, unknown-field policy, and cross-field invariants.
- Response status codes, headers, and response schemas for every outcome.
- Error codes and non-disclosure behavior.
- Idempotency and retry semantics for writes.
- Pagination, sorting, and maximum result size.
- Cache policy and private-data handling.
- Rate/resource limits and abuse controls.
- Feature gates and server-owned policy/catalog/evidence versions.
- Database transaction and side-effect boundaries.
- Audit requirements and privacy-safe observability.
- Compatibility/versioning and deprecation policy.
- Positive, negative, boundary, concurrency, and regression tests.

If any item is not known, mark it UNKNOWN/BLOCKED. Do not create a contract with implicit defaults.

### 5.2 Machine-readable contract

Use a machine-readable API description when its adoption is approved and the repository workflow supports it. OpenAPI 3.1.x can describe HTTP operations and use JSON Schema-based Schema Objects. Keep the chosen exact OpenAPI and JSON Schema dialect versions explicit.

The contract must describe actual behavior, not an aspirational future API. It must include security schemes, operation-level security, parameters, request bodies, response bodies, headers, status codes, and reusable schemas.

Do not assume OpenAPI validation proves authorization, RLS, side-effect ordering, or runtime conformance. Those require executable tests.

Do not introduce a new schema/code-generation dependency or replace Ajv without checking the lockfile, runtime compatibility, maintenance status, build/test cost, and Product Owner approval where architecture changes are material.

### 5.3 Request and response schemas

- Validate all untrusted values at runtime, even when TypeScript types exist.
- Prefer closed request objects with explicit required fields and rejection of unknown properties for sensitive writes.
- Use explicit allowlists for response properties; do not serialize database rows or internal objects wholesale.
- Define nullability, optionality, enum values, numeric bounds, string lengths, formats, array limits, object depth, and cross-field rules.
- Reject non-finite numbers, invalid UTF-8, malformed JSON, unsupported content types, and unsafe object keys as appropriate to the exact parser/schema library.
- Avoid implicit coercion unless explicitly defined and tested. A query string is text; parse it under an explicit grammar.
- Define how repeated query keys, duplicate JSON keys, Unicode normalization, case sensitivity, and unknown enum values are handled.
- Treat free text as untrusted content. Do not assume field-name filters can reliably detect or remove personal information.
- Ensure schemas are deterministic and versioned when stored payloads or replay fingerprints depend on them.
- Validate outbound response shape at a stable boundary when response correctness or minimization is security-relevant.

Use Ajv strict mode only after confirming the installed version and selected JSON Schema dialect. Strict mode helps expose ambiguous/ignored schema keywords; it does not replace business validation or authorization.

## 6. Mandatory request execution pipeline

Every route must follow a documented and testable sequence. Adapt only when a protocol requirement proves a different order is necessary.

### Stage 1 — Transport and routing

- Accept only intended HTTP methods and canonical route patterns.
- Reject unsupported content types and malformed encodings.
- Enforce body-size and streaming-read limits before buffering unbounded data.
- Enforce header count/size and request-target limits at the platform or gateway boundary where supported.
- Handle CORS preflight separately; preflight is not an authenticated business operation and must not reach protected data.
- Do not trust Origin, Referer, forwarded headers, or client IP as identity or tenant authority.

### Stage 2 — Authentication

- Verify the credential cryptographically using the configured provider contract.
- Validate issuer, expiry, required claims, and applicable key/algorithm constraints.
- Derive the principal only from verified identity.
- Reject missing, malformed, expired, forged, or unsupported credentials before membership/business queries.
- Do not use client-supplied actor IDs, role fields, or user-editable metadata as authority.

### Stage 3 — Pure input validation

Before any business-data query:

- Parse and validate path identifiers.
- Parse query parameters using explicit bounds and grammar.
- Validate required headers, including idempotency keys and conditional headers.
- Validate content type, body byte limit, JSON syntax, schema, unknown keys, and cross-field invariants.
- Reject malformed cursors, invalid pagination, unsupported enum values, and forged server-owned metadata.
- Do not run external side effects or write audit/business rows for a request rejected at this stage, except a separately specified minimal security event that does not contain untrusted payloads.

### Stage 4 — Tenant and membership resolution

- Treat a tenant ID from the URL as a selector, never as proof of membership.
- Resolve active membership from verified principal plus selected tenant using the restricted membership resolver.
- Confirm tenant active status and any required membership state.
- Resolve role/permission server-side.
- Do not run business-data queries before the membership decision.
- If the resolver cannot establish the exact tenant authority, deny or fail closed.
- Return the documented non-disclosing response for an inaccessible tenant/resource.

### Stage 5 — Action and object authorization

- Authorize the exact action, resource type, object ID, tenant, and property set.
- Enforce object-level authorization for every client-controlled resource identifier.
- Enforce function-level authorization for administrative and privileged operations.
- Enforce property-level authorization to prevent mass assignment and excessive data exposure.
- Recheck authorization inside the transaction or database function where a race could invalidate a prior check.
- Never rely on frontend visibility or route guards as security controls.

### Stage 6 — Database boundary and transaction

- Only after the required checks may the handler invoke a business use case/query.
- Use the restricted API database role, parameterized SQL, and one explicit transaction for atomic multi-step operations.
- Set verified subject and tenant context transaction-locally on the same connection as protected SQL.
- Keep transaction-local role switching and cleanup correct for pooled connections.
- Ensure all query predicates include tenant scope where appropriate, with RLS as independent defense in depth.
- Do not interpolate user-controlled values into SQL identifiers or SQL fragments.
- Do not expose a generic SQL/query endpoint.
- Do not use owner, superuser, BYPASSRLS, migration, or service credentials for ordinary API operations.
- Roll back on failure and release connections in a finally-safe path.

### Stage 7 — Side effects and response

- Perform external calls, enqueue jobs, and commit writes only after the operation is authorized and validated.
- Use an outbox or equivalent atomic pattern when database commit and message publication must not diverge; the exact design is UNKNOWN until chosen and tested.
- Make retryable writes idempotent.
- Project an explicit response allowlist and validate security-sensitive response shapes.
- Set cache headers according to data classification; private salon data defaults to `Cache-Control: no-store`.
- Do not return stack traces, SQL text, schema internals, tokens, credentials, private rows, or provider diagnostics.
- Record only sanitized observability metadata.

If the sequence cannot be enforced or proven for an endpoint, mark that endpoint BLOCKED.

## 7. Tenant and authorization contract

Every tenant-scoped operation must state:

- Where the tenant selector comes from.
- How the authenticated principal is established.
- How active membership is resolved.
- Which action permission is required.
- How the target object is scoped to the same tenant.
- How PostgreSQL RLS and grants reinforce the API decision.
- How inaccessible resources are represented without leaking existence.
- Which negative tests prove cross-tenant denial.

Required attack tests include:

- Tenant A credential with tenant B path ID.
- Tenant A credential with tenant B object ID.
- Valid user without membership.
- Revoked/suspended membership.
- Suspended/closed tenant.
- Client-forged subject, tenant, role, owner, permission, approval, consent, or reviewer metadata.
- A child object whose parent belongs to another tenant.
- Cross-tenant pagination cursor replay.
- Cache reuse after salon switch or membership revocation.
- Background job replay after membership revocation.
- Concurrent role/membership change during a protected write.

Do not use a valid UUID or opaque identifier as authorization. An ID is a locator, not a permission.

## 8. Input validation requirements by transport location

### Path parameters

- Validate identifier syntax and canonical representation.
- Reject path traversal, encoded separators, malformed percent encoding, duplicate/ambiguous route forms, and unsupported case variants as appropriate to the router.
- Validate parent-child relationships within the authorized tenant.
- Never fetch an object globally and rely on a later tenant check.

### Query parameters

- Define an allowlist of query names.
- Define behavior for duplicate keys and unknown keys.
- Bound page size, date ranges, sort fields, filters, and search lengths.
- Use allowlisted sort identifiers; never interpolate arbitrary sort strings into SQL.
- Validate cursors and bind them to the intended ordering contract. A cursor is not an authorization credential.
- Avoid unbounded wildcard, regex, full-text, and expensive aggregate queries without explicit limits.

### Headers

- Define required and optional headers, accepted grammar, maximum length, and duplicate handling.
- Validate Authorization scheme and credential syntax.
- Validate `Content-Type` and supported media-type parameters.
- Validate `Idempotency-Key` for operations requiring it.
- Define `If-Match`/ETag or equivalent concurrency semantics only when actually implemented.
- Do not treat Origin, Referer, forwarded IP, or custom tenant headers as authorization.

### Request bodies

- Bound bytes while streaming, not only by trusting Content-Length.
- Require the documented media type.
- Parse JSON with a well-defined duplicate-key policy.
- Reject arrays/scalars where an object is required.
- Reject unknown fields for security-sensitive mutation contracts.
- Validate nested values recursively with depth, count, and string bounds.
- Separate client-writable properties from server-owned fields.
- Never accept client-controlled actor, tenant, role, timestamp, approval, catalog version, evidence status, or policy version unless a documented domain contract explicitly permits it.
- Ensure body validation completes before business queries or writes.
- Treat free text and pseudonymous references as potentially sensitive.

## 9. Database access discipline

### 9.1 No unvalidated business query

A route must not call a business repository, query helper, or external data service until the required authentication, syntactic validation, tenant membership, and action authorization have succeeded.

The one exception is a narrowly scoped identity/membership resolver used to establish tenant authority after verified authentication and validated tenant selector. It must not return unrelated business data.

Tests must spy on or instrument dependencies to prove they are not called for malformed or unauthenticated requests. Database integration tests must prove that unauthorized tenant/object requests return no protected data and perform no protected mutation.

### 9.2 SQL and database invariants

- Parameterize all values.
- Allowlist any dynamic table, column, order, or operator selection.
- Keep SQL identifiers static or selected from a closed server-side map.
- Use constraints and RLS in addition to application validation.
- Keep tenant scope in SQL predicates even where RLS exists, where doing so improves clarity and query plans.
- Use tenant-aware foreign keys for parent/child relationships.
- Ensure transaction rollback on any partial failure.
- Avoid multi-query check-then-write races; enforce critical invariants in one transaction, unique constraint, lock, or database function.
- Never grant the API runtime broad DDL, TRUNCATE, role administration, or owner privileges.

### 9.3 Side-effect ordering

For writes, prove that all required checks happen before the first durable side effect. For multi-step operations, define atomicity and rollback behavior. For external side effects, define retry, duplicate delivery, timeout, compensation, and idempotency semantics.

If exactly-once behavior cannot be guaranteed, document at-least-once delivery plus idempotent processing rather than claiming exactly once.

## 10. Error contract and information disclosure

### 10.1 Stable public error taxonomy

Every documented failure response must define:

- HTTP status.
- Stable machine-readable code.
- Safe public message or title, if used.
- Whether retry is safe.
- Whether a Retry-After header applies.
- Whether the response intentionally hides resource existence.
- Which headers and correlation identifiers are returned.

Preserve current public error codes and wire shape unless an approved compatibility change authorizes a new version. RFC 9457 Problem Details is a standards-based option, not an automatic migration instruction.

### 10.2 Error mapping

Use consistent semantics where supported by the existing contract:

- 400 for malformed syntax or invalid request fields.
- 401 for missing/invalid authentication.
- 403 for authenticated but explicitly forbidden actions where disclosure is safe.
- 404 for inaccessible tenant-scoped resources where existence must not be disclosed.
- 409 for state conflicts, uniqueness conflicts, or idempotency-key reuse with a different payload.
- 413 for request bodies over the documented limit.
- 415 for unsupported media types.
- 422 only when the API's adopted contract distinguishes syntactically valid but semantically unprocessable content.
- 429 for enforced rate/resource limits.
- 500 for unexpected internal defects.
- 503 for temporary dependency or explicitly disabled/unavailable capabilities, with stable codes that distinguish these cases safely.

These are design guidance, not permission to change existing endpoint status codes without compatibility review.

### 10.3 Public versus internal diagnostics

Public responses must never expose:

- SQL statements or database error text.
- Stack traces or source paths.
- Connection strings, environment values, secret names/values, tokens, or cookies.
- Internal table/schema names unless intentionally part of a stable public contract.
- Other salon IDs, user subjects, customer references, or existence information.
- Provider error payloads that may contain account or infrastructure details.

Internal logs must be structured and sanitized. Log error class/code, operation ID, correlation ID, and safe timing/status metadata only. Do not log full request bodies, credentials, authorization headers, cookies, raw consultation notes, or private identifiers.

### 10.4 Error-path completeness

Test errors thrown by:
- JSON parsing and body streaming.
- Authentication/JWKS resolution.
- Membership resolution.
- Authorization.
- Database connection and transaction setup.
- SQL constraints and transaction rollback.
- External provider/service calls.
- Response serialization.
- Framework not-found and unhandled-error handlers.

Ensure error responses retain required security headers and do not accidentally expose a partial success.

## 11. Idempotency, pagination, and concurrency

### Idempotency

For each retryable mutation define whether idempotency is required and:

- Key syntax, length, scope, and retention.
- Canonical request fingerprint inputs.
- Same-key/same-payload replay response.
- Same-key/different-payload conflict response.
- Concurrent first-request behavior.
- Transaction atomicity of result and idempotency record.
- Replay behavior after resource deletion or revocation.
- Whether sensitive response bodies are stored or reconstructed.

Never hash an unvalidated or ambiguous request representation. Canonicalization rules must be explicit and tested.

### Pagination

- Use bounded page sizes.
- Define stable total ordering and tie-breakers.
- Validate cursor structure and version.
- Bind cursor semantics to filters/order and ensure tenant authorization is independently re-evaluated on every page.
- Do not treat cursor contents as tenant authority.
- Avoid returning total counts when they create an unnecessary information side channel or unbounded cost.
- Test malformed, expired/version-mismatched, tampered, cross-tenant, and replayed cursors.

### Concurrency and preconditions

For mutable resources, define stale-write handling and the expected conflict response. Use optimistic concurrency, row locks, constraints, or serializable semantics only when supported by a documented requirement and measured test. Do not assume request ordering or one browser tab.

## 12. Response contract and cache safety

- Define response schemas for success and every public error status.
- Return explicit response DTOs, not raw database rows.
- Apply field-level allowlists and redact internal fields.
- Do not return secrets, tokens, internal role metadata, reviewer credentials, database diagnostics, or private data belonging to another tenant.
- Use correct content type and status code.
- Define headers such as Cache-Control, Vary, ETag, Retry-After, and Location where relevant.
- Private salon/customer/consultation/formula data defaults to `Cache-Control: no-store`.
- If caching is proposed, prove that cache keys include all authorization scope, tenant, resource version, and relevant identity context; prove revocation invalidation. Otherwise cache design is UNKNOWN/BLOCKED.
- Ensure service worker, browser, CDN, and intermediary caches cannot persist private API responses.

## 13. Resource limits and abuse resistance

Every public or semi-public operation must have explicit limits or a documented reason why a limit is unnecessary:

- Request bytes and JSON nesting/collection/string sizes.
- Query complexity, page size, date range, and search cost.
- Concurrent work, database statement/transaction timeouts, and pool acquisition time.
- External call timeout, retry budget, and maximum fan-out.
- Rate limits for authentication-adjacent and expensive operations.
- Upload bytes and content-type/content inspection where file endpoints exist.
- Maximum response size and export size.
- Per-tenant quotas and abuse controls for costly workflows.

Do not claim rate limiting exists unless the middleware/gateway/provider configuration and tests prove it. If rate limiting is not configured, record UNKNOWN/BLOCKED for the affected abuse-risk requirement. Do not add a paid provider without explicit approval.

## 14. Contract versioning and compatibility

- Treat method/path/request/response/error changes as public contract changes.
- Prefer additive optional response fields only when old clients safely ignore them and response validation permits them.
- Treat removal, rename, required-field addition, enum narrowing, status-code change, and error-shape change as potentially breaking.
- Version schemas and stored payload formats independently where their lifecycles differ.
- Define deprecation notice, migration window, supported client versions, and removal evidence before retiring an operation.
- Keep API client types generated from or tested against the canonical contract where practical.
- Avoid duplicating handwritten request/response definitions across frontend and backend without a conformance check.
- Do not create a new `/v2` path or version header without a recorded compatibility decision.

## 15. Required verification matrix

Build a traceability matrix:

`operation -> requirement -> validation rule -> authorization rule -> tenant rule -> database dependency -> response/error -> test -> evidence`

Minimum test coverage:

### Authentication and ordering

- Missing, malformed, invalid, expired, wrong-issuer, wrong-algorithm, and forged credentials.
- No membership/business dependency called after authentication failure.
- No business query before pure path/query/header/body validation succeeds.
- Membership resolver is the only permitted pre-authorization DB path and returns minimum authority data.
- Token/JWKS/provider failure is fail-closed and non-disclosing.

### Input boundaries

- Missing required fields.
- Unknown fields and mass-assignment attempts.
- Wrong types, malformed JSON, invalid UTF-8, duplicate keys.
- Empty, oversized, deeply nested, and excessively wide payloads.
- Invalid UUIDs/opaque IDs, path encoding, invalid enums/formats.
- Query duplication, malformed cursors, huge limits, negative/fractional values.
- Missing/invalid Content-Type and idempotency header.
- Client-forged tenant, actor, role, approval, consent, evidence, and server-version fields.
- Unicode, boundary length, and normalization edge cases.

### Authorization and tenant scope

- Unauthenticated request.
- Authenticated non-member.
- Revoked/suspended membership and suspended tenant.
- Wrong role for function-level action.
- Object ID from another tenant.
- Child/parent cross-tenant mismatch.
- Field/property mass assignment and overbroad response.
- Tenant switch and cache/cursor replay.
- Revocation or role change racing with a write.
- No protected dependency call or mutation after denial.

### Database and side effects

- No business SQL on invalid input.
- No protected query or write before tenant authorization.
- RLS denies cross-tenant reads/writes independently of API checks.
- Parameterized values and allowlisted identifiers.
- Transaction rollback on partial failure.
- Pooled connection context reset.
- Idempotent same-key replay and changed-payload conflict.
- Concurrent duplicate requests and uniqueness constraints.
- External side effect not emitted before commit/authorization.
- Retry and timeout behavior.

### Errors and responses

- Exact status and stable error code for each documented failure.
- No stack trace, SQL error, secret, token, or private identifier in response.
- Generic database/provider failure.
- Consistent non-disclosing 404 behavior where specified.
- Response schema and property allowlist.
- no-store on private data.
- Security headers on success and error paths.
- Not-found, unhandled error, serialization failure, and body-read failure.

### Contract conformance and regression

- Every registered route appears in the operation inventory.
- Every operation has request/response/error definitions.
- OpenAPI description validates against its declared version/schema when adopted.
- Runtime request validation matches the published request schema.
- Runtime response behavior matches the published response schema.
- Generated or handwritten API clients are checked against the contract.
- CI detects unreviewed route/contract drift.
- Tests exercise actual Hono routes and disposable PostgreSQL where database authorization is part of the claim.

Mocks are appropriate for isolated routing and dependency-order tests. They do not replace disposable PostgreSQL, RLS, grants, transaction, or real-provider checks where those boundaries matter.

## 16. CI and release gates

A contract change is not complete until:

1. The operation inventory and contract are updated.
2. Schemas compile/validate using the pinned validator and declared dialect.
3. Runtime request validation tests pass.
4. Response and error contract tests pass.
5. Authentication/authorization/tenant negative tests pass.
6. Database integration/RLS tests pass when database access is involved.
7. API build, typecheck, lint (if configured), unit/integration suites, and relevant E2E checks pass.
8. Contract/OpenAPI validation and drift checks pass if configured.
9. Security scan status is recorded accurately; inaccessible scanners are BLOCKED, not clean.
10. The exact current PR head SHA has green required checks and no unresolved review blocker.

A green unit test does not prove production deployment, live provider configuration, live migration, rate limiting, or all tenant paths. Record each separately.

Never merge a PR, deploy, run a live migration, change secrets, or enable a feature gate without explicit human authorization.

## 17. Skills and discovery protocol

Use the requested specialist skills as guidance, then verify every project-specific claim against repository evidence and primary sources:

- `create-a-backend`: choose architecture based on workload and preserve the existing backend unless an approved decision changes it. Do not import Vercel product assumptions into the Neon Function architecture.
- `sdlc-pm`: establish scope, traceable requirements, dependency/approval gates, and a reviewable delivery package. Do not claim a full SDLC run or create runtime artifacts unless the repository's configured workflow and task contract authorize them.
- `sdlc-qc`: independently map requirements to positive, negative, boundary, authorization, regression, and release evidence. Missing execution evidence remains blocked/not-tested.
- `code-verification`: inspect exact SHA/diff, preserve independence, execute proportionate checks, and distinguish pass/partial/fail/inconclusive.
- `find-skills`: check the skills.sh leaderboard first, then search with the CLI, then assess relevance, install counts, publisher reputation, repository quality/stars, and security audit evidence. Do not recommend/install a skill from a search result alone. Record any timeout or inaccessible discovery result honestly. Do not install third-party skills without a clear fit and trust assessment.

Installed skill guidance is not an implementation authority and cannot override repository instructions, standards, or the Product Owner's decisions.

## 18. Primary references

Check the current official versions before implementation and record which exact claims each source supports:

- OpenAPI Specification: https://spec.openapis.org/oas/
- OpenAPI 3.1.1: https://spec.openapis.org/oas/v3.1.1.html
- RFC 9457 — Problem Details for HTTP APIs: https://www.rfc-editor.org/rfc/rfc9457.html
- Hono validation: https://hono.dev/docs/guides/validation
- Hono error handling: https://hono.dev/docs/api/hono
- Hono body-limit middleware: https://hono.dev/docs/middleware/builtin/body-limit
- Ajv strict mode: https://ajv.js.org/strict-mode
- Ajv JSON Schema support: https://ajv.js.org/
- OWASP API Security Top 10: https://owasp.org/www-project-api-security/
- OWASP API1 Broken Object Level Authorization: https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
- OWASP API5 Broken Function Level Authorization: https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/
- skills.sh discovery and CLI docs: https://www.skills.sh/docs
- Official find-skills protocol: https://github.com/vercel-labs/skills/blob/main/skills/find-skills/SKILL.md

Standards and vendor documentation define general behavior; the repository's exact dependency version, runtime, configuration, and tests determine applicability.

## 19. Required delivery report

For every task using this skill, report:

- Exact repository, base SHA, branch, and head SHA.
- Changed files and proof of scope.
- Endpoint/operation inventory affected.
- Contract decisions and their sources.
- Validation, authentication, authorization, and tenant-check order.
- Database access ordering and side-effect boundaries.
- Tests/commands run, exact target SHA, environment, exit status, and artifacts.
- CI status for the exact latest PR head SHA.
- Security scan status and any access limitation.
- UNKNOWN/BLOCKED items, residual risks, and unblock conditions.
- Explicit confirmation of actions not performed (live DB, deploy, secrets, feature gates, production data).

No ninth skill is created by this skill.