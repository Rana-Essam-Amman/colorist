import type { TargetProfile, TargetZoneId, CandidateReason } from "./target-profile-candidate-ranking.js";
import type { EmployeeHairCondition, EmployeeHairHistory, EmployeeInputZoneValues } from "./employee-input-model.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";

export type EvidenceSourceKind = "ELGON_OFFICIAL" | "CATALOG" | "INTERNAL_CALIBRATION" | "EXPERT_HYPOTHESIS" | "EDUCATIONAL_EXAMPLE" | "CROSS_BRAND_CONSENSUS" | "SALON_OUTCOME" | "REFERENCE_LOOK_OBSERVATION";
export type EvidenceStatus = "VERIFIED" | "PROVISIONAL" | "HYPOTHESIS" | "EDUCATIONAL_ONLY" | "CONFLICTED" | "BLOCKED_FOR_EXECUTION";
export interface EvidenceProvenance {
  sourceKind: EvidenceSourceKind;
  status: EvidenceStatus;
  version: string;
  confidence: number | null;
  /** Internal repository identifier only; never a public URL or source identity. */
  sourceRef?: string;
  assumptions?: readonly string[];
  notes?: readonly string[];
}

export const INFERENCE_EVIDENCE_REGISTRY = [
  { id: "V045_CANDIDATE_RANKING", sourceKind: "INTERNAL_CALIBRATION", status: "PROVISIONAL", sourceRef: "src/app/target-profile-candidate-ranking.ts", executionDisposition: "BLOCKED_FOR_EXECUTION" },
  { id: "COPPER_7_43_6_38_0_0_EXAMPLE", sourceKind: "EXPERT_HYPOTHESIS", status: "HYPOTHESIS", sourceRef: "tests/app/target-profile-candidate-ranking.test.ts", executionDisposition: "BLOCKED_FOR_EXECUTION" },
  { id: "BALAYAGE_ROOT_MELT_TONER_10_VOL_TEACHING_EXAMPLE", sourceKind: "EDUCATIONAL_EXAMPLE", status: "EDUCATIONAL_ONLY", notes: "Educational sequence supplied in the V0.4.6 scope; not a repository formula.", executionDisposition: "BLOCKED_FOR_EXECUTION" },
  { id: "AWR_018_AND_DARK_BASE_COOL_BLONDE_EXCEPTION", sourceKind: "CROSS_BRAND_CONSENSUS", status: "CONFLICTED", sourceRef: "ADOPTED_WORKING_RULES.md#AWR-018", executionDisposition: "BLOCKED_FOR_EXECUTION" },
  { id: "NATURAL_MINIMUM_SHARE_ENGINE_DIVERGENCE", sourceKind: "INTERNAL_CALIBRATION", status: "CONFLICTED", sourceRef: "src/domain/formula/chemical-brain.ts|src/app/diagnosis-mix-planner-shadow.ts", executionDisposition: "BLOCKED_FOR_EXECUTION" },
] as const;

export type ReferenceLookPattern = "SOLID" | "DIMENSIONAL" | "HIGHLIGHTS" | "LOWLIGHTS" | "BALAYAGE" | "COLOR_MELT" | "MULTI_TONAL" | "OTHER";
export type ReferenceLookTemperature = "WARM" | "NEUTRAL" | "COOL" | "MIXED" | "UNKNOWN";
export type ReferenceLookSaturation = "LOW" | "MEDIUM" | "HIGH" | "VARIABLE" | "UNKNOWN";
export type ReferenceLookContrast = "LOW" | "MEDIUM" | "HIGH" | "VARIABLE" | "UNKNOWN";
export type ReferenceLookLightingBias = "WARM_LIGHT" | "COOL_LIGHT" | "MIXED_LIGHT" | "NEUTRAL_LIGHT" | "UNKNOWN";
export interface ReferenceLookZone {
  zoneId: TargetZoneId;
  levelRange?: { min: number; max: number };
  levelDescriptor?: string;
  primaryReflect?: string | null;
  secondaryReflect?: string | null;
  temperature: ReferenceLookTemperature;
  saturation: ReferenceLookSaturation;
  contrast: ReferenceLookContrast;
  lightingBias: ReferenceLookLightingBias;
  labelConfidence: number;
  evidence: readonly EvidenceProvenance[];
}
/** Identity-free internal colour descriptor: no source name, salon, URL, image, or video fields. */
export interface ReferenceLookProfile {
  lookId: `LOOK-${string}`;
  pattern: ReferenceLookPattern;
  zones: readonly ReferenceLookZone[];
  evidence: readonly EvidenceProvenance[];
}

export interface HairDiagnosisSnapshot {
  zoneId: TargetZoneId;
  currentLevel: number | null;
  greyPercentage: number | null;
  dyeHistory: EmployeeHairHistory;
  previousLightening: boolean | null;
  porosity: HairPorosity | null;
  damage: EmployeeHairCondition | null;
  confidence: number | null;
  missingFields: readonly (keyof EmployeeInputZoneValues | "currentLevel" | "previousLightening")[];
  evidence: readonly EvidenceProvenance[];
}
export type ServiceKind = "DYE" | "TONER" | "CHROMA" | "BALAYAGE" | "ROOT_MELT" | "LOWLIGHT" | "CONSULTATION" | "UNDETERMINED";
export interface ServicePlanStep {
  stepId: string;
  serviceKind: ServiceKind;
  role: "PRIMARY" | "SUPPORT" | "TONING" | "CONSULTATION" | "ASSESSMENT";
  zoneIds: readonly TargetZoneId[];
  description: string;
}
export interface ServicePlanDecision {
  serviceKind: ServiceKind;
  steps: readonly ServicePlanStep[];
  reasons: readonly string[];
  blockers: readonly string[];
  requiredConsultation: boolean;
  evidence: readonly EvidenceProvenance[];
}
export interface FormulaCandidateComponent {
  code: string;
  role: "MAIN" | "SUPPORT" | "DILUTER" | "CORRECTOR" | "OTHER";
  ratio: number;
  grams: number | null;
}
export interface FormulaCandidateSnapshot {
  zoneId: TargetZoneId;
  components: readonly FormulaCandidateComponent[];
  developerVol: 10 | 20 | 30 | 40 | null;
  developerGrams: number | null;
  policyRef: string;
  acceptanceReasons: readonly (CandidateReason | string)[];
  lossReasons: readonly (CandidateReason | string)[];
  evidence: readonly EvidenceProvenance[];
}
export type OutcomeDirection = "UP" | "DOWN" | "STABLE" | "VARIABLE" | "UNKNOWN";
export type GreyCoverageRisk = "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
export interface EstimatedOutcome {
  estimateKind: "DIRECTIONAL_ESTIMATE";
  level: { direction: OutcomeDirection; range: { min: number; max: number } | null };
  reflectDirection: OutcomeDirection;
  temperatureDirection: OutcomeDirection;
  saturationDirection: OutcomeDirection;
  greyCoverageRisk: GreyCoverageRisk;
  confidence: number;
  assumptions: readonly [string, ...string[]];
  blockers: readonly string[];
  estimatorVersion: string;
  evidence: readonly [EvidenceProvenance, ...EvidenceProvenance[]];
}
export interface ActualOutcome {
  observed: { level: number | null; reflect: string | null; temperature: ReferenceLookTemperature; saturation: ReferenceLookSaturation };
  stylistRating: number | null;
  observedDeviation: string | null;
  executedFormulaReference: string | null;
  evidence: readonly [EvidenceProvenance & { sourceKind: "SALON_OUTCOME" }, ...(EvidenceProvenance & { sourceKind: "SALON_OUTCOME" })[]];
  calibrationPromotion: false;
}
export interface InferenceCase {
  caseId: string;
  referenceLookProfile?: ReferenceLookProfile;
  targetProfile: TargetProfile;
  hairDiagnosis: readonly [HairDiagnosisSnapshot, ...HairDiagnosisSnapshot[]];
  servicePlan: ServicePlanDecision;
  formulaCandidates: readonly FormulaCandidateSnapshot[];
  estimatedOutcome: EstimatedOutcome;
  actualOutcome?: ActualOutcome;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}
export type ContractValidation = { valid: true } | { valid: false; errors: readonly string[] };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isConfidence = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
const sourceKinds: readonly string[] = ["ELGON_OFFICIAL", "CATALOG", "INTERNAL_CALIBRATION", "EXPERT_HYPOTHESIS", "EDUCATIONAL_EXAMPLE", "CROSS_BRAND_CONSENSUS", "SALON_OUTCOME", "REFERENCE_LOOK_OBSERVATION"];
const evidenceStatuses: readonly string[] = ["VERIFIED", "PROVISIONAL", "HYPOTHESIS", "EDUCATIONAL_ONLY", "CONFLICTED", "BLOCKED_FOR_EXECUTION"];
const isEvidence = (value: unknown): value is EvidenceProvenance => isRecord(value) &&
  typeof value.sourceKind === "string" && sourceKinds.includes(value.sourceKind) &&
  typeof value.status === "string" && evidenceStatuses.includes(value.status) &&
  typeof value.version === "string" && value.version.length > 0 &&
  (value.confidence === null || isConfidence(value.confidence));

const referenceLookKeys = new Set(["lookId", "pattern", "zones", "evidence"]);
const zoneKeys = new Set(["zoneId", "levelRange", "levelDescriptor", "primaryReflect", "secondaryReflect", "temperature", "saturation", "contrast", "lightingBias", "labelConfidence", "evidence"]);
export function validateReferenceLookProfile(input: unknown): ContractValidation {
  if (!isRecord(input)) return { valid: false, errors: ["REFERENCE_LOOK_NOT_OBJECT"] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => !referenceLookKeys.has(key))) errors.push("REFERENCE_LOOK_FORBIDDEN_OR_UNKNOWN_FIELD");
  if (typeof input.lookId !== "string" || !/^LOOK-[A-Z0-9-]+$/.test(input.lookId)) errors.push("INVALID_LOOK_ID");
  if (typeof input.pattern !== "string" || !["SOLID", "DIMENSIONAL", "HIGHLIGHTS", "LOWLIGHTS", "BALAYAGE", "COLOR_MELT", "MULTI_TONAL", "OTHER"].includes(input.pattern)) errors.push("INVALID_LOOK_PATTERN");
  if (!Array.isArray(input.zones) || input.zones.length === 0) errors.push("REFERENCE_LOOK_ZONES_REQUIRED");
  else for (const zone of input.zones) {
    if (!isRecord(zone) || Object.keys(zone).some((key) => !zoneKeys.has(key))) { errors.push("REFERENCE_LOOK_ZONE_FORBIDDEN_OR_UNKNOWN_FIELD"); continue; }
    if (typeof zone.zoneId !== "string" || !["global", "roots", "mid-lengths", "ends", "face-frame"].includes(zone.zoneId)) errors.push("INVALID_REFERENCE_ZONE");
    const range = zone.levelRange;
    const hasRange = isRecord(range) && typeof range.min === "number" && typeof range.max === "number" && Number.isFinite(range.min) && Number.isFinite(range.max) && range.min <= range.max;
    const hasDescriptor = typeof zone.levelDescriptor === "string" && zone.levelDescriptor.trim().length > 0;
    if (!hasRange && !hasDescriptor) errors.push("REFERENCE_ZONE_LEVEL_REQUIRED");
    if (!["WARM", "NEUTRAL", "COOL", "MIXED", "UNKNOWN"].includes(String(zone.temperature))) errors.push("INVALID_REFERENCE_TEMPERATURE");
    if (!["LOW", "MEDIUM", "HIGH", "VARIABLE", "UNKNOWN"].includes(String(zone.saturation))) errors.push("INVALID_REFERENCE_SATURATION");
    if (!["LOW", "MEDIUM", "HIGH", "VARIABLE", "UNKNOWN"].includes(String(zone.contrast))) errors.push("INVALID_REFERENCE_CONTRAST");
    if (!["WARM_LIGHT", "COOL_LIGHT", "MIXED_LIGHT", "NEUTRAL_LIGHT", "UNKNOWN"].includes(String(zone.lightingBias))) errors.push("INVALID_REFERENCE_LIGHTING_BIAS");
    if (!isConfidence(zone.labelConfidence)) errors.push("INVALID_LABEL_CONFIDENCE");
    if (!Array.isArray(zone.evidence) || zone.evidence.length === 0 || !zone.evidence.every(isEvidence)) errors.push("REFERENCE_ZONE_EVIDENCE_REQUIRED");
  }
  if (!Array.isArray(input.evidence) || input.evidence.length === 0 || !input.evidence.every(isEvidence)) errors.push("REFERENCE_LOOK_EVIDENCE_REQUIRED");
  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

export function validateEstimatedOutcome(input: unknown): ContractValidation {
  if (!isRecord(input)) return { valid: false, errors: ["ESTIMATED_OUTCOME_NOT_OBJECT"] };
  const errors: string[] = [];
  if (input.estimateKind !== "DIRECTIONAL_ESTIMATE") errors.push("ESTIMATE_MUST_BE_DIRECTIONAL");
  const level = input.level;
  if (!isRecord(level) || !["UP", "DOWN", "STABLE", "VARIABLE", "UNKNOWN"].includes(String(level.direction))) errors.push("ESTIMATE_LEVEL_DIRECTION_REQUIRED");
  if (isRecord(level) && level.range !== null && (!isRecord(level.range) || typeof level.range.min !== "number" || typeof level.range.max !== "number" || !Number.isFinite(level.range.min) || !Number.isFinite(level.range.max) || level.range.min > level.range.max)) errors.push("INVALID_ESTIMATE_LEVEL_RANGE");
  if (!["UP", "DOWN", "STABLE", "VARIABLE", "UNKNOWN"].includes(String(input.reflectDirection)) || !["UP", "DOWN", "STABLE", "VARIABLE", "UNKNOWN"].includes(String(input.temperatureDirection)) || !["UP", "DOWN", "STABLE", "VARIABLE", "UNKNOWN"].includes(String(input.saturationDirection))) errors.push("ESTIMATE_DIRECTIONS_REQUIRED");
  if (typeof input.estimatorVersion !== "string" || input.estimatorVersion.length === 0) errors.push("ESTIMATOR_VERSION_REQUIRED");
  if (!isConfidence(input.confidence)) errors.push("ESTIMATE_CONFIDENCE_REQUIRED");
  if (!Array.isArray(input.assumptions) || input.assumptions.length === 0 || !input.assumptions.every((item) => typeof item === "string" && item.trim().length > 0)) errors.push("ESTIMATE_ASSUMPTIONS_REQUIRED");
  if (!Array.isArray(input.evidence) || input.evidence.length === 0 || !input.evidence.every(isEvidence)) errors.push("ESTIMATE_EVIDENCE_REQUIRED");
  if ("deltaE" in input || "measuredDeltaE" in input || "guaranteedResult" in input) errors.push("MEASURED_OR_GUARANTEED_OUTCOME_FORBIDDEN");
  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}
export function validateInferenceCase(input: unknown): ContractValidation {
  if (!isRecord(input)) return { valid: false, errors: ["INFERENCE_CASE_NOT_OBJECT"] };
  const errors: string[] = [];
  if (input.approvedForFormulaExecution !== false) errors.push("FORMULA_EXECUTION_MUST_REMAIN_CLOSED");
  if (input.developerGramsConfirmed !== null) errors.push("DEVELOPER_GRAMS_MUST_REMAIN_UNCONFIRMED");
  if (!validateEstimatedOutcome(input.estimatedOutcome).valid) errors.push("INVALID_ESTIMATED_OUTCOME");
  if (!isRecord(input.targetProfile) || input.targetProfile.source !== "EMPLOYEE_CONFIRMED") errors.push("CONFIRMED_TARGET_PROFILE_REQUIRED");
  if (!Array.isArray(input.hairDiagnosis) || input.hairDiagnosis.length === 0) errors.push("HAIR_DIAGNOSIS_REQUIRED");
  if (!isRecord(input.servicePlan)) errors.push("SERVICE_PLAN_REQUIRED");
  if (!Array.isArray(input.formulaCandidates)) errors.push("FORMULA_CANDIDATES_REQUIRED");
  if (input.referenceLookProfile !== undefined && !validateReferenceLookProfile(input.referenceLookProfile).valid) errors.push("INVALID_REFERENCE_LOOK_PROFILE");
  if (input.actualOutcome !== undefined && !validateActualOutcome(input.actualOutcome).valid) errors.push("INVALID_ACTUAL_OUTCOME");
  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}
export function createInferenceCase(input: Omit<InferenceCase, "approvedForFormulaExecution" | "developerGramsConfirmed">): InferenceCase {
  return { ...input, approvedForFormulaExecution: false, developerGramsConfirmed: null };
}
export function validateActualOutcome(input: unknown): ContractValidation {
  if (!isRecord(input) || input.calibrationPromotion !== false || !Array.isArray(input.evidence) ||
      input.evidence.length === 0 || !input.evidence.every((item) => isEvidence(item) && item.sourceKind === "SALON_OUTCOME")) {
    return { valid: false, errors: ["ACTUAL_OUTCOME_REQUIRES_SALON_EVIDENCE_AND_NO_AUTO_PROMOTION"] };
  }
  return { valid: true };
}
