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
      current:{created,packet:latest("PACKET_REVEALED"),expertDecision:latest("EXPERT_DECISION_RECORDED"),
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
    const result=await client.query<{case_count:number;outcome_count:number;n:number;mean_level_error:number|null;mean_reflection_error:number|null}>(
      `WITH latest_outcome AS (
         SELECT DISTINCT ON (e.case_id) e.case_id,e.payload
         FROM app.salon_shadow_case_events e
         JOIN app.salon_shadow_cases c ON c.tenant_id=e.tenant_id AND c.case_id=e.case_id
         WHERE e.tenant_id=$1::uuid AND e.event_type='ACTUAL_OUTCOME_RECORDED'
           AND c.status='ACTIVE'
         ORDER BY e.case_id,e.sequence_number DESC
       ), latest_created AS (
         SELECT DISTINCT ON (e.case_id) e.case_id,e.payload
         FROM app.salon_shadow_case_events e
         WHERE e.tenant_id=$1::uuid AND e.event_type='CASE_CREATED'
         ORDER BY e.case_id,e.sequence_number DESC
       ), eligible AS (
         SELECT o.case_id,o.payload AS outcome,c.payload AS created
         FROM latest_outcome o JOIN latest_created c USING(case_id)
         WHERE c.payload->>'caseKind'='REAL_SALON'
           AND (c.payload ? 'packet' OR EXISTS(SELECT 1 FROM app.salon_shadow_case_events pr WHERE pr.tenant_id=$1::uuid AND pr.case_id=c.case_id AND pr.event_type='PACKET_REVEALED'))
       )
       SELECT COUNT(*)::int AS n,
         (SELECT COUNT(*)::int FROM app.salon_shadow_cases c
         JOIN latest_created lc ON lc.case_id=c.case_id
         WHERE c.tenant_id=$1::uuid AND c.status='ACTIVE'
           AND lc.payload->>'caseKind'='REAL_SALON') AS case_count,
         COUNT(*)::int AS outcome_count,
         AVG(ABS((outcome->>'actualLevel')::numeric -
           NULLIF(COALESCE(created->'expertDecisionContext'->'targetSummary'->>'level', (SELECT pr.payload->'expertDecisionContext'->'targetSummary'->>'level' FROM app.salon_shadow_case_events pr WHERE pr.tenant_id=$1::uuid AND pr.case_id=eligible.case_id AND pr.event_type='PACKET_REVEALED' ORDER BY pr.sequence_number DESC LIMIT 1)),'')::numeric)) AS mean_level_error,
         AVG(CASE WHEN jsonb_array_length(outcome->'actualReflections')>0 AND
           jsonb_array_length(COALESCE(created->'expertDecisionContext'->'targetSummary'->'reflections', (SELECT pr.payload->'expertDecisionContext'->'targetSummary'->'reflections' FROM app.salon_shadow_case_events pr WHERE pr.tenant_id=$1::uuid AND pr.case_id=eligible.case_id AND pr.event_type='PACKET_REVEALED' ORDER BY pr.sequence_number DESC LIMIT 1)))>0
           THEN ABS((outcome->'actualReflections'->>0)::numeric -
           (created->'expertDecisionContext'->'targetSummary'->'reflections'->>0)::numeric)
           ELSE NULL END) AS mean_reflection_error
       FROM eligible`,[tenantId]);
    await client.query("COMMIT");
    const row=result.rows[0];
    return {cohort:"REAL_SALON",caseCount:row?.case_count??0,outcomeCount:row?.outcome_count??0,n:row?.n??0,
      meanLevelError:row?.mean_level_error===null?null:Number(row?.mean_level_error),
      meanPrimaryReflectionError:row?.mean_reflection_error===null?null:Number(row?.mean_reflection_error),
      pilotCompletedCount:0,blindAgreementN:0,serviceAgreementPercent:null,
      developerVolumeAgreementPercent:null,exactFormulaMatchPercent:null,averageFormulaDistance:null};
  } catch(error) {try{await client.query("ROLLBACK");}catch{/* preserve */}throw error;}
  finally{client.release();}
}
