import {
  createJointBlendDeveloperRankingRequest,
  rankJointBlendDeveloperCandidates,
  validateJointBlendDeveloperRankingRequest,
  type JointBlendDeveloperCandidate,
  type JointBlendDeveloperRankingRequest,
  type JointBlendDeveloperRankingResult,
} from "./joint-blend-developer-ranking.js";
import type { DeveloperVolume } from "./developer-volume-ranking.js";
import type { BlendCandidateBuilderResult } from "./blend-candidate-builder.js";

export const EXPERT_SHADOW_RECOMMENDATION_STATUSES = [
  "READY_FOR_EMPLOYEE_REVIEW",
  "NEEDS_SERVICE_REVIEW",
  "NEEDS_EMPLOYEE_INPUT",
  "NEEDS_SAFETY_REVIEW",
  "NO_CANDIDATES",
  "GATED",
] as const;
export const EXPERT_SHADOW_RECOMMENDATION_ERROR_CODES = [
  "INPUT_NOT_OBJECT",
  "UNKNOWN_FIELD",
  "REQUIRED_FIELD_ABSENT",
  "INVALID_TYPE",
  "SCHEMA_VERSION_UNSUPPORTED",
  "INVALID_IDENTIFIER",
  "INVALID_TIMESTAMP",
  "INVALID_JOINT_REQUEST",
  "INVALID_BUILDER_GATE_REQUEST",
] as const;
export type ExpertShadowRecommendationStatus =
  (typeof EXPERT_SHADOW_RECOMMENDATION_STATUSES)[number];
export type ExpertShadowRecommendationErrorCode =
  (typeof EXPERT_SHADOW_RECOMMENDATION_ERROR_CODES)[number];
export interface ExpertShadowRecommendationRequest {
  schemaVersion: 1;
  recommendationId: string;
  createdAt: string;
  jointRequest: JointBlendDeveloperRankingRequest;
}
export interface ExpertShadowRecommendationBuilderGateRequest {
  schemaVersion: 1;
  recommendationId: string;
  createdAt: string;
  builderResult: Omit<BlendCandidateBuilderResult, "candidates"> & { status: "GATED"; candidates: [] };
  contextBlockers: string[];
  contextWarnings: string[];
}
export interface ExpertShadowRecommendationError {
  code: ExpertShadowRecommendationErrorCode;
  path: string;
}
export interface ExpertShadowRecommendationValidation {
  valid: boolean;
  errors: ExpertShadowRecommendationError[];
}
type ExpertShadowPacketComponentRole = NonNullable<JointBlendDeveloperRankingRequest["blends"][number]["componentRoles"]>[number];
type ExpertShadowPacketCandidate = JointBlendDeveloperCandidate & {
  componentRoles?: ExpertShadowPacketComponentRole[];
};
export interface ExpertShadowRecommendationPacket {
  status: ExpertShadowRecommendationStatus;
  recommendationId: string;
  createdAt: string;
  jointRankingId: string | null;
  contextBlockers: string[];
  contextWarnings: string[];
  aggregatedWarnings: string[];
  topCandidate: ExpertShadowPacketCandidate | null;
  alternatives: ExpertShadowPacketCandidate[];
  candidateCount: number;
  blendCount: number;
  evaluatedPairCount: number;
  availableVolumes: DeveloperVolume[];
  scoreWeights: JointBlendDeveloperRankingResult["scoreWeights"] | null;
  jointRankingSnapshot: { rankingId: string; targetDepthRange: { min: number; max: number } | null; scoreWeights: JointBlendDeveloperRankingResult["scoreWeights"];
    blendCount: number; evaluatedPairCount: number; availableVolumes: DeveloperVolume[];
    candidates: ExpertShadowPacketCandidate[] } | null;
  builderStatus: BlendCandidateBuilderResult["status"] | null;
  shadowOnly: true;
  employeeConfirmationChecklist: string[];
  unresolvedItems: string[];
  employeeConfirmationRequired: true;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}
const ROOT_FIELDS = ["schemaVersion", "recommendationId", "createdAt", "jointRequest"] as const;
const REQUIRED_FIELDS = ROOT_FIELDS;
const IDENTIFIER = /^[A-Za-z0-9_-]+$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const DEFAULT_MAX_CANDIDATES = 5;
const DEFAULT_AVAILABLE_VOLUMES: DeveloperVolume[] = [10, 20, 30, 40];
const CHECKLIST = [
  "CONFIRM_TARGET_READING",
  "CONFIRM_CURRENT_HAIR_DIAGNOSIS",
  "CONFIRM_GREY_STRATEGY",
  "CONFIRM_BLEND_AND_DEVELOPER",
  "CONFIRM_SERVICE_ROUTE",
] as const;
const UNRESOLVED = [
  "SERVICE_ROUTE_NOT_DECIDED",
  "FORMULA_GRAMS_NOT_CALCULATED",
  "PROCESSING_TIME_NOT_CALCULATED",
  "FORMULA_EXECUTION_CLOSED",
] as const;
type ObjectValue = Record<string, unknown>;
function isObject(value: unknown): value is ObjectValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function has(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function clone<T>(value: T): T {
  return structuredClone(value);
}
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}
function sortErrors(errors: ExpertShadowRecommendationError[]): void {
  errors.sort((left, right) =>
    (EXPERT_SHADOW_RECOMMENDATION_ERROR_CODES.indexOf(left.code) -
      EXPERT_SHADOW_RECOMMENDATION_ERROR_CODES.indexOf(right.code)) ||
    (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
}
function firstError(errors: ExpertShadowRecommendationError[]): never {
  const first = errors[0];
  throw new Error(first ? first.code + " at " + first.path :
    "INVALID_EXPERT_SHADOW_RECOMMENDATION_REQUEST at root");
}
function outerKeys(
  value: ObjectValue,
  errors: ExpertShadowRecommendationError[],
): void {
  for (const key of Object.keys(value)) {
    if (!ROOT_FIELDS.some(field => field === key)) {
      errors.push({ code: "UNKNOWN_FIELD", path: key });
    }
  }
  for (const key of REQUIRED_FIELDS) {
    if (!has(value, key)) errors.push({ code: "REQUIRED_FIELD_ABSENT", path: key });
  }
}
export function validateExpertShadowRecommendationRequest(
  input: unknown,
): ExpertShadowRecommendationValidation {
  const errors: ExpertShadowRecommendationError[] = [];
  if (!isObject(input)) {
    return { valid: false, errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }] };
  }
  outerKeys(input, errors);
  if (has(input, "schemaVersion")) {
    if (typeof input.schemaVersion !== "number" || !Number.isFinite(input.schemaVersion)) {
      errors.push({ code: "INVALID_TYPE", path: "schemaVersion" });
    } else if (input.schemaVersion !== 1) {
      errors.push({ code: "SCHEMA_VERSION_UNSUPPORTED", path: "schemaVersion" });
    }
  }
  if (has(input, "recommendationId")) {
    if (typeof input.recommendationId !== "string") {
      errors.push({ code: "INVALID_TYPE", path: "recommendationId" });
    } else if (!IDENTIFIER.test(input.recommendationId)) {
      errors.push({ code: "INVALID_IDENTIFIER", path: "recommendationId" });
    }
  }
  if (has(input, "createdAt")) {
    if (typeof input.createdAt !== "string") {
      errors.push({ code: "INVALID_TYPE", path: "createdAt" });
    } else if (!TIMESTAMP.test(input.createdAt) || !Number.isFinite(Date.parse(input.createdAt))) {
      errors.push({ code: "INVALID_TIMESTAMP", path: "createdAt" });
    }
  }
  if (has(input, "jointRequest")) {
    const validation = validateJointBlendDeveloperRankingRequest(input.jointRequest);
    for (const error of validation.errors) {
      errors.push({
        code: "INVALID_JOINT_REQUEST",
        path: error.path === "root" ? "jointRequest" : "jointRequest." + error.path,
      });
    }
  }
  sortErrors(errors);
  return { valid: errors.length === 0, errors };
}
function normalizeJointRequest(
  input: JointBlendDeveloperRankingRequest,
): Readonly<JointBlendDeveloperRankingRequest> {
  const copied = clone(input);
  if (!has(copied, "maxCandidates")) {
    copied.maxCandidates = DEFAULT_MAX_CANDIDATES;
  }
  if (!has(copied, "availableVolumes")) {
    copied.availableVolumes = [...DEFAULT_AVAILABLE_VOLUMES];
  }
  return createJointBlendDeveloperRankingRequest(copied);
}
function isExpertShadowRecommendationRequest(
  input: unknown,
): input is ExpertShadowRecommendationRequest {
  return validateExpertShadowRecommendationRequest(input).valid;
}
export function createExpertShadowRecommendationRequest(
  input: unknown,
): Readonly<ExpertShadowRecommendationRequest> {
  const validation = validateExpertShadowRecommendationRequest(input);
  if (!validation.valid) firstError(validation.errors);
  if (!isExpertShadowRecommendationRequest(input)) firstError(validation.errors);
  const value = clone(input);
  value.jointRequest = normalizeJointRequest(value.jointRequest);
  return deepFreeze(value);
}
function packetStatus(result: JointBlendDeveloperRankingResult): ExpertShadowRecommendationStatus {
  if (result.status === "NEEDS_SAFETY_REVIEW") return "NEEDS_SAFETY_REVIEW";
  if (result.status === "NEEDS_EMPLOYEE_INPUT") return "NEEDS_EMPLOYEE_INPUT";
  if (result.status === "NO_CANDIDATES") return "NO_CANDIDATES";
  if (result.candidates[0]?.developerWarnings.includes("SERVICE_REVIEW_RECOMMENDED")) {
    return "NEEDS_SERVICE_REVIEW";
  }
  return "READY_FOR_EMPLOYEE_REVIEW";
}
const GATE_WARNINGS = ["TARGET_DEPTH_RANGE_ABSENT", "TARGET_DEPTH_RANGE_INVALID"] as const;
const GATE_TIMESTAMP = TIMESTAMP;
function validateBuilderGateRequest(input: unknown): input is ExpertShadowRecommendationBuilderGateRequest {
  if (!isObject(input) || input.schemaVersion !== 1 ||
      typeof input.recommendationId !== "string" || !IDENTIFIER.test(input.recommendationId) ||
      typeof input.createdAt !== "string" || !GATE_TIMESTAMP.test(input.createdAt) ||
      !Number.isFinite(Date.parse(input.createdAt)) ||
      !Array.isArray(input.contextBlockers) ||
      !input.contextBlockers.every(item => typeof item === "string" && item.trim().length > 0) ||
      !Array.isArray(input.contextWarnings) ||
      !input.contextWarnings.every(item => typeof item === "string" && item.trim().length > 0) ||
      !isObject(input.builderResult)) return false;
  const result = input.builderResult;
  return result.status === "GATED" && Array.isArray(result.candidates) &&
    result.candidates.length === 0 && Array.isArray(result.warnings) &&
    result.warnings.length > 0 &&
    result.warnings.filter(code => GATE_WARNINGS.some(allowed => allowed === code)).length === 1 &&
    result.warnings.every(code => typeof code === "string" && code.trim().length > 0) &&
    result.shadowOnly === true && result.approvedForFormulaExecution === false &&
    result.developerGramsConfirmed === null;
}
export interface ExpertShadowRecommendationDependencies {
  rankJointBlendDeveloperCandidates: typeof rankJointBlendDeveloperCandidates;
}
const DEFAULT_ASSEMBLY_DEPENDENCIES: ExpertShadowRecommendationDependencies = {
  rankJointBlendDeveloperCandidates,
};
function unique(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.filter(value => {
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}
export function assembleExpertShadowRecommendation(
  input: Readonly<ExpertShadowRecommendationRequest> | Readonly<ExpertShadowRecommendationBuilderGateRequest>,
  dependencies: ExpertShadowRecommendationDependencies = DEFAULT_ASSEMBLY_DEPENDENCIES,
): Readonly<ExpertShadowRecommendationPacket> {
  if ("builderResult" in input) {
    if (!validateBuilderGateRequest(input)) {
      throw new Error("INVALID_BUILDER_GATE_REQUEST at root");
    }
    const result = input.builderResult;
    return deepFreeze({
      status: "GATED",
      recommendationId: input.recommendationId,
      createdAt: input.createdAt,
      jointRankingId: null,
      contextBlockers: [...input.contextBlockers],
      contextWarnings: [...input.contextWarnings],
      aggregatedWarnings: unique([...input.contextWarnings, ...result.warnings]),
      topCandidate: null,
      alternatives: [],
      candidateCount: 0,
      blendCount: 0,
      evaluatedPairCount: 0,
      availableVolumes: [],
      scoreWeights: null,
      jointRankingSnapshot: null,
      builderStatus: "GATED",
      shadowOnly: true,
      employeeConfirmationChecklist: [],
      unresolvedItems: [...UNRESOLVED, "TARGET_DEPTH_RANGE_REQUIRED"],
      employeeConfirmationRequired: true,
      approvedForFormulaExecution: false,
      developerGramsConfirmed: null,
    });
  }
  const validation = validateExpertShadowRecommendationRequest(input);
  if (!validation.valid) firstError(validation.errors);
  const jointRequest = normalizeJointRequest(input.jointRequest);
  const ranking = dependencies.rankJointBlendDeveloperCandidates(jointRequest);
  const status = packetStatus(ranking);
  const ranked = ranking.status === "JOINT_CANDIDATES_RANKED";
  const rankingCandidates: ExpertShadowPacketCandidate[] = ranked ? ranking.candidates.map(candidate => {
    const source = jointRequest.blends.find(blend => blend.candidateId === candidate.candidateId);
    return source?.componentRoles === undefined ? candidate : {
      ...candidate, componentRoles: clone(source.componentRoles),
    };
  }) : [];
  const packetCandidates = rankingCandidates.filter((candidate, index, all) =>
    all.findIndex(item => item.candidateId === candidate.candidateId) === index);
  const topCandidate = packetCandidates[0] ?? null;
  const alternatives = packetCandidates.slice(1, 3);
  const aggregatedWarnings = unique([
    ...ranking.contextWarnings,
    ...(topCandidate?.developerWarnings ?? []),
  ]);
  const checklist = status === "READY_FOR_EMPLOYEE_REVIEW" ||
    status === "NEEDS_SERVICE_REVIEW" ? [...CHECKLIST] :
    status === "NEEDS_EMPLOYEE_INPUT" ? CHECKLIST.slice(0, 3) : [];
  return deepFreeze({
    status,
    recommendationId: input.recommendationId,
    createdAt: input.createdAt,
    jointRankingId: jointRequest.rankingId,
    contextBlockers: [...ranking.contextBlockers],
    contextWarnings: [...ranking.contextWarnings],
    aggregatedWarnings,
    topCandidate,
    alternatives,
    candidateCount: ranking.candidates.length,
    blendCount: ranking.blendCount,
    evaluatedPairCount: ranking.evaluatedPairCount,
    availableVolumes: [...(jointRequest.availableVolumes ?? DEFAULT_AVAILABLE_VOLUMES)],
    scoreWeights: clone(ranking.scoreWeights),
    jointRankingSnapshot: { rankingId: jointRequest.rankingId,
      targetDepthRange: jointRequest.context.targetSummary.targetDepthRange === null ||
        jointRequest.context.targetSummary.targetDepthRange === undefined ? null :
        { ...jointRequest.context.targetSummary.targetDepthRange },
      scoreWeights: clone(ranking.scoreWeights), blendCount: ranking.blendCount,
      evaluatedPairCount: ranking.evaluatedPairCount,
      availableVolumes: [...(jointRequest.availableVolumes ?? DEFAULT_AVAILABLE_VOLUMES)],
      candidates: clone(rankingCandidates) },
    builderStatus: null,
    shadowOnly: true,
    employeeConfirmationChecklist: checklist,
    unresolvedItems: [...UNRESOLVED],
    employeeConfirmationRequired: true,
    approvedForFormulaExecution: false,
    developerGramsConfirmed: null,
  });
}
