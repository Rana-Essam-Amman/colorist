import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { registerShadowCaseRoutes } from "../../backend/api/src/shadow-case-routes.js";
import { validateShadowEventPayload } from "../../backend/api/src/shadow-case-validation.js";

const SHADE_743=["7","43"].join("/");
const SHADE_782=["7","82"].join("/");

function diagnosis() {
  const zone = { currentLevel:6,naturalLevel:6,greyPercent:0,resistantGrey:"NO",
    existingColor:"NATURAL",porosity:"LOW",elasticity:"GOOD",damage:"NONE",
    banding:"NONE",confidence:0.9 };
  return { schemaVersion:1,diagnosisId:"diag_shadow_001",createdAt:"2027-01-01T10:00:00Z",
    provenanceKind:"HUMAN_EMPLOYEE",adapterId:null,adapterVersion:null,
    employeeConfirmed:true,confirmedAt:"2027-01-01T10:05:00Z",
    zones:{root:{...zone},mid:{...zone},ends:{...zone},faceFrame:{...zone}},
    global:{hairLength:"LONG",strandThickness:"MEDIUM",density:"MEDIUM",
      scalpSensitivity:"NONE",previousChemicalServices:["PERMANENT_COLOR","KERATIN"],
      lastChemicalServiceWeeksAgo:12,allergyTestStatus:"PASSED"} };
}
function targetObservation() {
  const zone={level:6.9,reflections:[1,2],warmth:"NEUTRAL",saturation:"MEDIUM",
    contrast:"MEDIUM",confidence:0.9,measuredLab:null,clusterSharePercent:null};
  return {schemaVersion:1,observationId:"obs_shadow_001",createdAt:"2027-01-01T10:00:00Z",
    targetSource:"EMPLOYEE_DESCRIPTION",provenanceKind:"HUMAN_EMPLOYEE",
    adapterId:null,adapterVersion:null,targetReferenceId:null,
    targetAppearance:{primaryReflectionFamily:"GOLD",primaryIntensityPercent:{min:50,max:70},
      secondaryReflectionFamily:null,secondaryIntensityPercent:null,shine:"MEDIUM"},
    imageQuality:{lighting:"GOOD",whiteBalance:"RELIABLE",sharpness:"GOOD",
      hairCoveragePercent:90,occlusionPercent:0,segmentationConfidence:0.9},
    pattern:{technique:"SOLID",placement:"ALL_OVER",transition:"SEAMLESS",patternConfidence:0.9},
    zones:{root:{...zone},mid:{...zone},ends:{...zone}},
    confirmation:{status:"CONFIRMED",confirmedAt:"2027-01-01T10:02:00Z",
      correctedLevels:{root:null,mid:null,ends:null},reasonCode:"NONE"}};
}
function createdPayload() {
  const currentHairDiagnosis=diagnosis(), observation=targetObservation();
  return {caseKind:"REAL_SALON",currentHairDiagnosis,targetObservation:observation,
    chemicalHistorySnapshot:{source:"CURRENT_HAIR_DIAGNOSIS",completeness:"complete",
      entries:[{treatment:"PERMANENT_COLOR",occurredAt:null},{treatment:"KERATIN",occurredAt:null}]},
    expertDecisionContext:{schemaVersion:1,contextId:"ctx_shadow_001",
      createdAt:"2027-01-01T10:03:00Z",
      targetSummary:{source:"EMPLOYEE_DESCRIPTION",targetReferenceId:null,level:6.9,
        targetDepthRange:{min:6.8,max:7.0},reflections:[1,2],warmth:"NEUTRAL",
        saturation:"MEDIUM",contrast:"MEDIUM",employeeConfirmed:true},
      diagnosis:currentHairDiagnosis,
      referenceMatch:{status:"NO_ELIGIBLE_LABELS",matches:[],totalLabels:0,
        eligibleLabels:0,excludedHoldout:0,excludedNotConfirmed:0,excludedDuplicate:0},
      greyStrategy:"NO_COVERAGE",
      constraints:{allowBleach:"NO",allowPermanentColor:"YES",strandTestStatus:"PASSED",
        maxProcessingMinutes:120}},
    serviceDecision:{serviceRoute:"DIRECT_COLOR",zoneStrategy:"FULL_HEAD",
      strandRequirement:"NOT_REQUIRED",sessionPlan:"SINGLE_SESSION",reasonCodes:[],
      blockerCodes:[],missingInputs:[],hypothesisFlags:[],shadowOnly:true,
      approvedForFormulaExecution:false,developerGramsConfirmed:null},
    serviceDecisionTrace:{initial:{serviceRoute:"DIRECT_COLOR",zoneStrategy:"FULL_HEAD",
      strandRequirement:"NOT_REQUIRED",sessionPlan:"SINGLE_SESSION",reasonCodes:[],
      blockerCodes:[],missingInputs:[],hypothesisFlags:[],shadowOnly:true,
      approvedForFormulaExecution:false,developerGramsConfirmed:null},
      final:{serviceRoute:"DIRECT_COLOR",zoneStrategy:"FULL_HEAD",
      strandRequirement:"NOT_REQUIRED",sessionPlan:"SINGLE_SESSION",reasonCodes:[],
      blockerCodes:[],missingInputs:[],hypothesisFlags:[],shadowOnly:true,
      approvedForFormulaExecution:false,developerGramsConfirmed:null}},
    builderResult:{status:"CANDIDATES_BUILT",candidates:[{candidateId:"blend_001",
      components:[{shadeCode:SHADE_743,percentage:100,role:"PRIMARY"}],nominalLevel:6.9,
      proxyReflections:[{digit:3,family:"GOLD",sharePercent:100}],
      proxyPrimaryIntensityPercent:100,blendScore:92,reasons:[],assumptions:[]}],
      catalogShadeCount:1,availableShadeCount:1,excludedUnavailable:[],excludedSpecial:[],
      excludedIncompatible:[],warnings:[],referenceStatus:"UNKNOWN",shadowOnly:true,
      approvedForFormulaExecution:false,developerGramsConfirmed:null},
    packet:{status:"READY_FOR_EMPLOYEE_REVIEW",shadowOnly:true,builderStatus:null,jointRankingId:"ranking_001",
      contextBlockers:[],contextWarnings:[],aggregatedWarnings:[],
      scoreWeights:{blend:0.65,developer:0.35},candidateCount:1,blendCount:1,evaluatedPairCount:4,
      approvedForFormulaExecution:false,developerGramsConfirmed:null,
      topCandidate:{rank:1,candidateId:"blend_001",
        components:[{shadeCode:SHADE_743,percentage:100}],componentRoles:[{shadeCode:SHADE_743,percentage:100,role:"PRIMARY"}],predictedLevel:6.9,
        naturalShare:0,blendScore:92,volume:20,developerScore:90,jointScore:91.3,
        liftDelta:null,fragileHair:false,developerReasons:[],developerWarnings:[]},
      alternatives:[],availableVolumes:[10,20,30,40],
      jointRankingSnapshot:{rankingId:"ranking_001",targetDepthRange:{min:6.8,max:7.0},scoreWeights:{blend:0.65,developer:0.35},
        blendCount:1,evaluatedPairCount:4,availableVolumes:[10,20,30,40],
        candidates:[
          {rank:1,candidateId:"blend_001",components:[{shadeCode:SHADE_743,percentage:100}],componentRoles:[{shadeCode:SHADE_743,percentage:100,role:"PRIMARY"}],
            predictedLevel:6.9,naturalShare:0,blendScore:92,volume:20,developerScore:90,jointScore:91.3,
            liftDelta:null,fragileHair:false,developerReasons:[],developerWarnings:[]},
        ]}}};
}
function firstBuilderCandidate(payload:ReturnType<typeof createdPayload>){
  const candidate=payload.builderResult.candidates[0];
  if(!candidate)throw new Error("Builder fixture candidate missing");
  return candidate;
}
function firstBuilderComponent(payload:ReturnType<typeof createdPayload>){
  const component=firstBuilderCandidate(payload).components[0];
  if(!component)throw new Error("Builder fixture component missing");
  return component;
}

function sixCandidatePayload() {
  const payload=structuredClone(createdPayload());
  const shades=[SHADE_743,"7/38","7/44","7/45","7/46","7/47"];
  const builderCandidates=shades.map((shadeCode,index)=>({
    candidateId:"blend_00"+String(index+1),
    components:[{shadeCode,percentage:100,role:"PRIMARY"}],
    nominalLevel:6.9,
    proxyReflections:[{digit:3,family:"GOLD",sharePercent:100}],
    proxyPrimaryIntensityPercent:100,
    blendScore:92-index,
    reasons:[],assumptions:[]
  }));
  const rankedCandidates=shades.map((shadeCode,index)=>{
    const blendScore=92-index;
    const developerScore=90;
    return {
      rank:index+1,
      candidateId:"blend_00"+String(index+1),
      components:[{shadeCode,percentage:100}],
      componentRoles:[{shadeCode,percentage:100,role:"PRIMARY"}],
      predictedLevel:6.9,
      naturalShare:0,
      blendScore,
      volume:20,
      developerScore,
      jointScore:Math.floor((0.65*blendScore+0.35*developerScore)*10+0.5)/10,
      liftDelta:null,
      fragileHair:false,
      developerReasons:[],
      developerWarnings:[]
    };
  });
  Object.assign(payload.builderResult,{candidates:builderCandidates});
  Object.assign(payload.packet,{
    candidateCount:rankedCandidates.length,
    blendCount:builderCandidates.length,
    evaluatedPairCount:builderCandidates.length*4,
    topCandidate:rankedCandidates[0],
    alternatives:rankedCandidates.slice(1,5)
  });
  Object.assign(payload.packet.jointRankingSnapshot,{
    blendCount:builderCandidates.length,
    evaluatedPairCount:builderCandidates.length*4,
    candidates:rankedCandidates
  });
  return payload;
}
async function postCreatedPayload(payload:Record<string,unknown>,key:string,schemaVersion:1|2=1) {
  const createShadowCase=vi.fn(async()=>({kind:"created" as const,
    caseId:"11111111-1111-4111-8111-111111111111",
    eventId:"22222222-2222-4222-8222-222222222222",sequence:1}));
  const app=new Hono();
  registerShadowCaseRoutes(app,{
    verifyAccessToken:async()=>({subject:"employee-shadow-test"}),
    resolveTenantMembership:async()=>({role:"colorist"}),
    createShadowCase,
    appendShadowCaseEvent:async()=>({kind:"invalid",caseId:null,eventId:null,sequence:null}),
    readShadowCase:async()=>null,listShadowCases:async()=>[],
    readShadowCaseMetrics:async()=>({cohort:"REAL_SALON",caseCount:0,outcomeCount:0,n:0,
      meanLevelError:null,meanPrimaryReflectionError:null,pilotCompletedCount:0,blindAgreementN:0,serviceAgreementPercent:null,developerVolumeAgreementPercent:null,exactFormulaMatchPercent:null,averageFormulaDistance:null})
  });
  const response=await app.request(
    "http://localhost/v1/tenants/11111111-1111-4111-8111-111111111111/shadow-cases",
    {method:"POST",headers:{Authorization:"Bearer test-token","Content-Type":"application/json",
      "Idempotency-Key":key},body:JSON.stringify({schemaVersion,payload})}
  );
  return {response,createShadowCase};
}

describe("salon shadow event validation",()=>{
  it("accepts and preserves all four diagnosis zones and full chemical history",()=>{
    const payload=createdPayload();
    const result=validateShadowEventPayload("CASE_CREATED",1,payload);
    expect(result).not.toBeNull();
    expect(result?.payload.currentHairDiagnosis).toEqual(payload.currentHairDiagnosis);
    expect(Object.keys(payload.currentHairDiagnosis.zones)).toEqual(["root","mid","ends","faceFrame"]);
    expect(payload.currentHairDiagnosis.global.previousChemicalServices).toEqual(["PERMANENT_COLOR","KERATIN"]);
  });
  it("rejects GATED packets before persistence",()=>{
    const payload=createdPayload();
    const gated={...payload,packet:{...payload.packet,status:"GATED"}};
    expect(validateShadowEventPayload("CASE_CREATED",1,gated)).toBeNull();
  });
  it("rejects missing or invalid target depth ranges",()=>{
    const complete=createdPayload();
    const absent={...complete,expertDecisionContext:{...complete.expertDecisionContext,
      targetSummary:{source:"EMPLOYEE_DESCRIPTION",targetReferenceId:null,level:6.9,
        reflections:[1,2],warmth:"NEUTRAL",saturation:"MEDIUM",contrast:"MEDIUM",employeeConfirmed:true}}};
    expect(validateShadowEventPayload("CASE_CREATED",1,absent)).toBeNull();
    const invalid={...complete,expertDecisionContext:{...complete.expertDecisionContext,
      targetSummary:{...complete.expertDecisionContext.targetSummary,targetDepthRange:{min:7.1,max:6.8}}}};
    expect(validateShadowEventPayload("CASE_CREATED",1,invalid)).toBeNull();
  });
  it("rejects identifying data and unsafe outcome quantities",()=>{
    const payload={...createdPayload(),clientName:"not stored"};
    expect(validateShadowEventPayload("CASE_CREATED",1,payload)).toBeNull();
    expect(validateShadowEventPayload("ACTUAL_OUTCOME_RECORDED",1,{
      actualLevel:7,actualReflections:[1],processingMinutes:40,
      actualOxidantVolume:50,actualDyeGrams:null,actualOxidantGrams:null
    })).toBeNull();
  });
  it("validates and retains corrections as new stage events",()=>{
    const payload={decision:{outcome:"ACCEPTED",reviewedAt:"2027-01-01T10:00:00Z"},replacesEventId:"11111111-1111-4111-8111-111111111111"};
    expect(validateShadowEventPayload("EXPERT_DECISION_RECORDED",1,payload)?.replacesEventId)
      .toBe(payload.replacesEventId);
    expect(validateShadowEventPayload("STRAND_RESULT_RECORDED",1,{result:"NOT_DONE",testedAt:null})).not.toBeNull();
    expect(validateShadowEventPayload("STRAND_RESULT_RECORDED",1,{result:"PASS",testedAt:null})).toBeNull();
  });
  it("rejects Builder/Packet candidate identity, component, role and score tampering",()=>{
    const cases:Array<(payload:ReturnType<typeof createdPayload>)=>void>=[
      payload=>{payload.packet.topCandidate.candidateId="not_in_builder";},
      payload=>{firstBuilderComponent(payload).percentage=95;},
      payload=>{firstBuilderCandidate(payload).blendScore=91;},
      payload=>{Object.assign(firstBuilderComponent(payload),{role:"NATURAL"});},
      payload=>{payload.packet.topCandidate.blendScore=91;},
      payload=>{payload.packet.topCandidate.developerScore=89;},
      payload=>{payload.packet.topCandidate.volume=30;},
      payload=>{payload.packet.topCandidate.jointScore=91;}
    ];
    for(const tamper of cases){
      const payload=structuredClone(createdPayload());
      tamper(payload);
      expect(validateShadowEventPayload("CASE_CREATED",1,payload)).toBeNull();
    }
  });
  it("rejects duplicate Builder IDs and Packet IDs",()=>{
    const duplicateBuilder=structuredClone(createdPayload());
    duplicateBuilder.builderResult.candidates.push(structuredClone(firstBuilderCandidate(duplicateBuilder)));
    expect(validateShadowEventPayload("CASE_CREATED",1,duplicateBuilder)).toBeNull();
    const duplicatePacket=structuredClone(createdPayload());
    Object.assign(duplicatePacket.packet,{alternatives:[{...structuredClone(duplicatePacket.packet.topCandidate),rank:2}]});
    duplicatePacket.packet.candidateCount=4;
    expect(validateShadowEventPayload("CASE_CREATED",1,duplicatePacket)).toBeNull();
  });
  it("rejects Packet candidate order that differs from the saved Joint Ranking",()=>{
    const payload=structuredClone(createdPayload());
    const builder2={...structuredClone(firstBuilderCandidate(payload)),candidateId:"blend_002",
      components:[{shadeCode:"7/38",percentage:100,role:"PRIMARY"}],blendScore:90};
    payload.builderResult.candidates.push(builder2);
    const first=structuredClone(payload.packet.topCandidate);
    const second={...structuredClone(first),rank:2,candidateId:"blend_002",
      components:[{shadeCode:"7/38",percentage:100}],componentRoles:[{shadeCode:"7/38",percentage:100,role:"PRIMARY"}],blendScore:90,
      developerScore:90,jointScore:90};
    payload.packet.topCandidate={...second,rank:1};
    Object.assign(payload.packet,{alternatives:[{...first,rank:2}]});
    payload.packet.blendCount=2;
    payload.packet.candidateCount=2;
    payload.packet.evaluatedPairCount=2;
    payload.packet.availableVolumes=[20];
    payload.packet.jointRankingSnapshot={...payload.packet.jointRankingSnapshot,
      blendCount:2,evaluatedPairCount:2,availableVolumes:[20],
      candidates:[first,second]};
    expect(validateShadowEventPayload("CASE_CREATED",1,payload)).toBeNull();
  });

  it("returns HTTP 422 without any write for every Packet integrity attack",async()=>{
    const tamperCases:Array<(payload:ReturnType<typeof createdPayload>)=>void>=[
      payload=>{payload.packet.topCandidate.candidateId="not_in_builder";},
      payload=>{firstBuilderComponent(payload).percentage=95;},
      payload=>{Object.assign(firstBuilderComponent(payload),{role:"NATURAL"});},
      payload=>{firstBuilderCandidate(payload).blendScore=91;},
      payload=>{payload.packet.topCandidate.blendScore=91;},
      payload=>{payload.packet.topCandidate.developerScore=89;},
      payload=>{payload.packet.topCandidate.volume=30;},
      payload=>{payload.packet.topCandidate.jointScore=91;},
      payload=>{payload.builderResult.candidates.push(structuredClone(firstBuilderCandidate(payload)));},
      payload=>{Object.assign(payload.packet,{alternatives:[{...structuredClone(payload.packet.topCandidate),rank:2}]});},
      payload=>{
        const first=structuredClone(payload.packet.topCandidate);
        const second={...structuredClone(first),rank:2,candidateId:"blend_002",
          components:[{shadeCode:"7/38",percentage:100}],componentRoles:[{shadeCode:"7/38",percentage:100,role:"PRIMARY"}],
          blendScore:90,developerScore:90,jointScore:90};
        payload.builderResult.candidates.push({...structuredClone(firstBuilderCandidate(payload)),
          candidateId:"blend_002",components:[{shadeCode:"7/38",percentage:100,role:"PRIMARY"}],blendScore:90});
        payload.packet.topCandidate={...second,rank:1};
        Object.assign(payload.packet,{alternatives:[{...first,rank:2}],blendCount:2,
          candidateCount:2,evaluatedPairCount:2,availableVolumes:[20],
          jointRankingSnapshot:{...payload.packet.jointRankingSnapshot,blendCount:2,
            evaluatedPairCount:2,availableVolumes:[20],candidates:[first,second]}});
      }
    ];
    for(let index=0;index<tamperCases.length;index++){
      const payload=structuredClone(createdPayload());
      const tamper=tamperCases[index];
      if(!tamper)throw new Error("Tamper fixture missing");
      tamper(payload);
      const createShadowCase=vi.fn(async()=>({kind:"created" as const,
        caseId:"11111111-1111-4111-8111-111111111111",
        eventId:"22222222-2222-4222-8222-222222222222",sequence:1}));
      const app=new Hono();
      registerShadowCaseRoutes(app,{
        verifyAccessToken:async()=>({subject:"employee-shadow-test"}),
        resolveTenantMembership:async()=>({role:"colorist"}),
        createShadowCase,
        appendShadowCaseEvent:async()=>({kind:"invalid",caseId:null,eventId:null,sequence:null}),
        readShadowCase:async()=>null,listShadowCases:async()=>[],
        readShadowCaseMetrics:async()=>({cohort:"REAL_SALON",caseCount:0,outcomeCount:0,n:0,
          meanLevelError:null,meanPrimaryReflectionError:null,pilotCompletedCount:0,blindAgreementN:0,serviceAgreementPercent:null,developerVolumeAgreementPercent:null,exactFormulaMatchPercent:null,averageFormulaDistance:null})
      });
      const response=await app.request(
        "http://localhost/v1/tenants/11111111-1111-4111-8111-111111111111/shadow-cases",
        {method:"POST",headers:{Authorization:"Bearer test-token","Content-Type":"application/json",
          "Idempotency-Key":"shadow-tamper-test-"+String(index).padStart(4,"0")},
          body:JSON.stringify({schemaVersion:1,payload})}
      );
      expect(response.status).toBe(422);
      expect(createShadowCase).not.toHaveBeenCalled();
    }
  });


  it("accepts a complete Joint Ranking Snapshot with six candidates while Packet contains only the first five",()=>{
    const payload=sixCandidatePayload();
    expect(payload.packet.jointRankingSnapshot.candidates).toHaveLength(6);
    expect(payload.packet.topCandidate.rank).toBe(1);
    expect(payload.packet.jointRankingSnapshot.candidates.slice(1,5).map(candidate=>candidate.rank)).toEqual([2,3,4,5]);
    expect(validateShadowEventPayload("CASE_CREATED",1,payload)).not.toBeNull();
  });
  it("rejects a Packet candidate with rank six",()=>{
    const payload=sixCandidatePayload();
    Object.assign(payload.packet.alternatives[3]!,{rank:6});
    expect(validateShadowEventPayload("CASE_CREATED",1,payload)).toBeNull();
  });
  it("rejects duplicate, missing, or position-mismatched Snapshot ranks",()=>{
    const duplicate=sixCandidatePayload();
    duplicate.packet.jointRankingSnapshot.candidates[1]!.rank=1;
    expect(validateShadowEventPayload("CASE_CREATED",1,duplicate)).toBeNull();
    const gap=sixCandidatePayload();
    gap.packet.jointRankingSnapshot.candidates[1]!.rank=3;
    expect(validateShadowEventPayload("CASE_CREATED",1,gap)).toBeNull();
    const reordered=sixCandidatePayload();
    reordered.packet.jointRankingSnapshot.candidates[1]!.rank=3;
    reordered.packet.jointRankingSnapshot.candidates[2]!.rank=2;
    expect(validateShadowEventPayload("CASE_CREATED",1,reordered)).toBeNull();
  });
  it("accepts a six-candidate Snapshot over HTTP and creates exactly one case",async()=>{
    const payload=sixCandidatePayload();
    const {response,createShadowCase}=await postCreatedPayload(payload,"shadow-valid-six-candidate");
    expect(response.status).toBe(201);
    expect(createShadowCase).toHaveBeenCalledTimes(1);
  });
  it("rejects HTTP tampering in Snapshot candidate rank six or higher without writes",async()=>{
    const attacks:Array<(payload:ReturnType<typeof sixCandidatePayload>)=>void>=[
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.components[0]!.shadeCode="7/99";},
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.components[0]!.percentage=95;},
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.componentRoles[0]!.role="NATURAL";},
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.blendScore=80;},
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.developerScore=80;},
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.volume=5;},
      payload=>{payload.packet.jointRankingSnapshot.candidates[5]!.jointScore=80;}
    ];
    for(let index=0;index<attacks.length;index++){
      const payload=sixCandidatePayload();
      attacks[index]!(payload);
      const {response,createShadowCase}=await postCreatedPayload(payload,"shadow-rank-six-tamper-"+index);
      expect(response.status).toBe(422);
      expect(createShadowCase).not.toHaveBeenCalled();
    }
  });
  it("rejects direct Packet shadeCode tampering over HTTP before any write",async()=>{
    const payload=createdPayload();
    payload.packet.topCandidate.components[0]!.shadeCode="7/99";
    const {response,createShadowCase}=await postCreatedPayload(payload,"shadow-packet-shade-tamper");
    expect(response.status).toBe(422);
    expect(createShadowCase).not.toHaveBeenCalled();
  });
  it("rejects direct packet.componentRoles role tampering over HTTP before any write",async()=>{
    const payload=createdPayload();
    payload.packet.topCandidate.componentRoles[0]!.role="NATURAL";
    const {response,createShadowCase}=await postCreatedPayload(payload,"shadow-packet-role-tamper");
    expect(response.status).toBe(422);
    expect(createShadowCase).not.toHaveBeenCalled();
  });

  it("validates a blind baseline and rejects invalid sums, duplicate shades, volumes, and skipped reasons",()=>{
    const valid={caseKind:"REAL_SALON",expertBaseline:{mode:"BLIND_RECORDED",serviceRoute:"DIRECT_COLOR",
      components:[{shadeCode:SHADE_743,percentage:50},{shadeCode:SHADE_782,percentage:50}],
      developerVolume:20,expectedLevel:7,confidence:4}};
    expect(validateShadowEventPayload("CASE_CREATED",2,valid)).not.toBeNull();
    expect(validateShadowEventPayload("CASE_CREATED",2,{...valid,expertBaseline:{...valid.expertBaseline,
      components:[{shadeCode:SHADE_743,percentage:45},{shadeCode:SHADE_782,percentage:50}]}})).toBeNull();
    expect(validateShadowEventPayload("CASE_CREATED",2,{...valid,expertBaseline:{...valid.expertBaseline,
      components:[{shadeCode:SHADE_743,percentage:50},{shadeCode:SHADE_743,percentage:50}]}})).toBeNull();
    expect(validateShadowEventPayload("CASE_CREATED",2,{...valid,expertBaseline:{...valid.expertBaseline,developerVolume:5}})).toBeNull();
    expect(validateShadowEventPayload("CASE_CREATED",2,{caseKind:"REAL_SALON",
      expertBaseline:{mode:"SKIPPED"}})).toBeNull();
  });
  it("accepts explicit baseline skip reasons and rejects invalid Baseline HTTP requests before writes",async()=>{
    const skipped={caseKind:"REAL_SALON",expertBaseline:{mode:"SKIPPED",skipReason:"TIME_PRESSURE"}};
    expect(validateShadowEventPayload("CASE_CREATED",2,skipped)).not.toBeNull();
    const base={caseKind:"REAL_SALON",expertBaseline:{mode:"BLIND_RECORDED",serviceRoute:"DIRECT_COLOR",
      components:[{shadeCode:SHADE_743,percentage:50},{shadeCode:SHADE_782,percentage:50}],
      developerVolume:20,confidence:4}};
    const invalidPayloads=[
      {caseKind:"REAL_SALON",expertBaseline:{mode:"SKIPPED"}},
      {...base,expertBaseline:{...base.expertBaseline,components:[
        {shadeCode:SHADE_743,percentage:45},{shadeCode:SHADE_782,percentage:50}]}},
      {...base,expertBaseline:{...base.expertBaseline,components:[
        {shadeCode:SHADE_743,percentage:50},{shadeCode:SHADE_743,percentage:50}]}},
      {...base,expertBaseline:{...base.expertBaseline,components:[{shadeCode:"7/99",percentage:100}]}},
      {...base,expertBaseline:{...base.expertBaseline,components:[{shadeCode:" 7/43",percentage:100}]}},
      {...base,expertBaseline:{...base.expertBaseline,developerVolume:5}}
    ];
    for(let index=0;index<invalidPayloads.length;index++){
      const {response,createShadowCase}=await postCreatedPayload(invalidPayloads[index],
        "shadow-baseline-invalid-"+index,2);
      expect(response.status).toBe(422);
      expect(createShadowCase).not.toHaveBeenCalled();
    }
  });
  it("requires structured reasons for modified or rejected expert decisions",()=>{
    expect(validateShadowEventPayload("EXPERT_DECISION_RECORDED",1,
      {decision:{outcome:"REJECTED",reviewedAt:"2027-01-01T10:00:00Z"}})).toBeNull();
    expect(validateShadowEventPayload("EXPERT_DECISION_RECORDED",1,
      {decision:{outcome:"MODIFIED",reviewedAt:"2027-01-01T10:00:00Z",reasonCode:"FORMULA_CHANGED",
        modifiedComponents:[{shadeCode:SHADE_743,percentage:50},{shadeCode:SHADE_782,percentage:50}]}})).not.toBeNull();
    expect(validateShadowEventPayload("STRAND_RESULT_RECORDED",1,{})).toBeNull();
  });

  it("accepts baseline corrections only with a replacement event and structured reason",()=>{
    const baseline={caseKind:"REAL_SALON",expertBaseline:{mode:"BLIND_RECORDED",serviceRoute:"DIRECT_COLOR",
      components:[{shadeCode:SHADE_743,percentage:100}],developerVolume:20,confidence:4},
      replacesEventId:"11111111-1111-4111-8111-111111111111",correctionReason:"DATA_ENTRY_ERROR"};
    expect(validateShadowEventPayload("EXPERT_BASELINE_CORRECTED",2,baseline)).not.toBeNull();
    const withoutReplacement={caseKind:"REAL_SALON",expertBaseline:baseline.expertBaseline};
    expect(validateShadowEventPayload("EXPERT_BASELINE_CORRECTED",2,withoutReplacement)).toBeNull();
    const withoutReason={...baseline,correctionReason:undefined};
    expect(validateShadowEventPayload("EXPERT_BASELINE_CORRECTED",2,withoutReason)).toBeNull();
    const invalidReason={...baseline,correctionReason:"NO_REASON"};
    expect(validateShadowEventPayload("EXPERT_BASELINE_CORRECTED",2,invalidReason)).toBeNull();
    const reasonOnInitialBaseline={caseKind:"REAL_SALON",expertBaseline:baseline.expertBaseline,
      correctionReason:"DATA_ENTRY_ERROR"};
    expect(validateShadowEventPayload("CASE_CREATED",2,reasonOnInitialBaseline)).toBeNull();
  });

});
