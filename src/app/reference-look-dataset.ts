import type { TargetZoneId } from "./target-candidate-ranking-core.js";
import { isTargetZoneId } from "./target-candidate-ranking-core.js";
import type { ServicePattern } from "./service-planner-shadow.js";

export type ReferenceLookSplit = "TRAIN" | "HOLDOUT";
export type ReferenceLookLabelStatus = "DRAFT" | "CONFIRMED";
export type ReferenceLookTemperature = "WARM" | "NEUTRAL" | "COOL";
export type ReferenceLookSaturation = "LOW" | "MEDIUM" | "HIGH";
export type ReferenceLookContrast = "LOW" | "MEDIUM" | "HIGH";
export type ReferenceLookLightingBias = "WARM" | "NEUTRAL" | "COOL" | "UNKNOWN";
export type ReferenceLookZoneId = Exclude<TargetZoneId, "global">;

export interface ReferenceLookLevelRange {
  min: number;
  point: number;
  max: number;
}

export interface ReferenceLookZone {
  zoneId: ReferenceLookZoneId;
  levelRange: ReferenceLookLevelRange;
  primaryReflection: number;
  secondaryReflection: number | null;
  mutingReflection: number | null;
  temperature: ReferenceLookTemperature;
  saturation: ReferenceLookSaturation;
  confidence: number;
}

export interface ReferenceLookGlobal {
  temperature: ReferenceLookTemperature;
  saturation: ReferenceLookSaturation;
  contrast: ReferenceLookContrast;
  lightingBias: ReferenceLookLightingBias;
  confidence: number;
}

export interface ReferenceLook {
  lookId: string;
  datasetVersion: string;
  split: ReferenceLookSplit;
  labelStatus: ReferenceLookLabelStatus;
  pattern: ServicePattern;
  zones: readonly ReferenceLookZone[];
  global: ReferenceLookGlobal;
}

export interface ReferenceLookQueueSlot {
  lookId: string;
  split: ReferenceLookSplit;
  status: "LABELED" | "UNLABELED";
}

export interface DraftTargetReading {
  zoneId: ReferenceLookZoneId;
  targetLevel: number;
  levelRange: ReferenceLookLevelRange;
  primaryReflection: number;
  secondaryReflection: number | null;
  mutingReflection: number | null;
  confidence: number;
  status: "DRAFT_DATASET_READING";
}

export interface ReferenceLookDatasetSummary {
  total: number;
  train: number;
  holdout: number;
  labeled: number;
  unlabeled: number;
  patternCounts: Partial<Record<ServicePattern, number>>;
}

const temperatureValues: readonly ReferenceLookTemperature[] = ["WARM", "NEUTRAL", "COOL"];
const saturationValues: readonly ReferenceLookSaturation[] = ["LOW", "MEDIUM", "HIGH"];
const contrastValues: readonly ReferenceLookContrast[] = ["LOW", "MEDIUM", "HIGH"];
const lightingBiasValues: readonly ReferenceLookLightingBias[] = ["WARM", "NEUTRAL", "COOL", "UNKNOWN"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function isServicePattern(value: unknown): value is ServicePattern {
  return value === "GLOBAL" || value === "BALAYAGE" || value === "ROOT_MELT" ||
    value === "LOWLIGHT" || value === "HIGHLIGHTS";
}

function isTemperature(value: unknown): value is ReferenceLookTemperature {
  return typeof value === "string" && temperatureValues.some((item) => item === value);
}

function isSaturation(value: unknown): value is ReferenceLookSaturation {
  return typeof value === "string" && saturationValues.some((item) => item === value);
}

function isConfidence(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isReflection(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 9;
}

function isOptionalReflection(value: unknown): value is number | null {
  return value === null || isReflection(value);
}

function isLevelRange(value: unknown): value is ReferenceLookLevelRange {
  if (!isRecord(value) || !hasExactKeys(value, ["min", "point", "max"])) return false;
  const { min, point, max } = value;
  return typeof min === "number" && Number.isFinite(min) && min >= 1 && min <= 10 &&
    typeof point === "number" && Number.isFinite(point) && point >= 1 && point <= 10 &&
    typeof max === "number" && Number.isFinite(max) && max >= 1 && max <= 10 &&
    min <= point && point <= max && max - min <= 1.5;
}

function isReferenceLookZoneId(value: unknown): value is ReferenceLookZoneId {
  return typeof value === "string" && isTargetZoneId(value) && value !== "global";
}

function validateZone(value: unknown, index: number, issues: string[]): void {
  if (!isRecord(value)) {
    issues.push(`zones[${index}] must be an object`);
    return;
  }
  const keys = ["zoneId", "levelRange", "primaryReflection", "secondaryReflection", "mutingReflection", "temperature", "saturation", "confidence"];
  if (!hasExactKeys(value, keys)) issues.push(`zones[${index}] has an unknown or absent field`);
  if (!isReferenceLookZoneId(value.zoneId)) issues.push(`zones[${index}].zoneId is unknown`);
  if (!isLevelRange(value.levelRange)) issues.push(`zones[${index}].levelRange is invalid`);
  if (!isReflection(value.primaryReflection)) issues.push(`zones[${index}].primaryReflection is invalid`);
  if (!isOptionalReflection(value.secondaryReflection)) issues.push(`zones[${index}].secondaryReflection is invalid`);
  if (!isOptionalReflection(value.mutingReflection)) issues.push(`zones[${index}].mutingReflection is invalid`);
  const reflections = [value.primaryReflection, value.secondaryReflection, value.mutingReflection]
    .filter((item): item is number => typeof item === "number");
  if (new Set(reflections).size !== reflections.length) issues.push(`zones[${index}] repeats a reflection`);
  if (!isTemperature(value.temperature)) issues.push(`zones[${index}].temperature is invalid`);
  if (!isSaturation(value.saturation)) issues.push(`zones[${index}].saturation is invalid`);
  if (!isConfidence(value.confidence)) issues.push(`zones[${index}].confidence is invalid`);
}

export function validateReferenceLook(value: unknown): { valid: boolean; issues: readonly string[] } {
  const issues: string[] = [];
  if (!isRecord(value)) return { valid: false, issues: ["look must be an object"] };
  const keys = ["lookId", "datasetVersion", "split", "labelStatus", "pattern", "zones", "global"];
  if (!hasExactKeys(value, keys)) issues.push("look has an unknown or absent field");

  if (typeof value.lookId !== "string" || !/^LOOK-(00[1-9]|0[1-2][0-9]|030)$/.test(value.lookId)) {
    issues.push("lookId must be LOOK-001 through LOOK-030");
  } else {
    const lookNumber = Number(value.lookId.slice(5));
    const expectedSplit: ReferenceLookSplit = lookNumber <= 20 ? "TRAIN" : "HOLDOUT";
    if (value.split !== expectedSplit) issues.push("split does not match lookId");
  }
  if (typeof value.datasetVersion !== "string" || value.datasetVersion.trim() === "") {
    issues.push("datasetVersion must be a non-empty string");
  }
  if (value.split !== "TRAIN" && value.split !== "HOLDOUT") issues.push("split is invalid");
  if (value.labelStatus !== "DRAFT" && value.labelStatus !== "CONFIRMED") issues.push("labelStatus is invalid");
  if (!isServicePattern(value.pattern)) issues.push("pattern is unknown");

  if (!Array.isArray(value.zones) || value.zones.length === 0) {
    issues.push("at least one enabled zone is required");
  } else {
    const zoneIds = new Set<string>();
    value.zones.forEach((zone, index) => {
      validateZone(zone, index, issues);
      if (isRecord(zone) && isReferenceLookZoneId(zone.zoneId)) {
        if (zoneIds.has(zone.zoneId)) issues.push("zoneId must be unique within a look");
        zoneIds.add(zone.zoneId);
      }
    });
  }

  const globalValue = value.global;
  if (!isRecord(globalValue)) {
    issues.push("global must be an object");
  } else {
    const globalKeys = ["temperature", "saturation", "contrast", "lightingBias", "confidence"];
    if (!hasExactKeys(globalValue, globalKeys)) issues.push("global has an unknown or absent field");
    if (!isTemperature(globalValue.temperature)) issues.push("global.temperature is invalid");
    if (!isSaturation(globalValue.saturation)) issues.push("global.saturation is invalid");
    if (typeof globalValue.contrast !== "string" || !contrastValues.some((item) => item === globalValue.contrast)) {
      issues.push("global.contrast is invalid");
    }
    if (typeof globalValue.lightingBias !== "string" || !lightingBiasValues.some((item) => item === globalValue.lightingBias)) {
      issues.push("global.lightingBias is invalid");
    }
    if (!isConfidence(globalValue.confidence)) issues.push("global.confidence is invalid");
  }

  return { valid: issues.length === 0, issues };
}

const LOOK_001: ReferenceLook = {
  lookId: "LOOK-001",
  datasetVersion: "0.6.0",
  split: "TRAIN",
  labelStatus: "CONFIRMED",
  pattern: "GLOBAL",
  zones: [
    { zoneId: "roots", levelRange: { min: 6.5, point: 6.8, max: 7.0 }, primaryReflection: 4, secondaryReflection: 3, mutingReflection: 8, temperature: "WARM", saturation: "HIGH", confidence: 0.7 },
    { zoneId: "mid-lengths", levelRange: { min: 6.5, point: 6.8, max: 7.0 }, primaryReflection: 4, secondaryReflection: 3, mutingReflection: 8, temperature: "WARM", saturation: "HIGH", confidence: 0.7 },
    { zoneId: "ends", levelRange: { min: 6.5, point: 6.8, max: 7.0 }, primaryReflection: 4, secondaryReflection: 3, mutingReflection: 8, temperature: "WARM", saturation: "HIGH", confidence: 0.7 },
    { zoneId: "face-frame", levelRange: { min: 6.5, point: 6.8, max: 7.0 }, primaryReflection: 4, secondaryReflection: 3, mutingReflection: 8, temperature: "WARM", saturation: "HIGH", confidence: 0.7 },
  ],
  global: { temperature: "WARM", saturation: "HIGH", contrast: "LOW", lightingBias: "UNKNOWN", confidence: 0.7 },
};

export const REFERENCE_LOOK_SEEDS: readonly ReferenceLook[] = [LOOK_001];

export const REFERENCE_LOOK_QUEUE: readonly Omit<ReferenceLookQueueSlot, "status">[] =
  Object.freeze(Array.from({ length: 30 }, (_, index) => {
    const number = index + 1;
    const lookId = `LOOK-${String(number).padStart(3, "0")}`;
    const split: ReferenceLookSplit = number <= 20 ? "TRAIN" : "HOLDOUT";
    return Object.freeze({ lookId, split });
  }));

export function getReferenceLookQueue(looks: readonly ReferenceLook[] = REFERENCE_LOOK_SEEDS): readonly ReferenceLookQueueSlot[] {
  const labeledIds = new Set(looks.map((look) => look.lookId));
  return REFERENCE_LOOK_QUEUE.map((slot) => ({
    ...slot,
    status: labeledIds.has(slot.lookId) ? "LABELED" : "UNLABELED",
  }));
}

export function selectLabeledTrainLooks(looks: readonly ReferenceLook[] = REFERENCE_LOOK_SEEDS): readonly ReferenceLook[] {
  return looks.filter((look) => look.split === "TRAIN" && look.labelStatus === "CONFIRMED");
}

export function selectLabeledHoldoutLooks(looks: readonly ReferenceLook[] = REFERENCE_LOOK_SEEDS): readonly ReferenceLook[] {
  return looks.filter((look) => look.split === "HOLDOUT" && look.labelStatus === "CONFIRMED");
}

export function toDraftTargetReadings(look: ReferenceLook): readonly DraftTargetReading[] {
  return look.zones.map((zone) => ({
    zoneId: zone.zoneId,
    targetLevel: zone.levelRange.point,
    levelRange: { ...zone.levelRange },
    primaryReflection: zone.primaryReflection,
    secondaryReflection: zone.secondaryReflection,
    mutingReflection: zone.mutingReflection,
    confidence: zone.confidence,
    status: "DRAFT_DATASET_READING",
  }));
}

export function summarizeReferenceLookDataset(looks: readonly ReferenceLook[] = REFERENCE_LOOK_SEEDS): ReferenceLookDatasetSummary {
  const patternCounts: Partial<Record<ServicePattern, number>> = {};
  for (const look of looks) {
    patternCounts[look.pattern] = (patternCounts[look.pattern] ?? 0) + 1;
  }
  const labeledIds = new Set(looks.map((look) => look.lookId));
  const labeled = REFERENCE_LOOK_QUEUE.filter((slot) => labeledIds.has(slot.lookId)).length;
  return {
    total: REFERENCE_LOOK_QUEUE.length,
    train: REFERENCE_LOOK_QUEUE.filter((slot) => slot.split === "TRAIN").length,
    holdout: REFERENCE_LOOK_QUEUE.filter((slot) => slot.split === "HOLDOUT").length,
    labeled,
    unlabeled: REFERENCE_LOOK_QUEUE.length - labeled,
    patternCounts,
  };
}
