---
name: colorist-payments-billing
description: Govern future subscriptions, billing state, checkout, renewals, cancellation, refunds, and payment-provider webhooks without storing card data.
---

# Colorist Payments & Billing

**Skill status:** REVIEW_REQUIRED

## Mission and evidence
Store only minimum provider references and billing state needed for product access. Card numbers, security codes, magnetic-stripe data, or raw payment credentials must never enter Colorist databases, logs, analytics, support messages, or browser storage. This skill does not select a provider, set prices, authorize charges, promise tax treatment, or establish refund/cancellation law.

Provider, pricing, tax, invoice, grace-period, entitlement, cancellation, refund, currency, and jurisdiction decisions require product/legal/finance authority. Missing authority or provider evidence is UNKNOWN/BLOCKED. A mock checkout or green CI is not proof of a real integration.

## Mandatory intake
Read AGENTS.md, current API/security architecture, deployment runbook, package manifest, provider configuration, and billing code. Search for payment SDKs, webhook routes, billing tables, secrets, and feature gates. Use installed code-verification, security, QA, and marketplace/provider skills. Verify current official provider docs and applicable PCI DSS materials for the selected integration. Current repository evidence does not establish an active provider or production billing capability; confirm at exact SHA and do not assume Stripe.

## Card-data prohibition
Prefer provider-hosted checkout or provider-controlled payment components so card data goes directly to the provider. Colorist must not render/proxy raw PAN/CVV entry, store card numbers/CVV/PIN/magnetic-stripe/authentication data, log checkout bodies/tokens/client secrets/authorization headers, accept client-supplied subscription status, or trust redirect query parameters as payment proof. Store only approved provider references, plan/price, currency, period boundaries, status, and event IDs where justified. These references remain sensitive and tenant-scoped.

## Billing state and webhook security
Define state transitions from the provider's documented event model and approved commercial policy; never invent states. Derive entitlements server-side from verified provider state and approved plan mapping, never frontend flags or unverified webhook JSON. Specify trial, activation, renewal, payment failure, grace period, pause, cancellation, refund, chargeback, plan change, duplicate/out-of-order events, and outage. Undecided policy is UNKNOWN.

Verify webhook signatures using exact provider guidance and raw request bytes where required. Reject invalid/replayed events; persist idempotent receipts with unique provider/event key; handle duplicate, delayed, out-of-order events; update state transactionally or via a recoverable outbox; never trust tenant/user/amount/currency/plan from unverified input; bound request size and redact secrets.

## Tenant ownership
Define whether salon, legal entity, or individual is payer. Never assume one identity maps to one salon. Multiple tenant memberships must not transfer billing authority or disclose invoices. Specify and test billing roles and invoice/refund/cancel permissions.

## Required verification
- Scan for PAN/CVV in application storage and logs.
- Redirect alone cannot activate entitlements.
- Invalid signature, replay, duplicate, delayed, out-of-order, malformed webhook tests.
- Idempotency under concurrent delivery and process retry.
- Tenant A cannot read tenant B subscriptions, invoices, references, or events.
- Unauthorized roles cannot plan-change, cancel, refund, or export billing.
- Failure, cancellation, refund, chargeback, outage, and reconciliation match approved policy.
- Sandbox test transactions only; production charges require explicit owner approval.
- Establish exact PCI scope with provider and qualified compliance owner; hosted checkout alone does not prove PCI compliance.

## Sources
Repository: AGENTS.md; docs/BACKEND_SECURITY_MODEL.md; docs/BACKEND_API_CONTRACT.md; docs/NEON_FUNCTION_DEPLOYMENT.md.
Official: PCI Security Standards Council (https://www.pcisecuritystandards.org/); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); Stripe security guide only if Stripe is selected (https://docs.stripe.com/security/guide); Stripe webhooks only if Stripe is selected (https://docs.stripe.com/webhooks).

## Stop and handoff
No provider, merchant account, pricing policy, webhook secret, live checkout, production charge, or entitlement gate without explicit approval and end-to-end sandbox evidence. Until then billing is NOT IMPLEMENTED/BLOCKED.
