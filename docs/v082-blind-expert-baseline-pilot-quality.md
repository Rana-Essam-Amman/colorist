# V0.8.2 — Blind Expert Baseline & Pilot Quality

## Event contract and Packet storage

V0.8.2 uses the existing append-only salon shadow event stream with a versioned creation contract:

- `CASE_CREATED` schemaVersion **2** stores only `caseKind` and `expertBaseline`. It does not contain a Packet, winner, alternatives, ranking scores, or developer scores.
- `PACKET_REVEALED` schemaVersion **2** is appended only after the baseline event. Its payload stores the complete validated workflow snapshot, including the Packet, service decision, Builder result, diagnosis, target observation, and supporting context. The Packet snapshot therefore lives in the `PACKET_REVEALED.payload`, not in the V0.8.2 `CASE_CREATED` payload.
- The database assigns `created_at` and `sequence_number` to each event. The API rejects decision, strand, and outcome events before Packet reveal and rejects a second reveal.
- A V0.8.2 case with a baseline but no `PACKET_REVEALED` event is an incomplete Draft. It cannot accept downstream outcomes and is excluded from `pilotCompletedCount`, outcome metrics, and blind-agreement metrics. Before reveal, diagnosis and target data remain only in the active browser session; they are first persisted inside the `PACKET_REVEALED` snapshot. Closing or refreshing the application before reveal loses those unsaved inputs. The server retains the baseline-only Draft, but V0.8.2 does not provide a resume editor for its diagnosis/target state.
- V0.8.1 `CASE_CREATED` schemaVersion **1** remains unchanged and readable. Its full snapshot, including Packet, remains in `current.created`; the read model also exposes that legacy snapshot through `current.packet`. V0.8.2 exposes the revealed event through `current.packet`.
- Baseline corrections append `EXPERT_BASELINE_CORRECTED` schemaVersion 2 only after reveal, with `replacesEventId` pointing to the original `CASE_CREATED` baseline or a prior correction and a required structured `correctionReason` (`DATA_ENTRY_ERROR`, `EXPERT_REASSESSMENT`, or `OTHER`). The original event is never rewritten or deleted. The correction must preserve the original `caseKind`. Corrections remain visible in the Timeline but never replace the pre-reveal `CASE_CREATED.expertBaseline` used as the blind-measurement source.

Idempotency keys and request fingerprints remain enforced by the existing database append function. Each event is immutable; corrections are new events linked to the event they supersede.

## Trust boundary

The server timestamp and event sequence establish the order in which the system registered the baseline and Packet reveal. They do **not** cryptographically prove that the expert did not see a recommendation outside the application before recording the baseline. This is an operational session-order control, not cryptographic proof of blindness.

## Baseline payload

A recorded baseline contains:
- `mode: "BLIND_RECORDED"`
- A service route from the existing expert service-route enum
- Up to four exact shade codes present in the current Elgon Moda & Styling catalog (free text is not accepted as a code); dye formulas require a complete 100% total in 5% increments. Codes are matched exactly, without trimming or normalization.
- A developer volume from 10/20/30/40 Vol, or explicit `null` when the service has no developer
- Optional expected level and required confidence from 1–5

A skipped baseline contains `mode: "SKIPPED"`, a required reason (`NO_INDEPENDENT_FORMULA`, `TIME_PRESSURE`, `TRAINING_CASE`, or `OTHER`), and an optional note. Skipped cases may still contribute to ordinary REAL_SALON outcome metrics after Packet reveal, but never to blind agreement.

## Pilot metrics

All pilot metrics are calculated from persisted events in the database:

- `pilotCompletedCount`: REAL_SALON schemaVersion 2 cases with a ready Packet reveal. This includes recorded and skipped baselines.
- `blindAgreementN`: completed REAL_SALON cases whose original `CASE_CREATED.expertBaseline` is `BLIND_RECORDED`; TEST_FIXTURE and originally SKIPPED cases are excluded. Post-reveal corrections, including SKIPPED-to-BLIND changes, cannot change the measurement cohort or its values.
- Service agreement compares baseline service route with the revealed service decision.
- Developer Volume agreement compares non-null baseline developer volume with the revealed Packet winner volume.
- Exact formula match compares shadeCode/percentage components independent of component order.
- Average formula distance aligns the original pre-reveal expert components with winner components by shadeCode, treats missing shades as 0%, sums absolute percentage differences, then divides by 2 (range 0–100).

No success threshold or “Near Match” classification is inferred. SKIPPED cases with a reveal remain eligible for ordinary outcome metrics; baseline-only drafts and TEST_FIXTURE cases do not.

## Remaining diagnosis defaults

V0.8.2 does not redesign the existing diagnosis schema. The UI still initializes fields with explicit placeholder/default values that can remain untouched unless the employee changes them:

- Per-zone current level, natural level, and grey percentage: `null`; confidence: `0`.
- Per-zone resistance, existing color, porosity, elasticity, damage, and banding: `UNKNOWN`.
- Global hair length, strand thickness, density, scalp sensitivity, and allergy-test status: `UNKNOWN`.
- Previous chemical services: `["UNKNOWN"]`; weeks since last chemical service: `null`.
- Target observation starts with `EMPLOYEE_DESCRIPTION`, unknown image-quality and pattern values, `hairCoveragePercent=0`, `occlusionPercent=100`, and `PROPOSED` confirmation. These values can be persisted unchanged if the employee confirms the form without noticing them; the confirmation checkbox does not prove that these fields were individually reviewed.

These are retained diagnosis-schema defaults, not expert Baseline defaults. Baseline mode, service route, developer choice, developer volume, confidence, expert decision, and strand result require explicit choices.

## Safety and scope

The workflow remains shadow-only: `approvedForFormulaExecution=false`, `developerGramsConfirmed=null`, and no formula execution, printing, export, image analysis, ranking changes, or chemistry-rule changes are introduced by V0.8.2.
