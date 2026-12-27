import { decideEmployeeDyeDeveloper } from "./employee-dye-developer-decision.js";
import type { EmployeeInputResult } from "./employee-input-result.js";
import type { EmployeeInputValues } from "./employee-input-values.js";
import type { DyeFormulaAdjustmentResult } from "./dye-formula-adjustments.js";

export type EmployeeDeveloperSelectionValues = Pick<
  EmployeeInputValues,
  "serviceType" | "hairHistory" | "greyPercentage" | "greyCoverageStrategy" |
  "stubbornGrey" | "porosity" | "hairCondition"
>;

export function employeeGreyDistributionLevel(
  values: EmployeeDeveloperSelectionValues,
): 0 | 1 | 2 | undefined {
  const greyPercentage = values.greyPercentage;
  if (greyPercentage === null) return undefined;
  if (greyPercentage <= 0) return 0;
  if (greyPercentage <= 40) {
    return values.greyCoverageStrategy === "FULL_COVERAGE" || values.stubbornGrey === true ? 1 : 0;
  }
  if (greyPercentage <= 70) return values.greyCoverageStrategy === "FULL_COVERAGE" ? 2 : 1;
  return 2;
}

/**
 * Applies the existing employee DYE developer decision to an adjustment result.
 * The decision policy remains in employee-dye-developer-decision; this adapter
 * only maps its existing output fields onto the shared result contract.
 */
export function applyEmployeeDyeDeveloperSelection(result: EmployeeInputResult, values: EmployeeDeveloperSelectionValues, currentLevel: number | null, targetLevel: number, dyeGrams: number | null, forceDecision?: boolean, includeDeveloperTrace?: boolean): EmployeeInputResult;
export function applyEmployeeDyeDeveloperSelection(result: DyeFormulaAdjustmentResult, values: EmployeeDeveloperSelectionValues, currentLevel: number | null, targetLevel: number, dyeGrams: number | null, forceDecision?: boolean, includeDeveloperTrace?: boolean): DyeFormulaAdjustmentResult;
export function applyEmployeeDyeDeveloperSelection(
  result: EmployeeInputResult | DyeFormulaAdjustmentResult,
  values: EmployeeDeveloperSelectionValues,
  currentLevel: number | null,
  targetLevel: number,
  dyeGrams: number | null,
  forceDecision = false,
  includeDeveloperTrace = true,
): EmployeeInputResult | DyeFormulaAdjustmentResult {
  const greyDistributionLevel = employeeGreyDistributionLevel(values);
  const displayMetadata = {
    stubbornGrey: values.stubbornGrey === true,
    ...(greyDistributionLevel === undefined ? {} : { greyDistributionLevel }),
  };
  if (values.serviceType && values.serviceType !== "DYE") {
    return { ...result, ...displayMetadata };
  }
  const decision = decideEmployeeDyeDeveloper({
    serviceType: values.serviceType,
    hairHistory: values.hairHistory,
    currentLevel,
    targetLevel,
    ash: 0,
    beige: 0,
    greyPercentage: values.greyPercentage,
    greyStrategy: values.greyCoverageStrategy,
    stubbornGrey: values.stubbornGrey,
    hairTexture: "UNKNOWN",
    hairResistance: "UNKNOWN",
    porosity: values.porosity,
    hairCondition: values.hairCondition,
    dyeGrams,
  });
  const chemicalTrace = includeDeveloperTrace
    ? [
        ...(result.chemicalTrace ?? []),
        { rule: "DYE_DEVELOPER_STATUS", detail: decision.status },
        { rule: "DYE_DEVELOPER_PROVISIONAL", detail: "true" },
        ...decision.reasonCodes.flatMap((reason) => [
          { rule: reason, detail: "DYE developer decision reason." },
          { rule: "DYE_DEVELOPER_REASON", detail: reason },
        ]),
        ...decision.warningCodes.map((rule) => ({ rule, detail: "DYE developer policy warning." })),
        { rule: "DEVELOPER_RATIO", detail: String(decision.developerRatio ?? "NONE") },
        { rule: "DEVELOPER_GRAMS_PROVISIONAL", detail: String(decision.developerGramsProvisional ?? "NONE") },
        { rule: "DEVELOPER_GRAMS_CONFIRMED", detail: "null" },
        { rule: "APPROVED_FOR_FORMULA_EXECUTION", detail: "false" },
        ...decision.trace.map((detail, index) => ({ rule: `DYE_DEVELOPER_TRACE_${index + 1}`, detail })),
      ]
    : result.chemicalTrace ?? [];
  if (!result.formula && !forceDecision) {
    return { ...result, ...displayMetadata, chemicalTrace };
  }
  if (decision.status !== "selected" || decision.developerVolume === null ||
      decision.processingWindowMinutes === null || decision.checkAtMinutes === null) {
    return {
      ...result,
      ...displayMetadata,
      status: decision.reasonCodes[0] === "HAIR_CONDITION_ASSESSMENT_REQUIRED"
        ? "NEEDS_CONDITION_ASSESSMENT"
        : decision.reasonCodes[0] === "REPIGMENTATION_REQUIRED"
          ? "NEEDS REPIGMENTATION ASSESSMENT"
          : decision.reasonCodes[0] === "PREVIOUS_COLOR_CANNOT_BE_LIFTED" ||
              decision.reasonCodes[0] === "LIFT_ABOVE_THREE_REQUIRES_SEPARATE_SERVICE"
            ? "NEEDS LIGHTENING ASSESSMENT"
            : decision.status === "assessment" ? "NEEDS_HIGH_LIFT_ASSESSMENT" : "BLOCKED - NO VALID DERIVATION",
      formula: null,
      mixingRatio: null,
      oxidantGrams: null,
      oxidantVolume: null,
      processingTimeMin: null,
      processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: result.explanation,
      chemicalTrace,
      approvedForFormulaExecution: false,
    };
  }
  if (!result.formula) return { ...result, ...displayMetadata, chemicalTrace };
  return {
    ...result,
    ...displayMetadata,
    oxidantGrams: decision.developerGramsProvisional,
    oxidantVolume: decision.developerVolume,
    processingTimeMin: decision.processingWindowMinutes.min,
    processingTimeMax: decision.processingWindowMinutes.max,
    processingCheckpointMinutes: decision.checkAtMinutes,
    chemicalTrace,
    approvedForFormulaExecution: false,
  };
}
