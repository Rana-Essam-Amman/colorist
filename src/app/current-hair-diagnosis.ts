export const CURRENT_HAIR_DIAGNOSIS_SCHEMA_VERSION = 1 as const;

export const CURRENT_HAIR_DIAGNOSIS_PROVENANCE_KINDS = [
  "HUMAN_EMPLOYEE",
  "OPEN_SOURCE_MODEL",
  "EXTERNAL_TEACHER",
  "DETERMINISTIC_MEASUREMENT",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_RESISTANT_GREY = [
  "YES",
  "NO",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_EXISTING_COLORS = [
  "NATURAL",
  "ARTIFICIAL_PERMANENT",
  "ARTIFICIAL_DEMI",
  "ARTIFICIAL_SEMI",
  "BLEACHED",
  "HENNA",
  "METALLIC_SALTS",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_POROSITY = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_ELASTICITY = [
  "GOOD",
  "REDUCED",
  "POOR",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_DAMAGE = [
  "NONE",
  "MILD",
  "MODERATE",
  "SEVERE",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_BANDING = [
  "NONE",
  "MILD",
  "SEVERE",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_LENGTH = [
  "SHORT",
  "MEDIUM",
  "LONG",
  "EXTRA_LONG",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_THICKNESS = [
  "FINE",
  "MEDIUM",
  "COARSE",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_DENSITY = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_SCALP_SENSITIVITY = [
  "NONE",
  "MILD",
  "HIGH",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES = [
  "BLEACH",
  "PERMANENT_COLOR",
  "DEMI_PERMANENT",
  "SEMI_PERMANENT",
  "KERATIN",
  "PERM",
  "RELAXER",
  "HENNA",
  "METALLIC_SALTS",
  "NONE",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_ALLERGY_TEST_STATUS = [
  "PASSED",
  "FAILED",
  "NOT_DONE",
  "UNKNOWN",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_STATUSES = [
  "READY_FOR_EXPERT_DECISION",
  "NEEDS_EMPLOYEE_READING",
  "NEEDS_SAFETY_REVIEW",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_ASSESSMENT_REASONS = [
  "DIAGNOSIS_NOT_CONFIRMED",
  "ROOT_CURRENT_LEVEL_ABSENT",
  "MID_CURRENT_LEVEL_ABSENT",
  "ENDS_CURRENT_LEVEL_ABSENT",
  "FACE_FRAME_CURRENT_LEVEL_ABSENT",
  "ROOT_GREY_PERCENT_ABSENT",
  "EXISTING_COLOR_UNKNOWN",
  "POROSITY_UNKNOWN",
  "DAMAGE_UNKNOWN",
  "ELASTICITY_UNKNOWN",
  "CHEMICAL_HISTORY_UNKNOWN",
  "ALLERGY_TEST_NOT_DONE",
  "ALLERGY_TEST_FAILED",
  "SCALP_SENSITIVITY_HIGH",
  "SEVERE_DAMAGE_PRESENT",
  "POOR_ELASTICITY_PRESENT",
  "METALLIC_SALTS_PRESENT",
  "HENNA_PRESENT",
] as const;

export const CURRENT_HAIR_DIAGNOSIS_ERROR_CODES = [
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
  "INCONSISTENT_HISTORY",
  "CONFIRMATION_TIMESTAMP_REQUIRED",
  "CONFIRMATION_TIMESTAMP_NOT_ALLOWED",
  "ADAPTER_IDENTIFIER_REQUIRED",
  "ADAPTER_IDENTIFIER_NOT_ALLOWED",
  "ADAPTER_VERSION_NOT_ALLOWED",
] as const;

export type CurrentHairDiagnosisProvenanceKind =
  (typeof CURRENT_HAIR_DIAGNOSIS_PROVENANCE_KINDS)[number];
export type CurrentHairDiagnosisStatus =
  (typeof CURRENT_HAIR_DIAGNOSIS_STATUSES)[number];
export type CurrentHairDiagnosisAssessmentReason =
  (typeof CURRENT_HAIR_DIAGNOSIS_ASSESSMENT_REASONS)[number];
export type CurrentHairDiagnosisErrorCode =
  (typeof CURRENT_HAIR_DIAGNOSIS_ERROR_CODES)[number];

export interface CurrentHairDiagnosisZone {
  currentLevel: number | null;
  naturalLevel: number | null;
  greyPercent: number | null;
  resistantGrey: (typeof CURRENT_HAIR_DIAGNOSIS_RESISTANT_GREY)[number];
  existingColor: (typeof CURRENT_HAIR_DIAGNOSIS_EXISTING_COLORS)[number];
  porosity: (typeof CURRENT_HAIR_DIAGNOSIS_POROSITY)[number];
  elasticity: (typeof CURRENT_HAIR_DIAGNOSIS_ELASTICITY)[number];
  damage: (typeof CURRENT_HAIR_DIAGNOSIS_DAMAGE)[number];
  banding: (typeof CURRENT_HAIR_DIAGNOSIS_BANDING)[number];
  confidence: number;
}

export interface CurrentHairDiagnosisZones {
  root: CurrentHairDiagnosisZone;
  mid: CurrentHairDiagnosisZone;
  ends: CurrentHairDiagnosisZone;
  faceFrame: CurrentHairDiagnosisZone;
}

export interface CurrentHairDiagnosisGlobal {
  hairLength: (typeof CURRENT_HAIR_DIAGNOSIS_LENGTH)[number];
  strandThickness: (typeof CURRENT_HAIR_DIAGNOSIS_THICKNESS)[number];
  density: (typeof CURRENT_HAIR_DIAGNOSIS_DENSITY)[number];
  scalpSensitivity: (typeof CURRENT_HAIR_DIAGNOSIS_SCALP_SENSITIVITY)[number];
  previousChemicalServices: readonly (
    (typeof CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES)[number]
  )[];
  lastChemicalServiceWeeksAgo: number | null;
  allergyTestStatus: (typeof CURRENT_HAIR_DIAGNOSIS_ALLERGY_TEST_STATUS)[number];
}

export interface CurrentHairDiagnosis {
  schemaVersion: 1;
  diagnosisId: string;
  createdAt: string;
  provenanceKind: CurrentHairDiagnosisProvenanceKind;
  adapterId: string | null;
  adapterVersion: string | null;
  employeeConfirmed: boolean;
  confirmedAt: string | null;
  zones: CurrentHairDiagnosisZones;
  global: CurrentHairDiagnosisGlobal;
}

export interface CurrentHairDiagnosisError {
  code: CurrentHairDiagnosisErrorCode;
  path: string;
}

export interface CurrentHairDiagnosisValidation {
  valid: boolean;
  errors: CurrentHairDiagnosisError[];
}

export interface CurrentHairDiagnosisAssessment {
  status: CurrentHairDiagnosisStatus;
  reasons: CurrentHairDiagnosisAssessmentReason[];
}

export interface CurrentHairDiagnosisSummary {
  currentLevel: number | null;
  naturalRootLevel: number | null;
  levelSpread: number | null;
  rootGreyPercent: number | null;
  greyBand: "NONE" | "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  resistantGrey: CurrentHairDiagnosisZone["resistantGrey"];
  worstPorosity: CurrentHairDiagnosisZone["porosity"];
  worstDamage: CurrentHairDiagnosisZone["damage"];
  worstElasticity: CurrentHairDiagnosisZone["elasticity"];
  artificialColorPresent: boolean | null;
  bleachPresent: boolean | null;
  hennaPresent: boolean | null;
  metallicSaltsPresent: boolean | null;
  bandingPresent: boolean | null;
}

const ZONE_NAMES = ["root", "mid", "ends", "faceFrame"] as const;
const ZONE_FIELDS = [
  "currentLevel",
  "naturalLevel",
  "greyPercent",
  "resistantGrey",
  "existingColor",
  "porosity",
  "elasticity",
  "damage",
  "banding",
  "confidence",
] as const;
const TOP_FIELDS = [
  "schemaVersion",
  "diagnosisId",
  "createdAt",
  "provenanceKind",
  "adapterId",
  "adapterVersion",
  "employeeConfirmed",
  "confirmedAt",
  "zones",
  "global",
] as const;
const GLOBAL_FIELDS = [
  "hairLength",
  "strandThickness",
  "density",
  "scalpSensitivity",
  "previousChemicalServices",
  "lastChemicalServiceWeeksAgo",
  "allergyTestStatus",
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const has = (value: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

const isOneOf = (value: unknown, values: readonly string[]): boolean =>
  typeof value === "string" && values.includes(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isIsoTimestamp = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(
      value,
    );
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const offsetHour = Number(match[8] ?? 0);
  const offsetMinute = Number(match[9] ?? 0);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return (
    Number.isFinite(Date.parse(value)) &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 59 &&
    offsetHour <= 23 &&
    offsetMinute <= 59
  );
};

const isIdentifier = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value);

const isAdapterVersion = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9._-]+$/.test(value);

const isEnum = (
  value: unknown,
  values: readonly string[],
): boolean => isOneOf(value, values);

export function validateCurrentHairDiagnosis(
  input: unknown,
): CurrentHairDiagnosisValidation {
  const errors: CurrentHairDiagnosisError[] = [];
  const add = (code: CurrentHairDiagnosisErrorCode, path: string): void => {
    errors.push({ code, path });
  };

  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }

  for (const key of Object.keys(input)) {
    if (!(TOP_FIELDS as readonly string[]).includes(key)) {
      add("UNKNOWN_FIELD", key);
    }
  }
  for (const key of TOP_FIELDS) {
    if (!has(input, key)) {
      add("REQUIRED_FIELD_ABSENT", key);
    }
  }

  if (has(input, "schemaVersion")) {
    if (!isFiniteNumber(input.schemaVersion)) {
      add("INVALID_TYPE", "schemaVersion");
    } else if (input.schemaVersion !== 1) {
      add("SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
    }
  }

  if (has(input, "diagnosisId")) {
    if (typeof input.diagnosisId !== "string") {
      add("INVALID_TYPE", "diagnosisId");
    } else if (!isIdentifier(input.diagnosisId)) {
      add("INVALID_IDENTIFIER", "diagnosisId");
    }
  }

  const createdAtValid = isIsoTimestamp(input.createdAt);
  if (has(input, "createdAt") && !createdAtValid) {
    add(
      typeof input.createdAt === "string" ? "INVALID_TIMESTAMP" : "INVALID_TYPE",
      "createdAt",
    );
  }

  const provenanceValid = isEnum(
    input.provenanceKind,
    CURRENT_HAIR_DIAGNOSIS_PROVENANCE_KINDS,
  );
  if (has(input, "provenanceKind") && !provenanceValid) {
    add(
      typeof input.provenanceKind === "string"
        ? "INVALID_ENUM_VALUE"
        : "INVALID_TYPE",
      "provenanceKind",
    );
  }

  if (has(input, "adapterId")) {
    if (input.adapterId !== null && typeof input.adapterId !== "string") {
      add("INVALID_TYPE", "adapterId");
    } else if (
      input.adapterId !== null &&
      !isIdentifier(input.adapterId)
    ) {
      add("INVALID_IDENTIFIER", "adapterId");
    }
  }

  if (has(input, "adapterVersion")) {
    if (input.adapterVersion !== null && typeof input.adapterVersion !== "string") {
      add("INVALID_TYPE", "adapterVersion");
    } else if (
      input.adapterVersion !== null &&
      !isAdapterVersion(input.adapterVersion)
    ) {
      add("INVALID_IDENTIFIER", "adapterVersion");
    }
  }

  const confirmedBoolean = typeof input.employeeConfirmed === "boolean";
  if (has(input, "employeeConfirmed") && !confirmedBoolean) {
    add("INVALID_TYPE", "employeeConfirmed");
  }

  const confirmedAtValid =
    input.confirmedAt === null || isIsoTimestamp(input.confirmedAt);
  if (has(input, "confirmedAt") && !confirmedAtValid) {
    add(
      typeof input.confirmedAt === "string" ? "INVALID_TIMESTAMP" : "INVALID_TYPE",
      "confirmedAt",
    );
  }

  if (provenanceValid) {
    if (input.provenanceKind === "HUMAN_EMPLOYEE") {
      if (input.adapterId !== null && input.adapterId !== undefined) {
        add("ADAPTER_IDENTIFIER_NOT_ALLOWED", "adapterId");
      }
      if (input.adapterVersion !== null && input.adapterVersion !== undefined) {
        add("ADAPTER_VERSION_NOT_ALLOWED", "adapterVersion");
      }
    } else {
      if (input.adapterId === null || input.adapterId === undefined) {
        add("ADAPTER_IDENTIFIER_REQUIRED", "adapterId");
      }
    }
  }

  if (confirmedBoolean) {
    if (
      input.employeeConfirmed === true &&
      (!has(input, "confirmedAt") || input.confirmedAt === null)
    ) {
      add("CONFIRMATION_TIMESTAMP_REQUIRED", "confirmedAt");
    }
    if (
      input.employeeConfirmed === false &&
      has(input, "confirmedAt") &&
      input.confirmedAt !== null
    ) {
      add("CONFIRMATION_TIMESTAMP_NOT_ALLOWED", "confirmedAt");
    }
  }

  if (
    confirmedBoolean &&
    input.employeeConfirmed === true &&
    createdAtValid &&
    isIsoTimestamp(input.confirmedAt) &&
    Date.parse(input.confirmedAt) < Date.parse(input.createdAt as string)
  ) {
    add("TIMESTAMP_ORDER_INVALID", "confirmedAt");
  }

  if (has(input, "zones")) {
    if (!isRecord(input.zones)) {
      add("INVALID_TYPE", "zones");
    } else {
      for (const key of Object.keys(input.zones)) {
        if (!(ZONE_NAMES as readonly string[]).includes(key)) {
          add("UNKNOWN_FIELD", `zones.${key}`);
        }
      }
      for (const zoneName of ZONE_NAMES) {
        if (!has(input.zones, zoneName)) {
          add("REQUIRED_FIELD_ABSENT", `zones.${zoneName}`);
          continue;
        }
        const zone = input.zones[zoneName];
        const path = `zones.${zoneName}`;
        if (!isRecord(zone)) {
          add("INVALID_TYPE", path);
          continue;
        }
        for (const key of Object.keys(zone)) {
          if (!(ZONE_FIELDS as readonly string[]).includes(key)) {
            add("UNKNOWN_FIELD", `${path}.${key}`);
          }
        }
        for (const key of ZONE_FIELDS) {
          if (!has(zone, key)) {
            add("REQUIRED_FIELD_ABSENT", `${path}.${key}`);
          }
        }
        for (const key of ["currentLevel", "naturalLevel"] as const) {
          if (!has(zone, key)) continue;
          const value = zone[key];
          if (value !== null && !isFiniteNumber(value)) {
            add("INVALID_TYPE", `${path}.${key}`);
          } else if (
            value !== null &&
            (value < 1 || value > 10)
          ) {
            add("NUMBER_OUT_OF_RANGE", `${path}.${key}`);
          }
        }
        if (has(zone, "greyPercent")) {
          const value = zone.greyPercent;
          if (value !== null && !isFiniteNumber(value)) {
            add("INVALID_TYPE", `${path}.greyPercent`);
          } else if (
            value !== null &&
            (value < 0 || value > 100)
          ) {
            add("NUMBER_OUT_OF_RANGE", `${path}.greyPercent`);
          }
        }
        const enumFields: Array<[string, readonly string[]]> = [
          ["resistantGrey", CURRENT_HAIR_DIAGNOSIS_RESISTANT_GREY],
          ["existingColor", CURRENT_HAIR_DIAGNOSIS_EXISTING_COLORS],
          ["porosity", CURRENT_HAIR_DIAGNOSIS_POROSITY],
          ["elasticity", CURRENT_HAIR_DIAGNOSIS_ELASTICITY],
          ["damage", CURRENT_HAIR_DIAGNOSIS_DAMAGE],
          ["banding", CURRENT_HAIR_DIAGNOSIS_BANDING],
        ];
        for (const [key, values] of enumFields) {
          if (!has(zone, key)) continue;
          if (!isEnum(zone[key], values)) {
            add(
              typeof zone[key] === "string" ? "INVALID_ENUM_VALUE" : "INVALID_TYPE",
              `${path}.${key}`,
            );
          }
        }
        if (has(zone, "confidence")) {
          const value = zone.confidence;
          if (!isFiniteNumber(value)) {
            add("INVALID_TYPE", `${path}.confidence`);
          } else if (value < 0 || value > 1) {
            add("NUMBER_OUT_OF_RANGE", `${path}.confidence`);
          }
        }
      }
    }
  }

  if (has(input, "global")) {
    if (!isRecord(input.global)) {
      add("INVALID_TYPE", "global");
    } else {
      const global = input.global;
      for (const key of Object.keys(global)) {
        if (!(GLOBAL_FIELDS as readonly string[]).includes(key)) {
          add("UNKNOWN_FIELD", `global.${key}`);
        }
      }
      for (const key of GLOBAL_FIELDS) {
        if (!has(global, key)) {
          add("REQUIRED_FIELD_ABSENT", `global.${key}`);
        }
      }
      const globalEnums: Array<[string, readonly string[]]> = [
        ["hairLength", CURRENT_HAIR_DIAGNOSIS_LENGTH],
        ["strandThickness", CURRENT_HAIR_DIAGNOSIS_THICKNESS],
        ["density", CURRENT_HAIR_DIAGNOSIS_DENSITY],
        ["scalpSensitivity", CURRENT_HAIR_DIAGNOSIS_SCALP_SENSITIVITY],
        ["allergyTestStatus", CURRENT_HAIR_DIAGNOSIS_ALLERGY_TEST_STATUS],
      ];
      for (const [key, values] of globalEnums) {
        if (!has(global, key)) continue;
        if (!isEnum(global[key], values)) {
          add(
            typeof global[key] === "string" ? "INVALID_ENUM_VALUE" : "INVALID_TYPE",
            `global.${key}`,
          );
        }
      }
      if (has(global, "previousChemicalServices")) {
        const services = global.previousChemicalServices;
        if (!Array.isArray(services)) {
          add("INVALID_TYPE", "global.previousChemicalServices");
        } else {
          const seen = new Set<unknown>();
          services.forEach((service, index) => {
            if (seen.has(service)) {
              add("DUPLICATE_VALUE", `global.previousChemicalServices.${index}`);
            }
            seen.add(service);
            if (!isEnum(service, CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES)) {
              add(
                typeof service === "string" ? "INVALID_ENUM_VALUE" : "INVALID_TYPE",
                `global.previousChemicalServices.${index}`,
              );
            }
          });
          const exclusive = services.includes("NONE") || services.includes("UNKNOWN");
          if (
            services.length === 0 ||
            (exclusive && services.length !== 1)
          ) {
            add("INCONSISTENT_HISTORY", "global.previousChemicalServices");
          }
          if (
            exclusive &&
            global.lastChemicalServiceWeeksAgo !== null &&
            global.lastChemicalServiceWeeksAgo !== undefined
          ) {
            add("INCONSISTENT_HISTORY", "global.lastChemicalServiceWeeksAgo");
          }
        }
      }
      if (has(global, "lastChemicalServiceWeeksAgo")) {
        const value = global.lastChemicalServiceWeeksAgo;
        if (value !== null && !isFiniteNumber(value)) {
          add("INVALID_TYPE", "global.lastChemicalServiceWeeksAgo");
        } else if (value !== null && value < 0) {
          add("NUMBER_OUT_OF_RANGE", "global.lastChemicalServiceWeeksAgo");
        }
      }
    }
  }

  const codeOrder = new Map(
    CURRENT_HAIR_DIAGNOSIS_ERROR_CODES.map((code, index) => [code, index]),
  );
  errors.sort((left, right) => {
    const codeDifference =
      (codeOrder.get(left.code) ?? 0) - (codeOrder.get(right.code) ?? 0);
    return codeDifference || left.path.localeCompare(right.path);
  });

  return { valid: errors.length === 0, errors };
}

function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item)) as T;
  }
  if (isRecord(value)) {
    const copy: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      copy[key] = cloneValue(child);
    }
    return copy as T;
  }
  return value;
}

function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      freezeDeep(child);
    }
  }
  return value;
}

export function createCurrentHairDiagnosis(
  input: unknown,
): CurrentHairDiagnosis {
  const validation = validateCurrentHairDiagnosis(input);
  if (!validation.valid) {
    const first = validation.errors[0];
    if (!first) {
      throw new Error("INVALID_TYPE at root");
    }
    throw new Error(`${first.code} at ${first.path}`);
  }
  return freezeDeep(cloneValue(input)) as CurrentHairDiagnosis;
}

export function assessCurrentHairDiagnosis(
  diagnosis: CurrentHairDiagnosis,
): CurrentHairDiagnosisAssessment {
  const reasons = new Set<CurrentHairDiagnosisAssessmentReason>();
  if (!diagnosis.employeeConfirmed) {
    reasons.add("DIAGNOSIS_NOT_CONFIRMED");
  }

  for (const zoneName of ZONE_NAMES) {
    if (diagnosis.zones[zoneName].currentLevel === null) {
      const reasonByZone = {
        root: "ROOT_CURRENT_LEVEL_ABSENT",
        mid: "MID_CURRENT_LEVEL_ABSENT",
        ends: "ENDS_CURRENT_LEVEL_ABSENT",
        faceFrame: "FACE_FRAME_CURRENT_LEVEL_ABSENT",
      } as const;
      reasons.add(reasonByZone[zoneName]);
    }
  }

  if (diagnosis.zones.root.greyPercent === null) {
    reasons.add("ROOT_GREY_PERCENT_ABSENT");
  }

  const zones = ZONE_NAMES.map((name) => diagnosis.zones[name]);
  if (zones.some((zone) => zone.existingColor === "UNKNOWN")) {
    reasons.add("EXISTING_COLOR_UNKNOWN");
  }
  if (zones.some((zone) => zone.porosity === "UNKNOWN")) {
    reasons.add("POROSITY_UNKNOWN");
  }
  if (zones.some((zone) => zone.damage === "UNKNOWN")) {
    reasons.add("DAMAGE_UNKNOWN");
  }
  if (zones.some((zone) => zone.elasticity === "UNKNOWN")) {
    reasons.add("ELASTICITY_UNKNOWN");
  }

  const services = diagnosis.global.previousChemicalServices;
  if (services.length === 1 && services[0] === "UNKNOWN") {
    reasons.add("CHEMICAL_HISTORY_UNKNOWN");
  }
  if (diagnosis.global.allergyTestStatus === "NOT_DONE") {
    reasons.add("ALLERGY_TEST_NOT_DONE");
  }
  if (diagnosis.global.allergyTestStatus === "FAILED") {
    reasons.add("ALLERGY_TEST_FAILED");
  }
  if (diagnosis.global.scalpSensitivity === "HIGH") {
    reasons.add("SCALP_SENSITIVITY_HIGH");
  }
  if (zones.some((zone) => zone.damage === "SEVERE")) {
    reasons.add("SEVERE_DAMAGE_PRESENT");
  }
  if (zones.some((zone) => zone.elasticity === "POOR")) {
    reasons.add("POOR_ELASTICITY_PRESENT");
  }
  if (
    zones.some((zone) => zone.existingColor === "METALLIC_SALTS") ||
    services.includes("METALLIC_SALTS")
  ) {
    reasons.add("METALLIC_SALTS_PRESENT");
  }
  if (
    zones.some((zone) => zone.existingColor === "HENNA") ||
    services.includes("HENNA")
  ) {
    reasons.add("HENNA_PRESENT");
  }

  const orderedReasons = CURRENT_HAIR_DIAGNOSIS_ASSESSMENT_REASONS.filter(
    (reason) => reasons.has(reason),
  );
  const safetyReasons = new Set<CurrentHairDiagnosisAssessmentReason>([
    "ALLERGY_TEST_FAILED",
    "SCALP_SENSITIVITY_HIGH",
    "SEVERE_DAMAGE_PRESENT",
    "POOR_ELASTICITY_PRESENT",
    "METALLIC_SALTS_PRESENT",
    "HENNA_PRESENT",
  ]);
  const hasSafetyReason = orderedReasons.some((reason) =>
    safetyReasons.has(reason),
  );
  const status: CurrentHairDiagnosisStatus = hasSafetyReason
    ? "NEEDS_SAFETY_REVIEW"
    : orderedReasons.length > 0
      ? "NEEDS_EMPLOYEE_READING"
      : "READY_FOR_EXPERT_DECISION";

  return { status, reasons: orderedReasons };
}

function worstKnown<T extends string>(
  values: readonly T[],
  order: readonly T[],
  unknown: T,
): T {
  const known = values.filter((value) => value !== unknown);
  if (known.length === 0) return unknown;
  return known.reduce((worst, value) =>
    order.indexOf(value) > order.indexOf(worst) ? value : worst,
  );
}

function presence(
  zoneHas: boolean,
  historyHas: boolean,
  zoneUnknown: boolean,
  historyUnknown: boolean,
): boolean | null {
  if (zoneHas || historyHas) return true;
  if (zoneUnknown || historyUnknown) return null;
  return false;
}

export function summarizeCurrentHairDiagnosis(
  diagnosis: CurrentHairDiagnosis,
): CurrentHairDiagnosisSummary {
  const weights = {
    root: 0.3,
    mid: 0.3,
    ends: 0.25,
    faceFrame: 0.15,
  } as const;
  const presentLevels = ZONE_NAMES
    .filter((name) => diagnosis.zones[name].currentLevel !== null)
    .map((name) => ({
      level: diagnosis.zones[name].currentLevel as number,
      weight: weights[name],
    }));
  const weightTotal = presentLevels.reduce(
    (total, item) => total + item.weight,
    0,
  );
  const currentLevel =
    presentLevels.length === 0
      ? null
      : Math.round(
          (presentLevels.reduce(
            (total, item) => total + item.level * item.weight,
            0,
          ) /
            weightTotal) *
            10,
        ) / 10;

  const levels = presentLevels.map((item) => item.level);
  const levelSpread =
    levels.length < 2
      ? null
      : Math.round((Math.max(...levels) - Math.min(...levels)) * 10) / 10;

  const rootGreyPercent = diagnosis.zones.root.greyPercent;
  const greyBand =
    rootGreyPercent === null
      ? "UNKNOWN"
      : rootGreyPercent === 0
        ? "NONE"
        : rootGreyPercent < 30
          ? "LOW"
          : rootGreyPercent < 70
            ? "MEDIUM"
            : "HIGH";

  const zones = ZONE_NAMES.map((name) => diagnosis.zones[name]);
  const services = diagnosis.global.previousChemicalServices;
  const historyUnknown = services.includes("UNKNOWN");
  const historyHasArtificial = services.some((service) =>
    ["PERMANENT_COLOR", "DEMI_PERMANENT", "SEMI_PERMANENT"].includes(service),
  );

  return {
    currentLevel,
    naturalRootLevel: diagnosis.zones.root.naturalLevel,
    levelSpread,
    rootGreyPercent,
    greyBand,
    resistantGrey: diagnosis.zones.root.resistantGrey,
    worstPorosity: worstKnown(
      zones.map((zone) => zone.porosity),
      ["LOW", "MEDIUM", "HIGH"] as const,
      "UNKNOWN",
    ),
    worstDamage: worstKnown(
      zones.map((zone) => zone.damage),
      ["NONE", "MILD", "MODERATE", "SEVERE"] as const,
      "UNKNOWN",
    ),
    worstElasticity: worstKnown(
      zones.map((zone) => zone.elasticity),
      ["GOOD", "REDUCED", "POOR"] as const,
      "UNKNOWN",
    ),
    artificialColorPresent: presence(
      zones.some((zone) =>
        [
          "ARTIFICIAL_PERMANENT",
          "ARTIFICIAL_DEMI",
          "ARTIFICIAL_SEMI",
        ].includes(zone.existingColor),
      ),
      historyHasArtificial,
      zones.some((zone) => zone.existingColor === "UNKNOWN"),
      historyUnknown,
    ),
    bleachPresent: presence(
      zones.some((zone) => zone.existingColor === "BLEACHED"),
      services.includes("BLEACH"),
      zones.some((zone) => zone.existingColor === "UNKNOWN"),
      historyUnknown,
    ),
    hennaPresent: presence(
      zones.some((zone) => zone.existingColor === "HENNA"),
      services.includes("HENNA"),
      zones.some((zone) => zone.existingColor === "UNKNOWN"),
      historyUnknown,
    ),
    metallicSaltsPresent: presence(
      zones.some((zone) => zone.existingColor === "METALLIC_SALTS"),
      services.includes("METALLIC_SALTS"),
      zones.some((zone) => zone.existingColor === "UNKNOWN"),
      historyUnknown,
    ),
    bandingPresent: zones.some((zone) =>
      zone.banding === "MILD" || zone.banding === "SEVERE",
    )
      ? true
      : zones.some((zone) => zone.banding === "UNKNOWN")
        ? null
        : false,
  };
}
