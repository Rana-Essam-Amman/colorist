import type { EvidenceProvenance, HairDiagnosisSnapshot } from "./inference-evidence-contracts.js";
import {
  estimateDirectionalOutcomesForZoneShadow,
  type DirectionalOutcomeEstimate,
  type DirectionalRisk,
  type GreyCoverageRisk,
  type UnderlyingWarmth,
} from "./directional-outcome-estimator-shadow.js";
import type { TargetProfile, TargetZoneId } from "./target-profile-candidate-ranking.js";
import {
  generateFormulaCandidatesForZonesShadow,
  type FormulaCandidateGeneratorZoneResult,
} from "./formula-candidate-generator-shadow.js";
import {
  planServiceForZoneTargetsShadow,
  type GreyCoverageStrategy,
  type ServicePattern,
  type ServicePlannerShadowResult,
  type ServicePlannerZoneDecision,
} from "./service-planner-shadow.js";

export interface FourZoneInferenceInput {
  targetProfile: TargetProfile;
  diagnosis: HairDiagnosisSnapshot;
  greyStrategy?: GreyCoverageStrategy;
  underlyingWarmth?: UnderlyingWarmth;
}
export interface FourZoneInferenceRequest {
  zoneInputs: readonly FourZoneInferenceInput[];
  pattern: ServicePattern;
}
export type FourZoneOverallStatus =
  | "CORRECTIVE_CONSULTATION"
  | "STRAND_TEST_REQUIRED"
  | "LIGHTENING_RESULT_REQUIRED"
  | "INPUT_INCOMPLETE"
  | "INCOMPLETE_FAMILY"
  | "READY_FOR_CONSULTATION_REVIEW";
export interface FourZoneDiagnosisSummary {
  zoneId: TargetZoneId;
  currentLevel: number | null;
  greyPercentage: number | null;
  dyeHistory: HairDiagnosisSnapshot["dyeHistory"];
  previousLightening: boolean | null;
  porosity: HairDiagnosisSnapshot["porosity"];
  damage: HairDiagnosisSnapshot["damage"];
  unprovidedFields: HairDiagnosisSnapshot["unprovidedFields"];
}
export interface FourZoneInferenceZoneResult {
  targetProfile: TargetProfile;
  diagnosis: FourZoneDiagnosisSummary;
  serviceDecision: ServicePlannerZoneDecision;
  formulaCandidates: FormulaCandidateGeneratorZoneResult;
  completionState: FormulaCandidateGeneratorZoneResult["status"];
  underlyingWarmth: UnderlyingWarmth | null;
  directionalEstimates: readonly DirectionalOutcomeEstimate[];
}
export interface DirectionalRiskSummary {
  highestGreyCoverageRisk: GreyCoverageRisk;
  highestWarmthBreakthroughRisk: DirectionalRisk;
  highestDarknessRisk: DirectionalRisk;
  highestLightnessRisk: DirectionalRisk;
  highestBandingRisk: DirectionalRisk;
  hasIncompleteEstimate: boolean;
  estimateCount: number;
}
export interface FourZoneInferenceSummary {
  overallStatus: FourZoneOverallStatus;
  roleSequence: ServicePlannerShadowResult["roleSequence"];
  unprovidedZones: readonly ("roots" | "mid-lengths" | "ends" | "face-frame")[];
  requiredConsultation: boolean;
  consultationReasons: readonly string[];
  blockers: readonly string[];
  incompleteFamilyZones: readonly TargetZoneId[];
  waitingForLighteningZones: readonly TargetZoneId[];
  strandTestZones: readonly TargetZoneId[];
  correctiveConsultationZones: readonly TargetZoneId[];
  confidence: number;
  directionalRiskSummary: DirectionalRiskSummary;
  evidence: readonly EvidenceProvenance[];
  assumptions: readonly string[];
  approvedForFormulaExecution: false;
  developerVol: null;
  developerGrams: null;
  componentGrams: null;
  developerGramsConfirmed: null;
  executionAllowed: false;
  exportAllowed: false;
  printAllowed: false;
}
export interface FourZoneInferenceResult {
  zones: readonly FourZoneInferenceZoneResult[];
  summary: FourZoneInferenceSummary;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
  executionAllowed: false;
  exportAllowed: false;
  printAllowed: false;
}
const supportedZones = ["roots", "mid-lengths", "ends", "face-frame"] as const;
type SupportedZone = typeof supportedZones[number];
function isSupportedZone(zoneId: TargetZoneId): zoneId is SupportedZone {
  return zoneId === "roots" || zoneId === "mid-lengths" ||
    zoneId === "ends" || zoneId === "face-frame";
}
function zoneOrder(zoneId: TargetZoneId): number {
  switch (zoneId) {
    case "roots": return 0;
    case "mid-lengths": return 1;
    case "ends": return 2;
    case "face-frame": return 3;
    case "global": return 4;
  }
}
function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}
function uniqueEvidence(values: readonly EvidenceProvenance[]): EvidenceProvenance[] {
  const seen = new Set<string>();
  return values.filter((item) => {
    const key = JSON.stringify([
      item.sourceKind, item.status, item.version, item.confidence ?? null,
      item.sourceRef ?? null, item.assumptions ?? [], item.notes ?? [],
    ]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function diagnosisSummary(diagnosis: HairDiagnosisSnapshot): FourZoneDiagnosisSummary {
  return {
    zoneId: diagnosis.zoneId,
    currentLevel: diagnosis.currentLevel,
    greyPercentage: diagnosis.greyPercentage,
    dyeHistory: diagnosis.dyeHistory,
    previousLightening: diagnosis.previousLightening,
    porosity: diagnosis.porosity,
    damage: diagnosis.damage,
    unprovidedFields: diagnosis.unprovidedFields,
  };
}
function isMateriallyIncomplete(input: FourZoneInferenceInput): boolean {
  return input.diagnosis.currentLevel === null ||
    input.diagnosis.greyPercentage === null ||
    input.diagnosis.dyeHistory === "" ||
    input.diagnosis.porosity === null ||
    (input.diagnosis.greyPercentage > 50 && input.greyStrategy === undefined);
}
function riskRank(value: DirectionalRisk): number {
  return value === "HIGH" ? 2 : value === "MEDIUM" ? 1 : value === "LOW" ? 0 : -1;
}
function highestRisk(values: readonly DirectionalRisk[]): DirectionalRisk {
  const known = values.filter((value) => value !== "INDETERMINATE");
  if (known.length === 0) return "INDETERMINATE";
  return known.reduce((highest, value) => riskRank(value) > riskRank(highest) ? value : highest, "LOW");
}
function highestGreyRisk(values: readonly GreyCoverageRisk[]): GreyCoverageRisk {
  if (values.length === 0) return "UNCONFIRMED";
  const rank: Record<GreyCoverageRisk, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, UNCONFIRMED: 3 };
  return values.reduce((highest, value) => rank[value] > rank[highest] ? value : highest, "LOW");
}
function interZoneSpread(inputs: readonly FourZoneInferenceInput[]): number | undefined {
  const levels = inputs.map((input) => input.diagnosis.currentLevel)
    .filter((level): level is number => level !== null);
  if (inputs.length < 2 || levels.length !== inputs.length) return undefined;
  return Math.max(...levels) - Math.min(...levels);
}
function roundConfidence(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/** One planner call, then unchanged per-zone decisions are handed to the existing V0.4.8 generator. */
export function inferFourZoneServiceShadow(
  request: FourZoneInferenceRequest,
): FourZoneInferenceResult {
  if (request.zoneInputs.length === 0) throw new Error("EMPTY_ZONE_INPUTS");
  const seen = new Set<SupportedZone>();
  for (const input of request.zoneInputs) {
    if (!isSupportedZone(input.diagnosis.zoneId) || !isSupportedZone(input.targetProfile.zoneId)) {
      throw new Error("ZONE_OUTSIDE_SUPPORTED_SET");
    }
    if (input.targetProfile.zoneId !== input.diagnosis.zoneId) throw new Error("ZONE_ID_MISMATCH");
    if (seen.has(input.diagnosis.zoneId)) throw new Error("DUPLICATE_ZONE");
    seen.add(input.diagnosis.zoneId);
  }

  const servicePlan = planServiceForZoneTargetsShadow(
    request.zoneInputs.map((input) => ({
      targetProfile: input.targetProfile,
      diagnosis: input.diagnosis,
      ...(input.greyStrategy === undefined ? {} : { greyStrategy: input.greyStrategy }),
    })),
    request.pattern,
  );
  const decisions = new Map(servicePlan.zones.map((decision) => [decision.zoneId, decision]));
  const generated = generateFormulaCandidatesForZonesShadow(request.zoneInputs.map((input) => {
    const serviceDecision = decisions.get(input.diagnosis.zoneId);
    if (serviceDecision === undefined) throw new Error("SERVICE_DECISION_ABSENT");
    return {
      targetProfile: input.targetProfile,
      diagnosis: input.diagnosis,
      serviceDecision,
      ...(input.greyStrategy === undefined ? {} : { greyStrategy: input.greyStrategy }),
    };
  }));
  const generatedByZone = new Map(generated.zones.map((zone) => [zone.zoneId, zone]));
  const levelSpread = interZoneSpread(request.zoneInputs);
  const zones = request.zoneInputs
    .map((input) => {
      const serviceDecision = decisions.get(input.diagnosis.zoneId);
      const formulaCandidates = generatedByZone.get(input.diagnosis.zoneId);
      if (serviceDecision === undefined || formulaCandidates === undefined) {
        throw new Error("ZONE_RESULT_ABSENT");
      }
      const directionalEstimates = estimateDirectionalOutcomesForZoneShadow({
        targetProfile: input.targetProfile,
        diagnosis: input.diagnosis,
        serviceDecision,
        formulaCandidates,
        ...(input.underlyingWarmth === undefined ? {} : { underlyingWarmth: input.underlyingWarmth }),
        ...(levelSpread === undefined ? {} : { interZoneLevelSpread: levelSpread }),
      });
      return {
        targetProfile: input.targetProfile,
        diagnosis: diagnosisSummary(input.diagnosis),
        serviceDecision,
        formulaCandidates,
        completionState: formulaCandidates.status,
        underlyingWarmth: input.underlyingWarmth ?? null,
        directionalEstimates,
      };
    })
    .sort((left, right) => zoneOrder(left.diagnosis.zoneId) - zoneOrder(right.diagnosis.zoneId));

  const correctiveConsultationZones = zones
    .filter((zone) => zone.serviceDecision.action === "CORRECTIVE_CONSULTATION")
    .map((zone) => zone.diagnosis.zoneId);
  const strandTestZones = zones
    .filter((zone) => zone.serviceDecision.action === "STRAND_TEST_FIRST")
    .map((zone) => zone.diagnosis.zoneId);
  const waitingForLighteningZones = zones
    .filter((zone) => zone.formulaCandidates.status === "LIGHTENING_RESULT_REQUIRED")
    .map((zone) => zone.diagnosis.zoneId);
  const incompleteFamilyZones = zones
    .filter((zone) => zone.formulaCandidates.status === "GENERATED_INCOMPLETE_FAMILY")
    .map((zone) => zone.diagnosis.zoneId);
  const unprovidedZones = supportedZones.filter((zone) => !seen.has(zone));
  const allEstimates = zones.flatMap((zone) => zone.directionalEstimates);
  const directionalRiskSummary: DirectionalRiskSummary = {
    highestGreyCoverageRisk: highestGreyRisk(allEstimates.map((estimate) => estimate.greyCoverageRisk)),
    highestWarmthBreakthroughRisk: highestRisk(allEstimates.map((estimate) => estimate.warmthBreakthroughRisk)),
    highestDarknessRisk: highestRisk(allEstimates.map((estimate) => estimate.darknessRisk)),
    highestLightnessRisk: highestRisk(allEstimates.map((estimate) => estimate.lightnessRisk)),
    highestBandingRisk: highestRisk(allEstimates.map((estimate) => estimate.bandingRisk)),
    hasIncompleteEstimate: incompleteFamilyZones.length > 0 || waitingForLighteningZones.length > 0 ||
      allEstimates.some((estimate) => estimate.isIncomplete ||
        estimate.warmthBreakthroughRisk === "INDETERMINATE"),
    estimateCount: allEstimates.length,
  };
  const evidence = uniqueEvidence(zones.flatMap((zone) => [
    ...zone.serviceDecision.evidence,
    ...zone.formulaCandidates.evidence,
    ...zone.directionalEstimates.flatMap((estimate) => estimate.evidence),
  ]));
  const assumptions = unique(zones.flatMap((zone) => [
    ...zone.formulaCandidates.assumptions,
    ...zone.formulaCandidates.evidence.flatMap((item) => item.assumptions ?? []),
    ...zone.serviceDecision.evidence.flatMap((item) => item.assumptions ?? []),
    ...zone.directionalEstimates.flatMap((estimate) => [...estimate.assumptions, ...estimate.reasons]),
  ]));
  const blockers = unique(zones.flatMap((zone) => [
    ...zone.serviceDecision.blockers,
    ...zone.formulaCandidates.blockReasons,
  ]));
  const confidence = roundConfidence(zones.reduce((sum, zone) =>
    sum + Math.min(zone.serviceDecision.confidence, zone.formulaCandidates.confidence), 0) / zones.length);
  const materiallyIncomplete = request.zoneInputs.some(isMateriallyIncomplete);
  const overallStatus: FourZoneOverallStatus = correctiveConsultationZones.length > 0
    ? "CORRECTIVE_CONSULTATION"
    : strandTestZones.length > 0 ? "STRAND_TEST_REQUIRED"
      : materiallyIncomplete ? "INPUT_INCOMPLETE"
        : waitingForLighteningZones.length > 0 ? "LIGHTENING_RESULT_REQUIRED"
          : incompleteFamilyZones.length > 0 ? "INCOMPLETE_FAMILY"
            : "READY_FOR_CONSULTATION_REVIEW";
  return {
    zones,
    summary: {
      overallStatus,
      roleSequence: servicePlan.roleSequence,
      unprovidedZones,
      requiredConsultation: servicePlan.requiredConsultation,
      consultationReasons: servicePlan.consultationReasons,
      blockers,
      incompleteFamilyZones,
      waitingForLighteningZones,
      strandTestZones,
      correctiveConsultationZones,
      confidence,
      directionalRiskSummary,
      evidence,
      assumptions,
      approvedForFormulaExecution: false,
      developerVol: null,
      developerGrams: null,
      componentGrams: null,
      developerGramsConfirmed: null,
      executionAllowed: false,
      exportAllowed: false,
      printAllowed: false,
    },
    approvedForFormulaExecution: false,
    developerGramsConfirmed: null,
    executionAllowed: false,
    exportAllowed: false,
    printAllowed: false,
  };
}
