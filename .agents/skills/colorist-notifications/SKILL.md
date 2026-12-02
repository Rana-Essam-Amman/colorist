---
name: colorist-notifications
description: Govern privacy-safe, tenant-scoped in-app, email, web-push, and operational notifications for Colorist.
---

# Colorist Notifications

**Skill status:** REVIEW_REQUIRED

## Mission and evidence
Deliver minimum actionable information to the correct salon staff member without exposing client identities, consultations, formulas, photos, or sensitive salon data in payloads, previews, logs, or providers. This skill does not select a provider, authorize sending, set reminder timing, or claim a channel is active.

Each channel, event, recipient rule, template, timing rule, retry policy, and provider requires approved authority and end-to-end test. Missing recipient, consent/legal basis, channel configuration, or delivery evidence is UNKNOWN/BLOCKED. Do not send real messages as tests without explicit approval.

## Mandatory intake
Read AGENTS.md, docs/PWA_PRODUCT_ARCHITECTURE.md, docs/BACKEND_API_CONTRACT.md, docs/BACKEND_SECURITY_MODEL.md, docs/TENANT_WORKSPACE_AND_HISTORY.md, and current provider/deployment docs. Inspect event producers, role/membership logic, notification permissions, service worker, email/SMS/push SDKs, queues/jobs, templates, logs, and tests. Do not assume a provider or queue exists.

## Event and recipient contract
Define a versioned event schema with an allow-list of non-sensitive fields. Record tenant/event identity, actor/source transition, purpose/severity, allowed recipients and rationale, active-membership requirement, channel preference/consent/jurisdiction, expiry, dedupe key, retry policy, delivery state, template version, and audit provenance. Resolve recipients server-side from current tenant membership and approved assignment/role policy. Never accept arbitrary recipient addresses, user IDs, tenant IDs, or role claims from browser. Re-check membership before delayed delivery.

## Data minimization
Keep content generic and direct staff to authenticated workspace. Exclude client names/contact details/references, photos, notes, diagnosis, formula, product quantities, outcomes, payment data, tokens, and private deep-link parameters. Review lock-screen previews and provider payloads. Links carry no authority and require fresh authentication plus tenant authorization.

## Channel controls
- In-app: authenticated tenant-scoped API; no public IDs/shared caches.
- Email/SMS: verify recipient ownership and applicable consent/purpose; minimize metadata; avoid private case details.
- Web push: request permission after clear user action/explanation; handle denied/default states; treat subscriptions as credentials; rotate/revoke on logout or membership removal; keep payload generic.
- Operational alerts: route to approved owner/on-call destinations, not salon staff by default; separate service health from client notifications.

Do not add a channel until provider, processing terms, region, retention, deliverability, preferences/unsubscribe, and incident contact are approved.

## Delivery reliability
Use durable outbox/queue only if approved architecture exists. Otherwise asynchronous delivery is UNKNOWN; do not invent a worker or use fire-and-forget promises. Make delivery idempotent, bounded, retryable with backoff, and safe against duplicate/out-of-order events. Expire stale reminders and cancel them when tasks resolve or membership is revoked. Opening a notification always re-fetches data through authenticated API.

## Required verification
- Event allow-list rejects unknown/sensitive fields.
- Recipient resolution cannot cross tenant/role boundaries.
- Removed staff, revoked memberships, and changed assignments stop future delivery.
- Duplicate/retried/out-of-order events do not duplicate harmful actions.
- Expired/resolved reminders are suppressed.
- Push permission denied/withdrawn and token rotation/revocation work.
- Lock-screen, email preview, browser notification, provider logs, and app logs contain no client-sensitive data.
- Deep links require fresh auth and server authorization.
- Provider outage/retry exhaustion is observable without payload disclosure.
- Synthetic recipients and provider sandbox only; no real client messages without approval.

## Sources
Repository: AGENTS.md; docs/PWA_PRODUCT_ARCHITECTURE.md; docs/BACKEND_API_CONTRACT.md; docs/BACKEND_SECURITY_MODEL.md.
Official: W3C Notifications API (https://www.w3.org/TR/notifications/); MDN Notifications API (https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); OWASP API Security Top 10 (https://owasp.org/API-Security/editions/2023/en/0x11-t10/).

## Stop and handoff
Unknown recipient policy, provider, consent, processing terms, permission, or delivery test blocks activation. Do not enable push/email/SMS, create real subscriptions, or send production messages through a skill or documentation PR.
