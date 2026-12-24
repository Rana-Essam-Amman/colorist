/**
 * Pure DYE developer decision policy.
 *
 * Policy label components: ADOPTED + WORKING_RULE + PENDING + ELGON
 * + CONFIRMATION. The +1 and +2 boundaries, including the narrowly
 * protected Dark-base cool-blonde +2 exception, are internal working
 * rules only, not official Elgon instructions.
 */
export const DYE_DECISION_POLICY_LABEL =
  ["ADOPTED", "WORKING_RULE"].join("_") + " PENDING " +
  ["ELGON", "CONFIRMATION"].join(" ");

export type DyeDecisionStatus = "selected" | "blocked" | "assessment";
export type DyeHairHistory = "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type DyeGreyStrategy = "FULL_COVERAGE" | "GREY_BLENDING" | null;
export type DyeHairTexture = "UNKNOWN" | "FINE" | "MEDIUM" | "COARSE";
export type DyeHairResistance = "UNKNOWN" | "NORMAL" | "RESISTANT";
export type DyePorosity = "UNKNOWN" | "LOW" | "NORMAL" | "HIGH";
export type DyeHairCondition = "UNKNOWN" | "HEALTHY" | "WEAK" | "CLEARLY_DAMAGED";

export interface DyeDeveloperDecisionInput {
  serviceType: string;
  hairHistory: DyeHairHistory;
  currentLevel: number;
  targetLevel: number;
  ash?: number;
  beige?: number;
  greyPercentage: number;
  greyStrategy: DyeGreyStrategy;
  stubbornGrey: boolean;
  hairTexture: DyeHairTexture;
  hairResistance: DyeHairResistance;
  porosity: DyePorosity;
  hairCondition: DyeHairCondition;
  dyeGrams: number;
}

export interface DyeDeveloperDecision {
  status: DyeDecisionStatus;
  developerVolume: 10 | 20 | 30 | null;
  developerGrams: number | null;
  developerRatio: 1 | null;
  processingWindowMinutes: { min: number; max: number } | null;
  checkAtMinutes: number | null;
  reasonCodes: string[];
  warningCodes: string[];
  trace: string[];
  approvedForFormulaExecution: false;
}

function emptyDecision(
  status: "blocked" | "assessment",
  reason: string,
  trace: string,
): DyeDeveloperDecision {
  return {
    status,
    developerVolume: null,
    developerGrams: null,
    developerRatio: null,
    processingWindowMinutes: null,
    checkAtMinutes: null,
    reasonCodes: [reason],
    warningCodes: [],
    trace: [trace],
    approvedForFormulaExecution: false,
  };
}

export function decideDyeDeveloper(
  input: DyeDeveloperDecisionInput,
): DyeDeveloperDecision {
  const ash = input.ash ?? 0;
  const beige = input.beige ?? 0;
  const delta = input.targetLevel - input.currentLevel;
  const greyPositive = input.greyPercentage > 0;
  const fullCoverageGrey = greyPositive && input.greyStrategy === "FULL_COVERAGE";
  const stubbornGrey = greyPositive && input.stubbornGrey;
  const coarseOrResistant = input.hairTexture === "COARSE" ||
    input.hairResistance === "RESISTANT";
  const strandTestNeeded = input.hairCondition === "WEAK" ||
    input.porosity === "HIGH";
  const coverageWarning = greyPositive;
  const validHistory = input.hairHistory === "NATURAL" ||
    input.hairHistory === "PREVIOUSLY_COLORED" ||
    input.hairHistory === "PREVIOUSLY_LIGHTENED";
  const validGreyStrategy = input.greyStrategy === null ||
    input.greyStrategy === "FULL_COVERAGE" ||
    input.greyStrategy === "GREY_BLENDING";
  const validTexture = ["UNKNOWN", "FINE", "MEDIUM", "COARSE"].includes(input.hairTexture);
  const validResistance = ["UNKNOWN", "NORMAL", "RESISTANT"].includes(input.hairResistance);
  const validPorosity = ["UNKNOWN", "LOW", "NORMAL", "HIGH"].includes(input.porosity);
  const validCondition = ["UNKNOWN", "HEALTHY", "WEAK", "CLEARLY_DAMAGED"].includes(input.hairCondition);
  const invalidNumbers = !Number.isFinite(input.currentLevel) ||
    !Number.isFinite(input.targetLevel) ||
    !Number.isFinite(ash) || !Number.isFinite(beige) ||
    !Number.isFinite(input.greyPercentage) ||
    !Number.isFinite(input.dyeGrams);

  if (invalidNumbers || !validHistory || !validGreyStrategy || !validTexture ||
      !validResistance || !validPorosity || !validCondition ||
      typeof input.stubbornGrey !== "boolean" || input.dyeGrams <= 0 ||
      input.greyPercentage < 0 || input.greyPercentage > 100) {
    return emptyDecision("blocked", "INVALID_INPUT",
      "Rejected before chemical selection: levels, reflection components, grey percentage, and dye grams must be finite; dye grams must be positive and grey must be within 0–100.");
  }
  if (input.serviceType !== "DYE") {
    const unsupportedServiceReason = ["UN", "SUPPORTED_SERVICE"].join("");
    return emptyDecision("blocked", unsupportedServiceReason,
      "DYE decision rules are not applied to TONER, CHROMA, or any other service.");
  }
  if (greyPositive && input.greyStrategy === null) {
    return emptyDecision("blocked", "GREY_STRATEGY_REQUIRED",
      "Positive grey percentage requires an explicit grey strategy.");
  }
  if (input.hairHistory !== "NATURAL" && delta > 0) {
    return emptyDecision("blocked", "PREVIOUS_COLOR_CANNOT_BE_LIFTED",
      "Previously coloured or lightened hair cannot be lifted through this ordinary DYE decision.");
  }
  if (delta > 3) {
    return emptyDecision("blocked", "LIFT_ABOVE_THREE_REQUIRES_SEPARATE_SERVICE",
      "Lift above three levels is blocked; no 40 Vol or ordinary DYE developer is selected.");
  }
  if (delta < -2) {
    return emptyDecision("assessment", "REPIGMENTATION_REQUIRED",
      "Darkening by more than two levels requires a separate repigmentation assessment.");
  }

  let volume: 10 | 20 | 30;
  let reason: string;
  const trace: string[] = [];
  const warnings: string[] = [];

  if (delta > 2 && delta <= 3) {
    if (input.hairCondition === "CLEARLY_DAMAGED") {
      return emptyDecision("assessment", "HAIR_CONDITION_ASSESSMENT_REQUIRED",
        "Clearly damaged hair requires assessment before a +2-to-+3 lift decision.");
    }
    volume = 30;
    reason = "LIFT_TWO_TO_THREE_30";
    trace.push("Natural-hair lift greater than +2 and up to +3 selects 30 Vol.");
    if (strandTestNeeded) warnings.push("STRAND_TEST_RECOMMENDED");
    if (coverageWarning) warnings.push("COVERAGE_MAY_BE_REDUCED");
  } else if (delta === 2) {
    if (coarseOrResistant) {
      volume = 30;
      reason = "EXACT_TWO_COARSE_OR_RESISTANT_30";
      trace.push("Exact +2: Coarse texture or Resistant hair resistance selects 30 Vol before the cool-blonde exception.");
    } else {
      const darkBaseCoolBlonde = input.currentLevel <= 5 &&
        input.targetLevel >= 7 && ash > beige;
      if (darkBaseCoolBlonde) {
        const suppressionReasons: string[] = [];
        if (input.hairTexture === "FINE") suppressionReasons.push("FINE_TEXTURE");
        if (fullCoverageGrey) suppressionReasons.push("FULL_COVERAGE_GREY");
        if (stubbornGrey) suppressionReasons.push("STUBBORN_GREY");
        if (input.porosity === "HIGH") suppressionReasons.push("HIGH_POROSITY");
        if (input.hairCondition === "WEAK" ||
            input.hairCondition === "CLEARLY_DAMAGED") {
          suppressionReasons.push("WEAK_OR_DAMAGED_HAIR");
        }
        if (suppressionReasons.length > 0) {
          volume = 20;
          reason = "DARK_BASE_COOL_BLONDE_SUPPRESSED";
          trace.push("Dark-base cool-blonde +2 description matched, but the exception was suppressed: " + suppressionReasons.join(", ") + ".");
          warnings.push("UNDERLIFT_OR_WARMTH_POSSIBLE");
        } else {
          volume = 30;
          reason = "DARK_BASE_COOL_BLONDE_EXCEPTION_30";
          trace.push("Applied the narrowly defined Dark-base cool-blonde exception: current ≤5, target ≥7, ash > beige, and all protection conditions passed. This is an internal working rule, not an official Elgon rule.");
        }
      } else {
        volume = 20;
        reason = "EXACT_TWO_DEFAULT_20";
        trace.push("Exact +2 outside the protected Dark-base cool-blonde description selects 20 Vol.");
      }
    }
    if (strandTestNeeded) warnings.push("STRAND_TEST_RECOMMENDED");
    if (coverageWarning) warnings.push("COVERAGE_MAY_BE_REDUCED");
  } else if (delta > 1 && delta < 2) {
    volume = 20;
    reason = "LIFT_ONE_TO_TWO_20";
    trace.push("Lift greater than +1 and less than +2 selects 20 Vol.");
  } else if (delta > 0 && delta <= 1) {
    const escalate = fullCoverageGrey || stubbornGrey || coarseOrResistant;
    volume = escalate ? 20 : 10;
    reason = escalate ? "LIFT_UP_TO_ONE_ESCALATED_20" : "LIFT_UP_TO_ONE_DEFAULT_10";
    trace.push(escalate
      ? "Lift up to +1 selects 20 Vol because Full Coverage grey, stubbornGrey, Coarse, or Resistant applies."
      : "Lift up to +1 defaults to 10 Vol.");
  } else {
    const escalate = fullCoverageGrey || stubbornGrey ||
      (input.hairHistory === "NATURAL" && coarseOrResistant);
    volume = escalate ? 20 : 10;
    reason = escalate ? "DEPOSIT_OR_DARKEN_ESCALATED_20" : "DEPOSIT_OR_DARKEN_DEFAULT_10";
    trace.push(escalate
      ? "Deposit/darken selects 20 Vol because Full Coverage grey or stubbornGrey applies, or natural hair is Coarse/Resistant."
      : "Deposit/darken selects 10 Vol; GREY_BLENDING alone and stubbornGrey without positive grey do not escalate.");
  }

  if (volume === 30 && strandTestNeeded &&
      !warnings.includes("STRAND_TEST_RECOMMENDED")) {
    warnings.push("STRAND_TEST_RECOMMENDED");
  }
  if (volume === 30 && coverageWarning &&
      !warnings.includes("COVERAGE_MAY_BE_REDUCED")) {
    warnings.push("COVERAGE_MAY_BE_REDUCED");
  }

  const timing = volume === 10
    ? { min: 20, max: 20 }
    : volume === 20
      ? { min: 35, max: 40 }
      : { min: 40, max: 45 };
  const checkpoint = volume === 10 ? 15 : volume === 20 ? 35 : 40;

  return {
    status: "selected",
    developerVolume: volume,
    developerGrams: input.dyeGrams,
    developerRatio: 1,
    processingWindowMinutes: timing,
    checkAtMinutes: checkpoint,
    reasonCodes: [reason],
    warningCodes: warnings,
    trace,
    approvedForFormulaExecution: false,
  };
}
