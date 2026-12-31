import {
  assessExpertDecisionContext,
  summarizeExpertDecisionContext,
  validateExpertDecisionContext,
  type ExpertDecisionContext,
} from "./expert-decision-context.js";
import {
  rankShadeCandidates,
  type ShadeCandidate,
  type ShadeCandidateWarmth,
} from "./shade-candidate-ranking.js";
import { summarizeCurrentHairDiagnosis } from "./current-hair-diagnosis.js";

export const SHADE_BLEND_SOLVER_STATUSES = [
  "BLENDS_RANKED",
  "NEEDS_EMPLOYEE_INPUT",
  "NEEDS_SAFETY_REVIEW",
  "NO_CANDIDATES",
] as const;
export const SHADE_BLEND_SOLVER_ERROR_CODES = [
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
export const SHADE_BLEND_SOLVER_REASONS = [
  "LEVEL_EXACT",
  "LEVEL_CLOSE",
  "LEVEL_MODERATE",
  "LEVEL_FAR",
  "PRIMARY_REFLECTION_MATCH",
  "PRIMARY_REFLECTION_PRESENT",
  "PRIMARY_REFLECTION_MISMATCH",
  "REFLECTION_PROFILE_CLOSE",
  "REFLECTION_PROFILE_MODERATE",
  "REFLECTION_PROFILE_FAR",
  "WARMTH_MATCH",
  "WARMTH_CONFLICT",
  "NATURAL_COMPONENT_PRESENT",
  "NATURAL_COMPONENT_ABSENT",
] as const;
export const SHADE_BLEND_SOLVER_WARNINGS = [
  "LIFT_CONSIDERATION",
  "DEPOSIT_CONSIDERATION",
  "GREY_COVERAGE_COMPONENT_ABSENT",
  "HIGH_POROSITY_CAUTION",
  "LEVEL_SPREAD_CAUTION",
] as const;

export type ShadeBlendSolverStatus =
  (typeof SHADE_BLEND_SOLVER_STATUSES)[number];
export type ShadeBlendSolverErrorCode =
  (typeof SHADE_BLEND_SOLVER_ERROR_CODES)[number];
export type ShadeBlendReason = (typeof SHADE_BLEND_SOLVER_REASONS)[number];
export type ShadeBlendWarning = (typeof SHADE_BLEND_SOLVER_WARNINGS)[number];
export interface ShadeBlendComponent {
  shadeCode: string;
  percentage: number;
}
export interface ShadeBlendReflectionShare {
  reflection: number;
  share: number;
}
export interface ShadeBlendCandidate {
  components: ShadeBlendComponent[];
  componentCount: number;
  score: number;
  predictedLevel: number;
  levelDelta: number;
  predictedReflections: number[];
  predictedReflectionProfile: ShadeBlendReflectionShare[];
  naturalShare: number;
  predictedWarmth: ShadeCandidateWarmth;
  warmthScore: number | null;
  warmthRelation: "SAME" | "ADJACENT" | "OPPOSITE" | "UNKNOWN";
  reasons: ShadeBlendReason[];
  warnings: ShadeBlendWarning[];
}
export interface ShadeBlendSolverRequest {
  schemaVersion: 1;
  solverId: string;
  createdAt: string;
  context: ExpertDecisionContext;
  catalog: ShadeCandidate[];
  limit?: number;
  poolSize?: number;
}
export interface ShadeBlendSolverError {
  code: ShadeBlendSolverErrorCode;
  path: string;
}
export interface ShadeBlendSolverValidation {
  valid: boolean;
  errors: ShadeBlendSolverError[];
}
export interface ShadeBlendSolverResult {
  status: ShadeBlendSolverStatus;
  blockers: string[];
  warnings: string[];
  candidates: ShadeBlendCandidate[];
  catalogSize: number;
  poolShadeCodes: string[];
  generatedCount: number;
}

const ROOT_FIELDS = [
  "schemaVersion", "solverId", "createdAt", "context",
  "catalog", "limit", "poolSize",
] as const;
const CATALOG_FIELDS = ["shadeCode", "level", "reflections", "warmth"] as const;
const SHADE_PATTERN = /^[A-Za-z0-9/-]+$/;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9_-]+$/;
const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
const WARMTHS = ["COOL", "NEUTRAL", "WARM", "UNKNOWN"] as const;
type RecordValue = Record<string, unknown>;
type ReflectionVector = number[];

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function has(value: RecordValue, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function addError(
  errors: ShadeBlendSolverError[],
  code: ShadeBlendSolverErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}
function sortErrors(errors: ShadeBlendSolverError[]): void {
  const order = new Map(
    SHADE_BLEND_SOLVER_ERROR_CODES.map((code, index) => [code, index]),
  );
  errors.sort((left, right) => {
    const difference =
      (order.get(left.code) ?? 0) - (order.get(right.code) ?? 0);
    return difference || left.path.localeCompare(right.path);
  });
}
function checkKeys(
  value: RecordValue,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: ShadeBlendSolverError[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      addError(errors, "UNKNOWN_FIELD", path ? path + "." + key : key);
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
function checkFinite(
  value: unknown,
  path: string,
  errors: ShadeBlendSolverError[],
): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  return true;
}
function validateCatalogItem(
  value: unknown,
  index: number,
  errors: ShadeBlendSolverError[],
): value is ShadeCandidate {
  const path = "catalog." + index;
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return false;
  }
  checkKeys(value, CATALOG_FIELDS, CATALOG_FIELDS, path, errors);
  if (has(value, "shadeCode")) {
    if (typeof value.shadeCode !== "string") {
      addError(errors, "INVALID_TYPE", path + ".shadeCode");
    } else if (!SHADE_PATTERN.test(value.shadeCode)) {
      addError(errors, "INVALID_SHADE_CODE", path + ".shadeCode");
    }
  }
  if (has(value, "level") && checkFinite(value.level, path + ".level", errors)) {
    if (!Number.isInteger(value.level) || value.level < 1 || value.level > 10) {
      addError(errors, "NUMBER_OUT_OF_RANGE", path + ".level");
    }
  }
  if (has(value, "warmth")) {
    if (typeof value.warmth !== "string") {
      addError(errors, "INVALID_TYPE", path + ".warmth");
    } else if (!WARMTHS.includes(value.warmth as typeof WARMTHS[number])) {
      addError(errors, "INVALID_ENUM_VALUE", path + ".warmth");
    }
  }
  if (has(value, "reflections")) {
    if (!Array.isArray(value.reflections)) {
      addError(errors, "INVALID_TYPE", path + ".reflections");
    } else {
      const seen = new Set<number>();
      value.reflections.forEach((reflection, position) => {
        const reflectionPath = path + ".reflections." + position;
        if (
          typeof reflection !== "number" ||
          !Number.isFinite(reflection) ||
          !Number.isInteger(reflection)
        ) {
          addError(errors, "INVALID_TYPE", reflectionPath);
        } else if (reflection < 0 || reflection > 9) {
          addError(errors, "NUMBER_OUT_OF_RANGE", reflectionPath);
        } else if (seen.has(reflection)) {
          addError(errors, "DUPLICATE_VALUE", reflectionPath);
        } else {
          seen.add(reflection);
        }
      });
      if (value.reflections.length > 3) {
        addError(errors, "NUMBER_OUT_OF_RANGE", path + ".reflections");
      }
    }
  }
  return true;
}
export function validateShadeBlendSolverRequest(
  input: unknown,
): ShadeBlendSolverValidation {
  const errors: ShadeBlendSolverError[] = [];
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }
  checkKeys(
    input,
    ROOT_FIELDS,
    ["schemaVersion", "solverId", "createdAt", "context", "catalog"],
    "",
    errors,
  );
  if (has(input, "schemaVersion")) {
    if (typeof input.schemaVersion !== "number" ||
      !Number.isFinite(input.schemaVersion)) {
      addError(errors, "INVALID_TYPE", "schemaVersion");
    } else if (input.schemaVersion !== 1) {
      addError(errors, "SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
    }
  }
  if (has(input, "solverId")) {
    if (typeof input.solverId !== "string") {
      addError(errors, "INVALID_TYPE", "solverId");
    } else if (!IDENTIFIER_PATTERN.test(input.solverId)) {
      addError(errors, "INVALID_IDENTIFIER", "solverId");
    }
  }
  if (has(input, "createdAt")) {
    if (typeof input.createdAt !== "string") {
      addError(errors, "INVALID_TYPE", "createdAt");
    } else if (!TIMESTAMP_PATTERN.test(input.createdAt) ||
      !Number.isFinite(Date.parse(input.createdAt))) {
      addError(errors, "INVALID_TIMESTAMP", "createdAt");
    }
  }
  if (has(input, "context")) {
    if (!isRecord(input.context)) {
      addError(errors, "INVALID_TYPE", "context");
    } else {
      const validation = validateExpertDecisionContext(input.context);
      for (const error of validation.errors) {
        addError(
          errors,
          "INVALID_CONTEXT",
          error.path === "root" ? "context" : "context." + error.path,
        );
      }
    }
  }
  if (has(input, "catalog")) {
    if (!Array.isArray(input.catalog)) {
      addError(errors, "INVALID_TYPE", "catalog");
    } else {
      const codes = new Set<string>();
      input.catalog.forEach((item, index) => {
        const valid = validateCatalogItem(item, index, errors);
        if (valid && typeof item.shadeCode === "string" &&
          SHADE_PATTERN.test(item.shadeCode)) {
          if (codes.has(item.shadeCode)) {
            addError(errors, "DUPLICATE_VALUE", "catalog." + index + ".shadeCode");
          } else {
            codes.add(item.shadeCode);
          }
        }
      });
    }
  }
  for (const field of ["limit", "poolSize"] as const) {
    if (has(input, field) && checkFinite(input[field], field, errors)) {
      const minimum = 1;
      const maximum = field === "limit" ? 20 : 12;
      if (!Number.isInteger(input[field]) ||
        input[field] < minimum || input[field] > maximum) {
        addError(errors, "NUMBER_OUT_OF_RANGE", field);
      }
    }
  }
  sortErrors(errors);
  return { valid: errors.length === 0, errors };
}
function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item)) as T;
  }
  if (isRecord(value)) {
    const copy: RecordValue = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = cloneValue(item);
    }
    return copy as T;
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
function throwFirst(errors: ShadeBlendSolverError[]): never {
  const first = errors[0];
  throw new Error(
    first ? first.code + " at " + first.path :
      "INVALID_SHADE_BLEND_SOLVER_REQUEST at root",
  );
}
export function createShadeBlendSolverRequest(
  input: unknown,
): Readonly<ShadeBlendSolverRequest> {
  const validation = validateShadeBlendSolverRequest(input);
  if (!validation.valid) throwFirst(validation.errors);
  return deepFreeze(cloneValue(input) as ShadeBlendSolverRequest);
}
function round(value: number, places: number): number {
  const factor = 10 ** places;
  const result = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(result, -0) ? 0 : result;
}
function profile(reflections: readonly number[]): Map<number, number> {
  const weights = reflections.length === 1
    ? [1]
    : reflections.length === 2
      ? [0.65, 0.35]
      : reflections.length === 3
        ? [0.55, 0.30, 0.15]
        : [];
  const result = new Map<number, number>();
  reflections.forEach((reflection, index) => {
    result.set(reflection, weights[index] ?? 0);
  });
  return result;
}
function warmthValue(warmth: ShadeCandidateWarmth): number | null {
  if (warmth === "COOL") return -1;
  if (warmth === "NEUTRAL") return 0;
  if (warmth === "WARM") return 1;
  return null;
}
function relation(
  predicted: ShadeCandidateWarmth,
  target: ShadeCandidateWarmth,
): "SAME" | "ADJACENT" | "OPPOSITE" | "UNKNOWN" {
  if (predicted === "UNKNOWN" || target === "UNKNOWN") return "UNKNOWN";
  if (predicted === target) return "SAME";
  if ((predicted === "COOL" && target === "WARM") ||
    (predicted === "WARM" && target === "COOL")) return "OPPOSITE";
  return "ADJACENT";
}
interface BlendRaw {
  components: ShadeBlendComponent[];
  componentCount: number;
  score: number;
  predictedLevel: number;
  levelDelta: number;
  predictedReflections: number[];
  predictedReflectionProfile: ShadeBlendReflectionShare[];
  naturalShare: number;
  predictedWarmth: ShadeCandidateWarmth;
  warmthScore: number | null;
  warmthRelation: "SAME" | "ADJACENT" | "OPPOSITE" | "UNKNOWN";
  reasons: ShadeBlendReason[];
  warnings: ShadeBlendWarning[];
  rawLevel: number;
  rawDelta: number;
  key: string;
}
interface WeightedShade {
  shade: ShadeCandidate;
  percentage: number;
}
function makeBlend(
  items: WeightedShade[],
  targetLevel: number,
  targetReflections: number[],
  targetWarmth: ShadeCandidateWarmth,
  greyBand: string,
  greyStrategy: string,
  currentLevel: number | null,
  worstPorosity: string,
): BlendRaw {
  const components = items.map(({ shade, percentage }) => ({
    shadeCode: shade.shadeCode,
    percentage,
  })).sort((left, right) =>
    right.percentage - left.percentage ||
    left.shadeCode.localeCompare(right.shadeCode),
  );
  const rawLevel = items.reduce(
    (total, item) => total + item.shade.level * item.percentage / 100,
    0,
  );
  const reflectionShares = new Map<number, number>();
  let naturalShare = 0;
  let warmthTotal = 0;
  let warmthWeight = 0;
  for (const item of items) {
    const share = item.percentage / 100;
    for (const [reflection, weight] of profile(item.shade.reflections)) {
      const contribution = share * weight;
      reflectionShares.set(
        reflection,
        (reflectionShares.get(reflection) ?? 0) + contribution,
      );
    }
    naturalShare += share * (profile(item.shade.reflections).get(0) ?? 0);
    const value = warmthValue(item.shade.warmth);
    if (value !== null) {
      warmthTotal += value * share;
      warmthWeight += share;
    }
  }
  let intensity = 0;
  for (let reflection = 1; reflection <= 9; reflection += 1) {
    intensity += reflectionShares.get(reflection) ?? 0;
  }
  const normalized = new Map<number, number>();
  if (intensity > 0) {
    for (let reflection = 1; reflection <= 9; reflection += 1) {
      const value = (reflectionShares.get(reflection) ?? 0) / intensity;
      if (value > 0) normalized.set(reflection, value);
    }
  }
  const predictedReflectionProfile = [...normalized.entries()]
    .sort((left, right) => right[1] - left[1] || left[0] - right[0])
    .map(([reflection, share]) => ({
      reflection,
      share: round(share, 3),
    }));
  const predictedReflections = [...normalized.entries()]
    .filter(([, share]) => share >= 0.15)
    .sort((left, right) => right[1] - left[1] || left[0] - right[0])
    .slice(0, 3)
    .map(([reflection]) => reflection);
  const targetProfile = profile(targetReflections.filter((value) => value !== 0));
  let similarity: number;
  if (targetProfile.size === 0 && intensity === 0) {
    similarity = 1;
  } else if (targetProfile.size === 0) {
    similarity = 1 - intensity;
  } else if (intensity === 0) {
    similarity = 0;
  } else {
    let difference = 0;
    for (let reflection = 1; reflection <= 9; reflection += 1) {
      const expected = targetProfile.get(reflection) ?? 0;
      const actual = normalized.get(reflection) ?? 0;
      difference += Math.abs(expected - actual);
    }
    similarity = 1 - difference / 2;
  }
  similarity = Math.max(0, Math.min(1, similarity));
  const warmthScore = warmthWeight === 0 ? null : warmthTotal / warmthWeight;
  const predictedWarmth: ShadeCandidateWarmth = warmthScore === null
    ? "UNKNOWN"
    : warmthScore <= -0.34
      ? "COOL"
      : warmthScore >= 0.34
        ? "WARM"
        : "NEUTRAL";
  const warmthRelation = relation(predictedWarmth, targetWarmth);
  const delta = Math.abs(rawLevel - targetLevel);
  const levelFit = Math.max(0, 1 - delta / 4);
  const warmthFit = warmthRelation === "SAME"
    ? 1
    : warmthRelation === "OPPOSITE" ? 0 : 0.5;
  let greyFit = 1;
  const mediumOrHigh = greyBand === "MEDIUM" || greyBand === "HIGH";
  if (greyStrategy === "FULL_COVERAGE" && mediumOrHigh) {
    greyFit = naturalShare >= 0.2 ? 1 : naturalShare > 0 ? 0.5 : 0;
  } else if (greyStrategy === "PARTIAL_COVERAGE" && mediumOrHigh) {
    greyFit = naturalShare >= 0.1 ? 1 : naturalShare > 0 ? 0.75 : 0.5;
  }
  const simplicity = items.length === 1 ? 5 : items.length === 2 ? 3.5 : 2;
  const score = round(
    levelFit * 40 + similarity * 35 + warmthFit * 10 +
    greyFit * 10 + simplicity,
    1,
  );
  const reasons: ShadeBlendReason[] = [];
  if (delta === 0) reasons.push("LEVEL_EXACT");
  else if (delta <= 0.5) reasons.push("LEVEL_CLOSE");
  else if (delta <= 1.5) reasons.push("LEVEL_MODERATE");
  else reasons.push("LEVEL_FAR");
  const primary = targetReflections.find((value) => value !== 0);
  if (primary !== undefined) {
    if (predictedReflections[0] === primary) {
      reasons.push("PRIMARY_REFLECTION_MATCH");
    } else if (predictedReflections.includes(primary)) {
      reasons.push("PRIMARY_REFLECTION_PRESENT");
    } else {
      reasons.push("PRIMARY_REFLECTION_MISMATCH");
    }
  }
  if (similarity >= 0.85) reasons.push("REFLECTION_PROFILE_CLOSE");
  else if (similarity >= 0.65) reasons.push("REFLECTION_PROFILE_MODERATE");
  else reasons.push("REFLECTION_PROFILE_FAR");
  if (warmthRelation === "SAME") reasons.push("WARMTH_MATCH");
  if (warmthRelation === "OPPOSITE") reasons.push("WARMTH_CONFLICT");
  reasons.push(naturalShare > 0
    ? "NATURAL_COMPONENT_PRESENT"
    : "NATURAL_COMPONENT_ABSENT");
  const warnings: ShadeBlendWarning[] = [];
  const maximumLevel = Math.max(...items.map((item) => item.shade.level));
  const minimumLevel = Math.min(...items.map((item) => item.shade.level));
  if (currentLevel !== null) {
    if (rawLevel - currentLevel > 3) warnings.push("LIFT_CONSIDERATION");
    if (currentLevel - rawLevel > 2) warnings.push("DEPOSIT_CONSIDERATION");
    if (worstPorosity === "HIGH" && rawLevel > currentLevel) {
      warnings.push("HIGH_POROSITY_CAUTION");
    }
  }
  if (greyStrategy === "FULL_COVERAGE" && mediumOrHigh && naturalShare === 0) {
    warnings.push("GREY_COVERAGE_COMPONENT_ABSENT");
  }
  if (maximumLevel - minimumLevel > 3) warnings.push("LEVEL_SPREAD_CAUTION");
  const key = [...items]
    .sort((left, right) => left.shade.shadeCode.localeCompare(right.shade.shadeCode))
    .map((item) => item.shade.shadeCode + ":" + item.percentage)
    .join(",");
  return {
    components,
    componentCount: items.length,
    score,
    predictedLevel: round(rawLevel, 1),
    levelDelta: round(rawLevel - targetLevel, 1),
    predictedReflections,
    predictedReflectionProfile,
    naturalShare: round(naturalShare, 3),
    predictedWarmth,
    warmthScore: warmthScore === null ? null : round(warmthScore, 3),
    warmthRelation,
    reasons: SHADE_BLEND_SOLVER_REASONS.filter((reason) => reasons.includes(reason)),
    warnings: SHADE_BLEND_SOLVER_WARNINGS.filter((warning) => warnings.includes(warning)),
    rawLevel,
    rawDelta: delta,
    key,
  };
}
function generate(
  pool: ShadeCandidate[],
  targetLevel: number,
  targetReflections: number[],
  targetWarmth: ShadeCandidateWarmth,
  greyBand: string,
  greyStrategy: string,
  currentLevel: number | null,
  worstPorosity: string,
): BlendRaw[] {
  const results: BlendRaw[] = [];
  const add = (items: WeightedShade[]) => results.push(makeBlend(
    items, targetLevel, targetReflections, targetWarmth,
    greyBand, greyStrategy, currentLevel, worstPorosity,
  ));
  for (const shade of pool) add([{ shade, percentage: 100 }]);
  for (let first = 0; first < pool.length; first += 1) {
    const firstShade = pool[first];
    if (!firstShade) continue;
    for (let second = first + 1; second < pool.length; second += 1) {
      const secondShade = pool[second];
      if (!secondShade) continue;
      for (let percentage = 10; percentage <= 90; percentage += 10) {
        add([
          { shade: firstShade, percentage },
          { shade: secondShade, percentage: 100 - percentage },
        ]);
      }
    }
  }
  for (let first = 0; first < pool.length; first += 1) {
    const firstShade = pool[first];
    if (!firstShade) continue;
    for (let second = first + 1; second < pool.length; second += 1) {
      const secondShade = pool[second];
      if (!secondShade) continue;
      for (let third = second + 1; third < pool.length; third += 1) {
        const thirdShade = pool[third];
        if (!thirdShade) continue;
        for (let firstShare = 10; firstShare <= 80; firstShare += 10) {
          for (
            let secondShare = 10;
            secondShare <= 90 - firstShare;
            secondShare += 10
          ) {
            const thirdShare = 100 - firstShare - secondShare;
            if (thirdShare < 10) continue;
            add([
              { shade: firstShade, percentage: firstShare },
              { shade: secondShade, percentage: secondShare },
              { shade: thirdShade, percentage: thirdShare },
            ]);
          }
        }
      }
    }
  }
  return results;
}
export function solveShadeBlends(
  request: Readonly<ShadeBlendSolverRequest>,
): ShadeBlendSolverResult {
  const validation = validateShadeBlendSolverRequest(request);
  if (!validation.valid) throwFirst(validation.errors);
  const assessment = assessExpertDecisionContext(request.context);
  const summary = summarizeExpertDecisionContext(request.context);
  const diagnosis = summarizeCurrentHairDiagnosis(request.context.diagnosis);
  const ranked = rankShadeCandidates({
    schemaVersion: 1,
    rankingId: request.solverId,
    createdAt: request.createdAt,
    context: request.context,
    catalog: request.catalog,
    limit: request.poolSize ?? 12,
  });
  const resultBase = {
    blockers: [...ranked.blockers],
    warnings: [...ranked.warnings],
    catalogSize: request.catalog.length,
    candidates: [] as ShadeBlendCandidate[],
    poolShadeCodes: [] as string[],
    generatedCount: 0,
  };
  if (ranked.status === "NEEDS_SAFETY_REVIEW") {
    return deepFreeze({ ...resultBase, status: "NEEDS_SAFETY_REVIEW" });
  }
  if (ranked.status === "NEEDS_EMPLOYEE_INPUT") {
    return deepFreeze({ ...resultBase, status: "NEEDS_EMPLOYEE_INPUT" });
  }
  if (request.catalog.length === 0) {
    return deepFreeze({ ...resultBase, status: "NO_CANDIDATES" });
  }
  const catalogByCode = new Map(
    request.catalog.map((shade) => [shade.shadeCode, shade]),
  );
  const pool = ranked.candidates
    .map((candidate) => catalogByCode.get(candidate.shadeCode))
    .filter((shade): shade is ShadeCandidate => shade !== undefined);
  const targetLevel = summary.targetLevel;
  if (targetLevel === null) {
    throw new Error("INVALID_CONTEXT at context.targetSummary.level");
  }
  const generated = generate(
    pool,
    targetLevel,
    request.context.targetSummary.reflections,
    request.context.targetSummary.warmth,
    summary.greyBand,
    summary.greyStrategy,
    summary.currentLevel,
    diagnosis.worstPorosity,
  );
  generated.sort((left, right) =>
    right.score - left.score ||
    left.componentCount - right.componentCount ||
    left.rawDelta - right.rawDelta ||
    left.key.localeCompare(right.key),
  );
  const candidates = generated.slice(0, request.limit ?? 10).map((item) => ({
    components: item.components,
    componentCount: item.componentCount,
    score: item.score,
    predictedLevel: item.predictedLevel,
    levelDelta: item.levelDelta,
    predictedReflections: item.predictedReflections,
    predictedReflectionProfile: item.predictedReflectionProfile,
    naturalShare: item.naturalShare,
    predictedWarmth: item.predictedWarmth,
    warmthScore: item.warmthScore,
    warmthRelation: item.warmthRelation,
    reasons: item.reasons,
    warnings: item.warnings,
  }));
  return deepFreeze({
    status: "BLENDS_RANKED",
    blockers: [...ranked.blockers],
    warnings: [...ranked.warnings],
    candidates,
    catalogSize: request.catalog.length,
    poolShadeCodes: pool.map((shade) => shade.shadeCode),
    generatedCount: generated.length,
  });
}
