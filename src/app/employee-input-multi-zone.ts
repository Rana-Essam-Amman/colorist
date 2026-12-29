import {
  deriveEmployeeInputZone,
  type EmployeeInputZoneValues,
} from "./employee-input-model.js";
import type { EmployeeInputResult, EmployeeInputStatus } from "./employee-input-result.js";
import type { DyeFormulaSolver } from "./shadow-dye-lift-lowlight-service-decision.js";

export const EMPLOYEE_MULTI_ZONE_ORDER = [
  "roots",
  "mid-lengths",
  "ends",
  "face-frame",
] as const;

export type EmployeeMultiZoneId = (typeof EMPLOYEE_MULTI_ZONE_ORDER)[number];
export type EmployeeMultiZoneStatus =
  | "solver_routed"
  | "consultation_required"
  | "assessment_required"
  | "blocked";

export interface EmployeeMultiZoneInput extends Omit<EmployeeInputZoneValues, "weight"> {
  zoneId: string;
  targetLevel?: string | null;
  targetReflection?: string | null;
  weight?: number | null;
  serviceIntent?: string | null | undefined;
}

export interface EmployeeMultiZoneTimer {
  processingTimeMin: number;
  processingTimeMax: number;
  processingCheckpointMinutes: number;
}

export interface EmployeeMultiZoneResultZone {
  zoneId: string;
  label: string;
  status: EmployeeMultiZoneStatus;
  employeeStatus: EmployeeInputStatus;
  components: NonNullable<EmployeeInputResult["formula"]> | null;
  repigmentation: EmployeeInputResult["repigmentationStep"] | null;
  developerVolume: EmployeeInputResult["oxidantVolume"];
  developerGramsProvisional: number | null;
  developerRatio: EmployeeInputResult["mixingRatio"];
  timer: EmployeeMultiZoneTimer | null;
  reason: string | null;
  nextStep: string | null;
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}

export interface EmployeeMultiZoneTotals {
  status: "complete" | "partial" | "unavailable";
  dyeGrams: number | null;
  developerGramsProvisional: number | null;
  includedZoneIds: string[];
  excludedZoneIds: string[];
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}

export interface EmployeeMultiZoneResult {
  zones: EmployeeMultiZoneResultZone[];
  totals: EmployeeMultiZoneTotals;
  approvedForFormulaExecution: false;
  formulaExecutionAllowed: false;
}

const zoneLabels: Record<EmployeeMultiZoneId, string> = {
  roots: "الجذور",
  "mid-lengths": "منتصف الأطوال",
  ends: "الأطراف",
  "face-frame": "إطار الوجه",
};

function isKnownZone(zoneId: string): zoneId is EmployeeMultiZoneId {
  return EMPLOYEE_MULTI_ZONE_ORDER.some((knownZoneId) => knownZoneId === zoneId);
}

function assessmentZone(
  zoneId: string,
  reason: string,
  nextStep: string,
  employeeStatus: EmployeeInputStatus = "BLOCKED - NO VALID DERIVATION",
): EmployeeMultiZoneResultZone {
  return {
    zoneId,
    label: isKnownZone(zoneId) ? zoneLabels[zoneId] : zoneId,
    status: "assessment_required",
    employeeStatus,
    components: null,
    repigmentation: null,
    developerVolume: null,
    developerGramsProvisional: null,
    developerRatio: null,
    timer: null,
    reason,
    nextStep,
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}

function zoneStatus(result: EmployeeInputResult): EmployeeMultiZoneStatus {
  if (result.serviceDecisionStatus === "solver_routed") return "solver_routed";
  if (result.serviceDecisionStatus === "consultation_required") return "consultation_required";
  if (result.serviceDecisionStatus === "blocked") return "blocked";
  if (result.serviceDecisionStatus === "assessment_required") return "assessment_required";
  if (result.formula !== null) return "solver_routed";
  if (result.status === "NOT IN CATALOG" || result.status === "BLOCKED - NO VALID DERIVATION") {
    return "blocked";
  }
  return "assessment_required";
}

function publicZoneResult(
  zoneId: string,
  result: EmployeeInputResult,
): EmployeeMultiZoneResultZone {
  const status = zoneStatus(result);
  const routed = status === "solver_routed";
  return {
    zoneId,
    label: isKnownZone(zoneId) ? zoneLabels[zoneId] : zoneId,
    status,
    employeeStatus: result.status,
    components: routed ? result.formula : null,
    repigmentation: routed ? result.repigmentationStep ?? null : null,
    developerVolume: routed ? result.oxidantVolume : null,
    developerGramsProvisional: routed ? result.oxidantGrams : null,
    developerRatio: routed ? result.mixingRatio : null,
    timer: routed && result.processingTimeMin !== null &&
      result.processingTimeMax !== null && result.processingCheckpointMinutes !== null
      ? {
          processingTimeMin: result.processingTimeMin,
          processingTimeMax: result.processingTimeMax,
          processingCheckpointMinutes: result.processingCheckpointMinutes,
        }
      : null,
    reason: result.explanation[0] ?? null,
    nextStep: result.serviceDecisionNextStep ??
      (routed ? null : result.explanation[0] ?? "استكملي تشخيص هذه المنطقة قبل المتابعة."),
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}

function sumKnownGrams(values: Array<number | null | undefined>): { total: number | null; complete: boolean } {
  const numeric = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return {
    total: numeric.length === 0 ? null : numeric.reduce((sum, value) => sum + value, 0),
    complete: numeric.length === values.length,
  };
}

/**
 * Derives each supplied Employee zone independently through the existing single-zone path.
 * It deliberately does not call either multi-zone Shadow planner.
 */

/** Replace one re-derived zone while preserving every other zone result and recalculating totals. */
export function replaceEmployeeMultiZoneResultZone(
  previous: EmployeeMultiZoneResult,
  replacement: EmployeeMultiZoneResult,
  activeInputs: readonly EmployeeMultiZoneInput[],
  zoneId: EmployeeMultiZoneId,
): EmployeeMultiZoneResult {
  const nextZone = replacement.zones.find((zone) => zone.zoneId === zoneId);
  if (!nextZone) return previous;
  const zones = previous.zones.map((zone) => zone.zoneId === zoneId ? nextZone : zone);
  const weights = new Map(activeInputs.map((input) => [input.zoneId, input.weight ?? null]));
  const included = zones.filter((zone) => {
    const weight = weights.get(zone.zoneId);
    return zone.status === "solver_routed" && weight !== null &&
      weight !== undefined && Number.isFinite(weight) && weight > 0;
  });
  const excluded = zones.filter((zone) => !included.includes(zone));
  const dyeParts = included.flatMap((zone) => [
    ...(zone.components ?? []).map((part) => part.grams),
    ...(zone.repigmentation?.formula ?? []).map((part) => part.grams),
  ]);
  const developerParts = included.map((zone) => zone.developerGramsProvisional);
  const dyeSum = sumKnownGrams(dyeParts);
  const developerSum = sumKnownGrams(developerParts);
  const complete = zones.length > 0 && included.length === zones.length &&
    dyeSum.complete && developerSum.complete;
  return {
    ...previous,
    zones,
    totals: {
      status: included.length === 0 ? "unavailable" : complete ? "complete" : "partial",
      dyeGrams: included.length === 0 ? null : dyeSum.total,
      developerGramsProvisional: included.length === 0 ? null : developerSum.total,
      includedZoneIds: included.map((zone) => zone.zoneId),
      excludedZoneIds: excluded.map((zone) => zone.zoneId),
      developerGramsConfirmed: null,
      approvedForFormulaExecution: false,
    },
  };
}

export function deriveEmployeeMultiZoneInput(
  inputs: readonly EmployeeMultiZoneInput[],
  solver?: DyeFormulaSolver,
): EmployeeMultiZoneResult {
  const indexed = inputs.map((input, index) => ({ input, index }));
  const order = new Map<string, number>(EMPLOYEE_MULTI_ZONE_ORDER.map((id, index) => [id, index]));
  indexed.sort((a, b) =>
    (order.get(a.input.zoneId) ?? EMPLOYEE_MULTI_ZONE_ORDER.length) -
      (order.get(b.input.zoneId) ?? EMPLOYEE_MULTI_ZONE_ORDER.length) ||
    a.index - b.index,
  );

  const counts = new Map<string, number>();
  for (const { input } of indexed) counts.set(input.zoneId, (counts.get(input.zoneId) ?? 0) + 1);

  const derived = indexed.map(({ input }) => {
    const zoneId = input.zoneId;
    if (!isKnownZone(zoneId)) {
      return {
        zone: assessmentZone(
          zoneId,
          "معرّف المنطقة غير معروف؛ لم يتم دمجها مع منطقة أخرى.",
          "استخدمي أحد معرّفات المناطق الأربعة المعتمدة قبل الاشتقاق.",
        ),
        weightValid: false,
      };
    }
    if ((counts.get(zoneId) ?? 0) > 1) {
      return {
        zone: assessmentZone(
          zoneId,
          "معرّف المنطقة مكرر؛ تم إيقاف كل إدخالات هذا المعرّف بدلاً من استبدالها أو دمجها.",
          "احتفظي بإدخال واحد مستقل لكل منطقة ثم أعيدي الاشتقاق.",
        ),
        weightValid: false,
      };
    }

    const targetLevel = input.targetLevel ?? "";
    const targetReflection = input.targetReflection ?? "";
    if (input.hairHistory === "" || targetLevel.trim() === "" || targetReflection.trim() === "") {
      return {
        zone: assessmentZone(
          zoneId,
          "تاريخ الشعر أو الهدف غير مكتمل لهذه المنطقة.",
          "استكملي تاريخ الشعر والمستوى والانعكاس قبل اشتقاق التركيبة.",
        ),
        weightValid: false,
      };
    }

    const weight = input.weight ?? null;
    const values: EmployeeInputZoneValues = {
      serviceType: input.serviceType ?? (input.serviceIntent != null ? "DYE" : undefined),
      serviceIntent: input.serviceIntent ?? undefined,
      hairHistory: input.hairHistory,
      currentShadeCode: input.currentShadeCode,
      greyPercentage: input.greyPercentage,
      porosity: input.porosity,
      weight,
      ...(input.stubbornGrey === undefined ? {} : { stubbornGrey: input.stubbornGrey }),
      ...(input.greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
      ...(input.unwantedReflection === undefined ? {} : { unwantedReflection: input.unwantedReflection }),
      ...(input.unwantedReflectionSeverity === undefined ? {} : { unwantedReflectionSeverity: input.unwantedReflectionSeverity }),
      ...(input.hairCondition === undefined ? {} : { hairCondition: input.hairCondition }),
      ...(input.longHairDilution === undefined ? {} : { longHairDilution: input.longHairDilution }),
      ...(input.correctorReinforcement === undefined ? {} : { correctorReinforcement: input.correctorReinforcement }),
      ...(input.zeroZeroUse === undefined ? {} : { zeroZeroUse: input.zeroZeroUse }),
      ...(input.zeroZeroRemovalStrength === undefined ? {} : { zeroZeroRemovalStrength: input.zeroZeroRemovalStrength }),
      ...(input.strandTestAccepted === undefined ? {} : { strandTestAccepted: input.strandTestAccepted }),
      ...(input.colourRemovalAssessmentPending === undefined ? {} : { colourRemovalAssessmentPending: input.colourRemovalAssessmentPending }),
    };
    const result = deriveEmployeeInputZone(
      zoneId === "roots" ? "الجذور" : "الأطوال",
      values,
      targetLevel,
      targetReflection,
      solver,
    );
    return {
      zone: publicZoneResult(zoneId, result),
      weightValid: weight !== null && Number.isFinite(weight) && weight > 0,
    };
  });

  const included = derived.filter(({ zone, weightValid }) => zone.status === "solver_routed" && weightValid);
  const excluded = derived.filter(({ zone, weightValid }) => zone.status !== "solver_routed" || !weightValid);
  const dyeParts = included.flatMap(({ zone }) => [
    ...(zone.components ?? []).map((part) => part.grams),
    ...(zone.repigmentation?.formula ?? []).map((part) => part.grams),
  ]);
  const developerParts = included.map(({ zone }) => zone.developerGramsProvisional);
  const dyeSum = sumKnownGrams(dyeParts);
  const developerSum = sumKnownGrams(developerParts);
  const everyZoneIncluded = derived.length > 0 && included.length === derived.length;
  const totalsComplete = everyZoneIncluded && dyeSum.complete && developerSum.complete;
  const totalsStatus: EmployeeMultiZoneTotals["status"] = included.length === 0
    ? "unavailable"
    : totalsComplete ? "complete" : "partial";

  return {
    zones: derived.map(({ zone }) => zone),
    totals: {
      status: totalsStatus,
      dyeGrams: included.length === 0 ? null : dyeSum.total,
      developerGramsProvisional: included.length === 0 ? null : developerSum.total,
      includedZoneIds: included.map(({ zone }) => zone.zoneId),
      excludedZoneIds: excluded.map(({ zone }) => zone.zoneId),
      developerGramsConfirmed: null,
      approvedForFormulaExecution: false,
    },
    approvedForFormulaExecution: false,
    formulaExecutionAllowed: false,
  };
}
