import {
  createExpertDecisionContext,
  assessExpertDecisionContext,
  type ExpertDecisionContext,
  type ExpertDecisionConstraints,
} from "./expert-decision-context.js";
import {
  summarizeTargetObservation,
  type TargetDepthRange,
  type TargetObservation,
} from "./target-observation.js";
import type { CurrentHairDiagnosis } from "./current-hair-diagnosis.js";
import type { TargetAppearance } from "./target-appearance.js";
import { matchReferenceLooks } from "./reference-look-matching.js";
import { decideExpertShadowService, type ExpertShadowServiceDecision } from "./expert-shadow-service-decision.js";
import { buildBlendCandidates, type BlendCandidateBuilderResult, type ModaCatalogShade } from "./blend-candidate-builder.js";
import { adaptBlendCandidatesForJointRanking } from "./blend-candidate-joint-adapter.js";
import { createJointBlendDeveloperRankingRequest } from "./joint-blend-developer-ranking.js";
import {
  assembleExpertShadowRecommendation,
  createExpertShadowRecommendationRequest,
  type ExpertShadowRecommendationPacket,
} from "./expert-shadow-recommendation.js";

export interface SalonShadowWorkflowInput {
  diagnosis: CurrentHairDiagnosis;
  targetObservation: TargetObservation;
  targetAppearance: TargetAppearance;
  targetDepthRange: TargetDepthRange | null;
  constraints: ExpertDecisionConstraints;
  greyStrategy: ExpertDecisionContext["greyStrategy"];
  catalog: readonly ModaCatalogShade[];
  availableShadeCodes: readonly string[];
  recommendationId: string;
  contextId: string;
  rankingId: string;
  createdAt: string;
}
export interface SalonShadowWorkflowResult {
  context: ExpertDecisionContext;
  initialServiceDecision: ExpertShadowServiceDecision;
  builderResult: BlendCandidateBuilderResult | null;
  packet: Readonly<ExpertShadowRecommendationPacket> | null;
  finalServiceDecision: ExpertShadowServiceDecision | null;
  coherent: boolean;
  blockers: string[];
}
export function assembleSalonShadowWorkflow(input: SalonShadowWorkflowInput): SalonShadowWorkflowResult {
  const targetSummary = summarizeTargetObservation(input.targetObservation);
  const referenceSummary = {
    source:targetSummary.source,targetReferenceId:targetSummary.targetReferenceId,
    level:targetSummary.level,reflections:targetSummary.reflections,
    warmth:targetSummary.warmth,saturation:targetSummary.saturation,
    contrast:targetSummary.contrast,employeeConfirmed:targetSummary.employeeConfirmed,
  };
  const referenceMatch = matchReferenceLooks({targetSummary:referenceSummary,labels:[]});
  const context = createExpertDecisionContext({
    schemaVersion:1,
    contextId:input.contextId,
    createdAt:input.createdAt,
    targetSummary:{...targetSummary,targetDepthRange:input.targetDepthRange},
    diagnosis:input.diagnosis,
    referenceMatch,
    greyStrategy:input.greyStrategy,
    constraints:input.constraints,
  });
  const assessment=assessExpertDecisionContext(context);
  const initialRecommendation={
    status:assessment.status==="NEEDS_SAFETY_REVIEW"?"NEEDS_SAFETY_REVIEW" as const:
      assessment.status==="NEEDS_EMPLOYEE_INPUT"?"NEEDS_EMPLOYEE_INPUT" as const:"NO_CANDIDATES" as const,
    aggregatedWarnings:[...assessment.warnings],
  };
  const initialServiceDecision=decideExpertShadowService({
    context,targetObservation:input.targetObservation,recommendation:initialRecommendation,
  });
  if(initialServiceDecision.blockerCodes.length>0){
    return {context,initialServiceDecision,builderResult:null,packet:null,finalServiceDecision:null,
      coherent:false,blockers:[...initialServiceDecision.blockerCodes]};
  }
  const builderResult=buildBlendCandidates({
    context,targetAppearance:input.targetAppearance,serviceDecision:initialServiceDecision,
    catalog:input.catalog,availableShadeCodes:input.availableShadeCodes,
  });
  if(builderResult.status==="NO_CANDIDATES"){
    return {context,initialServiceDecision,builderResult,packet:null,finalServiceDecision:null,
      coherent:false,blockers:["BLEND_CANDIDATES_ABSENT"]};
  }
  let packet:Readonly<ExpertShadowRecommendationPacket>;
  if(builderResult.status==="GATED" && builderResult.candidates.length===0 &&
     (builderResult.warnings.includes("TARGET_DEPTH_RANGE_ABSENT") ||
      builderResult.warnings.includes("TARGET_DEPTH_RANGE_INVALID"))){
    packet=assembleExpertShadowRecommendation({
      schemaVersion:1,recommendationId:input.recommendationId,createdAt:input.createdAt,
      builderResult:{...builderResult,status:"GATED",candidates:[]},
      contextBlockers:[...initialServiceDecision.blockerCodes],
      contextWarnings:[...assessment.warnings],
    });
  } else {
    const jointRequest=createJointBlendDeveloperRankingRequest({
      schemaVersion:1,rankingId:input.rankingId,createdAt:input.createdAt,context,
      blends:adaptBlendCandidatesForJointRanking(builderResult.candidates),
      availableVolumes:[10,20,30,40],
    });
    packet=assembleExpertShadowRecommendation(createExpertShadowRecommendationRequest({
      schemaVersion:1,recommendationId:input.recommendationId,createdAt:input.createdAt,jointRequest,
    }));
  }
  const finalServiceDecision=decideExpertShadowService({
    context,targetObservation:input.targetObservation,
    recommendation:{status:packet.status,aggregatedWarnings:packet.aggregatedWarnings},
  });
  const coherent=initialServiceDecision.serviceRoute===finalServiceDecision.serviceRoute &&
    initialServiceDecision.zoneStrategy===finalServiceDecision.zoneStrategy &&
    initialServiceDecision.sessionPlan===finalServiceDecision.sessionPlan;
  return {context,initialServiceDecision,builderResult,packet,finalServiceDecision,coherent,
    blockers:coherent?[]:["SERVICE_DECISION_CHANGED_AFTER_PACKET"]};
}
