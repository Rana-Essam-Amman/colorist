import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import {
  REFLECTION_AXES,
  validateNumericMixTarget,
  type NumericMixTarget,
  type ReflectionAxis,
} from "../domain/formula/numeric-mix-solver.js";
import {
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
  type MultiZoneMixPlan,
  type MultiZoneZoneResult,
} from "./multi-zone-mix-planner-shadow.js";

export type GoldenSalonCaseSource = "synthetic" | "real_salon";
export type GoldenSalonOutcome = "success" | "acceptable" | "failed" | "unknown";
export type GoldenSalonDeveloperVolume = 10 | 20 | 30 | 40;

export interface GoldenSalonActualComponent {
  code: string;
  grams: number;
}

export interface GoldenSalonActualZone {
  zoneId: string;
  components: readonly GoldenSalonActualComponent[];
  developerVolume: GoldenSalonDeveloperVolume | null;
  developerGrams: number | null;
  processingMinutes: number | null;
  observedLevel: number;
  observedReflection: Partial<Record<ReflectionAxis, number>>;
  observedReflectionIntensity: number;
  observedGreyCoveragePercent: number | null;
  outcome: GoldenSalonOutcome;
  notes?: string;
}

export interface GoldenSalonCase {
  caseId: string;
  source: GoldenSalonCaseSource;
  title: string;
  zones: readonly MultiZoneMixInput[];
  actualZones: readonly GoldenSalonActualZone[];
}

export interface GoldenSalonMixComparison {
  sharedCodeCount: number;
  unionCodeCount: number;
  jaccard: number;
  normalizedGramL1: number;
  codeSetMatches: boolean;
  exactGramsMatch: boolean;
}

export interface GoldenSalonZoneEvaluation {
  zoneId: string;
  plannerStatus: MultiZoneZoneResult["planner"]["status"];
  multiZoneStatus: MultiZoneZoneResult["status"];
  gateDecision: string | null;
  selectedLimit: 2 | 3 | null;
  plannedComponents: readonly GoldenSalonActualComponent[] | null;
  actualComponents: readonly GoldenSalonActualComponent[];
  comparison: GoldenSalonMixComparison | null;
  observedLevelError: number;
  absoluteObservedLevelError: number;
  reflectionL1: number;
  observedReflectionIntensityError: number;
  absoluteObservedReflectionIntensityError: number;
  observedGreyCoveragePercent: number | null;
  greyCoverageDifference: null;
  actualOxygenToDyeRatio: number | null;
  outcome: GoldenSalonOutcome;
}

export interface GoldenSalonCaseEvaluation {
  caseId: string;
  source: GoldenSalonCaseSource;
  title: string;
  plannerStatus: MultiZoneMixPlan["status"];
  zones: readonly GoldenSalonZoneEvaluation[];
  approvedForFormulaExecution: false;
}

export interface GoldenSalonMetricSummary {
  count: number;
  mean: number | null;
  median: number | null;
  max: number | null;
}

export interface GoldenSalonSourceSummary {
  caseCount: number;
  zoneCount: number;
  plannerReady: number;
  plannerAssessment: number;
  plannerBlocked: number;
  normalizedGramL1: GoldenSalonMetricSummary;
  codeSetMatches: number;
  exactGramsMatches: number;
  absoluteObservedLevelError: GoldenSalonMetricSummary;
  reflectionL1: GoldenSalonMetricSummary;
  absoluteObservedReflectionIntensityError: GoldenSalonMetricSummary;
  outcomes: Record<GoldenSalonOutcome, number>;
}

export interface GoldenSalonRegistryEvaluation {
  cases: readonly GoldenSalonCaseEvaluation[];
  summary: {
    synthetic: GoldenSalonSourceSummary;
    real_salon: GoldenSalonSourceSummary;
  };
  approvedForFormulaExecution: false;
}

const CATALOG_CODES = new Set(catalog.entries
  .filter((entry) => entry.entryType === "shade" || entry.entryType === "auxiliary_color_product")
  .map((entry) => entry.code));

const REFLECTION_SUM_TOLERANCE = 0.000001;
const GRAM_TOLERANCE = 0.001;

function reflectionSum(reflection: Partial<Record<ReflectionAxis, number>>): number {
  return REFLECTION_AXES.reduce((sum, axis) => sum + (reflection[axis] ?? 0), 0);
}

function validateReflection(
  reflection: Partial<Record<ReflectionAxis, number>>,
  field: string,
): void {
  const keys = Object.keys(reflection);
  if (keys.length === 0) throw new RangeError(`${field} must not be empty.`);
  for (const [axis, value] of Object.entries(reflection)) {
    if (!REFLECTION_AXES.some((known) => known === axis) ||
        typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new RangeError(`${field} contains an invalid reflection weight.`);
    }
  }
  if (Math.abs(reflectionSum(reflection) - 1) > REFLECTION_SUM_TOLERANCE) {
    throw new RangeError(`${field} weights must sum to 1.`);
  }
}

function validateNumericObservation(level: number, reflection: Partial<Record<ReflectionAxis, number>>, intensity: number, grams: number, field: string): void {
  validateReflection(reflection, `${field}.reflection`);
  const validation = validateNumericMixTarget({
    targetLevel: level,
    reflection,
    reflectionIntensity: intensity,
    totalGrams: grams,
  });
  if (!validation.valid) {
    throw new RangeError(`${field} is outside the current numeric target model: ${validation.reason}.`);
  }
}

function isHalfGram(value: number): boolean {
  return Number.isFinite(value) && value > 0 &&
    Math.abs(value * 2 - Math.round(value * 2)) <= 1e-9;
}

/** Validates the complete registry without changing or normalizing recorded values. */
export function validateGoldenSalonCases(cases: readonly GoldenSalonCase[]): void {
  if (!Array.isArray(cases)) throw new RangeError("cases must be an array.");
  const caseIds = new Set<string>();

  for (const item of cases) {
    if (typeof item.caseId !== "string" || item.caseId.trim().length === 0) {
      throw new RangeError("caseId must be a non-empty string.");
    }
    if (caseIds.has(item.caseId)) throw new RangeError(`Duplicate caseId: ${item.caseId}.`);
    caseIds.add(item.caseId);
    if (item.source !== "synthetic" && item.source !== "real_salon") {
      throw new RangeError(`Invalid source for case ${item.caseId}.`);
    }
    if (typeof item.title !== "string" || item.title.trim().length === 0) {
      throw new RangeError(`title for case ${item.caseId} must be non-empty.`);
    }
    if (!Array.isArray(item.zones) || item.zones.length === 0) {
      throw new RangeError(`zones for case ${item.caseId} must not be empty.`);
    }
    if (!Array.isArray(item.actualZones)) {
      throw new RangeError(`actualZones for case ${item.caseId} must be an array.`);
    }

    const zoneIds = new Set<string>();
    for (const zone of item.zones) {
      if (zoneIds.has(zone.zoneId)) throw new RangeError(`Duplicate input zoneId ${zone.zoneId} in ${item.caseId}.`);
      zoneIds.add(zone.zoneId);
      const target: NumericMixTarget = {
        ...zone.diagnosis.target,
        totalGrams: zone.totalGrams,
      };
      const targetValidation = validateNumericMixTarget(target);
      if (!targetValidation.valid) {
        throw new RangeError(`Invalid target for ${item.caseId}/${zone.zoneId}: ${targetValidation.reason}.`);
      }
      validateReflection(zone.diagnosis.target.reflection, `target reflection ${item.caseId}/${zone.zoneId}`);
    }

    const actualIds = new Set<string>();
    for (const actual of item.actualZones) {
      if (!zoneIds.has(actual.zoneId)) {
        throw new RangeError(`Unexpected actual zone ${actual.zoneId} in ${item.caseId}.`);
      }
      if (actualIds.has(actual.zoneId)) {
        throw new RangeError(`Duplicate actual zone ${actual.zoneId} in ${item.caseId}.`);
      }
      actualIds.add(actual.zoneId);
      if (!Array.isArray(actual.components) || actual.components.length === 0) {
        throw new RangeError(`Actual components for ${item.caseId}/${actual.zoneId} must not be empty.`);
      }
      let componentTotal = 0;
      for (const component of actual.components) {
        if (typeof component.code !== "string" || component.code.trim().length === 0 ||
            !CATALOG_CODES.has(component.code)) {
          throw new RangeError(`Actual component code ${component.code} is not in the current Elgon catalog.`);
        }
        if (!isHalfGram(component.grams)) {
          throw new RangeError(`Actual component grams for ${component.code} must be positive 0.5g increments.`);
        }
        componentTotal += component.grams;
      }
      const requested = item.zones.find((zone: MultiZoneMixInput) => zone.zoneId === actual.zoneId);
      if (requested === undefined || Math.abs(componentTotal - requested.totalGrams) > GRAM_TOLERANCE) {
        throw new RangeError(`Actual component total does not match requested total for ${item.caseId}/${actual.zoneId}.`);
      }

      if (actual.developerVolume !== null &&
          actual.developerVolume !== 10 && actual.developerVolume !== 20 &&
          actual.developerVolume !== 30 && actual.developerVolume !== 40) {
        throw new RangeError(`Invalid developerVolume for ${item.caseId}/${actual.zoneId}.`);
      }
      if (actual.developerVolume === null) {
        if (actual.developerGrams !== null) {
          throw new RangeError(`developerGrams must be null when developerVolume is null for ${actual.zoneId}.`);
        }
      } else if (actual.developerGrams === null ||
          !Number.isFinite(actual.developerGrams) || actual.developerGrams <= 0) {
        throw new RangeError(`developerGrams must be positive when developerVolume is present for ${actual.zoneId}.`);
      }
      if (actual.processingMinutes !== null &&
          (!Number.isFinite(actual.processingMinutes) || actual.processingMinutes <= 0)) {
        throw new RangeError(`processingMinutes must be positive when present for ${actual.zoneId}.`);
      }
      validateNumericObservation(
        actual.observedLevel,
        actual.observedReflection,
        actual.observedReflectionIntensity,
        requested.totalGrams,
        `observed result ${item.caseId}/${actual.zoneId}`,
      );
      if (actual.observedGreyCoveragePercent !== null &&
          (!Number.isFinite(actual.observedGreyCoveragePercent) ||
           actual.observedGreyCoveragePercent < 0 || actual.observedGreyCoveragePercent > 100)) {
        throw new RangeError(`observedGreyCoveragePercent must be between 0 and 100 for ${actual.zoneId}.`);
      }
      if (!["success", "acceptable", "failed", "unknown"].includes(actual.outcome)) {
        throw new RangeError(`Invalid outcome for ${item.caseId}/${actual.zoneId}.`);
      }
    }
    if (actualIds.size !== zoneIds.size || [...zoneIds].some((id) => !actualIds.has(id))) {
      throw new RangeError(`actualZones must contain exactly one entry for every zone in ${item.caseId}.`);
    }
  }
}

function componentsFromPlan(zone: MultiZoneZoneResult): readonly GoldenSalonActualComponent[] | null {
  if (zone.zoneCandidate === null) return null;
  return zone.zoneCandidate.components.map((component) => ({
    code: component.shadeCode,
    grams: component.grams,
  }));
}

/** Pure comparison of planned and recorded component distributions. */
export function compareGoldenSalonMix(
  planned: readonly GoldenSalonActualComponent[],
  actual: readonly GoldenSalonActualComponent[],
): GoldenSalonMixComparison {
  const plannedByCode = new Map<string, number>();
  const actualByCode = new Map<string, number>();
  for (const component of planned) {
    plannedByCode.set(component.code, (plannedByCode.get(component.code) ?? 0) + component.grams);
  }
  for (const component of actual) {
    actualByCode.set(component.code, (actualByCode.get(component.code) ?? 0) + component.grams);
  }
  const plannedTotal = planned.reduce((sum, component) => sum + component.grams, 0);
  const actualTotal = actual.reduce((sum, component) => sum + component.grams, 0);
  const union = new Set([...plannedByCode.keys(), ...actualByCode.keys()]);
  const sharedCodeCount = [...plannedByCode.keys()].filter((code) => actualByCode.has(code)).length;
  const normalizedL1 = [...union].reduce((sum, code) => {
    const plannedShare = (plannedByCode.get(code) ?? 0) / plannedTotal;
    const actualShare = (actualByCode.get(code) ?? 0) / actualTotal;
    return sum + Math.abs(plannedShare - actualShare);
  }, 0) / 2;
  const codeSetMatches = plannedByCode.size === actualByCode.size && sharedCodeCount === union.size;
  const exactGramsMatch = codeSetMatches && [...plannedByCode].every(([code, grams]) =>
    Math.abs(grams - (actualByCode.get(code) ?? 0)) <= GRAM_TOLERANCE);
  return {
    sharedCodeCount,
    unionCodeCount: union.size,
    jaccard: union.size === 0 ? 1 : sharedCodeCount / union.size,
    normalizedGramL1: normalizedL1,
    codeSetMatches,
    exactGramsMatch,
  };
}

function reflectionL1(
  target: Partial<Record<ReflectionAxis, number>>,
  observed: Partial<Record<ReflectionAxis, number>>,
): number {
  return REFLECTION_AXES.reduce((sum, axis) =>
    sum + Math.abs((target[axis] ?? 0) - (observed[axis] ?? 0)), 0);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const lower = sorted[middle - 1];
  const upper = sorted[middle];
  if (values.length % 2 === 1) return upper ?? null;
  return lower === undefined || upper === undefined ? null : (lower + upper) / 2;
}

function metric(values: readonly number[]): GoldenSalonMetricSummary {
  if (values.length === 0) return { count: 0, mean: null, median: null, max: null };
  return {
    count: values.length,
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    median: median(values),
    max: Math.max(...values),
  };
}

function emptySourceSummary(): GoldenSalonSourceSummary {
  return {
    caseCount: 0,
    zoneCount: 0,
    plannerReady: 0,
    plannerAssessment: 0,
    plannerBlocked: 0,
    normalizedGramL1: metric([]),
    codeSetMatches: 0,
    exactGramsMatches: 0,
    absoluteObservedLevelError: metric([]),
    reflectionL1: metric([]),
    absoluteObservedReflectionIntensityError: metric([]),
    outcomes: { success: 0, acceptable: 0, failed: 0, unknown: 0 },
  };
}

function summarizeSource(evaluations: readonly GoldenSalonCaseEvaluation[]): GoldenSalonSourceSummary {
  const summary = emptySourceSummary();
  summary.caseCount = evaluations.length;
  const gramErrors: number[] = [];
  const levelErrors: number[] = [];
  const reflectionErrors: number[] = [];
  const intensityErrors: number[] = [];

  for (const item of evaluations) {
    for (const zone of item.zones) {
      summary.zoneCount += 1;
      if (zone.plannerStatus === "ready-shadow") summary.plannerReady += 1;
      else if (zone.plannerStatus === "assessment") summary.plannerAssessment += 1;
      else summary.plannerBlocked += 1;
      if (zone.comparison !== null) {
        gramErrors.push(zone.comparison.normalizedGramL1);
        if (zone.comparison.codeSetMatches) summary.codeSetMatches += 1;
        if (zone.comparison.exactGramsMatch) summary.exactGramsMatches += 1;
      }
      levelErrors.push(zone.absoluteObservedLevelError);
      reflectionErrors.push(zone.reflectionL1);
      intensityErrors.push(zone.absoluteObservedReflectionIntensityError);
      summary.outcomes[zone.outcome] += 1;
    }
  }

  summary.normalizedGramL1 = metric(gramErrors);
  summary.absoluteObservedLevelError = metric(levelErrors);
  summary.reflectionL1 = metric(reflectionErrors);
  summary.absoluteObservedReflectionIntensityError = metric(intensityErrors);
  return summary;
}

function evaluateOneCase(item: GoldenSalonCase): GoldenSalonCaseEvaluation {
  const plan = planMultiZoneMixShadow(item.zones);
  const evaluatedZones = plan.zones.map((planned) => {
    const actual = item.actualZones.find((zone: GoldenSalonActualZone) => zone.zoneId === planned.zoneId);
    if (actual === undefined) throw new Error(`Validated actual zone missing: ${planned.zoneId}.`);
    const plannedComponents = componentsFromPlan(planned);
    const comparison = plannedComponents === null
      ? null
      : compareGoldenSalonMix(plannedComponents, actual.components);
    const target = item.zones.find((zone: MultiZoneMixInput) => zone.zoneId === planned.zoneId);
    if (target === undefined) throw new Error(`Validated target zone missing: ${planned.zoneId}.`);
    const targetReflection = target.diagnosis.target.reflection;
    const levelError = actual.observedLevel - target.diagnosis.target.targetLevel;
    const targetIntensity = target.diagnosis.target.reflectionIntensity;
    const dyeGrams = actual.components.reduce((sum, component) => sum + component.grams, 0);
    return {
      zoneId: planned.zoneId,
      plannerStatus: planned.planner.status,
      multiZoneStatus: planned.status,
      gateDecision: planned.planner.threeComponentGate?.decisionReason ?? null,
      selectedLimit: planned.planner.threeComponentGate?.selectedLimit ?? null,
      plannedComponents,
      actualComponents: actual.components,
      comparison,
      observedLevelError: levelError,
      absoluteObservedLevelError: Math.abs(levelError),
      reflectionL1: reflectionL1(targetReflection, actual.observedReflection),
      observedReflectionIntensityError: actual.observedReflectionIntensity - targetIntensity,
      absoluteObservedReflectionIntensityError: Math.abs(actual.observedReflectionIntensity - targetIntensity),
      observedGreyCoveragePercent: actual.observedGreyCoveragePercent,
      greyCoverageDifference: null,
      actualOxygenToDyeRatio: actual.developerGrams === null ? null : actual.developerGrams / dyeGrams,
      outcome: actual.outcome,
    };
  });
  return {
    caseId: item.caseId,
    source: item.source,
    title: item.title,
    plannerStatus: plan.status,
    zones: evaluatedZones,
    approvedForFormulaExecution: false,
  };
}

/** Evaluates all cases deterministically and keeps synthetic and real salon evidence separate. */
export function evaluateGoldenSalonCaseRegistry(
  cases: readonly GoldenSalonCase[],
): GoldenSalonRegistryEvaluation {
  validateGoldenSalonCases(cases);
  const evaluations = cases.map(evaluateOneCase);
  return {
    cases: evaluations,
    summary: {
      synthetic: summarizeSource(evaluations.filter((item) => item.source === "synthetic")),
      real_salon: summarizeSource(evaluations.filter((item) => item.source === "real_salon")),
    },
    approvedForFormulaExecution: false,
  };
}

function zoneInput(
  zoneId: string,
  totalGrams: number,
  currentShadeCode: string,
  targetLevel: number,
  reflection: Partial<Record<ReflectionAxis, number>>,
  greyPercentage = 0,
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING",
  minNaturalComponentShare?: number,
): MultiZoneMixInput {
  return {
    zoneId,
    totalGrams,
    diagnosis: {
      zone: {
        currentShadeCode,
        hairHistory: "NATURAL",
        greyPercentage,
        porosity: "NORMAL",
        hairCondition: "HEALTHY",
        ...(greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy }),
      },
      target: {
        targetLevel,
        reflection,
        reflectionIntensity: 1.5,
        ...(minNaturalComponentShare === undefined ? {} : { minNaturalComponentShare }),
      },
    },
  };
}

function actualZone(
  zoneId: string,
  components: readonly GoldenSalonActualComponent[],
  observedLevel: number,
  observedReflection: Partial<Record<ReflectionAxis, number>>,
  observedGreyCoveragePercent: number | null,
  outcome: GoldenSalonOutcome,
  notes: string,
): GoldenSalonActualZone {
  const total = components.reduce((sum, component) => sum + component.grams, 0);
  return {
    zoneId,
    components,
    developerVolume: 20,
    developerGrams: total,
    processingMinutes: 35,
    observedLevel,
    observedReflection,
    observedReflectionIntensity: 1.5,
    observedGreyCoveragePercent,
    outcome,
    notes,
  };
}

/** Synthetic fixtures are test data only, not salon evidence or approved protocols. */
export const GOLDEN_SALON_SYNTHETIC_CASES: readonly GoldenSalonCase[] = [
  {
    caseId: "synthetic-multizone-perfect-match",
    source: "synthetic",
    title: "Three-zone planner parity fixture",
    zones: [
      zoneInput("roots", 30, "5/00", 6.5, { natural: 0.25, ash: 0.375, beige: 0.375 }, 30, "FULL_COVERAGE"),
      zoneInput("mids", 40, "6/00", 7.5, { ash: 0.5, beige: 0.5 }),
      zoneInput("ends", 50, "8/00", 8.5, { ash: 0.3, beige: 0.7 }),
    ],
    actualZones: [
      actualZone("roots", [
        { code: "6/00", grams: 7.5 }, { code: "5/11", grams: 10 }, { code: "8/27", grams: 12.5 },
      ], 6.5, { natural: 0.25, ash: 0.375, beige: 0.375 }, 30, "success", "Synthetic exact planner parity; not a salon observation."),
      actualZone("mids", [
        { code: "7/11", grams: 20 }, { code: "8/27", grams: 20 },
      ], 7.5, { ash: 0.5, beige: 0.5 }, null, "success", "Synthetic exact planner parity; not a salon observation."),
      actualZone("ends", [
        { code: "7/11", grams: 11 }, { code: "8/27", grams: 21 }, { code: "10/23", grams: 18 },
      ], 8.5, { ash: 0.3, beige: 0.7 }, null, "success", "Synthetic exact planner parity; not a salon observation."),
    ],
  },
  {
    caseId: "synthetic-natural-lift-plus-one",
    source: "synthetic",
    title: "Natural lift plus one three-component candidate",
    zones: [
      zoneInput("roots", 20, "5/00", 6, { ash: 0.5, beige: 0.5 }),
    ],
    actualZones: [
      actualZone("roots", [
        { code: "4/81", grams: 2.5 }, { code: "5/11", grams: 10 }, { code: "8/27", grams: 7.5 },
      ], 6.1, { ash: 0.48, beige: 0.52 }, null, "acceptable", "Synthetic near-target observation, deliberately not an exact match."),
    ],
  },
  {
    caseId: "synthetic-ash-beige-natural-share",
    source: "synthetic",
    title: "Ash-beige with 25 percent natural share",
    zones: [
      zoneInput("roots", 20, "5/00", 6, { ash: 0.5, beige: 0.5 }, 25, "FULL_COVERAGE", 0.25),
    ],
    actualZones: [
      actualZone("roots", [
        { code: "6/00", grams: 5 }, { code: "5/11", grams: 10 }, { code: "8/27", grams: 5 },
      ], 6.2, { natural: 0.25, ash: 0.625, beige: 0.125 }, 25, "acceptable", "Synthetic Ash-Beige example; Reflection L1 intentionally remains above target."),
    ],
  },
];

export function evaluateGoldenSalonSyntheticCases(): GoldenSalonRegistryEvaluation {
  return evaluateGoldenSalonCaseRegistry(GOLDEN_SALON_SYNTHETIC_CASES);
}
