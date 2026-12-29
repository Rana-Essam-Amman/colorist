# Global Learning Hub — Architecture and Governance Contract

Status: proposed architecture baseline; implementation requires a separate security and jurisdiction review  
Decision date: 2026-11-28  
Product: Colorist / first brand integration: Elgon Moda & Styling

## 1. Product objective

Colorist is intended to become a global professional color-intelligence hub. Participating salons and colorists in different countries should benefit from reliable patterns learned from real, documented service outcomes contributed by other participating users.

The shared hub is not a shared client database. It is a separately governed learning system that receives only explicitly authorized, minimized, quality-checked contributions and returns aggregate insights.

The intended loop is:

1. A salon records a consultation, its professionally reviewed plan, the actual work performed, and the observed outcome.
2. The salon and the relevant client have given the required, purpose-specific permissions.
3. A controlled server-side contribution pipeline validates consent, provenance, completeness, and allowed fields.
4. The hub adds an eligible contribution to the appropriate global cohort.
5. Quality and privacy controls assess whether a cohort is large and reliable enough to produce a descriptive insight.
6. Participating users can see the insight, its population, sample size, date range, uncertainty, and limitations.
7. The insight can inform professional review; it cannot silently prescribe or change chemical rules.

## 2. Non-negotiable separation of data

### A. Salon operational data (private tenant boundary)

Contains the salon's own client records, consultations, service history, staff records, actual quantities, notes, and any consented photographs.

- A tenant can access only its own operational records, subject to staff roles.
- A salon's records are never visible to another salon.
- Tenant identifiers, client identifiers, staff identifiers, contact details, free-text notes, and photo references are not part of the shared learning dataset.
- Operational records remain governed by the salon's retention, export, correction, and deletion controls.

### B. Global learning contributions (separate governed boundary)

Contains only a strict allow-list of normalized, purpose-limited fields needed for aggregate analysis. It must not be a copy of the operational database.

Potential allow-listed fields, subject to privacy review:
- product line and exact catalog/rule version;
- coarse market/region and service category;
- normalized starting-level bands, grey-percentage bands, and zone condition/porosity categories;
- normalized planned-versus-observed outcome categories;
- structured actual-versus-planned deviation categories;
- measurement-quality flags and coarse time bucket.

Excluded by default:
- client names, contact details, addresses, account IDs, salon names, employee names/IDs;
- raw consultation notes, arbitrary free text, exact appointment timestamps;
- image bytes, image URLs, storage paths, and photo references;
- direct identifiers or stable cross-salon client identifiers;
- unreviewed formula recipes or any inferred manufacturer instruction.

Pseudonymous data is still potentially personal data. Removing names does not by itself make a dataset anonymous. The hub must document re-identification risk and apply aggregation, access, retention, and legal controls.

## 3. Consent and participation model

Global contribution is OFF by default. It requires all applicable gates:

1. **Salon participation:** an authorized salon owner/admin explicitly enables participation under a versioned participation agreement and privacy notice.
2. **Client permission:** the client gives a separate, informed, recorded opt-in for the specified secondary learning purpose. Service-history permission is not a substitute.
3. **Staff transparency and governance:** staff are informed about what is recorded and how work data is used. Employment-law review must determine the appropriate lawful basis; employee consent must not be assumed to be freely given.
4. **Jurisdiction eligibility:** the contribution is accepted only where the relevant country/region, transfer, retention, and notice requirements have been reviewed and enabled.
5. **Record eligibility:** the case passes schema, consent, provenance, quality, and duplicate checks.

A denial or missing permission means the case stays within the salon's operational boundary and is excluded from global learning. A later opt-in must not silently backfill historical cases; each contribution must have a traceable authorization decision.

Consent records must include purpose, policy/notice version, scope, actor, timestamp, jurisdiction, and status. Revocation must stop future use immediately after the system receives and validates it, exclude the case from future cohorts, and trigger the documented deletion/recalculation process for derived data where technically and legally required. Do not promise that every previously published aggregate can always be reversed; explain the limits before consent is collected.

Photography is a separate purpose and remains excluded from the initial global learning pipeline, even when photo storage has been consented to.

## 4. Multi-tenant security model

- Every operational row is tenant-scoped and protected by server-side authorization and database row-level security.
- A tenant ID must be derived from a verified server-side identity/session claim, never trusted from a client-supplied field.
- Staff access is role-scoped and audited.
- The browser must never connect directly to privileged learning-ingestion credentials.
- Global contribution ingestion runs server-side, re-checks the current consent state, validates an explicit field allow-list, and writes to a separate learning boundary.
- No tenant-facing API may return another tenant's raw contribution.
- Global APIs return approved aggregate insights only; they do not expose contribution-level records.
- Secrets, service-role credentials, signing keys, and encryption keys must never be shipped to the PWA.
- Revocation, export, deletion, and access events must be auditable.
- Static PWA caching must never include client records, contributions, credentials, or learning responses containing sensitive case-level data.

## 5. Learning stages and release gates

### Stage 0 — governance and secure foundations (next implementation phase)

- Confirm operating entity, data-controller/processor roles, participating countries, hosting region, cross-border transfer requirements, retention periods, and incident process with qualified privacy/legal review.
- Select a backend and hosting region only after security, cost, free-tier, availability, backup, and residency review.
- Design tenant isolation, identity, staff roles, consent ledger, audit events, export/deletion, and server-only ingestion.
- Threat-model malicious tenants, compromised staff accounts, bulk extraction, consent races, duplicate/replayed submissions, and inference attacks.
- No global contribution ingestion until the above controls are implemented and tested.

### Stage 1 — private outcome ledger

Complete the salon's own append-only service record, consent lifecycle, actual-work capture, observed outcomes, and export/deletion controls. This stage must work even when a salon declines global participation.

### Stage 2 — global descriptive intelligence

Start with structured, de-identified/aggregated descriptive statistics only. No model training and no formula prediction.

- Use a provisional minimum cohort of 20 eligible cases for any displayed global insight; this is a conservative product gate, not a guarantee of anonymity or legal compliance.
- Apply stricter suppression for rare combinations and small subgroups. Do not reveal a cohort merely because its total count reaches 20 if a filter or drill-down can isolate a person or salon.
- Show sample count, date range, represented market/product population, missingness, quality score, and limitations.
- Avoid salon rankings, employee leaderboards, and performance comparisons that could identify or unfairly penalize contributors.
- Prevent repeated-query differencing and other inference attacks through query controls and output review.

### Stage 3 — validated advisory intelligence

Only after sufficient high-quality longitudinal data and independent evaluation:
- evaluate insights on held-out time periods and across countries, product revisions, starting conditions, and service categories;
- report uncertainty, calibration, sample size, bias checks, and abstention conditions;
- show similar cases as aggregate patterns, not as instructions copied from another stylist;
- require qualified professional review before an advisory feature is released.

### Stage 4 — controlled technical-rule proposals

The learning system may create a review proposal with supporting evidence. It must never write directly to the manufacturer catalog, technical rules, formula engine, or safety gates.

A technical-rule change still requires exact current manufacturer evidence, applicability confirmation, a new version, regression tests, qualified professional review, and explicit release approval.

## 6. Data quality and evidence hierarchy

Each contribution must distinguish:
- measured values from self-reported estimates;
- not recorded from not applicable;
- planned work from actual work;
- objective observed outcomes from client satisfaction and stylist opinion;
- manufacturer-verified rules from professionally reviewed practice and experimental hypotheses.

Quality controls must detect incomplete cases, impossible values, duplicate submissions, inconsistent units, suspicious repeated patterns, and changes in measurement/lighting conditions. Low-quality or disputed cases may remain in the private salon history but must not contribute to global insights.

No global insight may be described as causal proof. A large number of observations does not prove that a particular formula caused a particular result.

## 7. Product and technical safety invariants

The global hub must not:
- infer missing Elgon corrector mappings or doses;
- turn crowd-sourced combinations into manufacturer instructions;
- change shade mappings, ratios, corrector quantities, developer strengths/quantities, lift claims, processing times, compatibility rules, or safety gates;
- generate or authorize a chemical service from a global pattern;
- promise a guaranteed color result.

Existing hard boundaries remain literal:
- formula generation is disabled until the Elgon evidence and professional acceptance gates are satisfied;
- chemical execution authorization is disabled;
- formula-rule mutation through learning is disabled.

## 8. Architecture decision: centralized aggregate hub, not shared tenant records

The target architecture is a separately permissioned, server-side global learning service fed by validated, minimized contributions from participating tenants. It is not a cross-tenant query over salon tables.

The first global release should use transparent aggregation, not automatic model training. The architecture may later evaluate privacy-preserving techniques such as differential privacy or federated analysis, but those are not assumed to exist and must not be marketed as protections until implemented, tested, and reviewed.

No backend vendor or region is selected by this document. Supabase is one candidate, not an approved decision. Provisioning is blocked pending the Stage 0 review.

## 9. Acceptance criteria before first global contribution

- A salon can use the product without joining global learning.
- Client secondary-learning consent is separate, explicit, versioned, and revocable.
- Salon participation and jurisdiction eligibility are independently checked.
- No contribution is accepted from a denied, missing, expired, or revoked authorization.
- The server constructs the contribution from an allow-list; clients cannot submit arbitrary fields into the global store.
- Operational tenant records and global contributions have separate storage/access boundaries.
- No raw photos, free-text notes, direct identifiers, or stable cross-salon subject IDs enter the initial global dataset.
- Global outputs suppress small and rare cohorts and resist drill-down/differencing.
- Every insight carries population, sample size, time range, quality, uncertainty/limitations, and version metadata.
- Automated tests prove tenant isolation, consent denial/revocation, replay protection, field allow-list enforcement, and non-mutation of technical rules.
- Privacy/security review and the relevant jurisdictional approvals are recorded before production enablement.

## 10. Immediate implementation sequence

1. Produce a data-flow diagram and threat model for the two data boundaries.
2. Define the consent and participation state machine, including revocation and deletion propagation.
3. Define a strict global contribution schema and a server-side eligibility validator.
4. Compare backend/hosting candidates against region, isolation, RLS, encryption, backups, audit, export/deletion, and free-tier constraints.
5. Implement tenant identity and private operational persistence first.
6. Implement global contribution ingestion only after security and privacy acceptance.
7. Build aggregate descriptive insights only after enough valid, opted-in cases exist.

Until these gates are satisfied, the application must present global learning as a future capability and must not imply that user data is already being pooled or that the system is learning across salons.


## Implementation status — trusted eligibility evaluator

The domain-level trusted eligibility evaluator is implemented in `src/domain/learning/trusted-learning-eligibility.ts` and documented in `docs/TRUSTED_LEARNING_ELIGIBILITY.md`. It requires current case-scoped consent, pre-existing salon participation, approved jurisdiction and staff-governance decisions, approved catalog provenance, and professional quality review. It rejects later opt-ins for historical cases and excludes photography. Descriptive cohorts now include an exact jurisdiction dimension.

Trusted ingestion and the fixed-shape aggregate-only insight reader are implemented in source behind separate default-off gates. Migration 0012 gives a dedicated NOLOGIN reader role access to a SECURITY DEFINER aggregate function; the API runtime can execute that function but cannot read contribution rows. Cohorts below 20 are omitted, and each outcome distribution is suppressed if any category is below 20 or the distribution does not cover the full cohort. No query filters, contribution-level reads, predictive outputs, or formula recommendations are exposed. Migration 0012 is not applied to live Neon, the API deployment is not verified, and learning remains inactive. The current Elgon catalog is still in review. Do not claim global learning is active.


Initial contribution time is minimized to a calendar-month bucket; exact observation timestamps are not part of the learning contribution or insight period range.
