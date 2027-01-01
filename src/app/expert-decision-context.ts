import {
  assessCurrentHairDiagnosis,
  summarizeCurrentHairDiagnosis,
  validateCurrentHairDiagnosis,
  type CurrentHairDiagnosis,
  type CurrentHairDiagnosisAssessment,
  type CurrentHairDiagnosisSummary,
} from "./current-hair-diagnosis.js";
import {
  validateReferenceMatchRequest,
  type ReferenceMatchResult,
} from "./reference-look-matching.js";
import type { TargetSummary } from "./target-observation.js";
import { validateTargetAppearance } from "./target-appearance.js";

export const EXPERT_DECISION_CONTEXT_SCHEMA_VERSION = 1 as const;

export const EXPERT_DECISION_CONTEXT_STATUSES = [
  "READY_FOR_SERVICE_DECISION",
  "NEEDS_EMPLOYEE_INPUT",
  "NEEDS_SAFETY_REVIEW",
] as const;

export const EXPERT_DECISION_CONTEXT_BLOCKERS = [
  "TARGET_NOT_CONFIRMED",
  "TARGET_LEVEL_ABSENT",
  "DIAGNOSIS_NOT_CONFIRMED",
  "DIAGNOSIS_NEEDS_EMPLOYEE_READING",
  "DIAGNOSIS_NEEDS_SAFETY_REVIEW",
  "GREY_STRATEGY_UNDECIDED",
  "STRAND_TEST_FAILED",
] as const;

export const EXPERT_DECISION_CONTEXT_WARNINGS = [
  "REFERENCE_EVIDENCE_ABSENT",
  "REFERENCE_EVIDENCE_WEAK",
  "BLEACH_PERMISSION_UNDECIDED",
  "PERMANENT_COLOR_PERMISSION_UNDECIDED",
  "STRAND_TEST_NOT_DONE",
  "LARGE_LIFT_GAP",
  "LARGE_DEPOSIT_GAP",
  "HIGH_ZONE_VARIATION",
  "CHEMICAL_HISTORY_PRESENT",
  "RESISTANT_GREY_PRESENT",
  "GREY_STRATEGY_WITHOUT_GREY",
] as const;

export const EXPERT_DECISION_CONTEXT_ERROR_CODES = [
  "INPUT_NOT_OBJECT",
  "UNKNOWN_FIELD",
  "REQUIRED_FIELD_ABSENT",
  "INVALID_TYPE",
  "SCHEMA_VERSION_UNSUPPORTED",
  "INVALID_IDENTIFIER",
  "INVALID_TIMESTAMP",
  "INVALID_ENUM_VALUE",
  "NUMBER_OUT_OF_RANGE",
  "INVALID_TARGET_SUMMARY",
  "INVALID_DIAGNOSIS",
  "INCONSISTENT_REFERENCE_MATCH",
] as const;

export type ExpertDecisionContextStatus =
  (typeof EXPERT_DECISION_CONTEXT_STATUSES)[number];
export type ExpertDecisionContextBlocker =
  (typeof EXPERT_DECISION_CONTEXT_BLOCKERS)[number];
export type ExpertDecisionContextWarning =
  (typeof EXPERT_DECISION_CONTEXT_WARNINGS)[number];
export type ExpertDecisionContextErrorCode =
  (typeof EXPERT_DECISION_CONTEXT_ERROR_CODES)[number];

export interface ExpertDecisionConstraints {
  allowBleach: "YES" | "NO" | "UNDECIDED";
  allowPermanentColor: "YES" | "NO" | "UNDECIDED";
  strandTestStatus: "PASSED" | "FAILED" | "NOT_DONE" | "UNKNOWN";
  maxProcessingMinutes: number | null;
}

export interface ExpertDecisionContext {
  schemaVersion: 1;
  contextId: string;
  createdAt: string;
  targetSummary: TargetSummary;
  diagnosis: CurrentHairDiagnosis;
  referenceMatch: ReferenceMatchResult;
  greyStrategy:
    | "FULL_COVERAGE"
    | "BLENDING"
    | "PARTIAL_COVERAGE"
    | "NO_COVERAGE"
    | "UNDECIDED";
  constraints: ExpertDecisionConstraints;
}

export interface ExpertDecisionContextError {
  code: ExpertDecisionContextErrorCode;
  path: string;
}

export interface ExpertDecisionContextValidation {
  valid: boolean;
  errors: ExpertDecisionContextError[];
}

export interface ExpertDecisionContextAssessment {
  status: ExpertDecisionContextStatus;
  blockers: ExpertDecisionContextBlocker[];
  warnings: ExpertDecisionContextWarning[];
}

export interface ExpertDecisionContextSummary {
  levelDirection: "LIFT" | "DEPOSIT" | "SAME" | "UNKNOWN";
  levelDelta: number | null;
  currentLevel: number | null;
  targetLevel: number | null;
  rootGreyPercent: number | null;
  greyBand: CurrentHairDiagnosisSummary["greyBand"];
  greyStrategy: ExpertDecisionContext["greyStrategy"];
  greyCoverageIntent: "REQUIRED" | "OPTIONAL" | "NONE" | "UNDECIDED";
  referenceEvidence: "STRONG" | "MODERATE" | "WEAK" | "ABSENT";
  bestReferenceLookId: string | null;
  bestReferenceScore: number | null;
  zoneVariation: "LOW" | "MODERATE" | "HIGH" | "UNKNOWN";
  chemicalHistoryPresent: boolean | null;
  safetyReviewRequired: boolean;
  employeeInputRequired: boolean;
}

const ROOT_FIELDS = [
  "schemaVersion",
  "contextId",
  "createdAt",
  "targetSummary",
  "diagnosis",
  "referenceMatch",
  "greyStrategy",
  "constraints",
] as const;
const TARGET_FIELDS = [
  "source",
  "targetReferenceId",
  "level",
  "targetDepthRange",
  "reflections",
  "warmth",
  "saturation",
  "contrast",
  "employeeConfirmed",
] as const;
const REFERENCE_FIELDS = [
  "status",
  "matches",
  "totalLabels",
  "eligibleLabels",
  "excludedHoldout",
  "excludedNotConfirmed",
  "excludedDuplicate",
] as const;
const COUNTER_FIELDS = [
  "totalLabels",
  "eligibleLabels",
  "excludedHoldout",
  "excludedNotConfirmed",
  "excludedDuplicate",
] as const;
const CONSTRAINT_FIELDS = [
  "allowBleach",
  "allowPermanentColor",
  "strandTestStatus",
  "maxProcessingMinutes",
] as const;
const STATUSES = [
  "OK",
  "TARGET_NOT_CONFIRMED",
  "TARGET_LEVEL_ABSENT",
  "NO_ELIGIBLE_LABELS",
] as const;
const GREY_STRATEGIES = [
  "FULL_COVERAGE",
  "BLENDING",
  "PARTIAL_COVERAGE",
  "NO_COVERAGE",
  "UNDECIDED",
] as const;
const PERMISSIONS = ["YES", "NO", "UNDECIDED"] as const;
const STRAND_STATUSES = ["PASSED", "FAILED", "NOT_DONE", "UNKNOWN"] as const;
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function add(
  errors: ExpertDecisionContextError[],
  code: ExpertDecisionContextErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function has(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function checkKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: ExpertDecisionContextError[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      add(errors, "UNKNOWN_FIELD", path ? path + "." + key : key);
    }
  }
  for (const key of required) {
    if (!has(value, key)) {
      add(errors, "REQUIRED_FIELD_ABSENT", path ? path + "." + key : key);
    }
  }
}

function checkEnum(
  value: unknown,
  allowed: readonly string[],
  path: string,
  errors: ExpertDecisionContextError[],
): boolean {
  if (typeof value !== "string") {
    add(errors, "INVALID_TYPE", path);
    return false;
  }
  if (!allowed.includes(value)) {
    add(errors, "INVALID_ENUM_VALUE", path);
    return false;
  }
  return true;
}

function checkCounter(
  value: unknown,
  path: string,
  errors: ExpertDecisionContextError[],
): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    add(errors, "INVALID_TYPE", path);
    return false;
  }
  if (!Number.isInteger(value) || value < 0) {
    add(errors, "NUMBER_OUT_OF_RANGE", path);
    return false;
  }
  return true;
}

function validateTarget(
  value: unknown,
  errors: ExpertDecisionContextError[],
): value is TargetSummary {
  if (!isRecord(value)) return false;
  const targetSummary = { ...value };
  delete targetSummary.targetAppearance;
  delete targetSummary.targetDepthRange;
  const result = validateReferenceMatchRequest({ targetSummary, labels: [] });
  for (const error of result.errors) {
    add(errors, "INVALID_TARGET_SUMMARY",
      error.path === "root" ? "targetSummary" : error.path);
  }
  let depthRangeValid = true;
  if (has(value, "targetDepthRange") && value.targetDepthRange !== null) {
    const range = value.targetDepthRange;
    if (!isRecord(range)) {
      add(errors, "INVALID_TARGET_SUMMARY", "targetSummary.targetDepthRange");
      depthRangeValid = false;
    } else {
      for (const key of Object.keys(range)) {
        if (key !== "min" && key !== "max") {
          add(errors, "INVALID_TARGET_SUMMARY", "targetSummary.targetDepthRange." + key);
          depthRangeValid = false;
        }
      }
      for (const key of ["min", "max"] as const) {
        const level = range[key];
        if (typeof level !== "number" || !Number.isFinite(level) || level < 1 || level > 10) {
          add(errors, "INVALID_TARGET_SUMMARY", "targetSummary.targetDepthRange." + key);
          depthRangeValid = false;
        }
      }
      if (typeof range.min === "number" && typeof range.max === "number" && range.min > range.max) {
        add(errors, "INVALID_TARGET_SUMMARY", "targetSummary.targetDepthRange");
        depthRangeValid = false;
      }
      if (typeof value.level === "number" &&
          (typeof range.min !== "number" || typeof range.max !== "number" ||
            value.level < range.min || value.level > range.max)) {
        add(errors, "INVALID_TARGET_SUMMARY", "targetSummary.level");
        depthRangeValid = false;
      }
    }
  }
  let appearanceValid = true;
  if (has(value, "targetAppearance")) {
    const appearance = validateTargetAppearance(value.targetAppearance);
    for (const error of appearance.errors) {
      add(errors, "INVALID_TARGET_SUMMARY", "targetAppearance." + error.path);
    }
    appearanceValid = appearance.valid;
  }
  return result.valid && depthRangeValid && appearanceValid;
}

function validateReference(
  value: unknown,
  errors: ExpertDecisionContextError[],
): value is ReferenceMatchResult {
  if (!isRecord(value)) return false;
  checkKeys(value, REFERENCE_FIELDS, REFERENCE_FIELDS, "referenceMatch", errors);
  const statusValue = value.status;
  const statusValid = has(value, "status") &&
    checkEnum(statusValue, STATUSES, "referenceMatch.status", errors);
  const matchesValue = value.matches;
  const matchesValid = Array.isArray(matchesValue);
  if (has(value, "matches") && !matchesValid) {
    add(errors, "INVALID_TYPE", "referenceMatch.matches");
  }
  const matches: unknown[] = matchesValid ? matchesValue : [];
  const counterValues = COUNTER_FIELDS.map((field) => value[field]);
  let countersValid = true;
  for (const field of COUNTER_FIELDS) {
    if (!has(value, field)) {
      countersValid = false;
      continue;
    }
    if (!checkCounter(value[field], "referenceMatch." + field, errors)) {
      countersValid = false;
    }
  }
  const validScores = new Map<number, number>();
  if (matchesValid) {
    matches.forEach((match, index) => {
      const path = "referenceMatch.matches." + index;
      if (!isRecord(match)) {
        add(errors, "INCONSISTENT_REFERENCE_MATCH", path);
        return;
      }
      if (typeof match.lookId !== "string") {
        add(errors, "INVALID_TYPE", path + ".lookId");
      } else if (!ID_PATTERN.test(match.lookId)) {
        add(errors, "INVALID_IDENTIFIER", path + ".lookId");
      }
      if (typeof match.score !== "number" || !Number.isFinite(match.score)) {
        add(errors, "INVALID_TYPE", path + ".score");
      } else if (match.score < 0 || match.score > 100) {
        add(errors, "NUMBER_OUT_OF_RANGE", path + ".score");
      } else {
        validScores.set(index, match.score);
      }
    });
    for (let index = 1; index < matches.length; index += 1) {
      const previousScore = validScores.get(index - 1);
      const currentScore = validScores.get(index);
      if (previousScore !== undefined && currentScore !== undefined &&
        previousScore < currentScore) {
        add(errors, "INCONSISTENT_REFERENCE_MATCH",
          "referenceMatch.matches." + index + ".score");
      }
    }
  }
  if (statusValid && typeof statusValue === "string" && matchesValid) {
    if (statusValue !== "OK" && matches.length !== 0) {
      add(errors, "INCONSISTENT_REFERENCE_MATCH", "referenceMatch.matches");
    }
    if (statusValue === "OK" && matches.length === 0) {
      add(errors, "INCONSISTENT_REFERENCE_MATCH", "referenceMatch.matches");
    }
    const eligibleLabels = value.eligibleLabels;
    if (statusValue === "OK" && countersValid &&
      typeof eligibleLabels === "number" && eligibleLabels === 0) {
      add(errors, "INCONSISTENT_REFERENCE_MATCH", "referenceMatch.eligibleLabels");
    }
  }
  if (countersValid) {
    const [total, eligible, holdout, notConfirmed, duplicate] = counterValues;
    if (typeof total === "number" && typeof eligible === "number" &&
      typeof holdout === "number" && typeof notConfirmed === "number" &&
      typeof duplicate === "number" &&
      total !== eligible + holdout + notConfirmed + duplicate) {
      add(errors, "INCONSISTENT_REFERENCE_MATCH", "referenceMatch");
    }
  }
  return !errors.some((error) =>
    error.path.startsWith("referenceMatch") &&
    error.code === "INCONSISTENT_REFERENCE_MATCH"
  );
}
function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item)) as T;
  }
  if (isRecord(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = cloneValue(item);
    }
    return result as T;
  }
  return value;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

function sortErrors(errors: ExpertDecisionContextError[]): void {
  const rank = new Map(
    EXPERT_DECISION_CONTEXT_ERROR_CODES.map((code, index) => [code, index]),
  );
  errors.sort((left, right) => {
    const difference = (rank.get(left.code) ?? 0) - (rank.get(right.code) ?? 0);
    if (difference !== 0) return difference;
    return left.path.localeCompare(right.path);
  });
}

export function validateExpertDecisionContext(
  input: unknown,
): ExpertDecisionContextValidation {
  const errors: ExpertDecisionContextError[] = [];
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }
  checkKeys(input, ROOT_FIELDS, ROOT_FIELDS, "", errors);
  if (has(input, "schemaVersion")) {
    if (typeof input.schemaVersion !== "number" ||
      !Number.isFinite(input.schemaVersion)) {
      add(errors, "INVALID_TYPE", "schemaVersion");
    } else if (input.schemaVersion !== 1) {
      add(errors, "SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
    }
  }
  if (has(input, "contextId")) {
    if (typeof input.contextId !== "string") {
      add(errors, "INVALID_TYPE", "contextId");
    } else if (!ID_PATTERN.test(input.contextId)) {
      add(errors, "INVALID_IDENTIFIER", "contextId");
    }
  }
  if (has(input, "createdAt")) {
    if (typeof input.createdAt !== "string") {
      add(errors, "INVALID_TYPE", "createdAt");
    } else if (!TIMESTAMP_PATTERN.test(input.createdAt) ||
      !Number.isFinite(Date.parse(input.createdAt))) {
      add(errors, "INVALID_TIMESTAMP", "createdAt");
    }
  }
  if (has(input, "targetSummary") && isRecord(input.targetSummary)) {
    const targetErrors: ExpertDecisionContextError[] = [];
    validateTarget(input.targetSummary, targetErrors);
    errors.push(...targetErrors);
  } else if (has(input, "targetSummary")) {
    add(errors, "INVALID_TARGET_SUMMARY", "targetSummary");
  }
  if (has(input, "diagnosis")) {
    if (!isRecord(input.diagnosis)) {
      add(errors, "INVALID_DIAGNOSIS", "diagnosis");
    } else {
      const result = validateCurrentHairDiagnosis(input.diagnosis);
      for (const error of result.errors) {
        add(
          errors,
          "INVALID_DIAGNOSIS",
          error.path === "root" ? "diagnosis" : "diagnosis." + error.path,
        );
      }
    }
  }
  if (has(input, "referenceMatch") && isRecord(input.referenceMatch)) {
    const referenceErrors: ExpertDecisionContextError[] = [];
    validateReference(input.referenceMatch, referenceErrors);
    errors.push(...referenceErrors);
  } else if (has(input, "referenceMatch")) {
    add(errors, "INCONSISTENT_REFERENCE_MATCH", "referenceMatch");
  }
  if (has(input, "greyStrategy")) {
    checkEnum(input.greyStrategy, GREY_STRATEGIES, "greyStrategy", errors);
  }
  if (has(input, "constraints")) {
    if (!isRecord(input.constraints)) {
      add(errors, "INVALID_TYPE", "constraints");
    } else {
      checkKeys(
        input.constraints,
        CONSTRAINT_FIELDS,
        CONSTRAINT_FIELDS,
        "constraints",
        errors,
      );
      for (const field of ["allowBleach", "allowPermanentColor"] as const) {
        if (has(input.constraints, field)) {
          checkEnum(input.constraints[field], PERMISSIONS,
            "constraints." + field, errors);
        }
      }
      if (has(input.constraints, "strandTestStatus")) {
        checkEnum(input.constraints.strandTestStatus, STRAND_STATUSES,
          "constraints.strandTestStatus", errors);
      }
      if (has(input.constraints, "maxProcessingMinutes")) {
        const value = input.constraints.maxProcessingMinutes;
        if (value !== null) {
          if (typeof value !== "number" || !Number.isFinite(value)) {
            add(errors, "INVALID_TYPE", "constraints.maxProcessingMinutes");
          } else if (!Number.isInteger(value) || value < 15 || value > 480) {
            add(errors, "NUMBER_OUT_OF_RANGE",
              "constraints.maxProcessingMinutes");
          }
        }
      }
    }
  }
  sortErrors(errors);
  return { valid: errors.length === 0, errors };
}

function assertValid(input: unknown): asserts input is ExpertDecisionContext {
  const validation = validateExpertDecisionContext(input);
  if (!validation.valid) {
    const first = validation.errors[0];
    if (first === undefined) throw new Error("INVALID_EXPERT_DECISION_CONTEXT");
    throw new Error(first.code + " at " + first.path);
  }
}

export function createExpertDecisionContext(
  input: unknown,
): Readonly<ExpertDecisionContext> {
  assertValid(input);
  return deepFreeze(cloneValue(input));
}

export function assessExpertDecisionContext(
  context: ExpertDecisionContext,
): ExpertDecisionContextAssessment {
  assertValid(context);
  const diagnosisAssessment: CurrentHairDiagnosisAssessment =
    assessCurrentHairDiagnosis(context.diagnosis);
  const diagnosisSummary = summarizeCurrentHairDiagnosis(context.diagnosis);
  const blockers: ExpertDecisionContextBlocker[] = [];
  const addBlocker = (blocker: ExpertDecisionContextBlocker): void => {
    blockers.push(blocker);
  };
  if (!context.targetSummary.employeeConfirmed) addBlocker("TARGET_NOT_CONFIRMED");
  if (context.targetSummary.level === null) addBlocker("TARGET_LEVEL_ABSENT");
  if (!context.diagnosis.employeeConfirmed) addBlocker("DIAGNOSIS_NOT_CONFIRMED");
  if (diagnosisAssessment.status === "NEEDS_EMPLOYEE_READING") {
    addBlocker("DIAGNOSIS_NEEDS_EMPLOYEE_READING");
  }
  if (diagnosisAssessment.status === "NEEDS_SAFETY_REVIEW") {
    addBlocker("DIAGNOSIS_NEEDS_SAFETY_REVIEW");
  }
  if (context.greyStrategy === "UNDECIDED") addBlocker("GREY_STRATEGY_UNDECIDED");
  if (context.constraints.strandTestStatus === "FAILED") {
    addBlocker("STRAND_TEST_FAILED");
  }
  const warnings: ExpertDecisionContextWarning[] = [];
  const addWarning = (warning: ExpertDecisionContextWarning): void => {
    warnings.push(warning);
  };
  const matches = context.referenceMatch.matches;
  const firstMatch = matches[0];
  if (firstMatch === undefined) addWarning("REFERENCE_EVIDENCE_ABSENT");
  else if (firstMatch.score < 70) addWarning("REFERENCE_EVIDENCE_WEAK");
  if (context.constraints.allowBleach === "UNDECIDED") {
    addWarning("BLEACH_PERMISSION_UNDECIDED");
  }
  if (context.constraints.allowPermanentColor === "UNDECIDED") {
    addWarning("PERMANENT_COLOR_PERMISSION_UNDECIDED");
  }
  if (context.constraints.strandTestStatus === "NOT_DONE" ||
    context.constraints.strandTestStatus === "UNKNOWN") {
    addWarning("STRAND_TEST_NOT_DONE");
  }
  const currentLevel = diagnosisSummary.currentLevel;
  const targetLevel = context.targetSummary.level;
  if (currentLevel !== null && targetLevel !== null) {
    const delta = targetLevel - currentLevel;
    if (delta > 3) addWarning("LARGE_LIFT_GAP");
    if (delta < -2) addWarning("LARGE_DEPOSIT_GAP");
  }
  if (diagnosisSummary.levelSpread !== null && diagnosisSummary.levelSpread >= 2) {
    addWarning("HIGH_ZONE_VARIATION");
  }
  if ([diagnosisSummary.artificialColorPresent, diagnosisSummary.bleachPresent,
    diagnosisSummary.hennaPresent, diagnosisSummary.metallicSaltsPresent]
    .some((present) => present === true)) {
    addWarning("CHEMICAL_HISTORY_PRESENT");
  }
  if (diagnosisSummary.resistantGrey === "YES" &&
    diagnosisSummary.rootGreyPercent !== null &&
    diagnosisSummary.rootGreyPercent > 0) {
    addWarning("RESISTANT_GREY_PRESENT");
  }
  if (diagnosisSummary.greyBand === "NONE" &&
    context.greyStrategy !== "NO_COVERAGE" &&
    context.greyStrategy !== "UNDECIDED") {
    addWarning("GREY_STRATEGY_WITHOUT_GREY");
  }
  const orderedBlockers = EXPERT_DECISION_CONTEXT_BLOCKERS.filter(
    (item) => blockers.includes(item),
  );
  const orderedWarnings = EXPERT_DECISION_CONTEXT_WARNINGS.filter(
    (item) => warnings.includes(item),
  );
  const safetyRequired = orderedBlockers.includes("DIAGNOSIS_NEEDS_SAFETY_REVIEW") ||
    orderedBlockers.includes("STRAND_TEST_FAILED");
  const status = safetyRequired
    ? "NEEDS_SAFETY_REVIEW"
    : orderedBlockers.length > 0
      ? "NEEDS_EMPLOYEE_INPUT"
      : "READY_FOR_SERVICE_DECISION";
  return { status, blockers: orderedBlockers, warnings: orderedWarnings };
}

export function summarizeExpertDecisionContext(
  context: ExpertDecisionContext,
): ExpertDecisionContextSummary {
  assertValid(context);
  const assessment = assessExpertDecisionContext(context);
  const diagnosis = summarizeCurrentHairDiagnosis(context.diagnosis);
  const targetLevel = context.targetSummary.level;
  const currentLevel = diagnosis.currentLevel;
  const rawDelta = currentLevel === null || targetLevel === null
    ? null
    : Math.round((targetLevel - currentLevel + Number.EPSILON) * 10) / 10;
  const levelDelta = rawDelta !== null && Object.is(rawDelta, -0) ? 0 : rawDelta;
  const levelDirection = levelDelta === null
    ? "UNKNOWN"
    : levelDelta > 0.5
      ? "LIFT"
      : levelDelta < -0.5
        ? "DEPOSIT"
        : "SAME";
  const strategy = context.greyStrategy;
  const greyCoverageIntent = strategy === "FULL_COVERAGE"
    ? "REQUIRED"
    : strategy === "BLENDING" || strategy === "PARTIAL_COVERAGE"
      ? "OPTIONAL"
      : strategy === "NO_COVERAGE"
        ? "NONE"
        : "UNDECIDED";
  const best = context.referenceMatch.matches[0] ?? null;
  const referenceEvidence = best === null
    ? "ABSENT"
    : best.score >= 85
      ? "STRONG"
      : best.score >= 70
        ? "MODERATE"
        : "WEAK";
  const spread = diagnosis.levelSpread;
  const zoneVariation = spread === null
    ? "UNKNOWN"
    : spread >= 2
      ? "HIGH"
      : spread >= 1
        ? "MODERATE"
        : "LOW";
  const history = [
    diagnosis.artificialColorPresent,
    diagnosis.bleachPresent,
    diagnosis.hennaPresent,
    diagnosis.metallicSaltsPresent,
  ];
  const chemicalHistoryPresent = history.some((value) => value === true)
    ? true
    : history.some((value) => value === null)
      ? null
      : false;
  return {
    levelDirection,
    levelDelta,
    currentLevel,
    targetLevel,
    rootGreyPercent: diagnosis.rootGreyPercent,
    greyBand: diagnosis.greyBand,
    greyStrategy: strategy,
    greyCoverageIntent,
    referenceEvidence,
    bestReferenceLookId: best?.lookId ?? null,
    bestReferenceScore: best?.score ?? null,
    zoneVariation,
    chemicalHistoryPresent,
    safetyReviewRequired: assessment.status === "NEEDS_SAFETY_REVIEW",
    employeeInputRequired: assessment.status === "NEEDS_EMPLOYEE_INPUT",
  };
}
