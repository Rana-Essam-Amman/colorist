# Consent policy baseline (draft; not active)

**Draft version:** `draft-2026-11-29.1`

This document is an engineering/product draft, not legal advice and not an approved production policy. It must be reviewed for each launch jurisdiction, including Jordan and any later market, before a production policy version is configured.

## 1. Salon service-record retention

**Purpose:** Keep a private history of a professional service for the participating salon team: diagnosis, planned work, actual products and measured amounts, application sequence, processing observations, and the result recorded by the professional.

**Data minimization:** The service record uses an opaque pseudonymous client reference. It must not contain a client's name, phone number, email, address, government identifier, identifiable free-text notes, or photographs. Pseudonymous data may still be personal data under applicable law.

**Choice:** This consent is required before the application stores a service case. Refusal means the case is not saved. This choice is separate from secondary learning and photography.

**Revocation:** The current API deliberately does not accept salon-record revocation. A reviewed deletion/retention workflow must first define how the salon can export, delete, or legally retain a record, how backups expire, and what minimal audit evidence remains. Do not promise immediate erasure until that workflow exists.

## 2. Secondary learning and product-improvement analytics

**Purpose:** If separately granted, eligible service outcomes may be transformed by a trusted server process into minimized contributions for aggregate descriptive analysis across participating salons.

**Limits:** Contributions are not used to rank salons or employees, identify a client, or automatically change manufacturer technical rules. Descriptive insights require a minimum cohort of 20 and additional rare-group/differencing controls. A minimum cohort is not a guarantee of anonymity.

**Choice:** This is optional and independent of salon-record retention. Refusal does not prevent the salon from saving an otherwise valid salon service record.

**Revocation:** A revocation must block future contribution. Withdrawal/deletion of previously contributed evidence requires a separate reviewed process. No learning ingestion endpoint is currently implemented or enabled.

## 3. Photography

**Purpose:** Photography may support visual comparison only after a separate photography feature, storage boundary, access policy, retention period, and deletion workflow are reviewed.

**Current product state:** Photo upload, photo-byte storage, and photo-reference retention are not implemented. A photography consent decision may be recorded as a choice, but it does not enable photo capture or storage. The initial choice defaults to denied in the current staff workflow.

## 4. Consent event integrity

- Each scope is decided independently: `salon_record`, `secondary_learning`, and `photography`.
- Decisions are append-only events: `granted`, `denied`, or `revoked`.
- The server assigns the policy version and decision timestamp when it accepts the decision. Client-supplied policy versions and timestamps are not trusted.
- The API records the authenticated staff subject as the actor and labels the capture method `staff_attested`; this records who entered the decision, not proof of the client's identity or a digital signature. Staff must only attest after presenting the approved notice and receiving the person's explicit choice.
- The API does not accept an actor identity, capture method, policy version, or timestamp from request JSON.
- Every consent mutation requires an idempotency key.
- Current consent is derived from the latest event for that scope. Historical events remain immutable.

## 5. Activation checklist

Before setting `COLORIST_CASES_ENABLED=true` and `COLORIST_CONSENT_POLICY_VERSION` in any deployed environment:

1. Obtain privacy/legal review for each jurisdiction and define controller/processor roles.
2. Approve plain-language staff and client-facing text and the consent capture UX.
3. Define retention periods, access rights, export, correction, deletion, backup expiry, and complaint handling.
4. Implement and test salon-record revocation plus deletion/retention workflow.
5. Define secondary-learning withdrawal for contributions already accepted.
6. Review data residency, cross-border transfers, sub-processors, security incident handling, and staff access.
7. Verify that the exact approved policy version is displayed to the person making the decision.
8. Complete real-account, tenant isolation, consent revocation, and recovery tests.

Until all items are approved, the API's case-storage release gate must remain disabled.
