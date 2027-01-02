import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { registerShadowCaseRoutes } from "../../backend/api/src/shadow-case-routes.js";

describe("shadow case API gate",()=>{
  it("rejects a GATED Packet before invoking the persistence dependency",async()=>{
    const createShadowCase=vi.fn(async()=>({
      kind:"created" as const,caseId:"11111111-1111-4111-8111-111111111111",
      eventId:"22222222-2222-4222-8222-222222222222",sequence:1
    }));
    const app=new Hono();
    registerShadowCaseRoutes(app,{
      verifyAccessToken:async()=>({subject:"employee-shadow-test"}),
      resolveTenantMembership:async()=>({role:"colorist"}),
      createShadowCase,
      appendShadowCaseEvent:async()=>({kind:"invalid",caseId:null,eventId:null,sequence:null}),
      readShadowCase:async()=>null,
      listShadowCases:async()=>[],
      readShadowCaseMetrics:async()=>({cohort:"REAL_SALON",caseCount:0,outcomeCount:0,n:0,
        meanLevelError:null,meanPrimaryReflectionError:null,pilotCompletedCount:0,blindAgreementN:0,serviceAgreementPercent:null,developerVolumeAgreementPercent:null,exactFormulaMatchPercent:null,averageFormulaDistance:null})
    });
    const response=await app.request(
      "http://localhost/v1/tenants/11111111-1111-4111-8111-111111111111/shadow-cases",
      {method:"POST",headers:{
        Authorization:"Bearer test-token","Content-Type":"application/json",
        "Idempotency-Key":"shadow-gated-case-test-0001"
      },body:JSON.stringify({schemaVersion:1,payload:{
        caseKind:"REAL_SALON",packet:{status:"GATED",shadowOnly:true,
          approvedForFormulaExecution:false,developerGramsConfirmed:null}
      }})}
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({error:"invalid_or_gated_shadow_packet"});
    expect(createShadowCase).not.toHaveBeenCalled();
  });
});
