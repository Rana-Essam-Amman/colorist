import { BLEND_CANDIDATE_MAX, BLEND_COMPONENT_MAX, BLEND_COMPONENT_MIN, isValidBlendPercentage } from "./blend-contract-limits.js";
import {
  createShadeBlendSolverRequest,
  solveShadeBlends,
  validateShadeBlendSolverRequest,
  type ShadeBlendSolverStatus,
} from "./shade-blend-solver.js";
import type { ExpertDecisionContext } from "./expert-decision-context.js";
import type { ShadeCandidate } from "./shade-candidate-ranking.js";

export const SHADE_BLEND_EVALUATION_STATUSES = [
  "EVALUATION_COMPLETE",
  "NO_EVALUABLE_CASES",
] as const;

export const SHADE_BLEND_EVALUATION_CASE_STATUSES = [
  "EVALUATED",
  "NEEDS_EMPLOYEE_INPUT",
  "NEEDS_SAFETY_REVIEW",
  "NO_CANDIDATES",
  "EXPECTED_SHADE_ABSENT",
] as const;

export const SHADE_BLEND_EVALUATION_ERROR_CODES = [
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

export type ShadeBlendEvaluationStatus =
  (typeof SHADE_BLEND_EVALUATION_STATUSES)[number];
export type ShadeBlendEvaluationCaseStatus =
  (typeof SHADE_BLEND_EVALUATION_CASE_STATUSES)[number];
export type ShadeBlendEvaluationErrorCode =
  (typeof SHADE_BLEND_EVALUATION_ERROR_CODES)[number];

export interface ShadeBlendExpectedComponent {
  shadeCode: string;
  percentage: number;
}

export interface ShadeBlendEvaluationCase {
  caseId: string;
  context: ExpertDecisionContext;
  catalog: ShadeCandidate[];
  expectedComponents: ShadeBlendExpectedComponent[];
}

export interface ShadeBlendEvaluationRequest {
  schemaVersion: 1;
  evaluationId: string;
  createdAt: string;
  cases: ShadeBlendEvaluationCase[];
  topK?: number;
  poolSize?: number;
}

export interface ShadeBlendEvaluationError {
  code: ShadeBlendEvaluationErrorCode;
  path: string;
}

export interface ShadeBlendEvaluationValidation {
  valid: boolean;
  errors: ShadeBlendEvaluationError[];
}

export interface ShadeBlendEvaluationCaseResult {
  caseId: string;
  status: ShadeBlendEvaluationCaseStatus;
  solverStatus: ShadeBlendSolverStatus;
  blockers: string[];
  warnings: string[];
  generatedCount: number;
  exactMatchRank: number | null;
  bestOverlapRank: number | null;
  bestOverlap: number | null;
  bestPercentageErrorRank: number | null;
  bestPercentageError: number | null;
  bestOverlapLevelError: number | null;
  topCandidateScore: number | null;
}

export interface ShadeBlendEvaluationAggregate {
  totalCases: number;
  evaluableCases: number;
  exactTop1Count: number;
  exactTop1Rate: number | null;
  exactTopKCount: number;
  exactTopKRate: number | null;
  meanBestOverlap: number | null;
  meanBestPercentageError: number | null;
  meanBestOverlapLevelError: number | null;
}

export interface ShadeBlendEvaluationResult {
  status: ShadeBlendEvaluationStatus;
  cases: ShadeBlendEvaluationCaseResult[];
  aggregate: ShadeBlendEvaluationAggregate;
  topK: number;
  poolSize: number;
}

const ROOT_FIELDS = [
  "schemaVersion",
  "evaluationId",
  "createdAt",
  "cases",
  "topK",
  "poolSize",
] as const;
const CASE_FIELDS = [
  "caseId",
  "context",
  "catalog",
  "expectedComponents",
] as const;
const COMPONENT_FIELDS = ["shadeCode", "percentage"] as const;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9_-]+$/;
const SHADE_PATTERN = /^[A-Za-z0-9/-]+$/;
const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
type RecordValue = Record<string, unknown>;

interface RawCaseMetrics {
  overlap: number;
  percentageError: number;
  overlapLevelError: number;
}

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function has(value: RecordValue, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function addError(
  errors: ShadeBlendEvaluationError[],
  code: ShadeBlendEvaluationErrorCode,
  path: string,
): void {
  errors.push({ code, path });
}

function sortErrors(errors: ShadeBlendEvaluationError[]): void {
  const ranks = new Map(
    SHADE_BLEND_EVALUATION_ERROR_CODES.map((code, index) => [code, index]),
  );
  errors.sort((left, right) => {
    const difference =
      (ranks.get(left.code) ?? 0) - (ranks.get(right.code) ?? 0);
    if (difference !== 0) return difference;
    return left.path < right.path ? -1 : left.path > right.path ? 1 : 0;
  });
}

function checkKeys(
  value: RecordValue,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
  errors: ShadeBlendEvaluationError[],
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

function validTimestamp(value: unknown): value is string {
  return typeof value === "string" &&
    TIMESTAMP_PATTERN.test(value) &&
    Number.isFinite(Date.parse(value));
}

function validateComponent(
  value: unknown,
  index: number,
  path: string,
  errors: ShadeBlendEvaluationError[],
): {
  shadeCode: string | null;
  percentage: number | null;
  percentageTypeValid: boolean;
} {
  const componentPath = path + "." + index;
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", componentPath);
    return {
      shadeCode: null,
      percentage: null,
      percentageTypeValid: false,
    };
  }
  checkKeys(value, COMPONENT_FIELDS, COMPONENT_FIELDS, componentPath, errors);
  let shadeCode: string | null = null;
  let percentage: number | null = null;
  let percentageTypeValid = has(value, "percentage");
  if (has(value, "shadeCode")) {
    if (typeof value.shadeCode !== "string") {
      addError(errors, "INVALID_TYPE", componentPath + ".shadeCode");
    } else if (!SHADE_PATTERN.test(value.shadeCode)) {
      addError(errors, "INVALID_SHADE_CODE", componentPath + ".shadeCode");
    } else {
      shadeCode = value.shadeCode;
    }
  }
  if (has(value, "percentage")) {
    if (
      typeof value.percentage !== "number" ||
      !Number.isFinite(value.percentage) ||
      !isValidBlendPercentage(value.percentage)
    ) {
      addError(errors, "INVALID_TYPE", componentPath + ".percentage");
      percentageTypeValid = false;
    } else {
      percentage = value.percentage;
      if (percentage < 1 || percentage > 100) {
        addError(errors, "NUMBER_OUT_OF_RANGE", componentPath + ".percentage");
      }
    }
  }
  return { shadeCode, percentage, percentageTypeValid };
}

function validateCase(
  value: unknown,
  index: number,
  limitsValid: boolean,
  seenIds: Set<string>,
  createdAt: string | null,
  errors: ShadeBlendEvaluationError[],
): void {
  const path = "cases." + index;
  if (!isRecord(value)) {
    addError(errors, "INVALID_TYPE", path);
    return;
  }
  checkKeys(value, CASE_FIELDS, CASE_FIELDS, path, errors);

  if (has(value, "caseId")) {
    if (typeof value.caseId !== "string") {
      addError(errors, "INVALID_TYPE", path + ".caseId");
    } else if (!IDENTIFIER_PATTERN.test(value.caseId)) {
      addError(errors, "INVALID_IDENTIFIER", path + ".caseId");
    } else if (seenIds.has(value.caseId)) {
      addError(errors, "DUPLICATE_VALUE", path + ".caseId");
    } else {
      seenIds.add(value.caseId);
    }
  }

  if (has(value, "expectedComponents")) {
    if (!Array.isArray(value.expectedComponents)) {
      addError(errors, "INVALID_TYPE", path + ".expectedComponents");
    } else {
      const components: unknown[] = value.expectedComponents;
      if (components.length < BLEND_COMPONENT_MIN || components.length > BLEND_COMPONENT_MAX) {
        addError(errors, "NUMBER_OUT_OF_RANGE", path + ".expectedComponents");
      }
      const seenCodes = new Set<string>();
      let sum = 0;
      let allPercentageTypesValid = true;
      components.forEach((component, componentIndex) => {
        const checked = validateComponent(
          component,
          componentIndex,
          path + ".expectedComponents",
          errors,
        );
        if (!checked.percentageTypeValid) allPercentageTypesValid = false;
        if (checked.shadeCode !== null) {
          if (seenCodes.has(checked.shadeCode)) {
            addError(
              errors,
              "DUPLICATE_VALUE",
              path + ".expectedComponents." + componentIndex + ".shadeCode",
            );
          } else {
            seenCodes.add(checked.shadeCode);
          }
        }
        if (checked.percentage !== null) sum += checked.percentage;
      });
      if (allPercentageTypesValid && sum !== 100) {
        addError(errors, "NUMBER_OUT_OF_RANGE", path + ".expectedComponents");
      }
    }
  }

  if (createdAt !== null && limitsValid &&
    has(value, "context") && has(value, "catalog")) {
    const delegated = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "evaluation-case",
      createdAt,
      context: value.context,
      catalog: value.catalog,
    });
    for (const error of delegated.errors) {
      if (
        error.path === "context" ||
        error.path.startsWith("context.") ||
        error.path === "catalog" ||
        error.path.startsWith("catalog.")
      ) {
        addError(
          errors,
          error.code,
          path + "." + error.path,
        );
      }
    }
  }
}

function isValidLimit(value: unknown, minimum: number, maximum: number): boolean {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= minimum &&
    value <= maximum;
}

export function validateShadeBlendEvaluationRequest(
  input: unknown,
): ShadeBlendEvaluationValidation {
  const errors: ShadeBlendEvaluationError[] = [];
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    };
  }

  checkKeys(
    input,
    ROOT_FIELDS,
    ["schemaVersion", "evaluationId", "createdAt", "cases"],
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

  if (has(input, "evaluationId")) {
    if (typeof input.evaluationId !== "string") {
      addError(errors, "INVALID_TYPE", "evaluationId");
    } else if (!IDENTIFIER_PATTERN.test(input.evaluationId)) {
      addError(errors, "INVALID_IDENTIFIER", "evaluationId");
    }
  }

  const createdAtValue = validTimestamp(input.createdAt)
    ? input.createdAt
    : null;
  const createdAtValid = createdAtValue !== null;
  if (has(input, "createdAt")) {
    if (typeof input.createdAt !== "string") {
      addError(errors, "INVALID_TYPE", "createdAt");
    } else if (!createdAtValid) {
      addError(errors, "INVALID_TIMESTAMP", "createdAt");
    }
  }

  let limitsValid = true;
  for (const [field, minimum, maximum] of [
    ["topK", 1, BLEND_CANDIDATE_MAX],
    ["poolSize", 1, 12],
  ] as const) {
    if (!has(input, field)) continue;
    if (typeof input[field] !== "number" ||
      !Number.isFinite(input[field]) ||
      !Number.isInteger(input[field])) {
      addError(errors, "INVALID_TYPE", field);
      limitsValid = false;
    } else if (!isValidLimit(input[field], minimum, maximum)) {
      addError(errors, "NUMBER_OUT_OF_RANGE", field);
      limitsValid = false;
    }
  }

  if (has(input, "cases")) {
    if (!Array.isArray(input.cases)) {
      addError(errors, "INVALID_TYPE", "cases");
    } else {
      if (input.cases.length < 1 || input.cases.length > 50) {
        addError(errors, "NUMBER_OUT_OF_RANGE", "cases");
      }
      const seenIds = new Set<string>();
      input.cases.forEach((item, index) => {
        validateCase(
          item,
          index,
          limitsValid,
          seenIds,
          createdAtValue,
          errors,
        );
      });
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

function throwFirst(errors: ShadeBlendEvaluationError[]): never {
  const first = errors[0];
  throw new Error(
    first ? first.code + " at " + first.path : "INVALID_EVALUATION_REQUEST at root",
  );
}

export function createShadeBlendEvaluationRequest(
  input: unknown,
): Readonly<ShadeBlendEvaluationRequest> {
  const validation = validateShadeBlendEvaluationRequest(input);
  if (!validation.valid) throwFirst(validation.errors);
  return deepFreeze(cloneValue(input) as ShadeBlendEvaluationRequest);
}

function round(value: number, places: number): number {
  const factor = 10 ** places;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function componentMap(
  components: readonly ShadeBlendExpectedComponent[],
): Map<string, number> {
  return new Map(components.map((item) => [item.shadeCode, item.percentage]));
}

function exactMatch(
  actual: readonly ShadeBlendExpectedComponent[],
  expected: readonly ShadeBlendExpectedComponent[],
): boolean {
  if (actual.length !== expected.length) return false;
  const expectedMap = componentMap(expected);
  return actual.every((item) => expectedMap.get(item.shadeCode) === item.percentage);
}

function metricsForCandidate(
  candidate: {
    components: ShadeBlendExpectedComponent[];
    predictedLevel: number;
  },
  expected: readonly ShadeBlendExpectedComponent[],
  expectedLevel: number,
): RawCaseMetrics {
  const actualMap = componentMap(candidate.components);
  const expectedMap = componentMap(expected);
  const union = new Set([...actualMap.keys(), ...expectedMap.keys()]);
  let intersection = 0;
  let percentageDifference = 0;
  for (const code of union) {
    if (actualMap.has(code) && expectedMap.has(code)) intersection += 1;
    percentageDifference += Math.abs(
      (actualMap.get(code) ?? 0) - (expectedMap.get(code) ?? 0),
    );
  }
  const overlap = union.size === 0 ? 1 : intersection / union.size;
  const percentageError = union.size === 0
    ? 0
    : percentageDifference / union.size;
  const overlapLevelError = Math.abs(candidate.predictedLevel - expectedLevel);
  return { overlap, percentageError, overlapLevelError };
}

function evaluateCase(
  item: ShadeBlendEvaluationCase,
  createdAt: string,
  topK: number,
  poolSize: number,
): {
  result: ShadeBlendEvaluationCaseResult;
  raw: RawCaseMetrics | null;
} {
  const solverRequest = createShadeBlendSolverRequest({
    schemaVersion: 1,
    solverId: "evaluation-case",
    createdAt,
    context: item.context,
    catalog: item.catalog,
    limit: topK,
    poolSize,
  });
  const solved = solveShadeBlends(solverRequest);
  const base = {
    caseId: item.caseId,
    solverStatus: solved.status,
    blockers: solved.blockers,
    warnings: solved.warnings,
    generatedCount: solved.generatedCount,
    exactMatchRank: null,
    bestOverlapRank: null,
    bestOverlap: null,
    bestPercentageErrorRank: null,
    bestPercentageError: null,
    bestOverlapLevelError: null,
    topCandidateScore: solved.candidates[0]?.score ?? null,
  };
  if (solved.status === "NEEDS_SAFETY_REVIEW") {
    return {
      result: { ...base, status: "NEEDS_SAFETY_REVIEW" },
      raw: null,
    };
  }
  if (solved.status === "NEEDS_EMPLOYEE_INPUT") {
    return {
      result: { ...base, status: "NEEDS_EMPLOYEE_INPUT" },
      raw: null,
    };
  }
  if (solved.status === "NO_CANDIDATES") {
    return {
      result: { ...base, status: "NO_CANDIDATES" },
      raw: null,
    };
  }
  const catalogCodes = new Set(item.catalog.map((shade) => shade.shadeCode));
  if (item.expectedComponents.some((part) => !catalogCodes.has(part.shadeCode))) {
    return {
      result: {
        ...base,
        status: "EXPECTED_SHADE_ABSENT",
        topCandidateScore: null,
      },
      raw: null,
    };
  }

  const expectedLevel = item.expectedComponents.reduce((sum, part) => {
    const shade = item.catalog.find((candidate) =>
      candidate.shadeCode === part.shadeCode,
    );
    return sum + (shade?.level ?? 0) * part.percentage / 100;
  }, 0);
  const candidates = solved.candidates;
  let exactMatchRank: number | null = null;
  let bestOverlapRank: number | null = null;
  let bestPercentageErrorRank: number | null = null;
  let bestOverlapRaw = -1;
  let bestPercentageErrorRaw = Number.POSITIVE_INFINITY;
  let bestOverlapLevelErrorRaw: number | null = null;

  candidates.forEach((candidate, index) => {
    if (exactMatchRank === null &&
      exactMatch(candidate.components, item.expectedComponents)) {
      exactMatchRank = index + 1;
    }
    const metrics = metricsForCandidate(
      candidate,
      item.expectedComponents,
      expectedLevel,
    );
    if (metrics.overlap > bestOverlapRaw) {
      bestOverlapRaw = metrics.overlap;
      bestOverlapRank = index + 1;
      bestOverlapLevelErrorRaw = metrics.overlapLevelError;
    }
    if (metrics.percentageError < bestPercentageErrorRaw) {
      bestPercentageErrorRaw = metrics.percentageError;
      bestPercentageErrorRank = index + 1;
    }
  });

  const bestRaw = bestOverlapRank === null
    ? null
    : metricsForCandidate(
      candidates[bestOverlapRank - 1]!,
      item.expectedComponents,
      expectedLevel,
    );
  const raw = bestRaw === null
    ? null
    : {
      overlap: bestRaw.overlap,
      percentageError: bestPercentageErrorRaw,
      overlapLevelError: bestOverlapLevelErrorRaw ?? 0,
    };
  return {
    result: {
      ...base,
      status: "EVALUATED",
      exactMatchRank,
      bestOverlapRank,
      bestOverlap: bestRaw === null ? null : round(bestRaw.overlap, 3),
      bestPercentageErrorRank,
      bestPercentageError: Number.isFinite(bestPercentageErrorRaw)
        ? round(bestPercentageErrorRaw, 2)
        : null,
      bestOverlapLevelError: bestOverlapLevelErrorRaw === null
        ? null
        : round(bestOverlapLevelErrorRaw, 2),
    },
    raw,
  };
}

export function evaluateShadeBlends(
  request: Readonly<ShadeBlendEvaluationRequest>,
): Readonly<ShadeBlendEvaluationResult> {
  const validation = validateShadeBlendEvaluationRequest(request);
  if (!validation.valid) throwFirst(validation.errors);

  const topK = request.topK ?? 5;
  const poolSize = request.poolSize ?? 12;
  const evaluated = request.cases.map((item) =>
    evaluateCase(item, request.createdAt, topK, poolSize),
  );
  const evaluable = evaluated.filter((item) => item.result.status === "EVALUATED");
  const evaluableCases = evaluable.length;
  const exactTop1Count = evaluable.filter(
    (item) => item.result.exactMatchRank === 1,
  ).length;
  const exactTopKCount = evaluable.filter(
    (item) => item.result.exactMatchRank !== null,
  ).length;
  const mean = (values: number[], places: number): number | null => {
    if (values.length === 0) return null;
    return round(values.reduce((sum, value) => sum + value, 0) / values.length, places);
  };
  const aggregate: ShadeBlendEvaluationAggregate = {
    totalCases: request.cases.length,
    evaluableCases,
    exactTop1Count,
    exactTop1Rate: evaluableCases === 0
      ? null
      : round(exactTop1Count / evaluableCases, 3),
    exactTopKCount,
    exactTopKRate: evaluableCases === 0
      ? null
      : round(exactTopKCount / evaluableCases, 3),
    meanBestOverlap: mean(
      evaluable.map((item) => item.raw?.overlap ?? 0),
      3,
    ),
    meanBestPercentageError: mean(
      evaluable.map((item) => item.raw?.percentageError ?? 0),
      2,
    ),
    meanBestOverlapLevelError: mean(
      evaluable.map((item) => item.raw?.overlapLevelError ?? 0),
      2,
    ),
  };
  const status = evaluableCases > 0
    ? "EVALUATION_COMPLETE"
    : "NO_EVALUABLE_CASES";
  return deepFreeze({
    status,
    cases: evaluated.map((item) => item.result),
    aggregate,
    topK,
    poolSize,
  });
}
