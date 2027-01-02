import { createHash, randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";
import type { ShadowCaseEventRecord, ShadowCaseEventType, ShadowCaseMetrics, ShadowCaseTimeline, ShadowCaseWriteResult } from "./shadow-case-contracts.js";

interface AppendRow { result: ShadowCaseWriteResult["kind"]; returned_case_id: string | null; returned_event_id: string | null; returned_sequence: number | null; }
interface EventRow {
  event_id: string; case_id: string; sequence_number: number; event_type: ShadowCaseEventType;
  schema_version: number; created_at: Date | string; actor_role: string;
  payload: Record<string, unknown>; payload_sha256: string; replaces_event_id: string | null;
}
interface CaseRow {
  case_id: string; tenant_id: string; consultation_id: string | null;
  status: "ACTIVE" | "ABORTED"; created_at: Date | string;
}
function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
function mapEvent(row: EventRow): ShadowCaseEventRecord {
  return { eventId: row.event_id, caseId: row.case_id, sequence: row.sequence_number,
    eventType: row.event_type, schemaVersion: row.schema_version, createdAt: iso(row.created_at),
    actorRole: row.actor_role, payload: row.payload, payloadSha256: row.payload_sha256,
    replacesEventId: row.replaces_event_id };
}
function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export async function appendShadowCaseEvent(
  pool: Pool, subject: string, tenantId: string, caseId: string, eventType: ShadowCaseEventType,
  schemaVersion: number, payload: Record<string, unknown>, idempotencyKey: string,
  requestFingerprint: string, replacesEventId: string | null
): Promise<ShadowCaseWriteResult> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const eventId = randomUUID();
    const result = await client.query<AppendRow>(
      `SELECT result, returned_case_id::text, returned_event_id::text, returned_sequence
       FROM app.append_salon_shadow_case_event(
         $1::uuid,$2::uuid,$3::uuid,NULL,$4,$5,$6,$7::jsonb,$8,$9,$10,$11::uuid
       )`,
      [tenantId,caseId,eventId,eventType,schemaVersion,subject,JSON.stringify(payload),
       sha256(payload),idempotencyKey,requestFingerprint,replacesEventId]
    );
    await client.query("COMMIT");
    const row=result.rows[0];
    return row ? { kind: row.result, caseId: row.returned_case_id,
      eventId: row.returned_event_id, sequence: row.returned_sequence }
      : { kind: "invalid", caseId: null, eventId: null, sequence: null };
  } catch(error) {
    try { await client.query("ROLLBACK"); } catch { /* preserve original */ }
    throw error;
  } finally { client.release(); }
}
export async function createShadowCase(
  pool: Pool, subject: string, tenantId: string, consultationId: string | null,
  payload: Record<string, unknown>, idempotencyKey: string, requestFingerprint: string
): Promise<ShadowCaseWriteResult> {
  const client = await beginTenantTransaction(pool,subject,tenantId);
  try {
    const caseId=randomUUID(), eventId=randomUUID();
    const schemaVersion=Object.hasOwn(payload,"expertBaseline")?2:1;
    const result=await client.query<AppendRow>(
      `SELECT result,returned_case_id::text,returned_event_id::text,returned_sequence
       FROM app.append_salon_shadow_case_event(
         $1::uuid,$2::uuid,$3::uuid,$4::uuid,'CASE_CREATED',$5,$6,$7::jsonb,$8,$9,$10,NULL
       )`,
      [tenantId,caseId,eventId,consultationId,schemaVersion,subject,JSON.stringify(payload),
       sha256(payload),idempotencyKey,requestFingerprint]
    );
    await client.query("COMMIT");
    const row=result.rows[0];
    return row ? {kind:row.result,caseId:row.returned_case_id,eventId:row.returned_event_id,sequence:row.returned_sequence}
      : {kind:"invalid",caseId:null,eventId:null,sequence:null};
  } catch(error) {
    try { await client.query("ROLLBACK"); } catch { /* preserve original */ }
    throw error;
  } finally { client.release(); }
}
export async function readShadowCase(
  pool: Pool, subject: string, tenantId: string, caseId: string
): Promise<ShadowCaseTimeline | null> {
  const client=await beginTenantTransaction(pool,subject,tenantId);
  try {
    const c=await client.query<CaseRow>(
      `SELECT case_id::text,tenant_id::text,consultation_id::text,status,created_at
       FROM app.salon_shadow_cases WHERE tenant_id=$1::uuid AND case_id=$2::uuid`,[tenantId,caseId]);
    const caseRow=c.rows[0];
    if(!caseRow){await client.query("COMMIT");return null;}
    const e=await client.query<EventRow>(
      `SELECT event_id::text,case_id::text,sequence_number,event_type,schema_version,created_at,
       actor_role,payload,payload_sha256,replaces_event_id::text
       FROM app.salon_shadow_case_events
       WHERE tenant_id=$1::uuid AND case_id=$2::uuid ORDER BY sequence_number ASC`,[tenantId,caseId]);
    await client.query("COMMIT");
    const events=e.rows.map(mapEvent);
    const latest=(type:ShadowCaseEventType)=>events.filter(x=>x.eventType===type).at(-1)?.payload ?? null;
    const created=latest("CASE_CREATED");
    const latestEvent=events[events.length-1];
    if(!created || !latestEvent) return null;
    return {
      case:{caseId:caseRow.case_id,tenantId:caseRow.tenant_id,consultationId:caseRow.consultation_id,
        status:caseRow.status,createdAt:iso(caseRow.created_at),latestEvent},
      events,
      current:{created,packet:latest("PACKET_REVEALED")??(Object.hasOwn(created,"packet")?created:null),
        expertBaseline:latest("EXPERT_BASELINE_CORRECTED")??(Object.hasOwn(created,"expertBaseline")?created:null),
        expertDecision:latest("EXPERT_DECISION_RECORDED"),
        strandResult:latest("STRAND_RESULT_RECORDED"),actualOutcome:latest("ACTUAL_OUTCOME_RECORDED"),
        aborted:caseRow.status==="ABORTED"}
    };
  } catch(error) {
    try { await client.query("ROLLBACK"); } catch { /* preserve original */ }
    throw error;
  } finally { client.release(); }
}
export async function listShadowCases(
  pool:Pool,subject:string,tenantId:string,limit:number
):Promise<Array<{caseId:string;status:"ACTIVE"|"ABORTED";createdAt:string;eventCount:number}>> {
  const client=await beginTenantTransaction(pool,subject,tenantId);
  try {
    const result=await client.query<{case_id:string;status:"ACTIVE"|"ABORTED";created_at:Date|string;event_count:number}>(
      `SELECT c.case_id::text,c.status,c.created_at,COUNT(e.event_id)::int AS event_count
       FROM app.salon_shadow_cases c LEFT JOIN app.salon_shadow_case_events e
       ON e.tenant_id=c.tenant_id AND e.case_id=c.case_id
       WHERE c.tenant_id=$1::uuid GROUP BY c.case_id,c.status,c.created_at
       ORDER BY c.created_at DESC,c.case_id DESC LIMIT $2`,[tenantId,limit]);
    await client.query("COMMIT");
    return result.rows.map(row=>({caseId:row.case_id,status:row.status,createdAt:iso(row.created_at),eventCount:row.event_count}));
  } catch(error) { try{await client.query("ROLLBACK");}catch{/* preserve */} throw error; }
  finally {client.release();}
}
export async function readShadowCaseMetrics(pool:Pool,subject:string,tenantId:string):Promise<ShadowCaseMetrics>{
  const client=await beginTenantTransaction(pool,subject,tenantId);
  try {
    const result=await client.query<{
      case_count:number;outcome_count:number;n:number;mean_level_error:number|null;mean_reflection_error:number|null;
      pilot_completed_count:number;blind_agreement_n:number;service_agreement_percent:number|null;
      developer_volume_agreement_percent:number|null;exact_formula_match_percent:number|null;average_formula_distance:number|null;
    }>(
      `WITH latest_outcome AS (
         SELECT DISTINCT ON (e.case_id) e.case_id,e.payload
         FROM app.salon_shadow_case_events e
         JOIN app.salon_shadow_cases c ON c.tenant_id=e.tenant_id AND c.case_id=e.case_id
         WHERE e.tenant_id=$1::uuid AND e.event_type='ACTUAL_OUTCOME_RECORDED' AND c.status='ACTIVE'
         ORDER BY e.case_id,e.sequence_number DESC
       ), latest_created AS (
         SELECT DISTINCT ON (e.case_id) e.case_id,e.payload,e.schema_version
         FROM app.salon_shadow_case_events e
         WHERE e.tenant_id=$1::uuid AND e.event_type='CASE_CREATED'
         ORDER BY e.case_id,e.sequence_number DESC
       ), latest_reveal AS (
         SELECT DISTINCT ON (e.case_id) e.case_id,e.payload
         FROM app.salon_shadow_case_events e
         WHERE e.tenant_id=$1::uuid AND e.event_type='PACKET_REVEALED'
         ORDER BY e.case_id,e.sequence_number DESC
       ), completed AS (
         SELECT c.case_id,c.payload AS created,c.schema_version,
           COALESCE(r.payload,c.payload) AS snapshot
         FROM latest_created c LEFT JOIN latest_reveal r USING(case_id)
         WHERE c.payload->>'caseKind'='REAL_SALON'
           AND (r.case_id IS NOT NULL OR (c.schema_version=1 AND c.payload ? 'packet'))
       ), eligible_outcomes AS (
         SELECT o.case_id,o.payload AS outcome,c.created,c.snapshot
         FROM latest_outcome o JOIN completed c USING(case_id)
       ), latest_baseline_correction AS (
         SELECT DISTINCT ON (e.case_id) e.case_id,e.payload
         FROM app.salon_shadow_case_events e
         WHERE e.tenant_id=$1::uuid AND e.event_type='EXPERT_BASELINE_CORRECTED'
         ORDER BY e.case_id,e.sequence_number DESC
       ), pilot_completed AS (
         SELECT c.case_id,c.payload AS created,
           COALESCE(b.payload,c.payload)->'expertBaseline' AS baseline,r.payload AS snapshot
         FROM latest_created c JOIN latest_reveal r USING(case_id)
         JOIN app.salon_shadow_cases active_case ON active_case.tenant_id=$1::uuid
           AND active_case.case_id=c.case_id AND active_case.status='ACTIVE'
         LEFT JOIN latest_baseline_correction b ON b.case_id=c.case_id
         WHERE c.schema_version=2 AND c.payload->>'caseKind'='REAL_SALON'
           AND r.payload->'packet'->>'status'='READY_FOR_EMPLOYEE_REVIEW'
       ), blind_cases AS (
         SELECT p.case_id,p.baseline,p.snapshot
         FROM pilot_completed p
         WHERE p.baseline->>'mode'='BLIND_RECORDED'
       ), formula_cases AS (
         SELECT * FROM blind_cases
         WHERE jsonb_array_length(COALESCE(baseline->'components','[]'::jsonb))>0
       ), expert_components AS (
         SELECT b.case_id,part->>'shadeCode' AS shade_code,(part->>'percentage')::numeric AS percentage
         FROM formula_cases b CROSS JOIN LATERAL jsonb_array_elements(b.baseline->'components') part
       ), winner_components AS (
         SELECT b.case_id,part->>'shadeCode' AS shade_code,(part->>'percentage')::numeric AS percentage
         FROM formula_cases b CROSS JOIN LATERAL jsonb_array_elements(b.snapshot->'packet'->'topCandidate'->'components') part
       ), component_deltas AS (
         SELECT COALESCE(e.case_id,w.case_id) AS case_id,
           ABS(COALESCE(e.percentage,0)-COALESCE(w.percentage,0)) AS delta
         FROM expert_components e FULL OUTER JOIN winner_components w
           ON w.case_id=e.case_id AND w.shade_code=e.shade_code
       ), formula_distances AS (
         SELECT case_id,SUM(delta)/2 AS distance FROM component_deltas GROUP BY case_id
       )
       SELECT
         (SELECT COUNT(*)::int FROM app.salon_shadow_cases c JOIN latest_created lc ON lc.case_id=c.case_id
           WHERE c.tenant_id=$1::uuid AND c.status='ACTIVE' AND lc.payload->>'caseKind'='REAL_SALON') AS case_count,
         COUNT(*)::int AS outcome_count,COUNT(*)::int AS n,
         AVG(ABS((o.outcome->>'actualLevel')::numeric -
           NULLIF(o.snapshot->'expertDecisionContext'->'targetSummary'->>'level','')::numeric)) AS mean_level_error,
         AVG(CASE WHEN jsonb_array_length(o.outcome->'actualReflections')>0 AND
           jsonb_array_length(o.snapshot->'expertDecisionContext'->'targetSummary'->'reflections')>0
           THEN ABS((o.outcome->'actualReflections'->>0)::numeric -
           (o.snapshot->'expertDecisionContext'->'targetSummary'->'reflections'->>0)::numeric)
           ELSE NULL END) AS mean_reflection_error,
         (SELECT COUNT(*)::int FROM pilot_completed) AS pilot_completed_count,
         (SELECT COUNT(*)::int FROM blind_cases) AS blind_agreement_n,
         (SELECT AVG((b.baseline->>'serviceRoute'=b.snapshot->'serviceDecision'->>'serviceRoute')::int)*100 FROM blind_cases b) AS service_agreement_percent,
         (SELECT AVG((b.baseline->>'developerVolume'=b.snapshot->'packet'->'topCandidate'->>'volume')::int)*100
           FROM blind_cases b WHERE b.baseline->>'developerVolume' IS NOT NULL) AS developer_volume_agreement_percent,
         (SELECT AVG((d.distance=0)::int)*100 FROM formula_distances d) AS exact_formula_match_percent,
         (SELECT AVG(distance) FROM formula_distances) AS average_formula_distance
       FROM eligible_outcomes o`,[tenantId]);
    await client.query("COMMIT");
    const row=result.rows[0];
    const numeric=(value:number|null|undefined)=>value===null||value===undefined?null:Number(value);
    return {cohort:"REAL_SALON",caseCount:row?.case_count??0,outcomeCount:row?.outcome_count??0,n:row?.n??0,
      meanLevelError:numeric(row?.mean_level_error),meanPrimaryReflectionError:numeric(row?.mean_reflection_error),
      pilotCompletedCount:row?.pilot_completed_count??0,blindAgreementN:row?.blind_agreement_n??0,
      serviceAgreementPercent:numeric(row?.service_agreement_percent),
      developerVolumeAgreementPercent:numeric(row?.developer_volume_agreement_percent),
      exactFormulaMatchPercent:numeric(row?.exact_formula_match_percent),
      averageFormulaDistance:numeric(row?.average_formula_distance)};
  } catch(error) {try{await client.query("ROLLBACK");}catch{/* preserve */}throw error;}
  finally{client.release();}
}
