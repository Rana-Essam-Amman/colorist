# Trusted Learning Ingestion

Status: merged in PR #58 and hardened by PR #69. Migration 0008, forward migration 0009, and the API route are present in `main`; migrations 0008–0009 remain unapplied to the live database pending explicit operator approval. The deployed API must be separately verified before use. All learning-ingestion gates remain disabled by default; PR merge is not approval to migrate, deploy, configure policy versions, or activate learning.

## Contract

The endpoint is:

`POST /v1/tenants/{tenantId}/cases/{caseId}/learning-ingestion`

The caller supplies only:
- tenant and case UUIDs in the path;
- a required `Idempotency-Key` header;
- a verified Bearer token.

A request body is rejected. Consent, salon participation, jurisdiction, legal approval, staff policy, catalog approval, quality review, service result, and the minimized contribution are never accepted from the browser.

The endpoint returns `503` unless all of these server-side gates are enabled/configured:
- case storage;
- tenant learning governance;
- professional quality review;
- learning ingestion and a valid `COLORIST_LEARNING_INGESTION_POLICY_VERSION`.

The gate is off by default. A successful API response does not activate learning globally or expose contribution rows.

## Server and database boundary

The API opens one tenant-scoped transaction using the verified subject and selected tenant, reads the immutable case plus the minimal current-evidence projection, and builds a seven-field candidate from an allow-list. It does not send raw case JSON to the learning schema.

The database function `app.ingest_case_learning_contribution(uuid,uuid,jsonb,text,text,text)` independently (its current source definition is installed by forward migration 0009):
- rechecks active owner/admin/colorist membership and tenant context;
- acquires the global governance advisory lock and per-case ingestion advisory lock, then takes a case-row `FOR KEY SHARE` lock to serialize against retention deletion; in the deletion-first ordering this currently holds the global lock while waiting, creating cross-tenant lock convoy risk that requires a follow-up forward migration;
- reads the latest current consent, salon participation, jurisdiction declaration, legal jurisdiction approval, staff policy approval, exact service/catalog approval, and professional quality review;
- enforces anti-backdating using database-recorded approval times and case creation time;
- verifies the candidate's jurisdiction, service, catalog version, starting-level band, observed month, target result, and zone-evenness projection against the stored case;
- rejects photography and malformed/partial source data;
- writes at most one minimized contribution per case and one restricted audit receipt atomically.

The API runtime receives EXECUTE on this single SECURITY DEFINER function only. It receives no direct SELECT/INSERT/UPDATE/DELETE privilege on `learning.contributions` or `audit.ingestion_receipts`. The membership resolver receives no function grant.

The server candidate builder also requires non-empty, non-blank source-rule references. A private case without that provenance remains recordable in the salon ledger but cannot produce a learning candidate; missing references are never synthesized.

## Retention-deletion concurrency

Forward migration 0009 preserves migration 0008 as immutable and replaces the ingestion function with a case-row `FOR KEY SHARE` lock. Retention deletion takes a conflicting row lock. CI exercises both real multi-session orderings: ingestion first (deletion waits, then removes the case, receipt, and unshared contribution) and deletion first (ingestion waits, then returns `not_found`). Both paths assert one hashed tombstone and no surviving case, receipt, or contribution. A separate lock-convoy regression now also verifies that an ingestion transaction blocked by deletion does not retain the global governance advisory lock; migration 0010 will move the row lock before that global lock. These tests run only against disposable PostgreSQL 17; they do not prove any migration has been applied to Neon production.

## Pending review and retry behavior

If all non-quality gates and the source record are valid but no professional quality review exists, ingestion returns `awaiting_review` without creating a receipt. After a professional review is recorded, the same idempotency key may be retried.

If any other eligibility requirement is missing, denied, revoked, late, or invalid, the database records a minimized `withheld` receipt. That case cannot be re-submitted under another key; later opt-ins or approvals do not backfill a historical case.

An accepted retry returns a replay status. Reusing an idempotency key with a different fingerprint returns conflict. A different key for a case that already has a receipt returns already processed.

## Withdrawal and privacy

Later consent revocation/denial, salon participation changes, jurisdiction changes or approval changes, staff-policy changes, catalog-approval changes, and blocking/invalid quality review withdraw an accepted contribution in the same transaction as the event. The contribution row is deleted; the restricted receipt retains only minimal replay and withdrawal metadata.

Contribution identifiers are newly generated and are not derived from case IDs. The learning row contains no tenant, case, client, staff, product code, measured grams, developer label, notes, photos, raw diagnosis, or exact event timestamp. The observation month is retained as a month bucket; the contribution `created_at` is also normalized to the UTC month start.

The one-case/one-contribution rule prevents zones from inflating cohort size. Aggregate insights are not part of PR #58; minimum cohort size 20, suppression, and differencing controls remain mandatory before any aggregate read API is built.

## Safety boundaries

- Manufacturer catalog and technical rules remain authoritative and immutable.
- Learning output remains descriptive only; it cannot generate formulas, execute chemistry, predict outcomes, or mutate manufacturer rules.
- No live Neon migration, deployment, gate activation, customer data, or paid service was included in PRs #58 or #69.


## Regression coverage

The PostgreSQL 17 integration suite exercises every withdrawal trigger with fresh accepted contributions: client consent, salon participation, tenant jurisdiction, legal jurisdiction approval, staff governance, exact catalog approval, and professional quality review. Each case asserts that the contribution row is deleted, the receipt is retained with the expected stable reason, and a withdrawn idempotency replay cannot recreate the contribution.
