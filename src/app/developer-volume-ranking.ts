import { BLEND_COMPONENT_MAX, BLEND_COMPONENT_MIN, BLEND_PERCENTAGE_TOTAL, isValidBlendPercentage } from "./blend-contract-limits.js";
import {
  assessExpertDecisionContext,
  summarizeExpertDecisionContext,
  validateExpertDecisionContext,
  type ExpertDecisionContext,
} from "./expert-decision-context.js";
import { summarizeCurrentHairDiagnosis } from "./current-hair-diagnosis.js";

export const DEVELOPER_VOLUME_RANKING_STATUSES = [
  "VOLUMES_RANKED",
  "NEEDS_EMPLOYEE_INPUT",
  "NEEDS_SAFETY_REVIEW",
  "NO_CANDIDATES",
] as const;

export const DEVELOPER_VOLUME_RANKING_ERROR_CODES = [
  "INPUT_NOT_OBJECT",
  "UNKNOWN_FIELD",
  "REQUIRED_FIELD_ABSENT",
  "INVALID_TYPE",
  "SCHEMA_VERSION_UNSUPPORTED",
  "INVALID_IDENTIFIER",
  "INVALID_TIMESTAMP",
  "INVALID_ENUM_VALUE",
  "NUMBER_OUT_OF_RANGE",
  "DUPLICATE_VALUE",
  "INVALID_SHADE_CODE",
  "INVALID_CONTEXT",
] as const;

export const DEVELOPER_VOLUME_RANKING_REASONS = [
  "DEPOSIT_SUPPORT",
  "MILD_LIFT_SUPPORT",
  "MODERATE_LIFT_SUPPORT",
  "STRONG_LIFT_SUPPORT",
  "GREY_COVERAGE_SUPPORT",
  "GENTLE_CHOICE",
  "STANDARD_VOLUME",
  "LIMITED_SUITABILITY",
] as const;

export const DEVELOPER_VOLUME_RANKING_WARNINGS = [
  "HIGH_VOLUME_ON_FRAGILE_HAIR",
  "GREY_COVERAGE_VOLUME_CAUTION",
  "GREY_COMPONENT_ABSENT",
  "EXCESS_LIFT_VOLUME_CAUTION",
  "INSUFFICIENT_LIFT_CAUTION",
  "SERVICE_REVIEW_RECOMMENDED",
] as const;

export type DeveloperVolume = 10 | 20 | 30 | 40;
export type DeveloperVolumeRankingStatus =
  (typeof DEVELOPER_VOLUME_RANKING_STATUSES)[number];
export type DeveloperVolumeRankingErrorCode =
  (typeof DEVELOPER_VOLUME_RANKING_ERROR_CODES)[number];
export type DeveloperVolumeRankingReason =
  (typeof DEVELOPER_VOLUME_RANKING_REASONS)[number];
export type DeveloperVolumeRankingWarning =
  (typeof DEVELOPER_VOLUME_RANKING_WARNINGS)[number];

export interface DeveloperVolumeBlendComponent {
  shadeCode: string;
  percentage: number;
}

export interface DeveloperVolumeBlend {
  components: DeveloperVolumeBlendComponent[];
  predictedLevel: number;
  naturalShare: number;
}

export interface DeveloperVolumeRankingRequest {
  schemaVersion: 1;
  rankingId: string;
  createdAt: string;
  context: ExpertDecisionContext;
  blend: DeveloperVolumeBlend;
  availableVolumes?: DeveloperVolume[];
}

export interface DeveloperVolumeRankingError {
  code: DeveloperVolumeRankingErrorCode;
  path: string;
}

export interface DeveloperVolumeRankingValidation {
  valid: boolean;
  errors: DeveloperVolumeRankingError[];
}

export interface DeveloperVolumeCandidate {
  volume: DeveloperVolume;
  score: number;
  reasons: DeveloperVolumeRankingReason[];
  warnings: DeveloperVolumeRankingWarning[];
}

export interface DeveloperVolumeRankingResult {
  status: DeveloperVolumeRankingStatus;
  contextBlockers: string[];
  contextWarnings: string[];
  candidates: DeveloperVolumeCandidate[];
  liftDelta: number | null;
  fragileHair: boolean;
  availableVolumes: DeveloperVolume[];
}

const ROOT_FIELDS = [
  "schemaVersion",
  "rankingId",
  "createdAt",
  "context",
  "blend",
  "availableVolumes",
] as const;
const BLEND_FIELDS = ["components", "predictedLevel", "naturalShare"] as const;
const COMPONENT_FIELDS = ["shadeCode", "percentage"] as const;
const VOLUMES = [10, 20, 30, 40] as const;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9_-]+$/;
const SHADE_PATTERN = /^[A-Za-z0-9/-]+$/;
const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function has(value: RecordValue, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function addError(
  errors: DeveloperVolumeRankingError[],
  code: DeveloperVolumeRankingErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function checkKeys(
  value: RecordValue,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: DeveloperVolumeRankingError[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      addError(errors, "UNKNOWN_FIELD", path ? path + "." + key : key);
    }
  }
  for (const key of required) {
    if (!has(value, key)) {
      addError(errors, "REQUIRED_FIELD_ABSENT", path ? path + "." + key : key);
    }
  }
}

function sortErrors(errors: DeveloperVolumeRankingError[]): void {
  const rank = new Map(
    DEVELOPER_VOLUME_RANKING_ERROR_CODES.map((code, index) => [code, index]),
  );
  errors.sort((left, right) => {
    const difference = (rank.get(left.code) ?? 0) - (rank.get(right.code) ?? 0);
    return difference || left.path.localeCompare(right.path);
  });
}

function validateBlend(
  value: unknown,
  errors: DeveloperVolumeRankingError[],
): void {
  if (!isRecord(value)) return;
  checkKeys(value, BLEND_FIELDS, BLEND_FIELDS, "blend", errors);

  if (has(value, "components")) {
    if (!Array.isArray(value.components)) {
      addError(errors, "INVALID_TYPE", "blend.components");
    } else {
      if (value.components.length < BLEND_COMPONENT_MIN || value.components.length > BLEND_COMPONENT_MAX) {
        addError(errors, "NUMBER_OUT_OF_RANGE", "blend.components");
      }
      const seen = new Set<string>();
      let percentageTotal = 0;
      let percentagesValid = true;
      value.components.forEach((component, index) => {
        const path = "blend.components." + index;
        if (!isRecord(component)) {
          addError(errors, "INVALID_TYPE", path);
          percentagesValid = false;
          return;
        }
        checkKeys(component, COMPONENT_FIELDS, COMPONENT_FIELDS, path, errors);
        if (has(component, "shadeCode")) {
          if (typeof component.shadeCode !== "string") {
            addError(errors, "INVALID_TYPE", path + ".shadeCode");
          } else if (!SHADE_PATTERN.test(component.shadeCode)) {
            addError(errors, "INVALID_SHADE_CODE", path + ".shadeCode");
          } else if (seen.has(component.shadeCode)) {
            addError(errors, "DUPLICATE_VALUE", path + ".shadeCode");
          } else {
            seen.add(component.shadeCode);
          }
        }
        if (has(component, "percentage")) {
          const percentage = component.percentage;
          if (typeof percentage !== "number" || !Number.isFinite(percentage) ||
            !isValidBlendPercentage(percentage)) {
            addError(errors, "INVALID_TYPE", path + ".percentage");
            percentagesValid = false;
          } else if (percentage < 10 || percentage > BLEND_PERCENTAGE_TOTAL) {
            addError(errors, "NUMBER_OUT_OF_RANGE", path + ".percentage");
            percentagesValid = false;
          } else {
            percentageTotal += percentage;
          }
        } else {
          percentagesValid = false;
        }
      });
      if (percentagesValid && percentageTotal !== 100) {
        addError(errors, "NUMBER_OUT_OF_RANGE", "blend.components");
      }
    }
  }

  if (has(value, "predictedLevel")) {
    const level = value.predictedLevel;
    if (typeof level !== "number" || !Number.isFinite(level)) {
      addError(errors, "INVALID_TYPE", "blend.predictedLevel");
    } else if (level < 1 || level > 10) {
      addError(errors, "NUMBER_OUT_OF_RANGE", "blend.predictedLevel");
    }
  }
  if (has(value, "naturalShare")) {
    const share = value.naturalShare;
    if (typeof share !== "number" || !Number.isFinite(share)) {
      addError(errors, "INVALID_TYPE", "blend.naturalShare");
    } else if (share < 0 || share > 1) {
      addError(errors, "NUMBER_OUT_OF_RANGE", "blend.naturalShare");
    }
  }
}

export function validateDeveloperVolumeRankingRequest(
  input: unknown,
): DeveloperVolumeRankingValidation {
  const errors: DeveloperVolumeRankingError[] = [];
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }
  checkKeys(
    input,
    ROOT_FIELDS,
    ["schemaVersion", "rankingId", "createdAt", "context", "blend"],
    "",
    errors,
  );

  if (has(input, "schemaVersion")) {
    const version = input.schemaVersion;
    if (typeof version !== "number" || !Number.isFinite(version)) {
      addError(errors, "INVALID_TYPE", "schemaVersion");
    } else if (version !== 1) {
      addError(errors, "SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
    }
  }
  if (has(input, "rankingId")) {
    const id = input.rankingId;
    if (typeof id !== "string") {
      addError(errors, "INVALID_TYPE", "rankingId");
    } else if (!IDENTIFIER_PATTERN.test(id)) {
      addError(errors, "INVALID_IDENTIFIER", "rankingId");
    }
  }
  if (has(input, "createdAt")) {
    const timestamp = input.createdAt;
    if (typeof timestamp !== "string") {
      addError(errors, "INVALID_TYPE", "createdAt");
    } else if (!TIMESTAMP_PATTERN.test(timestamp) ||
      !Number.isFinite(Date.parse(timestamp))) {
      addError(errors, "INVALID_TIMESTAMP", "createdAt");
    }
  }
  if (has(input, "context")) {
    const validation = validateExpertDecisionContext(input.context);
    for (const error of validation.errors) {
      addError(
        errors,
        "INVALID_CONTEXT",
        error.path === "root" ? "context" : "context." + error.path,
      );
    }
  }
  if (has(input, "blend")) {
    if (!isRecord(input.blend)) {
      addError(errors, "INVALID_TYPE", "blend");
    } else {
      validateBlend(input.blend, errors);
    }
  }
  if (has(input, "availableVolumes")) {
    if (!Array.isArray(input.availableVolumes)) {
      addError(errors, "INVALID_TYPE", "availableVolumes");
    } else {
      const seen = new Set<number>();
      input.availableVolumes.forEach((volume, index) => {
        const path = "availableVolumes." + index;
        if (typeof volume !== "number" || !Number.isFinite(volume) ||
          !Number.isInteger(volume)) {
          addError(errors, "INVALID_TYPE", path);
        } else if (!VOLUMES.some((supported) => supported === volume)) {
          addError(errors, "INVALID_ENUM_VALUE", path);
        } else if (seen.has(volume)) {
          addError(errors, "DUPLICATE_VALUE", path);
        } else {
          seen.add(volume);
        }
      });
    }
  }
  sortErrors(errors);
  return { valid: errors.length === 0, errors };
}

function cloneValue<T>(value: T): T {
  return structuredClone(value);
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

function throwFirst(errors: DeveloperVolumeRankingError[]): never {
  const first = errors[0];
  throw new Error(
    first ? first.code + " at " + first.path :
      "INVALID_DEVELOPER_VOLUME_RANKING_REQUEST at root",
  );
}

function assertValidRequest(
  input: unknown,
): asserts input is DeveloperVolumeRankingRequest {
  const validation = validateDeveloperVolumeRankingRequest(input);
  if (!validation.valid) throwFirst(validation.errors);
}

export function createDeveloperVolumeRankingRequest(
  input: unknown,
): Readonly<DeveloperVolumeRankingRequest> {
  assertValidRequest(input);
  return deepFreeze(cloneValue(input));
}

function baseScore(delta: number, volume: DeveloperVolume): number {
  if (delta <= 0) {
    return ({ 10: 90, 20: 80, 30: 35, 40: 15 })[volume];
  }
  if (delta <= 1) {
    return ({ 10: 55, 20: 90, 30: 60, 40: 30 })[volume];
  }
  if (delta <= 2) {
    return ({ 10: 25, 20: 85, 30: 80, 40: 45 })[volume];
  }
  if (delta <= 3) {
    return ({ 10: 10, 20: 55, 30: 90, 40: 65 })[volume];
  }
  return ({ 10: 5, 20: 30, 30: 65, 40: 80 })[volume];
}

function reasonsFor(
  volume: DeveloperVolume,
  delta: number,
  greyNeeded: boolean,
  fragileHair: boolean,
): DeveloperVolumeRankingReason[] {
  const reasons: DeveloperVolumeRankingReason[] = [];
  if (volume === 10 && delta <= 0) reasons.push("DEPOSIT_SUPPORT");
  if ((volume === 10 || volume === 20) && delta > 0 && delta <= 1) {
    reasons.push("MILD_LIFT_SUPPORT");
  }
  if ((volume === 20 || volume === 30) && delta > 1 && delta <= 2) {
    reasons.push("MODERATE_LIFT_SUPPORT");
  }
  if ((volume === 30 || volume === 40) && delta > 2) {
    reasons.push("STRONG_LIFT_SUPPORT");
  }
  if (volume === 20 && greyNeeded) reasons.push("GREY_COVERAGE_SUPPORT");
  if (volume === 10 && fragileHair) reasons.push("GENTLE_CHOICE");
  if (volume === 20) reasons.push("STANDARD_VOLUME");
  if (reasons.length === 0) reasons.push("LIMITED_SUITABILITY");
  return DEVELOPER_VOLUME_RANKING_REASONS.filter((reason) =>
    reasons.includes(reason),
  );
}

function warningsFor(
  volume: DeveloperVolume,
  delta: number,
  greyStrategy: string,
  greyBand: string,
  naturalShare: number,
  fragileHair: boolean,
): DeveloperVolumeRankingWarning[] {
  const warnings: DeveloperVolumeRankingWarning[] = [];
  const fullGrey = greyStrategy === "FULL_COVERAGE" &&
    (greyBand === "MEDIUM" || greyBand === "HIGH");
  if ((volume === 30 || volume === 40) && fragileHair) {
    warnings.push("HIGH_VOLUME_ON_FRAGILE_HAIR");
  }
  if (volume === 10 && fullGrey) {
    warnings.push("GREY_COVERAGE_VOLUME_CAUTION");
  }
  if (fullGrey && naturalShare === 0) {
    warnings.push("GREY_COMPONENT_ABSENT");
  }
  if (((volume === 30 || volume === 40) && delta <= 0) ||
    (volume === 40 && delta <= 2)) {
    warnings.push("EXCESS_LIFT_VOLUME_CAUTION");
  }
  if ((volume === 10 && delta > 1) || (volume === 20 && delta > 3)) {
    warnings.push("INSUFFICIENT_LIFT_CAUTION");
  }
  if (delta > 3) warnings.push("SERVICE_REVIEW_RECOMMENDED");
  return DEVELOPER_VOLUME_RANKING_WARNINGS.filter((warning) =>
    warnings.includes(warning),
  );
}

export function rankDeveloperVolumes(
  request: Readonly<DeveloperVolumeRankingRequest>,
): DeveloperVolumeRankingResult {
  const validation = validateDeveloperVolumeRankingRequest(request);
  if (!validation.valid) throwFirst(validation.errors);

  const contextAssessment = assessExpertDecisionContext(request.context);
  const contextSummary = summarizeExpertDecisionContext(request.context);
  const diagnosisSummary = summarizeCurrentHairDiagnosis(request.context.diagnosis);
  const currentLevel = contextSummary.currentLevel;
  const rawDelta = currentLevel === null
    ? null
    : request.blend.predictedLevel - currentLevel;
  const liftDelta = rawDelta === null
    ? null
    : Math.round((rawDelta + Number.EPSILON) * 10) / 10;
  const normalizedDelta = liftDelta !== null && Object.is(liftDelta, -0)
    ? 0
    : liftDelta;
  const fragileHair = diagnosisSummary.worstPorosity === "HIGH" ||
    diagnosisSummary.worstDamage === "MODERATE" ||
    diagnosisSummary.worstDamage === "SEVERE";
  const greyNeeded =
    (contextSummary.greyStrategy === "FULL_COVERAGE" ||
      contextSummary.greyStrategy === "PARTIAL_COVERAGE") &&
    (contextSummary.greyBand === "MEDIUM" || contextSummary.greyBand === "HIGH");
  const availableVolumes = [...(request.availableVolumes ?? VOLUMES)]
    .sort((left, right) => left - right);

  const result = (
    status: DeveloperVolumeRankingStatus,
    candidates: DeveloperVolumeCandidate[],
  ): DeveloperVolumeRankingResult => deepFreeze({
    status,
    contextBlockers: [...contextAssessment.blockers],
    contextWarnings: [...contextAssessment.warnings],
    candidates,
    liftDelta: normalizedDelta,
    fragileHair,
    availableVolumes,
  });

  if (contextAssessment.status === "NEEDS_SAFETY_REVIEW") {
    return result("NEEDS_SAFETY_REVIEW", []);
  }
  if (contextAssessment.status === "NEEDS_EMPLOYEE_INPUT" || currentLevel === null) {
    return result("NEEDS_EMPLOYEE_INPUT", []);
  }
  if (availableVolumes.length === 0) return result("NO_CANDIDATES", []);

  const delta = rawDelta ?? 0;
  const fullGrey = contextSummary.greyStrategy === "FULL_COVERAGE" &&
    (contextSummary.greyBand === "MEDIUM" || contextSummary.greyBand === "HIGH");
  const partialGrey = contextSummary.greyStrategy === "PARTIAL_COVERAGE" &&
    (contextSummary.greyBand === "MEDIUM" || contextSummary.greyBand === "HIGH");

  const candidates = availableVolumes.map((volume) => {
    let score = baseScore(delta, volume);
    if (fullGrey) {
      if (volume === 20) score += 10;
      if (volume === 10) score -= 15;
      if (volume === 30) score -= 5;
      if (volume === 40) score -= 10;
      if (volume === 20 && request.blend.naturalShare >= 0.2) score += 5;
    } else if (partialGrey) {
      if (volume === 20) score += 10;
      if (volume === 10) score -= 10;
      if (volume === 40) score -= 5;
    } else if (delta <= 0 && volume === 10) {
      score += 5;
    }
    if (fragileHair && volume === 10) score += 5;
    if (fragileHair && volume === 30) score -= 15;
    if (fragileHair && volume === 40) score -= 25;
    score = Math.max(0, Math.min(100, score));
    return {
      volume,
      score,
      reasons: reasonsFor(volume, delta, greyNeeded, fragileHair),
      warnings: warningsFor(
        volume,
        delta,
        contextSummary.greyStrategy,
        contextSummary.greyBand,
        request.blend.naturalShare,
        fragileHair,
      ),
    };
  });
  candidates.sort((left, right) =>
    right.score - left.score || left.volume - right.volume,
  );
  return result("VOLUMES_RANKED", candidates);
}
