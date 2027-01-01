# V0.8.1 — Salon Shadow Case Capture

## Scope and safety boundary

This workflow is independent of the legacy consultation/client-diagnosis aggregate. A shadow case receives its own UUID and can be created without a `ClientDiagnosis` or `consultationId`. If a real consultation ID is supplied by another caller, the database checks the tenant-scoped foreign key before inserting the case and its first event.

The workflow is review and learning only. Every saved case and every API response retains:

- `shadowOnly = true`
- `approvedForFormulaExecution = false`
- `developerGramsConfirmed = null`

There is no apply, execute, print, export, or gram-confirmation action.

## Field map

| Stored field | Source / handling | Unknown and provenance behavior |
|---|---|---|
| `currentHairDiagnosis.zones.root` | Existing `CurrentHairDiagnosis` model, employee-entered | Null levels and existing `UNKNOWN` enum values remain explicit |
| `currentHairDiagnosis.zones.mid` | Existing model, independent input | Never copied from roots automatically |
| `currentHairDiagnosis.zones.ends` | Existing model, independent input | Never copied from roots automatically |
| `currentHairDiagnosis.zones.faceFrame` | Existing model, independent input | Never inferred from roots |
| `currentHairDiagnosis.global.previousChemicalServices` | Full existing model enum list | Complete array is stored without reduction; `NONE` is exclusive |
| `chemicalHistorySnapshot` | Original ClientDiagnosis treatment/date entries when available; otherwise the current diagnosis enum list | Preserves every treatment and known date without inventing weeks; free-text notes and identifying data are not copied |
| `targetObservation` | Existing `createTargetObservation` model | Keeps three existing observation zones, quality, pattern, confidence, source, confirmation and target appearance |
| `targetAppearance` | Existing `createTargetAppearance` model embedded in TargetObservation | Reflection family, intensity range, secondary reflection/intensity and shine are explicit inputs |
| `expertDecisionContext.targetSummary` | `summarizeTargetObservation` output | The depth range is merged explicitly by the workflow adapter; it is not inferred from swatch, reflection or image quality |
| `expertDecisionContext.targetSummary.targetDepthRange` | Direct employee input | Null remains absent. Finite but out-of-domain ranges are preserved so the existing Builder emits its explicit GATED warning |
| `expertDecisionContext.constraints` | Existing context model | Permission, strand status and maximum processing time have no inferred defaults |
| `serviceDecisionTrace.initial` | Existing `decideExpertShadowService` using context-derived recommendation projection | No preliminary Packet is created |
| `builderResult` | Existing `buildBlendCandidates` | Complete candidates, component roles, percentages, exclusions and warnings are snapshotted |
| `packet` | Existing `assembleExpertShadowRecommendation` | Ranking order, scores, developer volume and warnings are stored exactly as presented |
| `serviceDecisionTrace.final` | Existing service decision after Packet assembly | If route, zone strategy or session plan changes, UI and server both block saving |

### Reuse, new input and derived fields

- Optional legacy prefill: `ClientDiagnosis.roots`, `midLengths` and `ends` populate only current/natural levels, grey percent and porosity where semantics match. `faceFrame`, strand thickness, scalp sensitivity, resistance, damage, elasticity and banding remain explicitly unknown; `targetSwatchId` is shown as a hint only. The original chemical treatment/date list is preserved separately without free-text notes.
- Reused directly: `CurrentHairDiagnosis`, `TargetObservation`, `TargetAppearance`, `ExpertDecisionContext`, `createTargetObservation`, `createExpertDecisionContext`, `summarizeTargetObservation`, `decideExpertShadowService`, `buildBlendCandidates`, `assembleExpertShadowRecommendation`.
- Newly requested from the employee: the four diagnosis zones; target-observation readings and quality; target appearance and intensity; target depth range; service permissions; grey strategy; maximum processing time; explicit diagnosis and target confirmations.
- Derived only by existing functions: target summary, reference-match result, initial/final service decisions, Builder candidates, joint ranking, Packet and warning aggregation.
- Unknown is allowed only where the current model declares `UNKNOWN` or `null`. No missing value is silently converted to success, failure, a level, a reflection or a processing limit.

### Strand status mapping

The context model preserves `PASSED`, `FAILED`, `NOT_DONE`, `NOT_APPLICABLE` and `UNKNOWN` as distinct values. `NOT_APPLICABLE` is not treated as a pass and does not create the `STRAND_TEST_NOT_DONE` warning. Event validation requires a null test timestamp for not-performed/not-applicable/unknown results and a valid timestamp for PASS/FAIL/INCONCLUSIVE results.

## Server event contract

Migration: `0021_salon_shadow_case_events.sql`.

- `app.salon_shadow_cases` holds the independent case ID and optional tenant-scoped consultation FK.
- `app.salon_shadow_case_events` is append-only. Events have UUID, case UUID, per-case sequence, event type, schema version, database timestamp, actor subject, actor role, JSON payload, SHA-256 payload hash, idempotency key, request fingerprint and optional replacement event ID.
- Event types: `CASE_CREATED`, `EXPERT_DECISION_RECORDED`, `STRAND_RESULT_RECORDED`, `ACTUAL_OUTCOME_RECORDED`, `CASE_ABORTED`.
- Corrections append a new event referencing an earlier event of the same type. Existing events cannot be updated, deleted or truncated.
- The append function serializes case sequence assignment and idempotency checks. Replaying the same key and fingerprint returns the original event. Reusing the key with a different fingerprint returns a conflict.
- A GATED Packet is rejected by API validation before the database append function is called. No case row or event row is written.
- The application rejects client name, phone, image and photo fields. No such data is part of this event contract.

## API

- `POST /v1/tenants/:tenantId/shadow-cases` — create CASE_CREATED from a ready Packet; optional `consultationId`.
- `POST /v1/tenants/:tenantId/shadow-cases/:caseId/events` — append expert decision, strand result, actual outcome or abort.
- `GET /v1/tenants/:tenantId/shadow-cases/:caseId` — full event timeline and current stage projection.
- `GET /v1/tenants/:tenantId/shadow-cases` — tenant-scoped case list.
- `GET /v1/tenants/:tenantId/shadow-cases/metrics` — current aggregate metrics.

All writes require `Idempotency-Key`. Read and write operations are tenant-scoped and authenticated. API writes validate model snapshots, target depth, component ratios, developer volume, processing time and actual grams before persistence.

## Current projections and metrics

The timeline projection selects the latest event for each phase. Replaced events remain in the timeline but are superseded in the current projection. Metrics use only active `REAL_SALON` cases and the latest valid actual-outcome event; `TEST_FIXTURE` cases and aborted cases are excluded. Reflection error is null when either side has no recorded primary reflection rather than treating absence as zero.

## Tests

- Unit: GATED Packet validation and actual injected Joint Ranking spy; model snapshot validation; four zones and full history; target depth gates; strand status distinctions; current ranking contract.
- Database: append-only privileges/triggers, per-case sequence, idempotent replay, changed-payload conflict, append-only correction, optional consultation FK and no partial case on invalid consultation.
- API: direct GATED create request returns 422 and does not invoke persistence.
- Browser: four-zone input, missing-range GATED, invalid-range GATED, valid 6.8–7.0 Packet, save, expert decision, strand result, actual outcome and metrics.
- V0.8.0 audit harness remains unchanged; no Blend Score, Joint Ranking or Developer Ranking weights/order were modified.
