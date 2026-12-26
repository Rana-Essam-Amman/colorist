import { catalogShadeLevel } from "./employee-input-catalog.js";
import type { EmployeeInputResult, EmployeeInputTrace } from "./employee-input-result.js";

interface EmployeeInputTraceSource {
  serviceType?: string | undefined;
  hairHistory: string;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number | null;
  porosity: string;
  unwantedReflection?: string | undefined;
  unwantedReflectionSeverity?: string | undefined;
  greyCoverageStrategy?: string | undefined;
  hairCondition?: string | undefined;
  stubbornGrey?: boolean | undefined;
  correctorReinforcement?: string | undefined;
  zeroZeroUse?: string | undefined;
  longHairDilution?: boolean | undefined;
  zeroZeroRemovalStrength?: string | undefined;
  strandTestAccepted?: boolean | undefined;
  colourRemovalAssessmentPending?: boolean | undefined;
}

/** Applies the optional 0/0 adjustment only after the existing dye formula is fully derived. */
export function buildEmployeeInputTrace<TValues extends EmployeeInputTraceSource>(
  values: TValues,
  totalWeight: number | null,
  result: EmployeeInputResult,
  zone: "الجذور" | "الأطوال" | "مفردة" = "مفردة",
): EmployeeInputTrace {
  const serviceType = values.serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? values.serviceType
    : values.targetLevel === "12" ? "LEVEL_12" : values.serviceType ?? "UNKNOWN";
  const components = result.formula?.flatMap((part) =>
    typeof part.grams === "number" ? [{ code: part.code, grams: part.grams }] : []) ?? [];
  const hasMix = result.formula !== null && components.length === result.formula.length;
  const ignoredInputs = serviceType === "TONER" || serviceType === "CHROMA"
    ? ["greyPercentage", "greyCoverageStrategy", "stubbornGrey", "correctorReinforcement", "zeroZeroUse", "unwantedReflection", "unwantedReflectionSeverity"]
    : serviceType === "LEVEL_12"
      ? ["correctorReinforcement", "zeroZeroUse", "unwantedReflection", "unwantedReflectionSeverity", "stubbornGrey"]
      : serviceType === "FANTASY_PASTEL" || serviceType === "CLEAR_GLOSS" ||
          serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL"
        ? ["correctorReinforcement", "unwantedReflection", "unwantedReflectionSeverity", "greyCoverageStrategy", "stubbornGrey"]
        : [];
  const checkpoint = result.processingCheckpointMinutes;
  const duration = result.totalProcessingMinutes ?? result.processingTimeMax;
  return {
    schemaVersion: 1,
    zone,
    serviceType,
    inputs: {
      hairHistory: values.hairHistory,
      currentShadeCode: values.currentShadeCode,
      naturalLevel: catalogShadeLevel(values.currentShadeCode),
      greyPercentage: serviceType === "TONER" || serviceType === "CHROMA" ? null : values.greyPercentage,
      greyCoverageStrategy: values.greyCoverageStrategy ?? null,
      targetLevel: values.targetLevel,
      targetReflection: values.targetReflection,
      hairCondition: values.hairCondition ?? "HEALTHY",
      porosity: values.porosity,
      colourWeight: totalWeight,
      stubbornGrey: values.stubbornGrey === true,
      correctorReinforcement: values.correctorReinforcement ?? "NONE",
      zeroZeroUse: values.zeroZeroUse ?? "NONE",
      longHairDilution: values.longHairDilution === true,
      zeroZeroRemovalStrength: values.zeroZeroRemovalStrength ?? null,
      strandTestAccepted: values.strandTestAccepted === true,
      colourRemovalAssessmentPending: values.colourRemovalAssessmentPending === true,
    },
    decisions: [
      { key: "greyDistributionLevel", value: result.greyDistributionLevel ?? null },
      { key: "repigmentation", value: result.repigmentationStep ? "REQUIRED" : result.status === "NEEDS REPIGMENTATION ASSESSMENT" ? "ASSESSMENT_REQUIRED" : "NOT_APPLIED" },
      { key: "zeroZero", value: components.some((part) => part.code === "0/0") ? "APPLIED" : values.zeroZeroUse && values.zeroZeroUse !== "NONE" ? "NOT_APPLIED_OR_BLOCKED" : "NOT_SELECTED" },
      { key: "correctorPurpose", value: components.some((part) => ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code)) ? values.unwantedReflection && values.unwantedReflection !== "NONE" ? "DIAGNOSED_NEUTRALIZATION" : values.correctorReinforcement && values.correctorReinforcement !== "NONE" ? "INTENSIFY" : "ANTICIPATED_UNDERTONE" : "NONE" },
      { key: "correctorGrams", value: components.filter((part) => ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code)).reduce((sum, part) => sum + part.grams, 0) },
      { key: "oxygenVolume", value: result.oxidantVolume },
      { key: "oxygenGrams", value: result.oxidantGrams },
      { key: "mixingRatio", value: result.mixingRatio },
      { key: "processingTimeMin", value: result.processingTimeMin },
      { key: "processingTimeMax", value: result.processingTimeMax },
      { key: "checkpointMinutes", value: result.processingCheckpointMinutes },
      ...(result.chemicalTrace ?? []).filter((entry) =>
        entry.rule.startsWith("DYE_DEVELOPER_") || entry.rule.startsWith("DEVELOPER_") ||
        entry.rule === "APPROVED_FOR_FORMULA_EXECUTION"
      ).map((entry) => ({ key: entry.rule, value: entry.detail })),
    ],
    outcome: { status: result.status, reasonCode: result.blockingReason ?? (hasMix ? null : result.status) },
    mix: hasMix ? {
      components,
      totalColourGrams: components.reduce((sum, part) => sum + part.grams, 0),
      vesselKey: `${zone}:${serviceType}`,
      oxygenGroupKey: result.oxidantVolume === null ? null : `VOL_${result.oxidantVolume}`,
      repigmentation: result.repigmentationStep &&
        result.repigmentationStep.formula.every((part) => typeof part.grams === "number")
        ? {
          components: result.repigmentationStep.formula.map((part) => ({ code: part.code, grams: part.grams ?? 0 })),
          totalColourGrams: result.repigmentationStep.formula.reduce((sum, part) => sum + (part.grams ?? 0), 0),
          oxidantVolume: result.repigmentationStep.oxidantVolume,
          oxidantGrams: result.repigmentationStep.oxidantGrams,
          mixingRatio: result.repigmentationStep.mixingRatio,
          processingTimeMin: result.repigmentationStep.processingTimeMin,
          processingTimeMax: result.repigmentationStep.processingTimeMax,
          checkpointMinutes: result.repigmentationStep.processingCheckpointMinutes,
        } : null,
      oxidantVolume: result.oxidantVolume,
      oxidantGrams: result.oxidantGrams,
      mixingRatio: result.mixingRatio,
      processingTimeMin: result.processingTimeMin,
      processingTimeMax: result.processingTimeMax,
      checkpointMinutes: result.processingCheckpointMinutes,
    } : null,
    chemicalRules: result.chemicalTrace ?? [],
    ignoredInputs,
    timer: hasMix && duration !== null && checkpoint !== null
      ? { durationMinutes: duration, checkpointMinutes: checkpoint, startEvent: "DYE_APPLIED" }
      : null,
  };
}

export function createEmployeeInputTrace<TValues extends EmployeeInputTraceSource>(
  values: TValues,
  totalWeight: number | null,
  result: EmployeeInputResult,
  zone: "الجذور" | "الأطوال" | "مفردة" = "مفردة",
): EmployeeInputResult {
  const { chemicalTrace, ...publicResult } = result;
  return { ...publicResult, trace: buildEmployeeInputTrace(values, totalWeight, result, zone) };
}
