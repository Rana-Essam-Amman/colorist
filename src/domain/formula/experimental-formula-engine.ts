/**
 * Experimental Formula Engine.
 *
 * Experimental arithmetic is isolated from official customer execution.
 * Experimental arithmetic is limited to the explicit user-recorded AWR-001,
 * AWR-016, and AWR-017 rules. Missing selector inputs remain UNKNOWN.
 */
export const APPROVED_FOR_FORMULA_EXECUTION = false as const;
export const EXPERIMENTAL_NOTICE =
  "EXPERIMENTAL - للاختبار على خصلة فقط - بانتظار تأكيد Elgon" as const;

export interface ExperimentalFormulaInput {
  naturalLevel: string;
  whiteHairPercentage: number;
  desiredLevel: string;
  tone: string;
  /** Must be supplied explicitly; tone alone cannot establish this. */
  shadeClass?: "FASHION" | "NATURAL";
  /** Total dye mass in grams, including corrector; AWR-017 oxidant is 1:1. */
  totalDyeGrams?: number;
  /** Unwanted undertone to neutralize; required to select the AWR-016 corrector. */
  unwantedUndertone?: "RED" | "ORANGE" | "YELLOW";
  /** AWR-016 dose category; no category is inferred from tone. */
  correctorIntensity?: "LIGHT" | "MEDIUM" | "STRONG";
  /** Lift difference in levels; required for AWR-017 strength selection. */
  liftDifference?: number;
  /** AWR-017's 40 Vol rule is restricted to virgin, healthy hair. */
  hairVirginAndHealthy?: boolean;
  evidence?: Partial<FormulaGateEvidence>;
}

export interface FormulaGateEvidence {
  exactProductIdentity: string;
  validShadeIdentity: string;
  chemicalAndColourHistory: string;
  sectionMappingAndBanding: string;
  hairConditionAndDamage: string;
  whiteHairDistribution: string;
  exactFormulaAndProcessingInstructions: string;
}
export type FormulaGateId =
  | "exact-product-identity"
  | "valid-shade-identity"
  | "starting-state-and-target"
  | "chemical-and-colour-history"
  | "section-mapping-and-banding"
  | "hair-condition-and-damage"
  | "white-hair-percentage-and-distribution"
  | "exact-formula-and-processing-instructions";
export interface FormulaGateResult {
  id: FormulaGateId;
  provided: boolean;
  status: "PROVIDED" | "MISSING";
}
export type RuleSource = "AWR-001" | "AWR-016" | "AWR-017";
export type SupportedAmount =
  | { status: "CALCULATED_RANGE"; minGrams: number; maxGrams: number; source: RuleSource }
  | { status: "CALCULATED"; grams: number; source: RuleSource }
  | { status: "UNKNOWN"; reason: string };
export type SupportedOxidantStrength =
  | { status: "CALCULATED_RANGE"; minVol: 10; maxVol: 20; source: "AWR-017" }
  | { status: "CALCULATED"; vol: 30 | 40; source: "AWR-017" }
  | { status: "UNKNOWN"; reason: string };
export interface ExperimentalFormula {
  targetDyeGrams: SupportedAmount;
  naturalDyeGrams: SupportedAmount;
  correctorColor: "GREEN" | "BLUE" | "VIOLET" | { status: "UNKNOWN"; reason: string };
  correctorGrams: SupportedAmount;
  oxidantGrams: SupportedAmount;
  oxidantStrength: SupportedOxidantStrength;
}
export interface ExperimentalFormulaResult {
  status: "INVALID_INPUT" | "EXPERIMENTAL_PARTIAL";
  approvedForFormulaExecution: false;
  notice: typeof EXPERIMENTAL_NOTICE;
  inputValid: boolean;
  inputErrors: string[];
  gates: FormulaGateResult[];
  missingGates: FormulaGateId[];
  formula: ExperimentalFormula | null;
}
const hasText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const evidenceFields: ReadonlyArray<{
  id: Exclude<FormulaGateId, "starting-state-and-target" | "white-hair-percentage-and-distribution">;
  key: keyof FormulaGateEvidence;
}> = [
  { id: "exact-product-identity", key: "exactProductIdentity" },
  { id: "valid-shade-identity", key: "validShadeIdentity" },
  { id: "chemical-and-colour-history", key: "chemicalAndColourHistory" },
  { id: "section-mapping-and-banding", key: "sectionMappingAndBanding" },
  { id: "hair-condition-and-damage", key: "hairConditionAndDamage" },
  { id: "exact-formula-and-processing-instructions", key: "exactFormulaAndProcessingInstructions" },
];
function unknownAmount(reason: string): { status: "UNKNOWN"; reason: string } {
  return { status: "UNKNOWN", reason };
}

/** Calculates only AWR-001's explicit 60g fashion-shade split, scaled proportionally. */
export function evaluateExperimentalFormula(input: ExperimentalFormulaInput): ExperimentalFormulaResult {
  const inputErrors: string[] = [];
  if (!hasText(input.naturalLevel)) inputErrors.push("NL_REQUIRED");
  if (!Number.isFinite(input.whiteHairPercentage) || input.whiteHairPercentage < 0 || input.whiteHairPercentage > 100) {
    inputErrors.push("WHITE_HAIR_PERCENTAGE_OUT_OF_RANGE");
  }
  if (!hasText(input.desiredLevel)) inputErrors.push("DL_REQUIRED");
  if (!hasText(input.tone)) inputErrors.push("TONE_REQUIRED");
  if (input.totalDyeGrams !== undefined && (!Number.isFinite(input.totalDyeGrams) || input.totalDyeGrams <= 0)) {
    inputErrors.push("TOTAL_DYE_GRAMS_MUST_BE_POSITIVE");
  }
  if (input.liftDifference !== undefined && (!Number.isFinite(input.liftDifference) || input.liftDifference < 0)) {
    inputErrors.push("LIFT_DIFFERENCE_MUST_BE_NON_NEGATIVE");
  }

  const startingStatePassed = hasText(input.naturalLevel) && hasText(input.desiredLevel);
  const whiteHairPassed = Number.isFinite(input.whiteHairPercentage) &&
    input.whiteHairPercentage >= 0 && input.whiteHairPercentage <= 100 &&
    hasText(input.evidence?.whiteHairDistribution);
  const gates: FormulaGateResult[] = [
    ...evidenceFields.slice(0, 2).map(({ id, key }) => ({
      id, provided: hasText(input.evidence?.[key]),
      status: hasText(input.evidence?.[key]) ? "PROVIDED" as const : "MISSING" as const,
    })),
    { id: "starting-state-and-target", provided: startingStatePassed, status: startingStatePassed ? "PROVIDED" : "MISSING" },
    ...evidenceFields.slice(2, 5).map(({ id, key }) => ({
      id, provided: hasText(input.evidence?.[key]),
      status: hasText(input.evidence?.[key]) ? "PROVIDED" as const : "MISSING" as const,
    })),
    { id: "white-hair-percentage-and-distribution", provided: whiteHairPassed, status: whiteHairPassed ? "PROVIDED" : "MISSING" },
    { id: "exact-formula-and-processing-instructions",
      provided: hasText(input.evidence?.exactFormulaAndProcessingInstructions),
      status: hasText(input.evidence?.exactFormulaAndProcessingInstructions) ? "PROVIDED" : "MISSING" },
  ];

  if (inputErrors.length > 0) {
    return { status: "INVALID_INPUT", approvedForFormulaExecution: false, notice: EXPERIMENTAL_NOTICE,
      inputValid: false, inputErrors, gates, missingGates: gates.filter(g => !g.provided).map(g => g.id), formula: null };
  }

  const unknown = unknownAmount("UNKNOWN — no explicit supporting rule/value in ADOPTED_WORKING_RULES.md");
  let targetDyeGrams: SupportedAmount = unknown;
  let naturalDyeGrams: SupportedAmount = unknown;
  const hasSupportedAwr001Context =
    input.shadeClass !== undefined &&
    input.totalDyeGrams !== undefined &&
    input.whiteHairPercentage <= 40;

  if (hasSupportedAwr001Context && input.shadeClass === "NATURAL") {
    targetDyeGrams = { status: "CALCULATED", grams: input.totalDyeGrams!, source: "AWR-001" };
    naturalDyeGrams = { status: "CALCULATED", grams: 0, source: "AWR-001" };
  } else if (hasSupportedAwr001Context && input.shadeClass === "FASHION") {
    // AWR-001 gives 40–45g fashion + 15–20g natural for a 60g total.
    const scale = input.totalDyeGrams! / 60;
    targetDyeGrams = { status: "CALCULATED_RANGE", minGrams: 40 * scale, maxGrams: 45 * scale, source: "AWR-001" };
    naturalDyeGrams = { status: "CALCULATED_RANGE", minGrams: 15 * scale, maxGrams: 20 * scale, source: "AWR-001" };
  }

  let correctorColor: ExperimentalFormula["correctorColor"] = {
    status: "UNKNOWN",
    reason: "AWR-016 requires an explicit unwanted undertone.",
  };
  const correctorColors = { RED: "GREEN", ORANGE: "BLUE", YELLOW: "VIOLET" } as const;
  if (input.unwantedUndertone) correctorColor = correctorColors[input.unwantedUndertone];

  let correctorGrams: SupportedAmount = unknownAmount(
    "AWR-016 requires an explicit unwanted undertone and corrector intensity."
  );
  if (input.unwantedUndertone && input.correctorIntensity) {
    const dose = {
      LIGHT: { min: 1, max: 2 },
      MEDIUM: { min: 3, max: 4 },
      STRONG: { min: 4, max: 5 },
    }[input.correctorIntensity];
    correctorGrams = {
      status: "CALCULATED_RANGE",
      minGrams: dose.min,
      maxGrams: dose.max,
      source: "AWR-016",
    };
    // AWR-016 says the corrector is deducted from the target dye amount.
    if (targetDyeGrams.status === "CALCULATED") {
      targetDyeGrams = {
        status: "CALCULATED_RANGE",
        minGrams: targetDyeGrams.grams - dose.max,
        maxGrams: targetDyeGrams.grams - dose.min,
        source: "AWR-016",
      };
    } else if (targetDyeGrams.status === "CALCULATED_RANGE") {
      targetDyeGrams = {
        status: "CALCULATED_RANGE",
        minGrams: targetDyeGrams.minGrams - dose.max,
        maxGrams: targetDyeGrams.maxGrams - dose.min,
        source: "AWR-016",
      };
    }
  }

  let oxidantStrength: SupportedOxidantStrength = unknownAmount(
    "AWR-017 requires an explicit lift difference; 40 Vol additionally requires virgin, healthy hair."
  );
  if (input.liftDifference !== undefined) {
    if (input.liftDifference === 0 || input.liftDifference === 1) {
      oxidantStrength = { status: "CALCULATED", vol: 10, source: "AWR-018" };
    } else if (input.liftDifference === 2) {
      oxidantStrength = { status: "CALCULATED", vol: 20, source: "AWR-018" };
    } else if (input.liftDifference === 3) {
      oxidantStrength = { status: "CALCULATED", vol: 30, source: "AWR-018" };
    } else if (input.liftDifference === 4 && input.hairVirginAndHealthy === true) {
      oxidantStrength = { status: "CALCULATED", vol: 40, source: "AWR-017" };
    }
  }

  // Only calculate the 1:1 oxidant mass when AWR-017's strength branch is supported.
  const oxidantGrams: SupportedAmount =
    oxidantStrength.status !== "UNKNOWN" && input.totalDyeGrams !== undefined
      ? { status: "CALCULATED", grams: input.totalDyeGrams, source: "AWR-017" }
      : unknownAmount("AWR-017 requires a supported lift/strength branch and total dye grams for its 1:1 calculation.");

  return {
    status: "EXPERIMENTAL_PARTIAL",
    approvedForFormulaExecution: APPROVED_FOR_FORMULA_EXECUTION,
    notice: EXPERIMENTAL_NOTICE,
    inputValid: true,
    inputErrors: [],
    gates,
    missingGates: gates.filter(g => !g.provided).map(g => g.id),
    formula: {
      targetDyeGrams,
      naturalDyeGrams,
      correctorColor,
      correctorGrams,
      oxidantGrams,
      oxidantStrength,
    },
  };
}
