# Tenant workspace and service history

## Scope

The authenticated frontend now opens a workspace only after the API verifies the signed-in subject and returns active memberships. A user with one membership enters that workspace for the current page session. A user with multiple memberships must choose one; the active tenant selection remains in React memory and is not persisted in browser storage.

The workspace header allows switching only among memberships returned by the authenticated `/v1/me` response. This is presentation state, not an authorization grant. Every server request still carries the verified bearer token and tenant path; the API establishes transaction-local subject and tenant context and PostgreSQL RLS remains authoritative.

## Service history

The history screen calls `GET /v1/tenants/{tenantId}/cases` with a page size of 20 and the opaque keyset cursor returned by the API. The frontend caps page size at 50, validates the exact summary allow-list and tenant identity, does not cache the response, and clears the displayed page when the active tenant changes. The server cursor preserves PostgreSQL timestamp microseconds as text so JavaScript millisecond date precision cannot skip rows between pages.

The list query selects and returns only case ID, pseudonymous client reference, service key, case version, timestamp, and current consent decisions. Diagnosis, plan, actual-work, and observed-result JSON are not selected for list responses; the separate on-demand case-detail endpoint fetches them only after a user opens a row.

## Pseudonymous client directory

The clients screen calls `GET /v1/tenants/{tenantId}/clients` and displays only opaque client references plus counts and first/last retained case-record timestamps. The server derives the projection from tenant-scoped service cases in one short transaction; it does not create a separate client table or accept names, phone numbers, photographs, or notes. Pagination uses an opaque keyset cursor and every response is non-cacheable. The screen resets on tenant change and never falls back to browser storage or sample records.

Client references are pseudonymous, not anonymous. Staff must use random/opaque references and must not encode names, contact details, or other identity clues. A full client profile, editable metadata, contact details, photo history, and client-level consent workflow are deliberately out of scope for this read-only slice and require a separately reviewed privacy/data-retention design.

Selecting **عرض سجل الخدمات** from a client directory entry opens a client-scoped history view. `GET /v1/tenants/{tenantId}/clients/{clientRef}/cases` filters the minimized case summary projection by the exact pseudonymous reference inside the tenant transaction. The matching detail route also checks `clientRef` against the requested case and returns the same 404 for mismatches. The UI loads details only after the user opens a history row, uses the existing structured detail renderer, and does not persist records in browser storage. Returning to the directory discards the selected client's history state.

## Fail-closed behavior

- Missing or invalid authentication blocks workspace entry.
- No active membership blocks workspace entry.
- A tenant switch can select only a membership from the verified membership response.
- A disabled case-storage API returns a visible disabled state; the frontend does not fall back to local persistence or fabricate records.
- API errors do not cause the frontend to write data elsewhere.
- Case creation is wired behind a public build-time gate that is false by default; while closed, the frontend makes no case-write request. Consent mutation, photo upload, learning ingestion, and formula execution remain unavailable.

## Release boundary

This frontend is compatible with the merged tenant case-history API source, but the currently deployed Neon Function must be updated before the screen can load history from the live service. Case storage remains disabled by default until the consent policy, retention/deletion workflow, live migration review, and valid-token tenant integration checks are completed.


## Shared consultation-to-service session

The workspace owns the current diagnosis in React memory and passes the same typed diagnosis and session reference to the consultation and service-outcome screens. Both screens remain mounted while navigating between workspace sections, so switching from diagnosis to service capture does not discard the in-progress diagnosis or service form.

- The service-outcome screen reads the service type and diagnosis reference from the active diagnosis; staff cannot independently type a different diagnosis reference.
- Outcome validation is blocked unless the linked diagnosis is complete for professional review. A hold or incomplete diagnosis cannot be treated as a completed consultation.
- Starting a new consultation creates a new session reference and clears the previous diagnosis. Changing the active tenant remounts the workspace and discards all in-memory diagnosis and outcome drafts, preventing cross-tenant carry-over.
- Reloading or closing the page still clears these drafts. No browser storage, API write, or offline cache is introduced by this workflow slice.
- The service plan remains a separately identified professional artifact; this change does not invent a plan, source-rule ID, formula, or chemical instruction.


## Gated service-case submission

The service-outcome screen now prepares a tenant-scoped create request through the existing authenticated API client. The submission path is controlled by the public build-time flag `VITE_COLORIST_CASE_SUBMISSION_ENABLED`, which is absent/false by default. A viewer role is blocked in the UI; the API independently enforces staff roles and forced tenant RLS.

Before a request can be prepared, the linked diagnosis must be ready for professional review, all service-record validation must pass, and the salon-record plus secondary-learning choices must be explicit. Salon-record consent must be granted to create a case. Photography is explicitly sent as denied; no photo bytes or references are included.

The frontend projection is an allow-list. It keeps structured diagnosis, plan identifiers/provenance, measured actual product use, observed levels/evenness/condition, and consent decisions. It excludes free-text diagnosis notes/history details, plan summaries, execution deviations, observed shade descriptions, outcome notes, and photo references. This minimizes exposure but does not guarantee that every structured code entered by a person is anonymous; staff must use opaque references and never enter names, contact details, or identifying text.

A validated record is frozen for review before submission. The request body and idempotency key remain unchanged during retries. Editing unlocks the form and requires a new validation/request key. The frontend does not write to browser storage or cache API responses. No learning ingestion is performed.

A private salon case may be recorded without source-rule references when the remaining record and consent requirements pass. Such a record is explicitly classified as not eligible for secondary learning; the server candidate builder also refuses missing or blank source-rule provenance. Staff must never invent references to bypass this exclusion.

**Release gate remains closed.** The build flag is false in `.env.example`. The current Neon Function deployment predates the case API implementation, migration `0004` has not been applied to the live Neon main branch, and the legal/privacy policy, retention/deletion workflow, and real valid-token tenant integration checks remain incomplete. Do not set the frontend flag to true or deploy/enable server-side case storage until those gates are independently completed and explicitly approved. The server-side `COLORIST_CASES_ENABLED` and `COLORIST_CONSENT_POLICY_VERSION` checks remain authoritative.


## On-demand service case details

Each service-history row can request one case through the existing tenant-scoped `GET /v1/tenants/{tenantId}/cases/{caseId}` endpoint. The browser validates both UUID path identifiers and validates that the returned case belongs to the selected tenant. The request uses a fresh bearer token, `credentials: omit`, `cache: no-store`, and `redirect: error`.

Details are fetched only after a staff member opens a history row. The UI renders structured diagnosis levels, chart swatch references, plan provenance, actual product codes and measured grams, developer labels, processing durations, observed levels/evenness/condition, and server-stamped consent provenance. It deliberately does not render free-text notes, diagnosis history details, plan summaries, execution deviations, observed shade descriptions, or photo references. The detail component does not write to browser storage.

A tenant change remounts the workspace and discards the prior detail state. In-flight detail requests are ignored after the component effect is cleaned up; no response is reused across tenant contexts. Server-side membership resolution and forced RLS remain the authorization boundary.

## Gated retention deletion API

The authenticated API client now exposes a typed `deleteServiceCaseForRetention(tenantId, caseId, idempotencyKey)` method. It sends a bodyless POST with a stable idempotency key, a fresh bearer token, `credentials: omit`, `cache: no-store`, and `redirect: error`. It validates the server confirmation that `salon_record` was revoked.

This is not yet wired to a history/detail-screen delete control. The server-side `COLORIST_RETENTION_DELETION_ENABLED` gate defaults to false. The endpoint remains unavailable until migration 0005 is separately approved/applied and the updated Neon Function is explicitly deployed. No frontend or server release gate is enabled by this PR.