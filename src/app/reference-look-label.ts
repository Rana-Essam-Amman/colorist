import type { TargetSummary } from "./target-observation.js";

export const REFERENCE_LOOK_LABEL_SPLITS = ["TRAIN", "HOLDOUT"] as const;
export const REFERENCE_LOOK_LABEL_STATUSES = [
  "UNLABELED",
  "PROPOSED",
  "CONFIRMED",
  "DISPUTED",
] as const;
export const REFERENCE_LOOK_LABEL_PROVENANCE = [
  "HUMAN_EMPLOYEE",
  "OPEN_SOURCE_MODEL",
  "EXTERNAL_TEACHER",
  "DETERMINISTIC_MEASUREMENT",
] as const;
export const REFERENCE_LOOK_LABEL_ERROR_CODES = [
  "INPUT_NOT_OBJECT",
  "UNKNOWN_FIELD",
  "REQUIRED_FIELD_ABSENT",
  "INVALID_TYPE",
  "SCHEMA_VERSION_UNSUPPORTED",
  "INVALID_LOOK_IDENTIFIER",
  "SPLIT_MISMATCH",
  "INVALID_ENUM_VALUE",
  "INVALID_IDENTIFIER",
  "INVALID_TIMESTAMP",
  "NUMBER_OUT_OF_RANGE",
  "DUPLICATE_VALUE",
  "OBSERVATION_REQUIRED",
  "OBSERVATION_NOT_ALLOWED",
  "TARGET_SUMMARY_REQUIRED",
  "TARGET_SUMMARY_NOT_ALLOWED",
  "TARGET_SUMMARY_MISMATCH",
  "CONFIRMATION_MISMATCH",
  "REVIEWER_COUNT_MISMATCH",
  "AGREEMENT_MISMATCH",
  "PROVENANCE_REQUIRED",
  "PROVENANCE_NOT_ALLOWED",
  "ADAPTER_IDENTIFIER_REQUIRED",
  "ADAPTER_IDENTIFIER_NOT_ALLOWED",
  "ADAPTER_VERSION_NOT_ALLOWED",
  "LABEL_TIMESTAMP_REQUIRED",
  "LABEL_TIMESTAMP_NOT_ALLOWED",
  "CONFIDENCE_REQUIRED",
  "CONFIDENCE_NOT_ALLOWED",
] as const;

export type ReferenceLookSplit = (typeof REFERENCE_LOOK_LABEL_SPLITS)[number];
export type ReferenceLookLabelStatus = (typeof REFERENCE_LOOK_LABEL_STATUSES)[number];
export type ReferenceLookLabelProvenance =
  (typeof REFERENCE_LOOK_LABEL_PROVENANCE)[number];
export type ReferenceLookLabelErrorCode =
  (typeof REFERENCE_LOOK_LABEL_ERROR_CODES)[number];

export interface ReferenceLookTargetSummary extends Omit<TargetSummary, "source"> {
  source: "REFERENCE_LOOK";
  targetReferenceId: string;
}

export interface ReferenceLookLabel {
  schemaVersion: 1;
  lookId: string;
  split: ReferenceLookSplit;
  labelStatus: ReferenceLookLabelStatus;
  observationId: string | null;
  targetSummary: ReferenceLookTargetSummary | null;
  labelConfidence: number | null;
  reviewerCount: number;
  agreementScore: number | null;
  labeledAt: string | null;
  labelProvenance: ReferenceLookLabelProvenance | null;
  adapterId: string | null;
  adapterVersion: string | null;
}

export interface ReferenceLookLabelError {
  code: ReferenceLookLabelErrorCode;
  path: string;
}

export interface ReferenceLookLabelValidation {
  valid: boolean;
  errors: ReferenceLookLabelError[];
}

export interface ReferenceLookLabelCoverage {
  totalLooks: number;
  presentLooks: number;
  missingLookIds: string[];
  duplicateLookIds: string[];
  trainConfirmed: number;
  trainProposed: number;
  trainDisputed: number;
  trainUnlabeledOrMissing: number;
  holdoutConfirmed: number;
  holdoutProposed: number;
  holdoutDisputed: number;
  holdoutUnlabeledOrMissing: number;
  trainCoveragePercent: number;
  holdoutCoveragePercent: number;
  overallConfirmedPercent: number;
  trainingReady: boolean;
  evaluationReady: boolean;
}

const ROOT_FIELDS = [
  "schemaVersion", "lookId", "split", "labelStatus", "observationId",
  "targetSummary", "labelConfidence", "reviewerCount", "agreementScore",
  "labeledAt", "labelProvenance", "adapterId", "adapterVersion",
] as const;
const SUMMARY_FIELDS = [
  "source", "targetReferenceId", "level", "reflections", "warmth",
  "saturation", "contrast", "employeeConfirmed",
] as const;
const identifierPattern = /^[A-Za-z0-9_-]+$/;
const versionPattern = /^(?=.*[A-Za-z0-9])[A-Za-z0-9._-]+$/;
const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const errorRank = new Map(
  REFERENCE_LOOK_LABEL_ERROR_CODES.map((code, index) => [code, index]),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLabelStatus(value: unknown): value is ReferenceLookLabelStatus {
  return value === "UNLABELED" ||
    value === "PROPOSED" ||
    value === "CONFIRMED" ||
    value === "DISPUTED";
}

function addError(
  errors: ReferenceLookLabelError[],
  code: ReferenceLookLabelErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function checkFields(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: ReferenceLookLabelError[],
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

function checkIdentifier(
  value: unknown,
  path: string,
  errors: ReferenceLookLabelError[],
): boolean {
  if (typeof value !== "string") {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  if (!identifierPattern.test(value)) {
    addError(errors, "INVALID_IDENTIFIER", path);
    return false;
  }
  return true;
}

function checkTimestamp(
  value: unknown,
  path: string,
  errors: ReferenceLookLabelError[],
): boolean {
  if (typeof value !== "string") {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  if (!timestampPattern.test(value) || !Number.isFinite(Date.parse(value))) {
    addError(errors, "INVALID_TIMESTAMP", path);
    return false;
  }
  return true;
}

function checkNumber(
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
  errors: ReferenceLookLabelError[],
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

function checkEnum(
  value: unknown,
  allowed: readonly string[],
  path: string,
  errors: ReferenceLookLabelError[],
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

function checkSummary(
  value: unknown,
  lookId: string,
  status: ReferenceLookLabelStatus,
  errors: ReferenceLookLabelError[],
): void {
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", "targetSummary");
    return;
  }
  checkFields(value, SUMMARY_FIELDS, SUMMARY_FIELDS, "targetSummary", errors);
  const validSource = Object.prototype.hasOwnProperty.call(value, "source") &&
    checkEnum(value.source, ["REFERENCE_LOOK"], "targetSummary.source", errors);
  const validRef = Object.prototype.hasOwnProperty.call(value, "targetReferenceId") &&
    checkIdentifier(value.targetReferenceId, "targetSummary.targetReferenceId", errors);
  if (validSource && validRef &&
    (value.source !== "REFERENCE_LOOK" || value.targetReferenceId !== lookId)) {
    addError(errors, "TARGET_SUMMARY_MISMATCH", "targetSummary");
  }
  if (Object.prototype.hasOwnProperty.call(value, "level") && value.level !== null) {
    checkNumber(value.level, "targetSummary.level", 1, 10, errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "reflections")) {
    if (!Array.isArray(value.reflections)) {
      addError(errors, "INVALID_TYPE", "targetSummary.reflections");
    } else {
      if (value.reflections.length > 3) {
        addError(errors, "NUMBER_OUT_OF_RANGE", "targetSummary.reflections");
      }
      const seen = new Set<number>();
      value.reflections.forEach((item, index) => {
        const path = "targetSummary.reflections." + index;
        if (checkNumber(item, path, 0, 9, errors, true)) {
          if (seen.has(item)) addError(errors, "DUPLICATE_VALUE", path);
          seen.add(item);
        }
      });
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "warmth")) {
    checkEnum(value.warmth, ["COOL", "NEUTRAL", "WARM", "UNKNOWN"],
      "targetSummary.warmth", errors);
  }
  for (const field of ["saturation", "contrast"] as const) {
    if (Object.prototype.hasOwnProperty.call(value, field)) {
      checkEnum(value[field], ["LOW", "MEDIUM", "HIGH", "UNKNOWN"],
        "targetSummary." + field, errors);
    }
  }
  const hasConfirmation = Object.prototype.hasOwnProperty.call(value, "employeeConfirmed");
  const validConfirmation = hasConfirmation && typeof value.employeeConfirmed === "boolean";
  if (hasConfirmation && !validConfirmation) {
    addError(errors, "INVALID_TYPE", "targetSummary.employeeConfirmed");
  }
  if (status === "CONFIRMED" && value.level === null) {
    addError(errors, "TARGET_SUMMARY_MISMATCH", "targetSummary.level");
  }
  if (validConfirmation &&
    ((status === "PROPOSED" || status === "DISPUTED") &&
      value.employeeConfirmed !== false ||
      status === "CONFIRMED" && value.employeeConfirmed !== true)) {
    addError(errors, "CONFIRMATION_MISMATCH", "targetSummary.employeeConfirmed");
  }
}

function validateStatus(
  input: Record<string, unknown>,
  status: ReferenceLookLabelStatus,
  errors: ReferenceLookLabelError[],
): void {
  const active = status !== "UNLABELED";
  const nullableFields = [
    ["observationId", "OBSERVATION_REQUIRED", "OBSERVATION_NOT_ALLOWED"],
    ["targetSummary", "TARGET_SUMMARY_REQUIRED", "TARGET_SUMMARY_NOT_ALLOWED"],
    ["labelConfidence", "CONFIDENCE_REQUIRED", "CONFIDENCE_NOT_ALLOWED"],
    ["labeledAt", "LABEL_TIMESTAMP_REQUIRED", "LABEL_TIMESTAMP_NOT_ALLOWED"],
    ["labelProvenance", "PROVENANCE_REQUIRED", "PROVENANCE_NOT_ALLOWED"],
  ] as const;
  for (const [field, requiredCode, forbiddenCode] of nullableFields) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) {
      if (active) addError(errors, requiredCode, field);
      continue;
    }
    if (active && input[field] === null) addError(errors, requiredCode, field);
    if (!active && input[field] !== null) addError(errors, forbiddenCode, field);
  }

  if (status === "UNLABELED") {
    if (Object.prototype.hasOwnProperty.call(input, "reviewerCount") &&
      input.reviewerCount !== 0) {
      addError(errors, "REVIEWER_COUNT_MISMATCH", "reviewerCount");
    }
    if (Object.prototype.hasOwnProperty.call(input, "agreementScore") &&
      input.agreementScore !== null) {
      addError(errors, "AGREEMENT_MISMATCH", "agreementScore");
    }
    if (Object.prototype.hasOwnProperty.call(input, "adapterId") &&
      input.adapterId !== null) {
      addError(errors, "ADAPTER_IDENTIFIER_NOT_ALLOWED", "adapterId");
    }
    if (Object.prototype.hasOwnProperty.call(input, "adapterVersion") &&
      input.adapterVersion !== null) {
      addError(errors, "ADAPTER_VERSION_NOT_ALLOWED", "adapterVersion");
    }
  }
  if (status === "CONFIRMED" && typeof input.reviewerCount === "number" &&
    input.reviewerCount < 1) {
    addError(errors, "REVIEWER_COUNT_MISMATCH", "reviewerCount");
  }
  if (status === "DISPUTED") {
    if (typeof input.reviewerCount === "number" && input.reviewerCount < 2) {
      addError(errors, "REVIEWER_COUNT_MISMATCH", "reviewerCount");
    }
    if (input.agreementScore === null ||
      typeof input.agreementScore === "number" && input.agreementScore >= 1) {
      addError(errors, "AGREEMENT_MISMATCH", "agreementScore");
    }
  }
}

function isReferenceLookLabel(value: unknown): value is ReferenceLookLabel {
  return isRecord(value) &&
    value.schemaVersion === 1 &&
    typeof value.lookId === "string" &&
    (REFERENCE_LOOK_LABEL_STATUSES as readonly unknown[]).includes(value.labelStatus);
}

export function deriveReferenceLookSplit(lookId: string): ReferenceLookSplit {
  if (typeof lookId !== "string" ||
    !/^LOOK-(?:00[1-9]|0[12]\d|030)$/.test(lookId)) {
    throw new Error("INVALID_LOOK_IDENTIFIER:lookId");
  }
  return Number(lookId.slice(5)) <= 20 ? "TRAIN" : "HOLDOUT";
}

export function validateReferenceLookLabel(
  input: unknown,
): ReferenceLookLabelValidation {
  const errors: ReferenceLookLabelError[] = [];
  if (!isRecord(input)) {
    return { valid: false, errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }] };
  }
  checkFields(input, ROOT_FIELDS, ROOT_FIELDS, "", errors);

  const validLookId = Object.prototype.hasOwnProperty.call(input, "lookId") &&
    typeof input.lookId === "string" &&
    /^LOOK-(?:00[1-9]|0[12]\d|030)$/.test(input.lookId);
  if (Object.prototype.hasOwnProperty.call(input, "lookId") && !validLookId) {
    addError(errors, "INVALID_LOOK_IDENTIFIER", "lookId");
  }
  if (Object.prototype.hasOwnProperty.call(input, "schemaVersion")) {
    if (typeof input.schemaVersion !== "number" || !Number.isFinite(input.schemaVersion)) {
      addError(errors, "INVALID_TYPE", "schemaVersion");
    } else if (input.schemaVersion !== 1) {
      addError(errors, "SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
    }
  }
  if (validLookId && Object.prototype.hasOwnProperty.call(input, "split") &&
    checkEnum(input.split, REFERENCE_LOOK_LABEL_SPLITS, "split", errors) &&
    input.split !== deriveReferenceLookSplit(String(input.lookId))) {
    addError(errors, "SPLIT_MISMATCH", "split");
  }

  const statusValue = input.labelStatus;
  const validStatus = Object.prototype.hasOwnProperty.call(input, "labelStatus") &&
    checkEnum(statusValue, REFERENCE_LOOK_LABEL_STATUSES, "labelStatus", errors);
  if (Object.prototype.hasOwnProperty.call(input, "observationId") &&
    input.observationId !== null) {
    checkIdentifier(input.observationId, "observationId", errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "adapterId") &&
    input.adapterId !== null) {
    checkIdentifier(input.adapterId, "adapterId", errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "adapterVersion") &&
    input.adapterVersion !== null) {
    if (typeof input.adapterVersion !== "string") {
      addError(errors, "INVALID_TYPE", "adapterVersion");
    } else if (!versionPattern.test(input.adapterVersion)) {
      addError(errors, "INVALID_IDENTIFIER", "adapterVersion");
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "labelConfidence") &&
    input.labelConfidence !== null) {
    checkNumber(input.labelConfidence, "labelConfidence", 0, 1, errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "reviewerCount")) {
    checkNumber(input.reviewerCount, "reviewerCount", 0, Number.MAX_SAFE_INTEGER,
      errors, true);
  }
  if (Object.prototype.hasOwnProperty.call(input, "agreementScore") &&
    input.agreementScore !== null) {
    checkNumber(input.agreementScore, "agreementScore", 0, 1, errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "labeledAt") &&
    input.labeledAt !== null) {
    checkTimestamp(input.labeledAt, "labeledAt", errors);
  }
  const validProvenance = Object.prototype.hasOwnProperty.call(input, "labelProvenance") &&
    input.labelProvenance !== null &&
    checkEnum(input.labelProvenance, REFERENCE_LOOK_LABEL_PROVENANCE,
      "labelProvenance", errors);

  if (validStatus && isLabelStatus(statusValue) && validLookId &&
    Object.prototype.hasOwnProperty.call(input, "targetSummary") &&
    input.targetSummary !== null) {
    checkSummary(input.targetSummary, String(input.lookId), statusValue, errors);
  } else if (Object.prototype.hasOwnProperty.call(input, "targetSummary") &&
    input.targetSummary !== null && !isRecord(input.targetSummary)) {
    addError(errors, "INVALID_TYPE", "targetSummary");
  }

  if (validStatus && isLabelStatus(statusValue)) {
    validateStatus(input, statusValue, errors);
  }
  if (validProvenance) {
    if (input.labelProvenance === "HUMAN_EMPLOYEE") {
      if (Object.prototype.hasOwnProperty.call(input, "adapterId") &&
        input.adapterId !== null) {
        addError(errors, "ADAPTER_IDENTIFIER_NOT_ALLOWED", "adapterId");
      }
      if (Object.prototype.hasOwnProperty.call(input, "adapterVersion") &&
        input.adapterVersion !== null) {
        addError(errors, "ADAPTER_VERSION_NOT_ALLOWED", "adapterVersion");
      }
    } else if (
      (input.labelProvenance === "OPEN_SOURCE_MODEL" ||
        input.labelProvenance === "EXTERNAL_TEACHER" ||
        input.labelProvenance === "DETERMINISTIC_MEASUREMENT") &&
      (!Object.prototype.hasOwnProperty.call(input, "adapterId") ||
        input.adapterId === null)
    ) {
      addError(errors, "ADAPTER_IDENTIFIER_REQUIRED", "adapterId");
    }
  }
  if (validProvenance &&
    input.labelProvenance !== "HUMAN_EMPLOYEE" &&
    (!Object.prototype.hasOwnProperty.call(input, "adapterId") ||
      input.adapterId === null) &&
    Object.prototype.hasOwnProperty.call(input, "adapterVersion") &&
    input.adapterVersion !== null) {
    addError(errors, "ADAPTER_VERSION_NOT_ALLOWED", "adapterVersion");
  }

  errors.sort((left, right) => {
    const rank = (errorRank.get(left.code) ?? 0) -
      (errorRank.get(right.code) ?? 0);
    if (rank !== 0) return rank;
    return left.path < right.path ? -1 : left.path > right.path ? 1 : 0;
  });
  return { valid: errors.length === 0, errors };
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export function createReferenceLookLabel(
  input: unknown,
): Readonly<ReferenceLookLabel> {
  const result = validateReferenceLookLabel(input);
  if (!result.valid || !isReferenceLookLabel(input)) {
    const first = result.errors[0];
    throw new Error(first ? first.code + ":" + first.path : "invalid label:root");
  }
  return deepFreeze(structuredClone(input));
}

function allLookIds(): string[] {
  return Array.from({ length: 30 }, (_, index) =>
    "LOOK-" + String(index + 1).padStart(3, "0"));
}

function percent(count: number, total: number): number {
  return Math.round((count / total) * 1000) / 10;
}

export function summarizeReferenceLookLabelCoverage(
  labels: readonly ReferenceLookLabel[],
): ReferenceLookLabelCoverage {
  const firstById = new Map<string, ReferenceLookLabel>();
  const duplicates = new Set<string>();
  for (const label of labels) {
    if (firstById.has(label.lookId)) duplicates.add(label.lookId);
    else firstById.set(label.lookId, label);
  }
  const ids = allLookIds();
  const missingLookIds = ids.filter((id) => !firstById.has(id));
  const duplicateLookIds = [...duplicates].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  const train = ids.slice(0, 20);
  const holdout = ids.slice(20);
  const count = (splitIds: readonly string[], status: ReferenceLookLabelStatus) =>
    splitIds.filter((id) => firstById.get(id)?.labelStatus === status).length;
  const trainConfirmed = count(train, "CONFIRMED");
  const trainProposed = count(train, "PROPOSED");
  const trainDisputed = count(train, "DISPUTED");
  const holdoutConfirmed = count(holdout, "CONFIRMED");
  const holdoutProposed = count(holdout, "PROPOSED");
  const holdoutDisputed = count(holdout, "DISPUTED");
  return {
    totalLooks: 30,
    presentLooks: firstById.size,
    missingLookIds,
    duplicateLookIds,
    trainConfirmed,
    trainProposed,
    trainDisputed,
    trainUnlabeledOrMissing: 20 - trainConfirmed - trainProposed - trainDisputed,
    holdoutConfirmed,
    holdoutProposed,
    holdoutDisputed,
    holdoutUnlabeledOrMissing: 10 - holdoutConfirmed - holdoutProposed - holdoutDisputed,
    trainCoveragePercent: percent(trainConfirmed, 20),
    holdoutCoveragePercent: percent(holdoutConfirmed, 10),
    overallConfirmedPercent: percent(trainConfirmed + holdoutConfirmed, 30),
    trainingReady: trainConfirmed === 20 && duplicateLookIds.length === 0,
    evaluationReady: holdoutConfirmed === 10 && duplicateLookIds.length === 0,
  };
}

function selectConfirmed(
  labels: readonly ReferenceLookLabel[],
  split: ReferenceLookSplit,
): ReferenceLookLabel[] {
  const firstById = new Map<string, ReferenceLookLabel>();
  for (const label of labels) {
    if (!firstById.has(label.lookId)) firstById.set(label.lookId, label);
  }
  return [...firstById.values()]
    .filter((label) => label.split === split && label.labelStatus === "CONFIRMED")
    .sort((left, right) =>
      left.lookId < right.lookId ? -1 : left.lookId > right.lookId ? 1 : 0,
    );
}

export function selectTrainingLabels(
  labels: readonly ReferenceLookLabel[],
): ReferenceLookLabel[] {
  return selectConfirmed(labels, "TRAIN");
}

export function selectEvaluationLabels(
  labels: readonly ReferenceLookLabel[],
): ReferenceLookLabel[] {
  return selectConfirmed(labels, "HOLDOUT");
}
