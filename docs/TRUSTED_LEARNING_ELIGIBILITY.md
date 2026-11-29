# Trusted Learning Eligibility Gate

Status: domain-level policy evaluator only; no ingestion endpoint, database write, tenant participation UI, or production learning activation is implemented by this change.

## Purpose

This module defines the minimum authorization and evidence envelope required before one private salon service case may be minimized into a global learning contribution. It is intentionally a pure evaluator. It does not authenticate a user, load authorization facts, approve a jurisdiction, review a catalog, or persist a contribution.

The caller must construct `TrustedLearningAuthorization` exclusively from trusted server-side records. A browser request, UI flag, client-supplied boolean, or case JSON field is never an authorization source.

## Required independent gates

| Gate | Required state | Effective-time rule |
|---|---|---|
| Salon participation | Latest versioned participation decision is granted | Agreement grant must predate or equal case creation |
| Client salon-record consent | Latest case-scoped decision is granted | Must predate or equal case creation |
| Client secondary-learning consent | Latest case-scoped decision is granted | Must predate or equal case creation |
| Jurisdiction | Country code and approved transfer/legal review version | Approval must predate or equal case creation |
| Staff governance | Approved staff transparency/governance policy version | Approval must predate or equal case creation |
| Catalog | Exact catalog version independently approved for use in this learning population | Approval must predate or equal case creation |
| Professional quality | Independent quality status approved | Review must occur at or after the observed outcome |
| Service outcome | Existing domain validation passes | Must be complete and professionally assessed |

Any missing, denied, revoked, blocked, unreviewed, malformed, or temporally inapplicable gate excludes the case. Reasons are stable machine-readable codes and contain no case, tenant, client, or staff identifiers.

A later salon agreement or client opt-in never backfills an older case. A later revocation or denial excludes the case immediately when the current server-side authorization envelope is evaluated.

## Minimization and cohort isolation

The adapter produces one contribution per eligible service case, never one per hair zone. The contribution includes only:
- jurisdiction code;
- service category;
- exact catalog version;
- coarse starting-level band;
- observed professional target-result category;
- observed evenness category;
- coarse observed calendar month.

It excludes exact observation timestamps, case IDs, tenant IDs, client/staff references, product codes, grams, developer labels, notes, photos, and arbitrary free text.

Descriptive insight queries now require an exact jurisdiction match in addition to service, catalog version, and starting-level band. Cases from different jurisdictions cannot be combined to satisfy the minimum cohort of 20.

Photography remains excluded from the initial learning dataset, even if separate photography consent exists.

## Deliberate non-goals and release boundary

This change does **not**:
- create or update salon participation records;
- define which countries or cross-border transfers are legally approved;
- approve the current Elgon catalog (the current dataset remains marked `in_review`);
- create a professional quality-review workflow;
- read authoritative consent events from PostgreSQL;
- persist learning contributions or ingestion receipts;
- expose a browser or staff ingestion endpoint;
- build global insight retrieval or query-rate/differencing controls;
- train a model, predict a result, recommend a formula, execute chemistry, or mutate manufacturer rules.

The current Neon runtime has no access to `learning.contributions` or `audit.ingestion_receipts`. This remains correct. A later backend phase must add a narrowly scoped server-only ingestion capability, authoritative database consent re-checks, idempotent receipts, tenant/salon participation state, jurisdiction allow-listing, catalog provenance, quality review, revocation withdrawal, and aggregate-only access. It must remain disabled until privacy/legal and operational approvals are recorded.

## Verification contract

Tests cover:
- complete authorization acceptance;
- missing/denied/revoked salon participation;
- salon/client opt-in after case creation (no historical backfill);
- current client consent revocation despite a stale case payload;
- blocked jurisdiction, staff governance, and catalog;
- quality review before the outcome;
- photography exclusion;
- one contribution per case;
- exact jurisdiction cohort separation;
- no raw case, subject, staff, product, or note data in aggregate insight output.

Passing these domain tests does not establish server authorization, database isolation, legal compliance, or production readiness.
