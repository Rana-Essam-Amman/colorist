/**
 * Experimental Formula Engine.
 *
 * Experimental arithmetic is isolated from official customer execution.
 * Only AWR-001's explicitly stated natural-base split is calculable here.
 * Corrector selection, oxidant amount/strength, and processing remain UNKNOWN
 * unless supported by explicit source data (none is currently provided).
 */
export const APPROVED_FOR_FORMULA_EXECUTION = false as const;
export const EXPERIMENTAL_NOTICE =
  "EXPERIMENTAL - للاختبار على خصلة فقط - بانتظار تأكيد Elgon - ممنوع التنفيذ على زبونة مباشرة" as const;

export interface ExperimentalFormulaInput {
  naturalLevel: string;
  whiteHairPercentage: number;
  desiredLevel: string;
  tone: string;
  /** Must be supplied explicitly; tone alone cannot establish this. */
  shadeClass?: "FASHION" | "NATURAL";
  /** Total dye mass in grams; required for gram calculations. */
  totalDyeGrams?: number;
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
export type SupportedAmount =
  | { status: "CALCULATED_RANGE"; minGrams: number; maxGrams: number; source: "AWR-001" }
  | { status: "CALCULATED"; grams: number; source: "AWR-001" }
  | { status: "UNKNOWN"; reason: string };
export interface ExperimentalFormula {
  targetDyeGrams: SupportedAmount;
  naturalDyeGrams: SupportedAmount;
  correctorGrams: { status: "UNKNOWN"; reason: string };
  oxidantGrams: { status: "UNKNOWN"; reason: string };
  oxidantStrength: { status: "UNKNOWN"; reason: string };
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
      correctorGrams: unknownAmount("Tone-to-corrector mapping and dose are not deterministically specified for this input."),
      oxidantGrams: unknownAmount("No product-specific oxidant ratio is established by the available source for this formula."),
      oxidantStrength: unknownAmount("No supported developer-selection mapping is available for this input."),
    },
  };
}
