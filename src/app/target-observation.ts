import { validateTargetAppearance, type TargetAppearance } from "./target-appearance.js";

export const TARGET_SOURCES = [
  "CLIENT_PHOTO",
  "REFERENCE_LOOK",
  "EMPLOYEE_DESCRIPTION",
  "SALON_RESULT",
] as const;

export const TARGET_PROVENANCE_KINDS = [
  "HUMAN_EMPLOYEE",
  "OPEN_SOURCE_MODEL",
  "EXTERNAL_TEACHER",
  "REFERENCE_DATASET",
  "DETERMINISTIC_MEASUREMENT",
] as const;

export const TARGET_TECHNIQUES = [
  "SOLID",
  "ROOT_MELT",
  "BALAYAGE",
  "OMBRE",
  "HIGHLIGHTS",
  "LOWLIGHTS",
  "MONEY_PIECE",
  "COLOR_BLOCK",
  "UNKNOWN",
] as const;

export const TARGET_QUALITY_STATUSES = [
  "READY_FOR_EMPLOYEE_CONFIRMATION",
  "NEEDS_BETTER_PHOTO",
  "NEEDS_EMPLOYEE_READING",
  "REJECTED",
] as const;

export const TARGET_QUALITY_REASONS = [
  "EMPLOYEE_REJECTED_OBSERVATION",
  "HAIR_COVERAGE_BELOW_THRESHOLD",
  "OCCLUSION_ABOVE_THRESHOLD",
  "POOR_LIGHTING_AND_UNRELIABLE_WHITE_BALANCE",
  "POOR_SHARPNESS",
  "SEGMENTATION_CONFIDENCE_BELOW_THRESHOLD",
  "ROOT_LEVEL_ABSENT",
  "MID_LEVEL_ABSENT",
  "ENDS_LEVEL_ABSENT",
  "ROOT_CONFIDENCE_BELOW_THRESHOLD",
  "MID_CONFIDENCE_BELOW_THRESHOLD",
  "ENDS_CONFIDENCE_BELOW_THRESHOLD",
  "PATTERN_TECHNIQUE_UNKNOWN",
  "PATTERN_CONFIDENCE_BELOW_THRESHOLD",
] as const;

export const TARGET_VALIDATION_ERROR_CODES = [
  "INPUT_NOT_OBJECT",
  "UNKNOWN_FIELD",
  "REQUIRED_FIELD_ABSENT",
  "INVALID_TYPE",
  "SCHEMA_VERSION_UNSUPPORTED",
  "INVALID_IDENTIFIER",
  "INVALID_TIMESTAMP",
  "TIMESTAMP_ORDER_INVALID",
  "INVALID_ENUM_VALUE",
  "NUMBER_OUT_OF_RANGE",
  "DUPLICATE_VALUE",
  "ADAPTER_IDENTIFIER_REQUIRED",
  "ADAPTER_IDENTIFIER_NOT_ALLOWED",
  "ADAPTER_VERSION_NOT_ALLOWED",
  "TARGET_REFERENCE_REQUIRED",
  "CONFIRMATION_TIMESTAMP_REQUIRED",
  "CONFIRMATION_TIMESTAMP_NOT_ALLOWED",
  "CORRECTION_LEVEL_REQUIRED",
  "CORRECTION_LEVEL_NOT_ALLOWED",
  "REASON_CODE_REQUIRED",
  "REASON_CODE_NOT_ALLOWED",
  "TARGET_APPEARANCE_INVALID",
] as const;

export type TargetSource = (typeof TARGET_SOURCES)[number];
export type TargetProvenanceKind = (typeof TARGET_PROVENANCE_KINDS)[number];
export type TargetTechnique = (typeof TARGET_TECHNIQUES)[number];
export type TargetQualityStatus = (typeof TARGET_QUALITY_STATUSES)[number];
export type TargetQualityReason = (typeof TARGET_QUALITY_REASONS)[number];
export type TargetValidationErrorCode = (typeof TARGET_VALIDATION_ERROR_CODES)[number];
export type TargetZoneName = "root" | "mid" | "ends";

export interface TargetObservationZone {
  level: number | null;
  reflections: number[];
  warmth: "COOL" | "NEUTRAL" | "WARM" | "UNKNOWN";
  saturation: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  contrast: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  confidence: number;
  measuredLab: { l: number; a: number; b: number } | null;
  clusterSharePercent: number | null;
}

export interface TargetObservation {
  schemaVersion: 1;
  observationId: string;
  createdAt: string;
  targetSource: TargetSource;
  provenanceKind: TargetProvenanceKind;
  adapterId: string | null;
  adapterVersion: string | null;
  targetReferenceId: string | null;
  targetAppearance?: TargetAppearance;
  imageQuality: {
    lighting: "GOOD" | "MIXED" | "POOR" | "UNKNOWN";
    whiteBalance: "RELIABLE" | "UNCERTAIN" | "UNRELIABLE" | "UNKNOWN";
    sharpness: "GOOD" | "ACCEPTABLE" | "POOR" | "UNKNOWN";
    hairCoveragePercent: number;
    occlusionPercent: number;
    segmentationConfidence: number | null;
  };
  pattern: {
    technique: TargetTechnique;
    placement:
      | "ALL_OVER"
      | "ROOT_FOCUSED"
      | "ENDS_FOCUSED"
      | "FACE_FRAME"
      | "PARTIAL"
      | "UNKNOWN";
    transition: "SEAMLESS" | "SOFT" | "DEFINED" | "UNKNOWN";
    patternConfidence: number;
  };
  zones: {
    root: TargetObservationZone;
    mid: TargetObservationZone;
    ends: TargetObservationZone;
  };
  confirmation: {
    status: "PROPOSED" | "CONFIRMED" | "CORRECTED" | "REJECTED";
    confirmedAt: string | null;
    correctedLevels: {
      root: number | null;
      mid: number | null;
      ends: number | null;
    };
    reasonCode:
      | "NONE"
      | "EMPLOYEE_JUDGMENT"
      | "CLIENT_REQUEST"
      | "STOCK_UNAVAILABLE"
      | "SAFETY"
      | "TIME"
      | "OTHER_CODED";
  };
}

export interface TargetValidationError {
  code: TargetValidationErrorCode;
  path: string;
}

export interface TargetValidationResult {
  valid: boolean;
  errors: TargetValidationError[];
}

export interface TargetQualityAssessment {
  status: TargetQualityStatus;
  reasons: TargetQualityReason[];
}

export interface TargetDepthRange { min: number; max: number; }

export interface TargetSummary {
  source: TargetSource;
  targetReferenceId: string | null;
  level: number | null;
  targetDepthRange?: TargetDepthRange | null;
  reflections: number[];
  warmth: TargetObservationZone["warmth"];
  saturation: TargetObservationZone["saturation"];
  contrast: TargetObservationZone["contrast"];
  employeeConfirmed: boolean;
  targetAppearance?: TargetAppearance;
}

const errorRank = new Map(
  TARGET_VALIDATION_ERROR_CODES.map((code, index) => [code, index]),
);
const zones: readonly TargetZoneName[] = ["root", "mid", "ends"];
const adapterRequiredKinds: readonly TargetProvenanceKind[] = [
  "OPEN_SOURCE_MODEL",
  "EXTERNAL_TEACHER",
  "DETERMINISTIC_MEASUREMENT",
];
const identifierPattern = /^[A-Za-z0-9_-]+$/;
const adapterVersionPattern = /^(?=.*[A-Za-z0-9])[A-Za-z0-9._-]+$/;
const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addError(
  errors: TargetValidationError[],
  code: TargetValidationErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function checkObject(
  value: Record<string, unknown>,
  path: string,
  allowed: readonly string[],
  required: readonly string[],
  errors: TargetValidationError[],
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

function isTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    timestampPattern.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function checkString(
  value: unknown,
  path: string,
  errors: TargetValidationError[],
): value is string {
  if (typeof value !== "string") {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  return true;
}

function checkEnum(
  value: unknown,
  values: readonly string[],
  path: string,
  errors: TargetValidationError[],
): boolean {
  if (typeof value !== "string") {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  if (!values.includes(value)) {
    addError(errors, "INVALID_ENUM_VALUE", path);
    return false;
  }
  return true;
}

function checkNumber(
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
  errors: TargetValidationError[],
  integer = false,
): boolean {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  if (
    value < minimum ||
    value > maximum ||
    (integer && !Number.isInteger(value))
  ) {
    addError(errors, "NUMBER_OUT_OF_RANGE", path);
    return false;
  }
  return true;
}

function checkNullableNumber(
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
  errors: TargetValidationError[],
): void {
  if (value !== null) {
    checkNumber(value, path, minimum, maximum, errors);
  }
}

function checkTimestamp(
  value: unknown,
  path: string,
  errors: TargetValidationError[],
): boolean {
  if (!isTimestamp(value)) {
    addError(
      errors,
      typeof value === "string" ? "INVALID_TIMESTAMP" : "INVALID_TYPE",
      path,
    );
    return false;
  }
  return true;
}

function checkIdentifier(
  value: unknown,
  path: string,
  errors: TargetValidationError[],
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

function validateZone(
  value: unknown,
  path: string,
  errors: TargetValidationError[],
): void {
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return;
  }
  const fields = [
    "level",
    "reflections",
    "warmth",
    "saturation",
    "contrast",
    "confidence",
    "measuredLab",
    "clusterSharePercent",
  ] as const;
  checkObject(value, path, fields, fields, errors);

  if (Object.prototype.hasOwnProperty.call(value, "level")) {
    checkNullableNumber(value.level, path + ".level", 1, 10, errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "reflections")) {
    if (!Array.isArray(value.reflections)) {
      addError(errors, "INVALID_TYPE", path + ".reflections");
    } else {
      const seen = new Set<number>();
      value.reflections.forEach((reflection, index) => {
        const itemPath = path + ".reflections." + index;
        if (
          checkNumber(reflection, itemPath, 0, 9, errors, true) &&
          seen.has(reflection)
        ) {
          addError(errors, "DUPLICATE_VALUE", itemPath);
        }
        if (typeof reflection === "number" && Number.isInteger(reflection)) {
          seen.add(reflection);
        }
      });
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "warmth")) {
    checkEnum(value.warmth, ["COOL", "NEUTRAL", "WARM", "UNKNOWN"], path + ".warmth", errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "saturation")) {
    checkEnum(
      value.saturation,
      ["LOW", "MEDIUM", "HIGH", "UNKNOWN"],
      path + ".saturation",
      errors,
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "contrast")) {
    checkEnum(
      value.contrast,
      ["LOW", "MEDIUM", "HIGH", "UNKNOWN"],
      path + ".contrast",
      errors,
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "confidence")) {
    checkNumber(value.confidence, path + ".confidence", 0, 1, errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "measuredLab")) {
    if (value.measuredLab !== null) {
      if (!isRecord(value.measuredLab)) {
        addError(errors, "INVALID_TYPE", path + ".measuredLab");
      } else {
        const labFields = ["l", "a", "b"] as const;
        checkObject(
          value.measuredLab,
          path + ".measuredLab",
          labFields,
          labFields,
          errors,
        );
        if (Object.prototype.hasOwnProperty.call(value.measuredLab, "l")) {
          checkNumber(value.measuredLab.l, path + ".measuredLab.l", 0, 100, errors);
        }
        if (Object.prototype.hasOwnProperty.call(value.measuredLab, "a")) {
          checkNumber(value.measuredLab.a, path + ".measuredLab.a", -128, 127, errors);
        }
        if (Object.prototype.hasOwnProperty.call(value.measuredLab, "b")) {
          checkNumber(value.measuredLab.b, path + ".measuredLab.b", -128, 127, errors);
        }
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "clusterSharePercent")) {
    checkNullableNumber(
      value.clusterSharePercent,
      path + ".clusterSharePercent",
      0,
      100,
      errors,
    );
  }
}

function validateImageQuality(value: unknown, errors: TargetValidationError[]): void {
  const path = "imageQuality";
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return;
  }
  const fields = [
    "lighting",
    "whiteBalance",
    "sharpness",
    "hairCoveragePercent",
    "occlusionPercent",
    "segmentationConfidence",
  ] as const;
  checkObject(value, path, fields, fields, errors);
  if (Object.prototype.hasOwnProperty.call(value, "lighting")) {
    checkEnum(value.lighting, ["GOOD", "MIXED", "POOR", "UNKNOWN"], path + ".lighting", errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "whiteBalance")) {
    checkEnum(
      value.whiteBalance,
      ["RELIABLE", "UNCERTAIN", "UNRELIABLE", "UNKNOWN"],
      path + ".whiteBalance",
      errors,
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "sharpness")) {
    checkEnum(
      value.sharpness,
      ["GOOD", "ACCEPTABLE", "POOR", "UNKNOWN"],
      path + ".sharpness",
      errors,
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "hairCoveragePercent")) {
    checkNumber(value.hairCoveragePercent, path + ".hairCoveragePercent", 0, 100, errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "occlusionPercent")) {
    checkNumber(value.occlusionPercent, path + ".occlusionPercent", 0, 100, errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "segmentationConfidence")) {
    checkNullableNumber(value.segmentationConfidence, path + ".segmentationConfidence", 0, 1, errors);
  }
}

function validatePattern(value: unknown, errors: TargetValidationError[]): void {
  const path = "pattern";
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return;
  }
  const fields = ["technique", "placement", "transition", "patternConfidence"] as const;
  checkObject(value, path, fields, fields, errors);
  if (Object.prototype.hasOwnProperty.call(value, "technique")) {
    checkEnum(value.technique, TARGET_TECHNIQUES, path + ".technique", errors);
  }
  if (Object.prototype.hasOwnProperty.call(value, "placement")) {
    checkEnum(
      value.placement,
      ["ALL_OVER", "ROOT_FOCUSED", "ENDS_FOCUSED", "FACE_FRAME", "PARTIAL", "UNKNOWN"],
      path + ".placement",
      errors,
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "transition")) {
    checkEnum(
      value.transition,
      ["SEAMLESS", "SOFT", "DEFINED", "UNKNOWN"],
      path + ".transition",
      errors,
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "patternConfidence")) {
    checkNumber(value.patternConfidence, path + ".patternConfidence", 0, 1, errors);
  }
}

function validateConfirmation(value: unknown, errors: TargetValidationError[]): void {
  const path = "confirmation";
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return;
  }
  const fields = ["status", "confirmedAt", "correctedLevels", "reasonCode"] as const;
  checkObject(value, path, fields, fields, errors);

  const validStatus = Object.prototype.hasOwnProperty.call(value, "status")
    ? checkEnum(value.status, ["PROPOSED", "CONFIRMED", "CORRECTED", "REJECTED"], path + ".status", errors)
    : false;
  if (Object.prototype.hasOwnProperty.call(value, "confirmedAt")) {
    if (value.confirmedAt !== null) {
      checkTimestamp(value.confirmedAt, path + ".confirmedAt", errors);
    }
  }
  const corrected = value.correctedLevels;
  let correctedObjectValid = false;
  let hasAnyCorrection = false;
  let correctedAllNull = false;
  if (Object.prototype.hasOwnProperty.call(value, "correctedLevels")) {
    if (!isRecord(corrected)) {
      addError(errors, "INVALID_TYPE", path + ".correctedLevels");
    } else {
      correctedObjectValid = true;
      checkObject(
        corrected,
        path + ".correctedLevels",
        zones,
        zones,
        errors,
      );
      correctedAllNull = zones.every(
        (zone) =>
          Object.prototype.hasOwnProperty.call(corrected, zone) &&
          corrected[zone] === null,
      );
      for (const zone of zones) {
        if (!Object.prototype.hasOwnProperty.call(corrected, zone)) continue;
        const level = corrected[zone];
        if (level !== null) {
          hasAnyCorrection = true;
          checkNumber(level, path + ".correctedLevels." + zone, 1, 10, errors);
        }
      }
    }
  }
  const validReason = Object.prototype.hasOwnProperty.call(value, "reasonCode")
    ? checkEnum(
        value.reasonCode,
        [
          "NONE",
          "EMPLOYEE_JUDGMENT",
          "CLIENT_REQUEST",
          "STOCK_UNAVAILABLE",
          "SAFETY",
          "TIME",
          "OTHER_CODED",
        ],
        path + ".reasonCode",
        errors,
      )
    : false;

  if (!validStatus) return;
  const status = value.status;
  if (status === "PROPOSED") {
    if (value.confirmedAt !== null && Object.prototype.hasOwnProperty.call(value, "confirmedAt")) {
      addError(errors, "CONFIRMATION_TIMESTAMP_NOT_ALLOWED", path + ".confirmedAt");
    }
    if (hasAnyCorrection) {
      addError(errors, "CORRECTION_LEVEL_NOT_ALLOWED", path + ".correctedLevels");
    }
    if (validReason && value.reasonCode !== "NONE") {
      addError(errors, "REASON_CODE_NOT_ALLOWED", path + ".reasonCode");
    }
  } else if (status === "CONFIRMED") {
    if (!Object.prototype.hasOwnProperty.call(value, "confirmedAt") || value.confirmedAt === null) {
      addError(errors, "CONFIRMATION_TIMESTAMP_REQUIRED", path + ".confirmedAt");
    }
    if (hasAnyCorrection) {
      addError(errors, "CORRECTION_LEVEL_NOT_ALLOWED", path + ".correctedLevels");
    }
    if (validReason && value.reasonCode !== "NONE") {
      addError(errors, "REASON_CODE_NOT_ALLOWED", path + ".reasonCode");
    }
  } else {
    if (!Object.prototype.hasOwnProperty.call(value, "confirmedAt") || value.confirmedAt === null) {
      addError(errors, "CONFIRMATION_TIMESTAMP_REQUIRED", path + ".confirmedAt");
    }
    if (status === "CORRECTED" &&
        (!Object.prototype.hasOwnProperty.call(value, "correctedLevels") ||
          (correctedObjectValid && correctedAllNull))) {
      addError(errors, "CORRECTION_LEVEL_REQUIRED", path + ".correctedLevels");
    }
    if (status === "REJECTED" && hasAnyCorrection) {
      addError(errors, "CORRECTION_LEVEL_NOT_ALLOWED", path + ".correctedLevels");
    }
    if (validReason && value.reasonCode === "NONE") {
      addError(errors, "REASON_CODE_REQUIRED", path + ".reasonCode");
    }
  }
}

export function validateTargetObservation(input: unknown): TargetValidationResult {
  const errors: TargetValidationError[] = [];
  if (!isRecord(input)) {
    return { valid: false, errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }] };
  }

  const rootFields = [
    "schemaVersion",
    "observationId",
    "createdAt",
    "targetSource",
    "provenanceKind",
    "adapterId",
    "adapterVersion",
    "targetReferenceId",
    "targetAppearance",
    "imageQuality",
    "pattern",
    "zones",
    "confirmation",
  ] as const;
  checkObject(
    input,
    "",
    rootFields,
    rootFields.filter((field) => field !== "targetAppearance"),
    errors,
  );

  if (Object.prototype.hasOwnProperty.call(input, "schemaVersion")) {
    if (typeof input.schemaVersion !== "number" || !Number.isFinite(input.schemaVersion)) {
      addError(errors, "INVALID_TYPE", "schemaVersion");
    } else if (input.schemaVersion !== 1) {
      addError(errors, "SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "observationId")) {
    checkIdentifier(input.observationId, "observationId", errors);
  }
  let createdAtValid = false;
  if (Object.prototype.hasOwnProperty.call(input, "createdAt")) {
    createdAtValid = checkTimestamp(input.createdAt, "createdAt", errors);
  }

  const targetSourceValid = Object.prototype.hasOwnProperty.call(input, "targetSource")
    ? checkEnum(input.targetSource, TARGET_SOURCES, "targetSource", errors)
    : false;
  const provenanceValid = Object.prototype.hasOwnProperty.call(input, "provenanceKind")
    ? checkEnum(input.provenanceKind, TARGET_PROVENANCE_KINDS, "provenanceKind", errors)
    : false;

  if (Object.prototype.hasOwnProperty.call(input, "adapterId")) {
    if (input.adapterId !== null) {
      checkIdentifier(input.adapterId, "adapterId", errors);
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "adapterVersion")) {
    if (input.adapterVersion !== null) {
      if (typeof input.adapterVersion !== "string") {
        addError(errors, "INVALID_TYPE", "adapterVersion");
      } else if (!adapterVersionPattern.test(input.adapterVersion)) {
        addError(errors, "INVALID_IDENTIFIER", "adapterVersion");
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "targetReferenceId")) {
    if (input.targetReferenceId !== null) {
      checkIdentifier(input.targetReferenceId, "targetReferenceId", errors);
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "targetAppearance")) {
    const appearance = validateTargetAppearance(input.targetAppearance);
    for (const error of appearance.errors) {
      addError(errors, "TARGET_APPEARANCE_INVALID", "targetAppearance." + error.path);
    }
  }

  if (provenanceValid) {
    if (adapterRequiredKinds.some((kind) => kind === input.provenanceKind) &&
        input.adapterId == null) {
      addError(errors, "ADAPTER_IDENTIFIER_REQUIRED", "adapterId");
    }
    if (input.provenanceKind === "HUMAN_EMPLOYEE" && input.adapterId !== null) {
      addError(errors, "ADAPTER_IDENTIFIER_NOT_ALLOWED", "adapterId");
    }
    if (input.provenanceKind === "HUMAN_EMPLOYEE" && input.adapterVersion !== null) {
      addError(errors, "ADAPTER_VERSION_NOT_ALLOWED", "adapterVersion");
    }
    if ((input.provenanceKind === "HUMAN_EMPLOYEE" || input.adapterId == null) &&
        input.adapterVersion !== null) {
      addError(errors, "ADAPTER_VERSION_NOT_ALLOWED", "adapterVersion");
    }
  }

  if (targetSourceValid && input.targetSource === "REFERENCE_LOOK" &&
      input.targetReferenceId == null) {
    addError(errors, "TARGET_REFERENCE_REQUIRED", "targetReferenceId");
  }

  if (Object.prototype.hasOwnProperty.call(input, "imageQuality")) {
    validateImageQuality(input.imageQuality, errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "pattern")) {
    validatePattern(input.pattern, errors);
  }
  if (Object.prototype.hasOwnProperty.call(input, "zones")) {
    if (!isRecord(input.zones)) {
      addError(errors, "INVALID_TYPE", "zones");
    } else {
      checkObject(input.zones, "zones", zones, zones, errors);
      for (const zone of zones) {
        if (Object.prototype.hasOwnProperty.call(input.zones, zone)) {
          validateZone(input.zones[zone], "zones." + zone, errors);
        }
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(input, "confirmation")) {
    validateConfirmation(input.confirmation, errors);
  }

  if (createdAtValid && isRecord(input.confirmation)) {
    const status = input.confirmation.status;
    const validStatus =
      typeof status === "string" &&
      ["PROPOSED", "CONFIRMED", "CORRECTED", "REJECTED"].includes(status);
    const confirmedAt = input.confirmation.confirmedAt;
    if (
      validStatus &&
      isTimestamp(confirmedAt) &&
      Date.parse(confirmedAt) < Date.parse(String(input.createdAt))
    ) {
      addError(errors, "TIMESTAMP_ORDER_INVALID", "confirmation.confirmedAt");
    }
  }

  errors.sort((left, right) => {
    const rankDifference =
      (errorRank.get(left.code) ?? 0) - (errorRank.get(right.code) ?? 0);
    return rankDifference || left.path.localeCompare(right.path);
  });
  return { valid: errors.length === 0, errors };
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

function isTargetObservation(value: unknown): value is TargetObservation {
  return validateTargetObservation(value).valid;
}

export function createTargetObservation(input: unknown): Readonly<TargetObservation> {
  const validation = validateTargetObservation(input);
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new Error(
      first ? first.code + ":" + first.path : "INVALID_TARGET_OBSERVATION:root",
    );
  }
  if (!isTargetObservation(input)) {
    throw new Error("INVALID_TARGET_OBSERVATION:root");
  }
  return deepFreeze(structuredClone(input));
}

export function effectiveZoneLevel(
  observation: TargetObservation,
  zone: TargetZoneName,
): number | null {
  return observation.confirmation.correctedLevels[zone] ??
    observation.zones[zone].level;
}

export function assessTargetObservationQuality(
  observation: TargetObservation,
): TargetQualityAssessment {
  if (observation.confirmation.status === "REJECTED") {
    return {
      status: "REJECTED",
      reasons: ["EMPLOYEE_REJECTED_OBSERVATION"],
    };
  }

  const reasons: TargetQualityReason[] = [];
  const quality = observation.imageQuality;
  if (quality.hairCoveragePercent < 40) {
    reasons.push("HAIR_COVERAGE_BELOW_THRESHOLD");
  }
  if (quality.occlusionPercent > 40) {
    reasons.push("OCCLUSION_ABOVE_THRESHOLD");
  }
  if (quality.lighting === "POOR" && quality.whiteBalance === "UNRELIABLE") {
    reasons.push("POOR_LIGHTING_AND_UNRELIABLE_WHITE_BALANCE");
  }
  if (quality.sharpness === "POOR") {
    reasons.push("POOR_SHARPNESS");
  }
  if (
    quality.segmentationConfidence !== null &&
    quality.segmentationConfidence < 0.5
  ) {
    reasons.push("SEGMENTATION_CONFIDENCE_BELOW_THRESHOLD");
  }
  for (const zone of zones) {
    if (observation.zones[zone].level === null) {
      reasons.push(
        zone === "root"
          ? "ROOT_LEVEL_ABSENT"
          : zone === "mid"
            ? "MID_LEVEL_ABSENT"
            : "ENDS_LEVEL_ABSENT",
      );
    }
  }
  for (const zone of zones) {
    if (observation.zones[zone].confidence < 0.4) {
      reasons.push(
        zone === "root"
          ? "ROOT_CONFIDENCE_BELOW_THRESHOLD"
          : zone === "mid"
            ? "MID_CONFIDENCE_BELOW_THRESHOLD"
            : "ENDS_CONFIDENCE_BELOW_THRESHOLD",
      );
    }
  }
  if (observation.pattern.technique === "UNKNOWN") {
    reasons.push("PATTERN_TECHNIQUE_UNKNOWN");
  }
  if (observation.pattern.patternConfidence < 0.4) {
    reasons.push("PATTERN_CONFIDENCE_BELOW_THRESHOLD");
  }

  const hasPhotoReason = reasons.some((reason) =>
    TARGET_QUALITY_REASONS.slice(1, 6).includes(reason),
  );
  const hasReadingReason = reasons.some((reason) =>
    TARGET_QUALITY_REASONS.slice(6).includes(reason),
  );
  return {
    status: hasPhotoReason
      ? "NEEDS_BETTER_PHOTO"
      : hasReadingReason
        ? "NEEDS_EMPLOYEE_READING"
        : "READY_FOR_EMPLOYEE_CONFIRMATION",
    reasons,
  };
}

function weightedLevel(observation: TargetObservation): number | null {
  const weights: Readonly<Record<TargetZoneName, number>> = {
    root: 0.25,
    mid: 0.35,
    ends: 0.4,
  };
  let weightedTotal = 0;
  let totalWeight = 0;
  for (const zone of zones) {
    const level = effectiveZoneLevel(observation, zone);
    if (level !== null) {
      weightedTotal += level * weights[zone];
      totalWeight += weights[zone];
    }
  }
  if (totalWeight === 0) return null;
  return Math.round((weightedTotal / totalWeight) * 10) / 10;
}

function summarizeReflections(observation: TargetObservation): number[] {
  const result: number[] = [];
  for (const zone of ["mid", "ends", "root"] as const) {
    for (const reflection of observation.zones[zone].reflections) {
      if (!result.includes(reflection)) result.push(reflection);
      if (result.length === 3) return result;
    }
  }
  return result;
}

type TargetDescriptorValue =
  | TargetObservationZone["warmth"]
  | TargetObservationZone["saturation"]
  | TargetObservationZone["contrast"];

function majority(
  observation: TargetObservation,
  field: "warmth",
): TargetObservationZone["warmth"];
function majority(
  observation: TargetObservation,
  field: "saturation",
): TargetObservationZone["saturation"];
function majority(
  observation: TargetObservation,
  field: "contrast",
): TargetObservationZone["contrast"];
function majority(
  observation: TargetObservation,
  field: "warmth" | "saturation" | "contrast",
): TargetDescriptorValue {
  const order: readonly TargetZoneName[] = ["mid", "ends", "root"];
  const known = order
    .map((zone) => observation.zones[zone][field])
    .filter((value) => value !== "UNKNOWN");
  if (known.length === 0) return "UNKNOWN";
  const counts = new Map<TargetDescriptorValue, number>();
  for (const value of known) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: TargetDescriptorValue = known[0] ?? "UNKNOWN";
  let bestCount = 0;
  for (const zone of order) {
    const value = observation.zones[zone][field];
    if (value === "UNKNOWN") continue;
    const count = counts.get(value) ?? 0;
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

export function summarizeTargetObservation(
  observation: TargetObservation,
): TargetSummary {
  return {
    source: observation.targetSource,
    targetReferenceId: observation.targetReferenceId,
    level: weightedLevel(observation),
    reflections: summarizeReflections(observation),
    warmth: majority(observation, "warmth"),
    saturation: majority(observation, "saturation"),
    contrast: majority(observation, "contrast"),
    employeeConfirmed:
      observation.confirmation.status === "CONFIRMED" ||
      observation.confirmation.status === "CORRECTED",
    ...(observation.targetAppearance === undefined
      ? {}
      : { targetAppearance: observation.targetAppearance }),
  };
}
