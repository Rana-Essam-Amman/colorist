import { validateCurrentHairDiagnosis } from "../../../src/app/current-hair-diagnosis.js";
import { validateTargetObservation } from "../../../src/app/target-observation.js";
import { validateExpertDecisionContext } from "../../../src/app/expert-decision-context.js";
import catalogData from "../../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };
import {
  EXPERT_SHADOW_SERVICE_ROUTES,EXPERT_SHADOW_ZONE_STRATEGIES,
  EXPERT_SHADOW_STRAND_REQUIREMENTS,EXPERT_SHADOW_SESSION_PLANS,
} from "../../../src/app/expert-shadow-service-decision.js";
import type { ShadowCaseEventType,ShadowCaseKind } from "./shadow-case-contracts.js";

export interface ValidatedShadowPayload {
  eventType:ShadowCaseEventType;schemaVersion:number;caseKind:ShadowCaseKind;
  payload:Record<string,unknown>;replacesEventId:string|null;
}
const VOLUMES=[10,20,30,40] as const;
const ELGON_SHADE_CODES=new Set(catalogData.entries.filter(entry=>entry.entryType==="shade").map(entry=>entry.code));
const COMPONENT_ROLES=["PRIMARY","SECONDARY","NATURAL","DEPTH_ANCHOR"] as const;
function record(value:unknown):value is Record<string,unknown>{
  return typeof value==="object"&&value!==null&&!Array.isArray(value);
}
function finite(value:unknown,min:number,max:number):value is number{
  return typeof value==="number"&&Number.isFinite(value)&&value>=min&&value<=max;
}
function onlyKeys(value:Record<string,unknown>,allowed:readonly string[]):boolean{
  return Object.keys(value).every(key=>allowed.includes(key));
}
function containsForbiddenPersonalData(value:unknown):boolean{
  if(Array.isArray(value))return value.some(containsForbiddenPersonalData);
  if(!record(value))return false;
  return Object.entries(value).some(([key,child])=>
    /^(clientName|customerName|phone|phoneNumber|image|photo|imageUrl|photoUrl)$/i.test(key)||
    containsForbiddenPersonalData(child));
}
// Joint Ranking rounds to one decimal; half of the 0.1 step is the maximum accepted rounding drift.
const JOINT_SCORE_TOLERANCE=0.05;
function stringArray(value:unknown):value is string[]{
  return Array.isArray(value)&&value.every(item=>typeof item==="string");
}
function sameNumber(left:unknown,right:unknown,tolerance=0):boolean{
  return typeof left==="number"&&typeof right==="number"&&Number.isFinite(left)&&
    Number.isFinite(right)&&Math.abs(left-right)<=tolerance;
}
function roundedJointScore(blend:number,developer:number,blendWeight:number,developerWeight:number):number{
  const raw=blendWeight*blend+developerWeight*developer;
  return Math.max(0,Math.min(100,Math.floor(raw*10+0.5+Number.EPSILON)/10));
}
type PacketCandidateRecord=Record<string,unknown>&{components:Array<Record<string,unknown>>;componentRoles:Array<Record<string,unknown>>};
function validCandidateFields(value:unknown):value is PacketCandidateRecord{
  if(!record(value)||!Array.isArray(value.components)||value.components.length<1||value.components.length>4)return false;
  let total=0;
  const shades=new Set<string>();
  for(const component of value.components){
    if(!record(component)||!onlyKeys(component,["shadeCode","percentage"])||typeof component.shadeCode!=="string"||
       !/^[A-Za-z0-9/-]+$/.test(component.shadeCode)||
       !finite(component.percentage,5,100)||component.percentage%5!==0)return false;
    if(shades.has(component.shadeCode))return false;
    shades.add(component.shadeCode);
    total+=component.percentage;
  }
  if(!Array.isArray(value.componentRoles)||value.componentRoles.length!==value.components.length)return false;
  for(let index=0;index<value.componentRoles.length;index++){
    const roleComponent=value.componentRoles[index],component=value.components[index];
    if(!record(roleComponent)||!record(component)||
       !onlyKeys(roleComponent,["shadeCode","percentage","role"])||
       roleComponent.shadeCode!==component.shadeCode||
       roleComponent.percentage!==component.percentage||
       typeof roleComponent.role!=="string"||
       !COMPONENT_ROLES.some(role=>role===roleComponent.role))return false;
  }
  return total===100&&finite(value.rank,1,Number.MAX_SAFE_INTEGER)&&Number.isInteger(value.rank)&&
    typeof value.candidateId==="string"&&finite(value.predictedLevel,1,10)&&
    finite(value.naturalShare,0,1)&&finite(value.blendScore,0,100)&&
    finite(value.developerScore,0,100)&&finite(value.jointScore,0,100)&&
    (value.liftDelta===null||finite(value.liftDelta,-10,10))&&typeof value.fragileHair==="boolean"&&
    Array.isArray(value.developerReasons)&&value.developerReasons.every(item=>typeof item==="string")&&
    Array.isArray(value.developerWarnings)&&value.developerWarnings.every(item=>typeof item==="string")&&
    typeof value.volume==="number"&&VOLUMES.some(volume=>volume===value.volume);
}
function validPacketCandidate(value:unknown):value is PacketCandidateRecord{
  return validCandidateFields(value)&&typeof value.rank==="number"&&value.rank<=5;
}
function validBuilderCandidate(value:unknown):boolean{
  if(!record(value)||!Array.isArray(value.components)||value.components.length<1||value.components.length>4||
     typeof value.candidateId!=="string"||!finite(value.nominalLevel,1,10)||
     !finite(value.proxyPrimaryIntensityPercent,0,100)||!finite(value.blendScore,0,100)||
     !Array.isArray(value.proxyReflections))return false;
  let total=0;
  const shades=new Set<string>();
  for(const component of value.components){
    if(!record(component)||typeof component.shadeCode!=="string"||
       !/^[A-Za-z0-9/-]+$/.test(component.shadeCode)||
       !finite(component.percentage,5,100)||component.percentage%5!==0||
       typeof component.role!=="string"||!COMPONENT_ROLES.some(role=>role===component.role))return false;
    if(shades.has(component.shadeCode))return false;
    shades.add(component.shadeCode);
    total+=component.percentage;
  }
  return total===100&&value.proxyReflections.every(item=>record(item)&&
    finite(item.digit,0,9)&&Number.isInteger(item.digit)&&typeof item.family==="string"&&
    finite(item.sharePercent,0,100));
}
function validBuilderResult(value:unknown):boolean{
  if(!record(value)||value.status!=="CANDIDATES_BUILT"||!Array.isArray(value.candidates)||
     value.candidates.length<1||!value.candidates.every(validBuilderCandidate)||
     !Array.isArray(value.warnings)||!value.warnings.every(item=>typeof item==="string")||
     !Array.isArray(value.excludedUnavailable)||!Array.isArray(value.excludedSpecial)||
     !Array.isArray(value.excludedIncompatible)||value.shadowOnly!==true||
     value.approvedForFormulaExecution!==false||value.developerGramsConfirmed!==null)return false;
  return true;
}
function validDeveloper(value:unknown):boolean{
  if(!record(value)||typeof value.volume!=="number"||
     !VOLUMES.some(volume=>volume===value.volume)||
     !finite(value.developerScore,0,100)||!finite(value.jointScore,0,100))return false;
  if(value.totalDyeGrams!==undefined&&value.totalDyeGrams!==null&&!finite(value.totalDyeGrams,0.1,1000))return false;
  if(value.oxidantGrams!==undefined&&value.oxidantGrams!==null&&!finite(value.oxidantGrams,0.1,2000))return false;
  if(value.processingMinutes!==undefined&&value.processingMinutes!==null&&!finite(value.processingMinutes,1,120))return false;
  return true;
}
function validServiceDecision(value:unknown):boolean{
  if(!record(value)||typeof value.serviceRoute!=="string"||
     !EXPERT_SHADOW_SERVICE_ROUTES.some(item=>item===value.serviceRoute)||
     typeof value.zoneStrategy!=="string"||!EXPERT_SHADOW_ZONE_STRATEGIES.some(item=>item===value.zoneStrategy)||
     typeof value.strandRequirement!=="string"||!EXPERT_SHADOW_STRAND_REQUIREMENTS.some(item=>item===value.strandRequirement)||
     typeof value.sessionPlan!=="string"||!EXPERT_SHADOW_SESSION_PLANS.some(item=>item===value.sessionPlan))return false;
  return Array.isArray(value.reasonCodes)&&value.reasonCodes.every(item=>typeof item==="string")&&
    Array.isArray(value.blockerCodes)&&value.blockerCodes.every(item=>typeof item==="string")&&
    Array.isArray(value.missingInputs)&&value.missingInputs.every(item=>typeof item==="string")&&
    Array.isArray(value.hypothesisFlags)&&value.hypothesisFlags.every(item=>typeof item==="string")&&
    value.shadowOnly===true&&value.approvedForFormulaExecution===false&&value.developerGramsConfirmed===null;
}
function validChemicalHistorySnapshot(value:unknown):boolean{
  if(!record(value)||!onlyKeys(value,["source","completeness","entries"])||
     (value.source!=="CLIENT_DIAGNOSIS"&&value.source!=="CURRENT_HAIR_DIAGNOSIS")||
     (value.completeness!=="complete"&&value.completeness!=="incomplete"&&value.completeness!=="unknown")||
     !Array.isArray(value.entries)||value.entries.length>100)return false;
  return value.entries.every(entry=>record(entry)&&onlyKeys(entry,["treatment","occurredAt"])&&
    typeof entry.treatment==="string"&&entry.treatment.length>0&&entry.treatment.length<=64&&
    (entry.occurredAt===null||(typeof entry.occurredAt==="string"&&Number.isFinite(Date.parse(entry.occurredAt)))));
}
function jointRankIsOrdered(left:PacketCandidateRecord,right:PacketCandidateRecord):boolean{
  if(Number(left.jointScore)!==Number(right.jointScore))return Number(left.jointScore)>Number(right.jointScore);
  if(Number(left.blendScore)!==Number(right.blendScore))return Number(left.blendScore)>Number(right.blendScore);
  if(Number(left.developerScore)!==Number(right.developerScore))return Number(left.developerScore)>Number(right.developerScore);
  if(Number(left.volume)!==Number(right.volume))return Number(left.volume)<Number(right.volume);
  return String(left.candidateId)<=String(right.candidateId);
}
function validJointRankingConsistency(packet:Record<string,unknown>,builder:Record<string,unknown>):boolean{
  if(!validPacketCandidate(packet.topCandidate)||!Array.isArray(packet.alternatives)||
     packet.alternatives.length>4||!packet.alternatives.every(validPacketCandidate))return false;
  const snapshot=packet.jointRankingSnapshot;
  if(!record(snapshot)||!onlyKeys(snapshot,["rankingId","targetDepthRange","scoreWeights","blendCount","evaluatedPairCount","availableVolumes","candidates"])||
     typeof snapshot.rankingId!=="string"||snapshot.rankingId!==packet.jointRankingId||
     !record(snapshot.targetDepthRange)||!finite(snapshot.targetDepthRange.min,1,10)||
     !finite(snapshot.targetDepthRange.max,1,10)||snapshot.targetDepthRange.min>snapshot.targetDepthRange.max||
     !record(snapshot.scoreWeights)||!Array.isArray(snapshot.availableVolumes)||
     !Array.isArray(snapshot.candidates)||snapshot.candidates.length<1||
     !snapshot.candidates.every(validCandidateFields))return false;
  const builderCandidates=builder.candidates;
  if(!Array.isArray(builderCandidates))return false;
  for(let index=0;index<snapshot.candidates.length;index++){
    const candidate=snapshot.candidates[index];
    if(!candidate||candidate.rank!==index+1||!finite(candidate.rank,1,snapshot.candidates.length)||
       !Number.isInteger(candidate.rank))return false;
  }
  for(let index=1;index<snapshot.candidates.length;index++){
    const previous=snapshot.candidates[index-1],current=snapshot.candidates[index];
    if(!previous||!current||!jointRankIsOrdered(previous,current))return false;
  }
  const rankedPairIds=new Set<string>();
  const weights=snapshot.scoreWeights;
  if(!finite(weights.blend,0,1)||!finite(weights.developer,0,1)||
     !sameNumber(weights.blend+weights.developer,1)||
     !sameNumber(weights.blend,0.65)||!sameNumber(weights.developer,0.35)||
     !record(packet.scoreWeights)||!sameNumber(packet.scoreWeights.blend,weights.blend)||
     !sameNumber(packet.scoreWeights.developer,weights.developer))return false;
  if(snapshot.blendCount!==packet.blendCount||snapshot.evaluatedPairCount!==packet.evaluatedPairCount||
     snapshot.blendCount!==builderCandidates.length||
     !Array.isArray(packet.availableVolumes)||JSON.stringify(snapshot.availableVolumes)!==JSON.stringify(packet.availableVolumes)||
     snapshot.candidates.length!==packet.candidateCount||
     !finite(snapshot.blendCount,1,100)||!finite(snapshot.evaluatedPairCount,1,10000)||
     snapshot.evaluatedPairCount!==snapshot.blendCount*snapshot.availableVolumes.length||
     !snapshot.availableVolumes.every(item=>typeof item==="number"&&VOLUMES.some(volume=>volume===item)))return false;
  for(const candidate of snapshot.candidates){
    const pairId=String(candidate.candidateId)+":"+String(candidate.volume);
    if(rankedPairIds.has(pairId)||!snapshot.availableVolumes.some(volume=>volume===candidate.volume))return false;
    rankedPairIds.add(pairId);
    const source=builderCandidates.find(item=>record(item)&&item.candidateId===candidate.candidateId);
    if(!record(source)||!Array.isArray(source.components)||source.components.length!==candidate.components.length||
       !sameNumber(candidate.predictedLevel,source.nominalLevel)||
       !sameNumber(candidate.blendScore,source.blendScore))return false;
    let naturalPercent=0;
    for(let componentIndex=0;componentIndex<source.components.length;componentIndex++){
      const fromBuilder=source.components[componentIndex],fromCandidate=candidate.components[componentIndex];
      if(!record(fromBuilder)||!record(fromCandidate)||
         fromBuilder.shadeCode!==fromCandidate.shadeCode||
         fromBuilder.percentage!==fromCandidate.percentage)return false;
      const fromCandidateRole=candidate.componentRoles[componentIndex];
      if(!record(fromCandidateRole)||fromBuilder.shadeCode!==fromCandidateRole.shadeCode||
         fromBuilder.percentage!==fromCandidateRole.percentage||
         fromBuilder.role!==fromCandidateRole.role)return false;
      if(fromBuilder.role==="NATURAL")naturalPercent+=Number(fromBuilder.percentage);
    }
    if(!sameNumber(candidate.naturalShare,naturalPercent/100))return false;
    const expected=roundedJointScore(Number(candidate.blendScore),Number(candidate.developerScore),
      Number(weights.blend),Number(weights.developer));
    if(!sameNumber(candidate.jointScore,expected,JOINT_SCORE_TOLERANCE))return false;
  }
  const packetCandidates=[packet.topCandidate,...packet.alternatives];
  const expectedPacketCandidates=snapshot.candidates.slice(0,5);
  if(packetCandidates.length!==Math.min(5,snapshot.candidates.length)||
     new Set(packetCandidates.map(item=>String(item.candidateId)+":"+String(item.volume))).size!==packetCandidates.length)return false;
  for(let index=0;index<packetCandidates.length;index++){
    const candidate=packetCandidates[index],ranked=expectedPacketCandidates[index];
    if(!validPacketCandidate(candidate)||!ranked||candidate.rank!==index+1||
       candidate.rank!==ranked.rank||candidate.candidateId!==ranked.candidateId||
       candidate.volume!==ranked.volume||candidate.predictedLevel!==ranked.predictedLevel||
       candidate.naturalShare!==ranked.naturalShare||candidate.blendScore!==ranked.blendScore||
       candidate.developerScore!==ranked.developerScore||candidate.jointScore!==ranked.jointScore||
       candidate.liftDelta!==ranked.liftDelta||candidate.fragileHair!==ranked.fragileHair||
       JSON.stringify(candidate.developerReasons)!==JSON.stringify(ranked.developerReasons)||
       JSON.stringify(candidate.developerWarnings)!==JSON.stringify(ranked.developerWarnings)||
       JSON.stringify(candidate.components)!==JSON.stringify(ranked.components)||
       JSON.stringify(candidate.componentRoles)!==JSON.stringify(ranked.componentRoles))return false;
  }
  return true;
}
function validBaseline(payload:Record<string,unknown>):boolean{
  const correction=typeof payload.replacesEventId==="string";
  const correctionReasons=["DATA_ENTRY_ERROR","EXPERT_REASSESSMENT","OTHER"] as const;
  if(!onlyKeys(payload,["caseKind","expertBaseline","replacesEventId","correctionReason"])||
     (payload.caseKind!=="REAL_SALON"&&payload.caseKind!=="TEST_FIXTURE")||
     (correction?!correctionReasons.some(reason=>reason===payload.correctionReason):payload.correctionReason!==undefined)||
     !record(payload.expertBaseline))return false;
  const baseline=payload.expertBaseline;
  if(baseline.mode==="SKIPPED"){
    return onlyKeys(baseline,["mode","skipReason","note"])&&
      ["NO_INDEPENDENT_FORMULA","TIME_PRESSURE","TRAINING_CASE","OTHER"].includes(String(baseline.skipReason))&&
      (baseline.note===undefined||(typeof baseline.note==="string"&&baseline.note.length<=1000));
  }
  if(baseline.mode!=="BLIND_RECORDED"||
     !onlyKeys(baseline,["mode","serviceRoute","components","developerVolume","expectedLevel","confidence"])||
     typeof baseline.serviceRoute!=="string"||
     !EXPERT_SHADOW_SERVICE_ROUTES.some(item=>item===baseline.serviceRoute)||
     !Array.isArray(baseline.components)||baseline.components.length>4||
     !(baseline.developerVolume===null||(typeof baseline.developerVolume==="number"&&VOLUMES.some(x=>x===baseline.developerVolume)))||
     !(baseline.expectedLevel===undefined||finite(baseline.expectedLevel,1,10))||
     !finite(baseline.confidence,1,5)||!Number.isInteger(baseline.confidence))return false;
  if(baseline.components.length===0)return baseline.developerVolume===null&&
    (baseline.serviceRoute==="DEFER_SERVICE"||baseline.serviceRoute==="UNDECIDED");
  let total=0;const shades=new Set<string>();
  for(const component of baseline.components){
    if(!record(component)||!onlyKeys(component,["shadeCode","percentage"])||
       typeof component.shadeCode!=="string"||!ELGON_SHADE_CODES.has(component.shadeCode)||
       !finite(component.percentage,5,100)||component.percentage%5!==0||shades.has(component.shadeCode))return false;
    shades.add(component.shadeCode);total+=component.percentage;
  }
  return total===100;
}
function validCreated(payload:Record<string,unknown>):boolean{
  const fields=["caseKind","currentHairDiagnosis","targetObservation","chemicalHistorySnapshot","expertDecisionContext",
    "serviceDecision","serviceDecisionTrace","builderResult","packet"];
  if(!onlyKeys(payload,fields)||(payload.caseKind!=="REAL_SALON"&&payload.caseKind!=="TEST_FIXTURE"))return false;
  if(!record(payload.currentHairDiagnosis)||!validateCurrentHairDiagnosis(payload.currentHairDiagnosis).valid||
     !record(payload.targetObservation)||!validateTargetObservation(payload.targetObservation).valid||
     !record(payload.targetObservation.targetAppearance)||!validChemicalHistorySnapshot(payload.chemicalHistorySnapshot)||
     !record(payload.expertDecisionContext)||!validateExpertDecisionContext(payload.expertDecisionContext).valid||
     !validServiceDecision(payload.serviceDecision)||!validBuilderResult(payload.builderResult)||
     !record(payload.serviceDecisionTrace)||!validServiceDecision(payload.serviceDecisionTrace.initial)||
     !validServiceDecision(payload.serviceDecisionTrace.final)||!record(payload.packet))return false;
  if(JSON.stringify(payload.expertDecisionContext.diagnosis)!==JSON.stringify(payload.currentHairDiagnosis)||
     JSON.stringify(payload.serviceDecisionTrace.final)!==JSON.stringify(payload.serviceDecision))return false;
  const packet=payload.packet;
  const builderResult=payload.builderResult;
  const serviceDecision=payload.serviceDecision;
  if(!record(builderResult)||!record(serviceDecision))return false;
  const serviceBlockers=serviceDecision.blockerCodes;
  const builderWarnings=builderResult.warnings;
  if(!stringArray(serviceBlockers)||!stringArray(builderWarnings))return false;
  const targetSummary=payload.expertDecisionContext.targetSummary;
  if(!record(targetSummary)||!record(targetSummary.targetDepthRange)||
     !finite(targetSummary.level,1,10))return false;
  const range=targetSummary.targetDepthRange;
  if(!record(packet.jointRankingSnapshot)||!record(packet.jointRankingSnapshot.targetDepthRange)||
     !sameNumber(packet.jointRankingSnapshot.targetDepthRange.min,range.min)||
     !sameNumber(packet.jointRankingSnapshot.targetDepthRange.max,range.max))return false;
  if(!finite(range.min,1,10)||!finite(range.max,1,10)||range.min>range.max||
     targetSummary.level<range.min||targetSummary.level>range.max)return false;
  const trace=payload.serviceDecisionTrace;
  if(!record(trace.initial)||!record(trace.final)||
     trace.initial.serviceRoute!==trace.final.serviceRoute||
     trace.initial.zoneStrategy!==trace.final.zoneStrategy||
     trace.initial.sessionPlan!==trace.final.sessionPlan||
     JSON.stringify(trace.initial.blockerCodes)!==JSON.stringify(trace.final.blockerCodes))return false;
  if(packet.status==="GATED"||packet.shadowOnly!==true||
     packet.approvedForFormulaExecution!==false||packet.developerGramsConfirmed!==null||
     packet.builderStatus!==null||
     !validPacketCandidate(packet.topCandidate)||
     !Array.isArray(packet.alternatives)||packet.alternatives.length>4||
     !packet.alternatives.every(item=>validPacketCandidate(item)&&validDeveloper(item))||
     !validDeveloper(packet.topCandidate)||!validJointRankingConsistency(packet,builderResult))return false;
  const rankedCandidates=[packet.topCandidate,...packet.alternatives];
  if(!rankedCandidates.every((candidate,index)=>record(candidate)&&finite(candidate.rank,1,5)&&
     Number.isInteger(candidate.rank)&&candidate.rank===index+1))return false;
  if(!record(packet.scoreWeights)||packet.scoreWeights.blend!==0.65||
     packet.scoreWeights.developer!==0.35||
     !finite(packet.candidateCount,1,100)||!Number.isInteger(packet.candidateCount)||
     !finite(packet.blendCount,1,100)||!Number.isInteger(packet.blendCount)||
     !finite(packet.evaluatedPairCount,1,10000)||!Number.isInteger(packet.evaluatedPairCount))return false;
  if(!Array.isArray(packet.availableVolumes)||packet.availableVolumes.length<1||
     !packet.availableVolumes.every(item=>typeof item==="number"&&VOLUMES.some(volume=>volume===item)))return false;
  const aggregatedWarnings=packet.aggregatedWarnings;
  const contextWarnings=packet.contextWarnings;
  if(packet.builderStatus!==null||
     (packet.status!=="READY_FOR_EMPLOYEE_REVIEW"&&packet.status!=="NEEDS_SERVICE_REVIEW")||
     serviceBlockers.length!==0||
     JSON.stringify(packet.contextBlockers)!==JSON.stringify(serviceBlockers)||
     !stringArray(aggregatedWarnings)||!stringArray(contextWarnings)||
     !contextWarnings.every(item=>aggregatedWarnings.includes(item))||
     !builderWarnings.every(item=>aggregatedWarnings.includes(item)))return false;
  return true;
}
function validExpertDecision(payload:Record<string,unknown>):boolean{
  if(!onlyKeys(payload,["decision","replacesEventId","caseKind"])||!record(payload.decision))return false;
  const decision=payload.decision;
  if(!onlyKeys(decision,["outcome","reviewedAt","reasonCode","reasonNote","modifiedComponents"])||
     !["ACCEPTED","MODIFIED","REJECTED"].includes(String(decision.outcome))||
     typeof decision.reviewedAt!=="string"||!Number.isFinite(Date.parse(decision.reviewedAt)))return false;
  if(decision.outcome==="ACCEPTED")return decision.reasonCode===undefined&&decision.modifiedComponents===undefined;
  if(typeof decision.reasonCode!=="string"||
     !["FORMULA_CHANGED","TARGET_MISMATCH","SAFETY_CONCERN","SERVICE_MISMATCH","OTHER"].includes(decision.reasonCode)||
     (decision.reasonNote!==undefined&&(typeof decision.reasonNote!=="string"||decision.reasonNote.length>1000)))return false;
  if(decision.outcome==="REJECTED")return decision.modifiedComponents===undefined;
  if(!Array.isArray(decision.modifiedComponents)||decision.modifiedComponents.length<1||decision.modifiedComponents.length>4)return false;
  let total=0;const shades=new Set<string>();
  for(const item of decision.modifiedComponents){
    if(!record(item)||!onlyKeys(item,["shadeCode","percentage"])||typeof item.shadeCode!=="string"||
       !ELGON_SHADE_CODES.has(item.shadeCode)||!finite(item.percentage,5,100)||
       item.percentage%5!==0||shades.has(item.shadeCode))return false;
    shades.add(item.shadeCode);total+=item.percentage;
  }
  return total===100;
}
function validStrand(payload:Record<string,unknown>):boolean{
  if(!onlyKeys(payload,["result","notes","testedAt","replacesEventId","caseKind"]))return false;
  const result=payload.result,testedAt=payload.testedAt;
  const notPerformed=result==="NOT_DONE"||result==="NOT_APPLICABLE"||result==="UNKNOWN";
  return ["PASS","FAIL","INCONCLUSIVE","NOT_APPLICABLE","NOT_DONE","UNKNOWN"].includes(String(result))&&
    (payload.notes===undefined||(typeof payload.notes==="string"&&payload.notes.length<=5000))&&
    (notPerformed?testedAt===null:typeof testedAt==="string"&&Number.isFinite(Date.parse(testedAt)));
}
function validOutcome(payload:Record<string,unknown>):boolean{
  if(!onlyKeys(payload,["actualLevel","actualReflections","processingMinutes","actualOxidantVolume",
    "actualDyeGrams","actualOxidantGrams","replacesEventId","caseKind"]))return false;
  return finite(payload.actualLevel,1,10)&&Array.isArray(payload.actualReflections)&&
    payload.actualReflections.every(item=>finite(item,0,9)&&Number.isInteger(item))&&
    finite(payload.processingMinutes,1,180)&&
    (payload.actualOxidantVolume===null||(typeof payload.actualOxidantVolume==="number"&&
      VOLUMES.some(volume=>volume===payload.actualOxidantVolume)))&&
    (payload.actualDyeGrams===null||finite(payload.actualDyeGrams,0.1,1000))&&
    (payload.actualOxidantGrams===null||finite(payload.actualOxidantGrams,0.1,2000));
}
export function validateShadowEventPayload(
  eventType:ShadowCaseEventType,schemaVersion:number,value:unknown
):ValidatedShadowPayload|null{
  if(!record(value)||(schemaVersion!==1&&!(schemaVersion===2&&
     (eventType==="CASE_CREATED"||eventType==="PACKET_REVEALED"||eventType==="EXPERT_BASELINE_CORRECTED")))||
     containsForbiddenPersonalData(value))return null;
  if(value.caseKind!==undefined&&value.caseKind!=="REAL_SALON"&&value.caseKind!=="TEST_FIXTURE")return null;
  const caseKind=value.caseKind==="TEST_FIXTURE"?"TEST_FIXTURE":"REAL_SALON";
  const replacesEventId=value.replacesEventId===undefined||value.replacesEventId===null?null:
    typeof value.replacesEventId==="string"&&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.replacesEventId)
      ?value.replacesEventId:undefined;
  if(replacesEventId===undefined||(eventType==="CASE_CREATED"&&(replacesEventId!==null||value.replacesEventId!==undefined))||
     (eventType==="EXPERT_BASELINE_CORRECTED"&&replacesEventId===null))return null;
  const valid=eventType==="CASE_CREATED"?(schemaVersion===2?validBaseline(value):validCreated(value)):
    eventType==="PACKET_REVEALED"&&schemaVersion===2?validCreated(value):
    eventType==="EXPERT_BASELINE_CORRECTED"&&schemaVersion===2?validBaseline(value):
    eventType==="EXPERT_DECISION_RECORDED"?validExpertDecision(value):
    eventType==="STRAND_RESULT_RECORDED"?validStrand(value):
    eventType==="ACTUAL_OUTCOME_RECORDED"?validOutcome(value):
    eventType==="CASE_ABORTED"&&onlyKeys(value,["reason","caseKind"])&&
      typeof value.reason==="string"&&value.reason.trim().length>0&&value.reason.length<=200;
  if(!valid)return null;
  return {eventType,schemaVersion,caseKind,payload:structuredClone(value),replacesEventId};
}
