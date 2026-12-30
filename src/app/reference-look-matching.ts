import type { TargetSummary } from "./target-observation.js";
import {
  validateReferenceLookLabel,
  type ReferenceLookLabel,
  type ReferenceLookLabelStatus,
} from "./reference-look-label.js";

export const REFERENCE_MATCH_STATUSES = [
  "OK",
  "TARGET_NOT_CONFIRMED",
  "TARGET_LEVEL_ABSENT",
  "NO_ELIGIBLE_LABELS",
] as const;

export const REFERENCE_MATCH_ERROR_CODES = [
  "INPUT_NOT_OBJECT",
  "UNKNOWN_FIELD",
  "REQUIRED_FIELD_ABSENT",
  "INVALID_TYPE",
  "INVALID_ENUM_VALUE",
  "INVALID_IDENTIFIER",
  "NUMBER_OUT_OF_RANGE",
  "DUPLICATE_VALUE",
] as const;

export const REFERENCE_MATCH_REASONS = [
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
  "SATURATION_MATCH",
  "CONTRAST_MATCH",
] as const;

export const REFERENCE_MATCH_WARMTH_RELATIONS = [
  "SAME",
  "ADJACENT",
  "OPPOSITE",
  "UNKNOWN",
] as const;

export type ReferenceMatchStatus = (typeof REFERENCE_MATCH_STATUSES)[number];
export type ReferenceMatchErrorCode = (typeof REFERENCE_MATCH_ERROR_CODES)[number];
export type ReferenceMatchReason = (typeof REFERENCE_MATCH_REASONS)[number];
export type ReferenceMatchWarmthRelation =
  (typeof REFERENCE_MATCH_WARMTH_RELATIONS)[number];

export interface ReferenceMatchRequest {
  targetSummary: TargetSummary;
  labels: readonly ReferenceLookLabel[];
  limit?: number;
}

export interface ReferenceMatchError {
  code: ReferenceMatchErrorCode;
  path: string;
}

export interface ReferenceMatchValidation {
  valid: boolean;
  errors: ReferenceMatchError[];
}

export interface ReferenceLookMatch {
  lookId: string;
  score: number;
  levelDelta: number;
  reflectionOverlap: number[];
  reflectionMissing: number[];
  reflectionExtra: number[];
  warmthRelation: ReferenceMatchWarmthRelation;
  saturationDelta: number | null;
  contrastDelta: number | null;
  reasons: ReferenceMatchReason[];
}

export interface ReferenceMatchCounts {
  totalLabels: number;
  eligibleLabels: number;
  excludedHoldout: number;
  excludedNotConfirmed: number;
  excludedDuplicate: number;
}

export interface ReferenceMatchResult extends ReferenceMatchCounts {
  status: ReferenceMatchStatus;
  matches: ReferenceLookMatch[];
}

const REQUEST_FIELDS = ["targetSummary", "labels", "limit"] as const;
const SUMMARY_FIELDS = [
  "source",
  "targetReferenceId",
  "level",
  "reflections",
  "warmth",
  "saturation",
  "contrast",
  "employeeConfirmed",
] as const;
const SOURCES = [
  "CLIENT_PHOTO",
  "REFERENCE_LOOK",
  "EMPLOYEE_DESCRIPTION",
  "SALON_RESULT",
] as const;
const WARMTH = ["COOL", "NEUTRAL", "WARM", "UNKNOWN"] as const;
const GRADES = ["LOW", "MEDIUM", "HIGH", "UNKNOWN"] as const;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9_-]+$/;
const ERROR_RANK = new Map(
  REFERENCE_MATCH_ERROR_CODES.map((code, index) => [code, index]),
);
const REASON_RANK = new Map(
  REFERENCE_MATCH_REASONS.map((reason, index) => [reason, index]),
);
const GRADE_VALUE = new Map([
  ["LOW", 0],
  ["MEDIUM", 1],
  ["HIGH", 2],
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addError(
  errors: ReferenceMatchError[],
  code: ReferenceMatchErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function checkKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: ReferenceMatchError[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      addError(errors, "UNKNOWN_FIELD", path ? path + "." + key : key);
    }
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      addError(errors, "REQUIRED_FIELD_ABSENT", path ? path + "." + key : key);
    }
  }
}

function checkEnum(
  value: unknown,
  allowed: readonly string[],
  path: string,
  errors: ReferenceMatchError[],
): boolean {
  if (typeof value !== "string") {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  if (!allowed.includes(value)) {
    addError(errors, "INVALID_ENUM_VALUE", path);
    return false;
  }
  return true;
}

function checkBoundedNumber(
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
  errors: ReferenceMatchError[],
  integer = false,
): boolean {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  if (value < minimum || value > maximum ||
    (integer && !Number.isInteger(value))) {
    addError(errors, "NUMBER_OUT_OF_RANGE", path);
    return false;
  }
  return true;
}

function checkTargetSummary(
  value: unknown,
  errors: ReferenceMatchError[],
): value is TargetSummary {
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", "targetSummary");
    return false;
  }
  checkKeys(value, SUMMARY_FIELDS, SUMMARY_FIELDS, "targetSummary", errors);

  if (Object.prototype.hasOwnProperty.call(value, "source")) {
    checkEnum(value.source, SOURCES, "targetSummary.source", errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "targetReferenceId")) {
    if (value.targetReferenceId !== null) {
      if (typeof value.targetReferenceId !== "string") {
        addError(errors, "INVALID_TYPE", "targetSummary.targetReferenceId");
      } else if (!IDENTIFIER_PATTERN.test(value.targetReferenceId)) {
        addError(errors, "INVALID_IDENTIFIER", "targetSummary.targetReferenceId");
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "level") && value.level !== null) {
    checkBoundedNumber(value.level, "targetSummary.level", 1, 10, errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "reflections")) {
    if (!Array.isArray(value.reflections)) {
      addError(errors, "INVALID_TYPE", "targetSummary.reflections");
    } else {
      if (value.reflections.length > 3) {
        addError(errors, "NUMBER_OUT_OF_RANGE", "targetSummary.reflections");
      }
      const seen = new Set<number>();
      value.reflections.forEach((reflection, index) => {
        const path = "targetSummary.reflections." + index;
        if (checkBoundedNumber(reflection, path, 0, 9, errors, true)) {
          if (seen.has(reflection)) addError(errors, "DUPLICATE_VALUE", path);
          seen.add(reflection);
        }
      });
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "warmth")) {
    checkEnum(value.warmth, WARMTH, "targetSummary.warmth", errors);
  }
  for (const field of ["saturation", "contrast"] as const) {
    if (Object.prototype.hasOwnProperty.call(value, field)) {
      checkEnum(value[field], GRADES, "targetSummary." + field, errors);
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "employeeConfirmed") &&
    typeof value.employeeConfirmed !== "boolean") {
    addError(errors, "INVALID_TYPE", "targetSummary.employeeConfirmed");
  }
  return true;
}

function isReferenceLabel(value: unknown): value is ReferenceLookLabel {
  return validateReferenceLookLabel(value).valid;
}

function isMatchRequest(value: unknown): value is ReferenceMatchRequest {
  if (!isRecord(value) || !isRecord(value.targetSummary) ||
    !Array.isArray(value.labels)) return false;
  return isReferenceLabelArray(value.labels);
}

function isReferenceLabelArray(value: unknown[]): value is ReferenceLookLabel[] {
  return value.every(isReferenceLabel);
}

export function validateReferenceMatchRequest(
  input: unknown,
): ReferenceMatchValidation {
  const errors: ReferenceMatchError[] = [];
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }

  checkKeys(input, REQUEST_FIELDS, ["targetSummary", "labels"], "", errors);
  if (Object.prototype.hasOwnProperty.call(input, "targetSummary")) {
    checkTargetSummary(input.targetSummary, errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "labels") &&
    !Array.isArray(input.labels)) {
    addError(errors, "INVALID_TYPE", "labels");
  }
  if (Array.isArray(input.labels)) {
    input.labels.forEach((label, index) => {
      if (!isReferenceLabel(label)) {
        addError(errors, "INVALID_TYPE", "labels." + index);
      }
    });
  }
  if (Object.prototype.hasOwnProperty.call(input, "limit")) {
    if (typeof input.limit !== "number" || !Number.isFinite(input.limit) ||
      !Number.isInteger(input.limit)) {
      addError(errors, "INVALID_TYPE", "limit");
    } else if (input.limit < 1 || input.limit > 10) {
      addError(errors, "NUMBER_OUT_OF_RANGE", "limit");
    }
  }

  errors.sort((left, right) => {
    const rank = (ERROR_RANK.get(left.code) ?? 0) -
      (ERROR_RANK.get(right.code) ?? 0);
    if (rank !== 0) return rank;
    return left.path < right.path ? -1 : left.path > right.path ? 1 : 0;
  });
  return { valid: errors.length === 0, errors };
}

function roundOne(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function setSimilarity(left: readonly number[], right: readonly number[]): number {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  const union = new Set([...leftSet, ...rightSet]);
  if (union.size === 0) return 1;
  let intersection = 0;
  for (const value of leftSet) {
    if (rightSet.has(value)) intersection += 1;
  }
  return intersection / union.size;
}

function primaryReflectionScore(
  target: readonly number[],
  candidate: readonly number[],
): number {
  const primary = target[0];
  if (primary === undefined) return candidate.length === 0 ? 1 : 0;
  if (candidate[0] === primary) return 1;
  return candidate.includes(primary) ? 0.5 : 0;
}

function warmthRelation(
  target: TargetSummary["warmth"],
  candidate: TargetSummary["warmth"],
): ReferenceMatchWarmthRelation {
  if (target === "UNKNOWN" || candidate === "UNKNOWN") return "UNKNOWN";
  if (target === candidate) return "SAME";
  if (target === "NEUTRAL" || candidate === "NEUTRAL") return "ADJACENT";
  return "OPPOSITE";
}

function warmthScore(relation: ReferenceMatchWarmthRelation): number {
  if (relation === "SAME") return 1;
  if (relation === "ADJACENT" || relation === "UNKNOWN") return 0.5;
  return 0;
}

function gradeScore(
  target: TargetSummary["saturation"],
  candidate: TargetSummary["saturation"],
): number {
  if (target === "UNKNOWN" || candidate === "UNKNOWN") return 0.5;
  const targetValue = GRADE_VALUE.get(target);
  const candidateValue = GRADE_VALUE.get(candidate);
  if (targetValue === undefined || candidateValue === undefined) return 0.5;
  const delta = Math.abs(candidateValue - targetValue);
  return delta === 0 ? 1 : delta === 1 ? 0.5 : 0;
}

function gradeDelta(
  target: TargetSummary["saturation"],
  candidate: TargetSummary["saturation"],
): number | null {
  if (target === "UNKNOWN" || candidate === "UNKNOWN") return null;
  const targetValue = GRADE_VALUE.get(target);
  const candidateValue = GRADE_VALUE.get(candidate);
  if (targetValue === undefined || candidateValue === undefined) return null;
  return candidateValue - targetValue;
}

function sortedDifference(
  left: readonly number[],
  right: readonly number[],
): number[] {
  const rightSet = new Set(right);
  return left.filter((value) => !rightSet.has(value)).sort((a, b) => a - b);
}

function sameSet(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length &&
    left.every((value) => right.includes(value));
}

function buildMatch(
  target: TargetSummary,
  label: ReferenceLookLabel,
): ReferenceLookMatch {
  const candidate = label.targetSummary;
  if (candidate === null || candidate.level === null) {
    throw new Error("confirmed reference label must contain a target level");
  }
  const levelDelta = roundOne(candidate.level - (target.level ?? candidate.level));
  const levelDifference = Math.abs(levelDelta);
  const levelScore = Math.max(0, 1 - levelDifference / 4);
  const overlap = target.reflections.filter((value) =>
    candidate.reflections.includes(value),
  ).sort((a, b) => a - b);
  const missing = sortedDifference(target.reflections, candidate.reflections);
  const extra = sortedDifference(candidate.reflections, target.reflections);
  const setScore = setSimilarity(target.reflections, candidate.reflections);
  const primaryScore = primaryReflectionScore(target.reflections, candidate.reflections);
  const reflectionScore = 0.7 * setScore + 0.3 * primaryScore;
  const relation = warmthRelation(target.warmth, candidate.warmth);
  const warmthComponent = warmthScore(relation);
  const saturationComponent = gradeScore(target.saturation, candidate.saturation);
  const contrastComponent = gradeScore(target.contrast, candidate.contrast);
  const score = roundOne(
    (levelScore * 45) +
    (reflectionScore * 30) +
    (warmthComponent * 10) +
    (saturationComponent * 7.5) +
    (contrastComponent * 7.5),
  );

  const reasons: ReferenceMatchReason[] = [];
  if (levelDifference === 0) reasons.push("LEVEL_EXACT");
  else if (levelDifference <= 0.5) reasons.push("LEVEL_CLOSE");
  else if (levelDifference <= 1.5) reasons.push("LEVEL_MODERATE");
  else reasons.push("LEVEL_FAR");

  const primary = target.reflections[0];
  if (primary !== undefined) {
    if (candidate.reflections[0] === primary) {
      reasons.push("PRIMARY_REFLECTION_MATCH");
    } else if (candidate.reflections.includes(primary)) {
      reasons.push("PRIMARY_REFLECTION_PRESENT");
    } else {
      reasons.push("PRIMARY_REFLECTION_MISMATCH");
    }
  }
  if (sameSet(target.reflections, candidate.reflections)) {
    reasons.push("REFLECTION_SET_EXACT");
  }
  if (relation === "SAME") reasons.push("WARMTH_MATCH");
  if (relation === "OPPOSITE") reasons.push("WARMTH_CONFLICT");
  if (target.saturation !== "UNKNOWN" &&
    target.saturation === candidate.saturation) {
    reasons.push("SATURATION_MATCH");
  }
  if (target.contrast !== "UNKNOWN" && target.contrast === candidate.contrast) {
    reasons.push("CONTRAST_MATCH");
  }
  reasons.sort((left, right) =>
    (REASON_RANK.get(left) ?? 0) - (REASON_RANK.get(right) ?? 0),
  );

  return {
    lookId: label.lookId,
    score,
    levelDelta,
    reflectionOverlap: overlap,
    reflectionMissing: missing,
    reflectionExtra: extra,
    warmthRelation: relation,
    saturationDelta: gradeDelta(target.saturation, candidate.saturation),
    contrastDelta: gradeDelta(target.contrast, candidate.contrast),
    reasons,
  };
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export function matchReferenceLooks(input: unknown): Readonly<ReferenceMatchResult> {
  const validation = validateReferenceMatchRequest(input);
  if (!validation.valid || !isMatchRequest(input)) {
    const first = validation.errors[0];
    throw new Error(first ? first.code + ":" + first.path : "INVALID_TYPE:root");
  }

  const target = input.targetSummary;
  const firstById = new Map<string, ReferenceLookLabel>();
  const counts: ReferenceMatchCounts = {
    totalLabels: input.labels.length,
    eligibleLabels: 0,
    excludedHoldout: 0,
    excludedNotConfirmed: 0,
    excludedDuplicate: 0,
  };
  for (const label of input.labels) {
    if (firstById.has(label.lookId)) {
      counts.excludedDuplicate += 1;
      continue;
    }
    firstById.set(label.lookId, label);
    if (label.split === "HOLDOUT") {
      counts.excludedHoldout += 1;
    } else if (label.labelStatus !== "CONFIRMED") {
      counts.excludedNotConfirmed += 1;
    } else {
      counts.eligibleLabels += 1;
    }
  }

  let status: ReferenceMatchStatus;
  let matches: ReferenceLookMatch[] = [];
  if (!target.employeeConfirmed) {
    status = "TARGET_NOT_CONFIRMED";
  } else if (target.level === null) {
    status = "TARGET_LEVEL_ABSENT";
  } else {
    const eligible = [...firstById.values()].filter((label) =>
      label.split === "TRAIN" && label.labelStatus === "CONFIRMED",
    );
    if (eligible.length === 0) {
      status = "NO_ELIGIBLE_LABELS";
    } else {
      status = "OK";
      matches = eligible.map((label) => buildMatch(target, label));
      matches.sort((left, right) => {
        if (left.score !== right.score) return right.score - left.score;
        const leftDelta = Math.abs(left.levelDelta);
        const rightDelta = Math.abs(right.levelDelta);
        if (leftDelta !== rightDelta) return leftDelta - rightDelta;
        return left.lookId < right.lookId ? -1 : left.lookId > right.lookId ? 1 : 0;
      });
      matches = matches.slice(0, input.limit ?? 5);
    }
  }

  return deepFreeze(structuredClone({
    status,
    matches,
    ...counts,
  }));
}
