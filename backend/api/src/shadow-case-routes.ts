import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { fingerprint, readIdempotencyKey, readJsonObject, tenantIdPattern, caseIdPattern } from "./request-validation.js";
import { validateShadowEventPayload } from "./shadow-case-validation.js";
import type { ShadowCaseEventType } from "./shadow-case-contracts.js";

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
function responseForWrite(result: Awaited<ReturnType<ApiDependencies["createShadowCase"]>>, context: Parameters<Parameters<Hono["post"]>[1]>[0]) {
  if (result.kind === "conflict") return context.json({error:"idempotency_conflict"},409);
  if (result.kind === "consultation_not_found") return context.json({error:"consultation_not_found"},404);
  if (result.kind === "forbidden") return context.json({error:"staff_role_required"},403);
  if (result.kind === "invalid" || result.kind === "case_conflict") return context.json({error:"invalid_shadow_case"},400);
  return context.json({caseId:result.caseId,eventId:result.eventId,sequence:result.sequence,status:result.kind,
    shadowOnly:true,approvedForFormulaExecution:false,developerGramsConfirmed:null},
    result.kind==="created"?201:200);
}
export function registerShadowCaseRoutes(app:Hono,dependencies:ApiDependencies):void {
  app.post("/v1/tenants/:tenantId/shadow-cases",async context=>{
    context.header("Cache-Control","no-store");
    const principal=await authenticate(context.req.header("Authorization"),dependencies.verifyAccessToken);
    if(!principal)return context.json({error:"unauthorized"},401);
    const tenantId=context.req.param("tenantId");
    if(!tenantIdPattern.test(tenantId))return context.json({error:"invalid_tenant_id"},400);
    const key=readIdempotencyKey(context.req.header("Idempotency-Key"));
    if(!key)return context.json({error:"idempotency_key_required"},400);
    const body=await readJsonObject(context.req.raw);
    if(!body || Object.keys(body).some(k=>!["consultationId","schemaVersion","payload"].includes(k)) ||
       !isUuid(body.consultationId) && body.consultationId!==undefined && body.consultationId!==null ||
       body.schemaVersion!==1)return context.json({error:"invalid_shadow_case"},400);
    const validated=validateShadowEventPayload("CASE_CREATED",1,body.payload);
    if(!validated)return context.json({error:"invalid_or_gated_shadow_packet"},422);
    try {
      const membership=await dependencies.resolveTenantMembership(principal.subject,tenantId);
      if(!membership)return context.json({error:"tenant_not_found"},404);
      if(membership.role==="viewer")return context.json({error:"staff_role_required"},403);
      const result=await dependencies.createShadowCase(principal.subject,tenantId,
        typeof body.consultationId==="string"?body.consultationId:null,validated.payload,key,
        fingerprint({operation:"create_shadow_case",consultationId:body.consultationId??null,payload:validated.payload}));
      return responseForWrite(result,context);
    } catch {return context.json({error:"temporarily_unavailable"},503);}
  });

  app.post("/v1/tenants/:tenantId/shadow-cases/:caseId/events",async context=>{
    context.header("Cache-Control","no-store");
    const principal=await authenticate(context.req.header("Authorization"),dependencies.verifyAccessToken);
    if(!principal)return context.json({error:"unauthorized"},401);
    const tenantId=context.req.param("tenantId"),caseId=context.req.param("caseId");
    if(!tenantIdPattern.test(tenantId)||!caseIdPattern.test(caseId))return context.json({error:"invalid_resource_id"},400);
    const key=readIdempotencyKey(context.req.header("Idempotency-Key"));
    if(!key)return context.json({error:"idempotency_key_required"},400);
    const body=await readJsonObject(context.req.raw);
    if(!body||Object.keys(body).some(k=>!["eventType","schemaVersion","payload"].includes(k))||
       typeof body.eventType!=="string"||body.eventType==="CASE_CREATED"||
       !["EXPERT_DECISION_RECORDED","STRAND_RESULT_RECORDED","ACTUAL_OUTCOME_RECORDED","CASE_ABORTED"].includes(body.eventType)||
       body.schemaVersion!==1)return context.json({error:"invalid_shadow_event"},400);
    const eventType=body.eventType as ShadowCaseEventType;
    const validated=validateShadowEventPayload(eventType,1,body.payload);
    if(!validated)return context.json({error:"invalid_shadow_event_payload"},422);
    try {
      const membership=await dependencies.resolveTenantMembership(principal.subject,tenantId);
      if(!membership)return context.json({error:"tenant_not_found"},404);
      if(membership.role==="viewer")return context.json({error:"staff_role_required"},403);
      const result=await dependencies.appendShadowCaseEvent(principal.subject,tenantId,caseId,eventType,1,
        validated.payload,key,fingerprint({operation:"append_shadow_event",caseId,eventType,payload:validated.payload}),
        validated.replacesEventId);
      if(result.kind==="conflict")return context.json({error:"idempotency_conflict"},409);
      if(result.kind==="case_not_found")return context.json({error:"shadow_case_not_found"},404);
      if(result.kind==="replacement_not_found")return context.json({error:"replacement_event_not_found"},404);
      if(result.kind==="forbidden")return context.json({error:"staff_role_required"},403);
      if(result.kind!=="created"&&result.kind!=="replayed")return context.json({error:"invalid_shadow_event"},422);
      return context.json({caseId:result.caseId,eventId:result.eventId,sequence:result.sequence,status:result.kind,
        shadowOnly:true,approvedForFormulaExecution:false,developerGramsConfirmed:null},result.kind==="created"?201:200);
    } catch {return context.json({error:"temporarily_unavailable"},503);}
  });

  app.get("/v1/tenants/:tenantId/shadow-cases/:caseId",async context=>{
    context.header("Cache-Control","no-store");
    const principal=await authenticate(context.req.header("Authorization"),dependencies.verifyAccessToken);
    if(!principal)return context.json({error:"unauthorized"},401);
    const tenantId=context.req.param("tenantId"),caseId=context.req.param("caseId");
    if(!tenantIdPattern.test(tenantId)||!caseIdPattern.test(caseId))return context.json({error:"invalid_resource_id"},400);
    try {
      const record=await dependencies.readShadowCase(principal.subject,tenantId,caseId);
      return record?context.json({timeline:record,shadowOnly:true,approvedForFormulaExecution:false,developerGramsConfirmed:null})
        :context.json({error:"shadow_case_not_found"},404);
    } catch {return context.json({error:"temporarily_unavailable"},503);}
  });
  app.get("/v1/tenants/:tenantId/shadow-cases",async context=>{
    context.header("Cache-Control","no-store");
    const principal=await authenticate(context.req.header("Authorization"),dependencies.verifyAccessToken);
    if(!principal)return context.json({error:"unauthorized"},401);
    const tenantId=context.req.param("tenantId");
    if(!tenantIdPattern.test(tenantId))return context.json({error:"invalid_tenant_id"},400);
    const raw=context.req.query("limit"),limit=raw===undefined?20:Number(raw);
    if(!Number.isInteger(limit)||limit<1||limit>50)return context.json({error:"invalid_page_size"},400);
    try {return context.json({cases:await dependencies.listShadowCases(principal.subject,tenantId,limit)});}
    catch {return context.json({error:"temporarily_unavailable"},503);}
  });
  app.get("/v1/tenants/:tenantId/shadow-cases/metrics",async context=>{
    context.header("Cache-Control","no-store");
    const principal=await authenticate(context.req.header("Authorization"),dependencies.verifyAccessToken);
    if(!principal)return context.json({error:"unauthorized"},401);
    const tenantId=context.req.param("tenantId");
    if(!tenantIdPattern.test(tenantId))return context.json({error:"invalid_tenant_id"},400);
    try {return context.json({metrics:await dependencies.readShadowCaseMetrics(principal.subject,tenantId)});}
    catch {return context.json({error:"temporarily_unavailable"},503);}
  });
}
