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
| `packet` | Existing `assembleExpertShadowRecommendation` | Ranking order, component roles, scores, developer volume, score weights, target range and the full selected Joint Ranking snapshot are stored exactly as presented |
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

All writes require `Idempotency-Key`. Read and write operations are tenant-scoped and authenticated. API writes validate model snapshots, target depth, component ratios and roles, adapter-derived predicted level and natural share, developer volume, developer score, Joint Score and ranking order before persistence. A mismatch returns HTTP 422 before `createShadowCase`, so no Case or Event row is written.

## Current projections and metrics

The timeline projection selects the latest event for each phase. Replaced events remain in the timeline but are superseded in the current projection. Metrics use only active `REAL_SALON` cases and the latest valid actual-outcome event; `TEST_FIXTURE` cases and aborted cases are excluded. `n` is the eligible latest-outcome sample size (`outcomeCount`). Reflection error is null when either side has no recorded primary reflection rather than treating absence as zero.

## Tests

- Unit: GATED Packet validation and actual injected Joint Ranking spy; model snapshot validation; four zones and full history; target depth gates; strand status distinctions; current ranking contract.
- Database: append-only privileges/triggers, per-case sequence, idempotent replay, changed-payload conflict, append-only correction, optional consultation FK and no partial case on invalid consultation.
- API: direct GATED and Packet-tampering create requests return 422 and do not invoke persistence.
- Real API + disposable PostgreSQL integration: one complete `REAL_SALON` fixture with four diagnosis zones, multi-entry chemical history, target, consistent Packet, expert decision, strand result and actual outcome; a later correction appends a second immutable outcome event. API metrics assert `caseCount`, `outcomeCount`, `n`, mean level error and mean primary reflection error use only the latest REAL_SALON outcome, while a deliberately different `TEST_FIXTURE` outcome is excluded.
- Browser: four-zone input, missing-range GATED, invalid-range GATED, valid 6.8–7.0 Packet, save, expert decision, strand result, actual outcome and metrics.
- V0.8.0 audit harness remains unchanged; no Blend Score, Joint Ranking or Developer Ranking weights/order were modified.

## Packet integrity and current trust boundary

`CASE_CREATED` now requires `packet.jointRankingSnapshot` for every non-GATED Packet. The snapshot contains the ranking ID, target depth range, score weights, available developer volumes, evaluated-pair count and ranked candidate list. Each Packet candidate must match a Builder candidate by the same Candidate ID, ordered shade components and percentages, separate `componentRoles` metadata, nominal/predicted level and Blend Score. The Adapter contract is enforced: `predictedLevel === nominalLevel` and `naturalShare === sum(NATURAL role percentages) / 100`. Packet entries must be unique by Candidate ID and preserve the first-occurrence order of the saved Joint Ranking. The full Joint Ranking snapshot may repeat a Candidate ID only across distinct Developer Volume pairs; duplicate Candidate ID + volume pairs are rejected. The ranking snapshot itself must satisfy the deterministic score/tie-break order. Developer volume, Developer Score and Joint Score must match the saved ranking candidate.

Joint Score is independently recalculated as `round1(0.65 * Blend Score + 0.35 * Developer Score)`. The documented maximum tolerance is `0.05`, half of the 0.1 score-rounding step used by Joint Ranking. Component totals must equal 100 exactly. Target depth range, service blockers, builder status and warning inclusion are cross-checked wherever those values are present in both snapshots.

**Trust boundary:** the server verifies internal consistency of the submitted Builder/Packet/Joint Ranking snapshot. It does not yet rerun the complete Builder candidate generation or Developer/Joint Ranking domain algorithms on the server. Full server-side recomputation remains a later hardening step if those Domain modules are moved into a shared package. This change deliberately does not perform that broad architectural move or alter ranking weights/order.
