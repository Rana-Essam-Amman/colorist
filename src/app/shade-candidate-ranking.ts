import {
  assessExpertDecisionContext,
  summarizeExpertDecisionContext,
  validateExpertDecisionContext,
  type ExpertDecisionContext,
  type ExpertDecisionContextAssessment,
  type ExpertDecisionContextSummary,
} from "./expert-decision-context.js";
import { summarizeCurrentHairDiagnosis } from "./current-hair-diagnosis.js";

export const SHADE_CANDIDATE_RANKING_STATUSES = [
  "CANDIDATES_RANKED",
  "NEEDS_EMPLOYEE_INPUT",
  "NEEDS_SAFETY_REVIEW",
  "NO_CANDIDATES",
] as const;

export const SHADE_CANDIDATE_RANKING_ERROR_CODES = [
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

export const SHADE_CANDIDATE_RANKING_REASONS = [
  "LEVEL_EXACT",
  "LEVEL_CLOSE",
  "LEVEL_MODERATE",
  "LEVEL_FAR",
  "PRIMARY_REFLECTION_MATCH",
  "PRIMARY_REFLECTION_PRESENT",
  "PRIMARY_REFLECTION_MISMATCH",
  "REFLECTION_SET_EXACT",
  "WARMTH_MATCH",
  "WARMTH_CONFLICT",
  "NATURAL_REFLECTION_PRESENT",
  "NATURAL_REFLECTION_ABSENT",
] as const;

export const SHADE_CANDIDATE_RANKING_WARNINGS = [
  "LIFT_CONSIDERATION",
  "DEPOSIT_CONSIDERATION",
  "GREY_COVERAGE_COMPONENT_ABSENT",
  "HIGH_POROSITY_CAUTION",
] as const;

export type ShadeCandidateRankingStatus =
  (typeof SHADE_CANDIDATE_RANKING_STATUSES)[number];
export type ShadeCandidateRankingErrorCode =
  (typeof SHADE_CANDIDATE_RANKING_ERROR_CODES)[number];
export type ShadeCandidateRankingReason =
  (typeof SHADE_CANDIDATE_RANKING_REASONS)[number];
export type ShadeCandidateRankingWarning =
  (typeof SHADE_CANDIDATE_RANKING_WARNINGS)[number];
export type ShadeCandidateWarmth = "COOL" | "NEUTRAL" | "WARM" | "UNKNOWN";
export type ShadeCandidateWarmthRelation =
  | "SAME"
  | "ADJACENT"
  | "OPPOSITE"
  | "UNKNOWN";

export interface ShadeCandidate {
  shadeCode: string;
  level: number;
  reflections: number[];
  warmth: ShadeCandidateWarmth;
}

export interface ShadeCandidateRankingRequest {
  schemaVersion: 1;
  rankingId: string;
  createdAt: string;
  context: ExpertDecisionContext;
  catalog: ShadeCandidate[];
  limit?: number;
}

export interface ShadeCandidateRankingValidationError {
  code: ShadeCandidateRankingErrorCode;
  path: string;
}

export interface ShadeCandidateRankingValidation {
  valid: boolean;
  errors: ShadeCandidateRankingValidationError[];
}

export interface RankedShadeCandidate {
  shadeCode: string;
  score: number;
  levelDelta: number;
  reflectionOverlap: number[];
  reflectionMissing: number[];
  reflectionExtra: number[];
  warmthRelation: ShadeCandidateWarmthRelation;
  hasNaturalReflection: boolean;
  reasons: ShadeCandidateRankingReason[];
  warnings: ShadeCandidateRankingWarning[];
}

export interface ShadeCandidateRankingResult {
  status: ShadeCandidateRankingStatus;
  blockers: ExpertDecisionContextAssessment["blockers"];
  warnings: ExpertDecisionContextAssessment["warnings"];
  candidates: RankedShadeCandidate[];
  catalogSize: number;
}

const ROOT_FIELDS = [
  "schemaVersion",
  "rankingId",
  "createdAt",
  "context",
  "catalog",
  "limit",
] as const;
const CANDIDATE_FIELDS = [
  "shadeCode",
  "level",
  "reflections",
  "warmth",
] as const;
const WARMTH_VALUES = ["COOL", "NEUTRAL", "WARM", "UNKNOWN"] as const;
const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9_-]+$/;
const SHADE_CODE_PATTERN = /^[A-Za-z0-9/.-]+$/;
const WARMTH_RANK = new Map<ShadeCandidateWarmth, number>([
  ["COOL", 0],
  ["NEUTRAL", 1],
  ["WARM", 2],
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function has(
  value: Record<string, unknown>,
  key: string,
): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function addError(
  errors: ShadeCandidateRankingValidationError[],
  code: ShadeCandidateRankingErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item)) as T;
  }
  if (isRecord(value)) {
    const clone: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      clone[key] = cloneValue(item);
    }
    return clone as T;
  }
  return value;
}

function deepFreeze<T>(value: T): T {
  if (
    value !== null &&
    typeof value === "object" &&
    !Object.isFrozen(value)
  ) {
    Object.freeze(value);
    for (const item of Object.values(value)) {
      deepFreeze(item);
    }
  }
  return value;
}

function sortErrors(
  errors: ShadeCandidateRankingValidationError[],
): void {
  const ranks = new Map(
    SHADE_CANDIDATE_RANKING_ERROR_CODES.map((code, index) => [
      code,
      index,
    ]),
  );
  errors.sort((left, right) => {
    const codeDifference =
      (ranks.get(left.code) ?? 0) - (ranks.get(right.code) ?? 0);
    if (codeDifference !== 0) return codeDifference;
    return left.path < right.path ? -1 : left.path > right.path ? 1 : 0;
  });
}

function checkObjectKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: ShadeCandidateRankingValidationError[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      addError(
        errors,
        "UNKNOWN_FIELD",
        path ? path + "." + key : key,
      );
    }
  }
  for (const key of required) {
    if (!has(value, key)) {
      addError(
        errors,
        "REQUIRED_FIELD_ABSENT",
        path ? path + "." + key : key,
      );
    }
  }
}

function checkFiniteNumber(
  value: unknown,
  path: string,
  errors: ShadeCandidateRankingValidationError[],
): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  return true;
}

function validateCandidate(
  value: unknown,
  index: number,
  errors: ShadeCandidateRankingValidationError[],
): value is ShadeCandidate {
  const path = "catalog." + index;
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  checkObjectKeys(
    value,
    CANDIDATE_FIELDS,
    CANDIDATE_FIELDS,
    path,
    errors,
  );

  if (has(value, "shadeCode")) {
    if (typeof value.shadeCode !== "string") {
      addError(errors, "INVALID_TYPE", path + ".shadeCode");
    } else if (!SHADE_CODE_PATTERN.test(value.shadeCode)) {
      addError(errors, "INVALID_SHADE_CODE", path + ".shadeCode");
    }
  }

  if (has(value, "level") && checkFiniteNumber(
    value.level,
    path + ".level",
    errors,
  )) {
    if (!Number.isInteger(value.level) || value.level < 1 || value.level > 10) {
      addError(errors, "NUMBER_OUT_OF_RANGE", path + ".level");
    }
  }

  if (has(value, "warmth")) {
    if (typeof value.warmth !== "string") {
      addError(errors, "INVALID_TYPE", path + ".warmth");
    } else if (!WARMTH_VALUES.includes(value.warmth as ShadeCandidateWarmth)) {
      addError(errors, "INVALID_ENUM_VALUE", path + ".warmth");
    }
  }

  if (has(value, "reflections")) {
    if (!Array.isArray(value.reflections)) {
      addError(errors, "INVALID_TYPE", path + ".reflections");
    } else {
      const seen = new Set<number>();
      value.reflections.forEach((reflection, reflectionIndex) => {
        const reflectionPath =
          path + ".reflections." + reflectionIndex;
        if (
          typeof reflection !== "number" ||
          !Number.isFinite(reflection)
        ) {
          addError(errors, "INVALID_TYPE", reflectionPath);
        } else if (
          !Number.isInteger(reflection) ||
          reflection < 0 ||
          reflection > 9
        ) {
          addError(errors, "NUMBER_OUT_OF_RANGE", reflectionPath);
        } else if (seen.has(reflection)) {
          addError(errors, "DUPLICATE_VALUE", reflectionPath);
        } else {
          seen.add(reflection);
        }
      });
      if (value.reflections.length > 3) {
        addError(
          errors,
          "NUMBER_OUT_OF_RANGE",
          path + ".reflections",
        );
      }
    }
  }
  return true;
}

export function validateShadeCandidateRankingRequest(
  input: unknown,
): ShadeCandidateRankingValidation {
  const errors: ShadeCandidateRankingValidationError[] = [];
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }

  checkObjectKeys(input, ROOT_FIELDS, ROOT_FIELDS, "", errors);

  if (has(input, "schemaVersion")) {
    if (
      typeof input.schemaVersion !== "number" ||
      !Number.isFinite(input.schemaVersion)
    ) {
      addError(errors, "INVALID_TYPE", "schemaVersion");
    } else if (input.schemaVersion !== 1) {
      addError(
        errors,
        "SCHEMA_VERSION_UNSUPPORTED",
        "schemaVersion",
      );
    }
  }

  if (has(input, "rankingId")) {
    if (typeof input.rankingId !== "string") {
      addError(errors, "INVALID_TYPE", "rankingId");
    } else if (!IDENTIFIER_PATTERN.test(input.rankingId)) {
      addError(errors, "INVALID_IDENTIFIER", "rankingId");
    }
  }

  if (has(input, "createdAt")) {
    if (typeof input.createdAt !== "string") {
      addError(errors, "INVALID_TYPE", "createdAt");
    } else if (
      !TIMESTAMP_PATTERN.test(input.createdAt) ||
      !Number.isFinite(Date.parse(input.createdAt))
    ) {
      addError(errors, "INVALID_TIMESTAMP", "createdAt");
    }
  }

  if (has(input, "context")) {
    if (!isRecord(input.context)) {
      addError(errors, "INVALID_TYPE", "context");
    } else {
      const contextValidation = validateExpertDecisionContext(input.context);
      for (const error of contextValidation.errors) {
        const path = error.path === "root"
          ? "context"
          : "context." + error.path;
        addError(errors, "INVALID_CONTEXT", path);
      }
    }
  }

  if (has(input, "catalog")) {
    if (!Array.isArray(input.catalog)) {
      addError(errors, "INVALID_TYPE", "catalog");
    } else {
      const shadeCodes = new Set<string>();
      input.catalog.forEach((candidate, index) => {
        const validRecord = validateCandidate(candidate, index, errors);
        if (validRecord && typeof candidate.shadeCode === "string" &&
          SHADE_CODE_PATTERN.test(candidate.shadeCode)) {
          if (shadeCodes.has(candidate.shadeCode)) {
            addError(
              errors,
              "DUPLICATE_VALUE",
              "catalog." + index + ".shadeCode",
            );
          } else {
            shadeCodes.add(candidate.shadeCode);
          }
        }
      });
    }
  }

  if (has(input, "limit")) {
    if (checkFiniteNumber(input.limit, "limit", errors)) {
      if (
        !Number.isInteger(input.limit) ||
        input.limit < 1 ||
        input.limit > 20
      ) {
        addError(errors, "NUMBER_OUT_OF_RANGE", "limit");
      }
    }
  }

  sortErrors(errors);
  return { valid: errors.length === 0, errors };
}

export function createShadeCandidateRankingRequest(
  input: unknown,
): Readonly<ShadeCandidateRankingRequest> {
  const validation = validateShadeCandidateRankingRequest(input);
  if (!validation.valid) {
    const first = validation.errors[0];
    if (first === undefined) {
      throw new Error("INVALID_SHADE_CANDIDATE_RANKING_REQUEST at root");
    }
    throw new Error(first.code + " at " + first.path);
  }
  return deepFreeze(cloneValue(input) as ShadeCandidateRankingRequest);
}

function roundOne(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function warmthRelation(
  candidate: ShadeCandidateWarmth,
  target: ShadeCandidateWarmth,
): ShadeCandidateWarmthRelation {
  if (candidate === "UNKNOWN" || target === "UNKNOWN") return "UNKNOWN";
  if (candidate === target) return "SAME";
  if (
    (candidate === "COOL" && target === "WARM") ||
    (candidate === "WARM" && target === "COOL")
  ) {
    return "OPPOSITE";
  }
  return "ADJACENT";
}

function reflectionSimilarity(
  candidate: readonly number[],
  target: readonly number[],
): {
  overlap: number[];
  missing: number[];
  extra: number[];
  jaccard: number;
  primaryScore: number;
} {
  const candidateSet = new Set(candidate);
  const targetSet = new Set(target);
  const overlap = target.filter((value) => candidateSet.has(value)).sort(
    (left, right) => left - right,
  );
  const missing = target.filter((value) => !candidateSet.has(value)).sort(
    (left, right) => left - right,
  );
  const extra = candidate.filter((value) => !targetSet.has(value)).sort(
    (left, right) => left - right,
  );
  const unionSize = new Set([...candidate, ...target]).size;
  const jaccard = unionSize === 0 ? 1 : overlap.length / unionSize;
  const primary = target[0];
  const primaryScore = primary === undefined
    ? 1
    : candidate[0] === primary
      ? 1
      : candidateSet.has(primary)
        ? 0.5
        : 0;
  return { overlap, missing, extra, jaccard, primaryScore };
}

function greyFit(
  candidate: ShadeCandidate,
  summary: ExpertDecisionContextSummary,
): number {
  const greyPresent =
    summary.greyBand === "MEDIUM" || summary.greyBand === "HIGH";
  if (summary.greyStrategy === "FULL_COVERAGE" && greyPresent) {
    return candidate.reflections.includes(0) ? 1 : 0;
  }
  if (summary.greyStrategy === "PARTIAL_COVERAGE" && greyPresent) {
    return candidate.reflections.includes(0) ? 0.75 : 0.5;
  }
  return 1;
}

function candidateReasons(
  levelDifference: number,
  reflection: ReturnType<typeof reflectionSimilarity>,
  relation: ShadeCandidateWarmthRelation,
  hasNaturalReflection: boolean,
): ShadeCandidateRankingReason[] {
  const reasons: ShadeCandidateRankingReason[] = [];
  const absoluteDifference = Math.abs(levelDifference);
  if (absoluteDifference === 0) reasons.push("LEVEL_EXACT");
  else if (absoluteDifference <= 0.5) reasons.push("LEVEL_CLOSE");
  else if (absoluteDifference <= 1.5) reasons.push("LEVEL_MODERATE");
  else reasons.push("LEVEL_FAR");

  if (reflection.primaryScore === 1 && reflection.overlap.length > 0) {
    const primary = reflection.overlap[0];
    if (primary !== undefined) {
      const primaryIndex = reflection.overlap.length > 0
        ? reflection.overlap.indexOf(primary)
        : -1;
      void primaryIndex;
    }
  }
  const targetPrimary = reflection.missing.length > 0
    ? null
    : reflection.overlap[0] ?? null;
  void targetPrimary;
  return reasons;
}

function rankOne(
  candidate: ShadeCandidate,
  summary: ExpertDecisionContextSummary,
  targetReflections: readonly number[],
  targetWarmth: ShadeCandidateWarmth,
  worstPorosity: string,
): RankedShadeCandidate {
  const levelDifference = candidate.level - (summary.targetLevel ?? 0);
  const absoluteLevelDifference = Math.abs(levelDifference);
  const levelFit = Math.max(0, 1 - absoluteLevelDifference / 4);
  const reflection = reflectionSimilarity(
    candidate.reflections,
    targetReflections,
  );
  const relation = warmthRelation(candidate.warmth, targetWarmth);
  const warmthFit = relation === "SAME"
    ? 1
    : relation === "OPPOSITE"
      ? 0
      : relation === "UNKNOWN"
        ? 0.5
        : 0.5;
  const hasNaturalReflection = candidate.reflections.includes(0);
  const coverageFit = greyFit(candidate, summary);
  const score = roundOne(
    levelFit * 45 +
    (reflection.primaryScore * 0.6 + reflection.jaccard * 0.4) * 35 +
    warmthFit * 10 +
    coverageFit * 10,
  );

  const reasons: ShadeCandidateRankingReason[] = [];
  if (absoluteLevelDifference === 0) reasons.push("LEVEL_EXACT");
  else if (absoluteLevelDifference <= 0.5) reasons.push("LEVEL_CLOSE");
  else if (absoluteLevelDifference <= 1.5) reasons.push("LEVEL_MODERATE");
  else reasons.push("LEVEL_FAR");

  const primaryReflection = targetReflections[0];
  if (primaryReflection !== undefined) {
    if (candidate.reflections[0] === primaryReflection) {
      reasons.push("PRIMARY_REFLECTION_MATCH");
    } else if (candidate.reflections.includes(primaryReflection)) {
      reasons.push("PRIMARY_REFLECTION_PRESENT");
    } else {
      reasons.push("PRIMARY_REFLECTION_MISMATCH");
    }
  }
  if (
    reflection.missing.length === 0 &&
    reflection.extra.length === 0
  ) {
    reasons.push("REFLECTION_SET_EXACT");
  }
  if (relation === "SAME") reasons.push("WARMTH_MATCH");
  if (relation === "OPPOSITE") reasons.push("WARMTH_CONFLICT");
  if (hasNaturalReflection) reasons.push("NATURAL_REFLECTION_PRESENT");
  else reasons.push("NATURAL_REFLECTION_ABSENT");

  const candidateWarnings: ShadeCandidateRankingWarning[] = [];
  if (
    summary.currentLevel !== null &&
    candidate.level - summary.currentLevel > 3
  ) {
    candidateWarnings.push("LIFT_CONSIDERATION");
  }
  if (
    summary.currentLevel !== null &&
    summary.currentLevel - candidate.level > 2
  ) {
    candidateWarnings.push("DEPOSIT_CONSIDERATION");
  }
  const greyBandPresent =
    summary.greyBand === "MEDIUM" || summary.greyBand === "HIGH";
  if (
    summary.greyStrategy === "FULL_COVERAGE" &&
    greyBandPresent &&
    !hasNaturalReflection
  ) {
    candidateWarnings.push("GREY_COVERAGE_COMPONENT_ABSENT");
  }
  if (
    summary.currentLevel !== null &&
    worstPorosity === "HIGH" &&
    candidate.level > summary.currentLevel
  ) {
    candidateWarnings.push("HIGH_POROSITY_CAUTION");
  }

  const orderedReasons = SHADE_CANDIDATE_RANKING_REASONS.filter(
    (reason) => reasons.includes(reason),
  );
  const orderedWarnings = SHADE_CANDIDATE_RANKING_WARNINGS.filter(
    (warning) => candidateWarnings.includes(warning),
  );

  return {
    shadeCode: candidate.shadeCode,
    score,
    levelDelta: roundOne(levelDifference),
    reflectionOverlap: reflection.overlap,
    reflectionMissing: reflection.missing,
    reflectionExtra: reflection.extra,
    warmthRelation: relation,
    hasNaturalReflection,
    reasons: orderedReasons,
    warnings: orderedWarnings,
  };
}

export function rankShadeCandidates(
  request: Readonly<ShadeCandidateRankingRequest>,
): ShadeCandidateRankingResult {
  const validation = validateShadeCandidateRankingRequest(request);
  if (!validation.valid) {
    const first = validation.errors[0];
    if (first === undefined) {
      throw new Error("INVALID_SHADE_CANDIDATE_RANKING_REQUEST at root");
    }
    throw new Error(first.code + " at " + first.path);
  }

  const context = request.context;
  const assessment = assessExpertDecisionContext(context);
  const summary = summarizeExpertDecisionContext(context);
  const diagnosisSummary = summarizeCurrentHairDiagnosis(context.diagnosis);
  let status: ShadeCandidateRankingStatus;
  let candidates: RankedShadeCandidate[] = [];

  if (assessment.status === "NEEDS_SAFETY_REVIEW") {
    status = "NEEDS_SAFETY_REVIEW";
  } else if (assessment.status === "NEEDS_EMPLOYEE_INPUT") {
    status = "NEEDS_EMPLOYEE_INPUT";
  } else if (request.catalog.length === 0) {
    status = "NO_CANDIDATES";
  } else {
    status = "CANDIDATES_RANKED";
    const targetReflections = context.targetSummary.reflections;
    const targetWarmth = context.targetSummary.warmth;
    candidates = request.catalog.map((candidate) =>
      rankOne(
        candidate,
        summary,
        targetReflections,
        targetWarmth,
        diagnosisSummary.worstPorosity,
      ),
    );
    candidates.sort((left, right) => {
      if (left.score !== right.score) return right.score - left.score;
      const leftDelta = Math.abs(left.levelDelta);
      const rightDelta = Math.abs(right.levelDelta);
      if (leftDelta !== rightDelta) return leftDelta - rightDelta;
      return left.shadeCode < right.shadeCode
        ? -1
        : left.shadeCode > right.shadeCode
          ? 1
          : 0;
    });
    candidates = candidates.slice(0, request.limit ?? 10);
  }

  return deepFreeze({
    status,
    blockers: [...assessment.blockers],
    warnings: [...assessment.warnings],
    candidates,
    catalogSize: request.catalog.length,
  });
}
