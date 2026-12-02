/**
 * Experimental Formula Engine — blocked reference implementation.
 *
 * Source boundary:
 * - ADOPTED_WORKING_RULES.md records 15 unverified, non-executable working rules.
 * - Skills 1–3 prohibit deriving formulas/developer choices and require all eight gates.
 * - approved_for_formula_execution must remain false.
 *
 * This module validates input completeness only. It deliberately does not calculate,
 * infer, recommend, or display dye/OXI grams, shade mappings, or processing steps.
 */

export const APPROVED_FOR_FORMULA_EXECUTION = false as const;

export const EXPERIMENTAL_NOTICE =
  "تجريبي، للاختبار على خصلة فقط، بانتظار تأكيد Elgon" as const;

export const BLOCKED_NOTICE =
  "BLOCKED — لا توجد تركيبة قابلة للعرض. جرب على خصلة فقط بعد تأكيد Elgon." as const;

export interface ExperimentalFormulaInput {
  /** NL — natural level, supplied as a catalogue/user label; never interpreted here. */
  naturalLevel: string;
  /** White/grey hair percentage, from 0 through 100. */
  whiteHairPercentage: number;
  /** DL — desired level, supplied as a catalogue/user label; never interpreted here. */
  desiredLevel: string;
  /** Requested tone label; never mapped to a shade or corrector here. */
  tone: string;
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

export interface ExperimentalFormulaResult {
  status: "BLOCKED";
  approvedForFormulaExecution: false;
  notice: typeof EXPERIMENTAL_NOTICE;
  message: typeof BLOCKED_NOTICE;
  inputValid: boolean;
  inputErrors: string[];
  gates: FormulaGateResult[];
  missingGates: FormulaGateId[];
  /** Always null while formula execution is not approved. */
  formula: null;
}

const hasText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const evidenceFields: ReadonlyArray<{
  id: Exclude<
    FormulaGateId,
    "starting-state-and-target" | "white-hair-percentage-and-distribution"
  >;
  key: keyof FormulaGateEvidence;
}> = [
  { id: "exact-product-identity", key: "exactProductIdentity" },
  { id: "valid-shade-identity", key: "validShadeIdentity" },
  { id: "chemical-and-colour-history", key: "chemicalAndColourHistory" },
  { id: "section-mapping-and-banding", key: "sectionMappingAndBanding" },
  { id: "hair-condition-and-damage", key: "hairConditionAndDamage" },
  {
    id: "exact-formula-and-processing-instructions",
    key: "exactFormulaAndProcessingInstructions",
  },
];

/**
 * Checks the four requested inputs and records the eight validation gates.
 *
 * Important: even when every input and evidence gate is present, this function
 * returns BLOCKED because the source-of-truth execution flag is false.
 */
export function evaluateExperimentalFormula(
  input: ExperimentalFormulaInput,
): ExperimentalFormulaResult {
  const inputErrors: string[] = [];

  if (!hasText(input.naturalLevel)) inputErrors.push("NL_REQUIRED");
  if (
    !Number.isFinite(input.whiteHairPercentage) ||
    input.whiteHairPercentage < 0 ||
    input.whiteHairPercentage > 100
  ) {
    inputErrors.push("WHITE_HAIR_PERCENTAGE_OUT_OF_RANGE");
  }
  if (!hasText(input.desiredLevel)) inputErrors.push("DL_REQUIRED");
  if (!hasText(input.tone)) inputErrors.push("TONE_REQUIRED");

  const startingStatePassed =
    hasText(input.naturalLevel) && hasText(input.desiredLevel);
  const whiteHairPassed =
    Number.isFinite(input.whiteHairPercentage) &&
    input.whiteHairPercentage >= 0 &&
    input.whiteHairPercentage <= 100 &&
    hasText(input.evidence?.whiteHairDistribution);

  const gates: FormulaGateResult[] = [
    ...evidenceFields.slice(0, 2).map(({ id, key }) => ({
      id,
      provided: hasText(input.evidence?.[key]),
      status: hasText(input.evidence?.[key]) ? ("PROVIDED" as const) : ("MISSING" as const),
    })),
    {
      id: "starting-state-and-target",
      provided: startingStatePassed,
      status: startingStatePassed ? "PROVIDED" : "MISSING",
    },
    ...evidenceFields.slice(2, 5).map(({ id, key }) => ({
      id,
      provided: hasText(input.evidence?.[key]),
      status: hasText(input.evidence?.[key]) ? ("PROVIDED" as const) : ("MISSING" as const),
    })),
    {
      id: "white-hair-percentage-and-distribution",
      provided: whiteHairPassed,
      status: whiteHairPassed ? "PROVIDED" : "MISSING",
    },
    {
      id: "exact-formula-and-processing-instructions",
      provided: hasText(input.evidence?.exactFormulaAndProcessingInstructions),
      status: hasText(input.evidence?.exactFormulaAndProcessingInstructions)
        ? "PROVIDED"
        : "MISSING",
    },
  ];

  return {
    status: "BLOCKED",
    approvedForFormulaExecution: APPROVED_FOR_FORMULA_EXECUTION,
    notice: EXPERIMENTAL_NOTICE,
    message: BLOCKED_NOTICE,
    inputValid: inputErrors.length === 0,
    inputErrors,
    gates,
    missingGates: gates.filter((gate) => !gate.provided).map((gate) => gate.id),
    formula: null,
  };
}
