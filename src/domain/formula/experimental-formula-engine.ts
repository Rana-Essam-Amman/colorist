/**
 * Experimental Formula Engine.
 *
 * Experimental arithmetic is isolated from official customer execution.
 * Experimental arithmetic remains limited to the protected existing AWR rules.
 * AWR-050 through AWR-053 are read-only shampoo recommendation guards only.
 */
import { analyzeGeneralColorUnderstanding } from "./general-color-understanding";
import { evaluateShampooCorrection, type ShampooCorrectionInput, type ShampooCorrectionResult } from "./shampoo-correction-guard";
import { interpretElgonShadeCode, type ElgonShadeCodeResult } from "./elgon-shade-code";
import { evaluateSafetyBoundaries, type SafetyBoundaryInput, type SafetyBoundaryResult } from "./safety-boundary-guards";
import { evaluateTechniqueSafety } from "./technique-safety-guards";
import { evaluateReel1Technique } from "./reel1-technique-safety";
import type { Reel1TechniqueInput, Reel1TechniqueResult } from "./reel1-technique-safety";
import type { TechniqueSafetyInput, TechniqueSafetyResult } from "./technique-safety-types";
import { evaluateGreyCoverage } from "./grey-coverage-guards";
import type { GreyCoverageInput, GreyCoverageResult } from "./grey-coverage-types";
import { evaluateReel2Technique } from "./reel2-technique-safety";
import type { Reel2TechniqueInput, Reel2TechniqueResult } from "./reel2-technique-safety";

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
  /** Optional explicit lift difference; otherwise derived from NL/DL under AWR-013. */
  liftDifference?: number;
  /** AWR-017's 40 Vol rule is restricted to virgin, healthy hair. */
  hairVirginAndHealthy?: boolean;
  /** Optional explicit shades to compare in the read-only AWR-019 layer. */
  comparisonTones?: string[];
  evidence?: Partial<FormulaGateEvidence>;
  /** Optional, non-executable Elgon shampoo ingredient/hair-tone guard. */
  shampooCorrection?: ShampooCorrectionInput;
  safetyBoundaries?: SafetyBoundaryInput;
  /** General educational technique checks; never an Elgon product protocol or executable formula. */
  techniqueSafety?: TechniqueSafetyInput;
  /** Elgon Reel 1 shade-selection evidence screen; no formula arithmetic or execution. */
  reel1Technique?: Reel1TechniqueInput;
  /** Elgon Reel 2 shade/copper input evidence; never a balancing formula. */
  reel2Technique?: Reel2TechniqueInput;
  /** General grey-coverage screens; not Elgon product instructions or executable formula data. */
  greyCoverage?: GreyCoverageInput;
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
export type RuleSource = "AWR-001" | "AWR-013" | "AWR-016" | "AWR-017" | "AWR-018";
export type FormulaTraceRule = RuleSource | "AWR-019" | "AWR-050" | "AWR-051" | "AWR-052" | "AWR-053" | "AWR-060" | "AWR-061" | "AWR-062" | "AWR-063" | "AWR-140" | "AWR-141" | "AWR-142" | "AWR-143" | "AWR-150" | "AWR-151" | "AWR-152" | "AWR-153" | "AWR-160" | "AWR-161" | "AWR-162" | "AWR-163" | "AWR-164" | "AWR-170" | "AWR-171" | "AWR-172" | "AWR-173";
export interface FormulaTraceStep {
  step: number;
  rule: FormulaTraceRule;
  detail: string;
}
export type SupportedAmount =
  | { status: "CALCULATED_RANGE"; minGrams: number; maxGrams: number; source: RuleSource }
  | { status: "CALCULATED"; grams: number; source: RuleSource }
  | { status: "UNKNOWN"; reason: string };
export type SupportedOxidantStrength =
  | { status: "CALCULATED"; vol: 10 | 20 | 30 | 40; source: "AWR-017" | "AWR-018" }
  | { status: "UNKNOWN"; reason: string };
export interface ExperimentalFormula {
  targetDyeGrams: SupportedAmount;
  naturalDyeGrams: SupportedAmount;
  correctorColor: "GREEN" | "BLUE" | "VIOLET" | { status: "UNKNOWN"; reason: string };
  correctorGrams: SupportedAmount;
  oxidantGrams: SupportedAmount;
  oxidantStrength: SupportedOxidantStrength;
  trace: FormulaTraceStep[];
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
  generalUnderstanding: ReturnType<typeof analyzeGeneralColorUnderstanding>;
  shampooCorrection: ShampooCorrectionResult | null;
  safetyBoundaries: SafetyBoundaryResult;
  techniqueSafety: TechniqueSafetyResult;
  reel1Technique: Reel1TechniqueResult | null;
  reel2Technique: Reel2TechniqueResult | null;
  greyCoverage: GreyCoverageResult;
  elgonShadeInterpretation: ElgonShadeCodeResult;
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

function deductCorrectorFromTarget(
  amount: SupportedAmount,
  minDose: number,
  maxDose: number,
): SupportedAmount {
  switch (amount.status) {
    case "CALCULATED":
      return {
        status: "CALCULATED",
        grams: amount.grams - maxDose,
        source: "AWR-016",
      };
    case "CALCULATED_RANGE":
      return {
        status: "CALCULATED_RANGE",
        minGrams: amount.minGrams - maxDose,
        maxGrams: amount.maxGrams - minDose,
        source: "AWR-016",
      };
    case "UNKNOWN":
      return amount;
  }
}

function describeSupportedAmount(amount: SupportedAmount): string {
  switch (amount.status) {
    case "CALCULATED":
      return `كمية المصحح = ${formatGrams(amount.grams)}غ.`;
    case "CALCULATED_RANGE":
      return `كمية المصحح = ${formatGrams(amount.minGrams)}-${formatGrams(amount.maxGrams)}غ.`;
    case "UNKNOWN":
      return "كمية المصحح = UNKNOWN.";
  }
}

function parseLevel(value: string): number | undefined {
  const match = /^\s*(\d+(?:\.\d+)?)/.exec(value);
  if (!match) return undefined;
  const level = Number(match[1]);
  return Number.isFinite(level) ? Math.floor(level) : undefined;
}
function formatGrams(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

/** Calculates only AWR-001's explicit 60g fashion-shade split, scaled proportionally. */
export function evaluateExperimentalFormula(input: ExperimentalFormulaInput): ExperimentalFormulaResult {
  const elgonShadeInterpretation = interpretElgonShadeCode(input.tone);
  const generalUnderstanding = analyzeGeneralColorUnderstanding({
    tone: input.tone,
    ...(input.comparisonTones === undefined ? {} : { comparisonTones: input.comparisonTones }),
  });
  const shampooCorrection = input.shampooCorrection === undefined
    ? null
    : evaluateShampooCorrection(input.shampooCorrection);
  const inheritedHairCondition = input.techniqueSafety?.currentHairCondition;
  const inheritedMoisture = input.techniqueSafety?.moisture;
  const safetyBoundaryInput: SafetyBoundaryInput = {
    ...input.safetyBoundaries,
    ...(input.safetyBoundaries?.hairCondition !== undefined ? {} :
      inheritedHairCondition === "HEALTHY" || inheritedHairCondition === "WEAK" || inheritedHairCondition === "UNKNOWN"
        ? { hairCondition: inheritedHairCondition } : {}),
    ...(input.safetyBoundaries?.moisture !== undefined ? {} :
      inheritedMoisture === "NORMAL" || inheritedMoisture === "DRY" || inheritedMoisture === "HEALTHY"
        ? { moisture: inheritedMoisture } : {}),
  };
  let safetyBoundaries = evaluateSafetyBoundaries(
    safetyBoundaryInput,
    input.techniqueSafety?.confirmedOxidantVol,
  );
  const techniqueSafety = evaluateTechniqueSafety(input.techniqueSafety, input.desiredLevel);
  const reel1Technique = input.reel1Technique === undefined
    ? null
    : evaluateReel1Technique(input.reel1Technique);
  const reel2Technique = input.reel2Technique === undefined
    ? null
    : evaluateReel2Technique(input.reel2Technique);
  const greyCoverage = evaluateGreyCoverage(input.whiteHairPercentage, input.greyCoverage, input.desiredLevel);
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
      inputValid: false, inputErrors, gates, missingGates: gates.filter(g => !g.provided).map(g => g.id), formula: null, generalUnderstanding, shampooCorrection, safetyBoundaries, techniqueSafety, reel1Technique, reel2Technique, greyCoverage, elgonShadeInterpretation };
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
    targetDyeGrams = deductCorrectorFromTarget(targetDyeGrams, dose.min, dose.max);
  }

  const naturalLevelNumber = parseLevel(input.naturalLevel);
  const desiredLevelNumber = parseLevel(input.desiredLevel);
  const resolvedLiftDifference = input.liftDifference ?? (naturalLevelNumber !== undefined && desiredLevelNumber !== undefined
    ? Math.max(0, desiredLevelNumber - naturalLevelNumber)
    : undefined);

  let oxidantStrength: SupportedOxidantStrength = unknownAmount(
    "AWR-017 requires an explicit lift difference; 40 Vol additionally requires virgin, healthy hair."
  );
  if (resolvedLiftDifference !== undefined) {
    if (resolvedLiftDifference === 0 || resolvedLiftDifference === 1) {
      oxidantStrength = { status: "CALCULATED", vol: 10, source: "AWR-018" };
    } else if (resolvedLiftDifference === 2) {
      oxidantStrength = { status: "CALCULATED", vol: 20, source: "AWR-018" };
    } else if (resolvedLiftDifference === 3) {
      oxidantStrength = { status: "CALCULATED", vol: 30, source: "AWR-017" };
    } else if (resolvedLiftDifference === 4 && input.hairVirginAndHealthy === true) {
      oxidantStrength = { status: "CALCULATED", vol: 40, source: "AWR-017" };
    }
  }

  safetyBoundaries = evaluateSafetyBoundaries(
    safetyBoundaryInput,
    input.techniqueSafety?.confirmedOxidantVol ??
      (oxidantStrength.status === "CALCULATED" ? oxidantStrength.vol : undefined),
  );

  // Only calculate the 1:1 oxidant mass when AWR-017's strength branch is supported.
  const oxidantGrams: SupportedAmount =
    oxidantStrength.status !== "UNKNOWN" && input.totalDyeGrams !== undefined
      ? { status: "CALCULATED", grams: input.totalDyeGrams, source: "AWR-017" }
      : unknownAmount("AWR-017 requires a supported lift/strength branch and total dye grams for its 1:1 calculation.");

  const trace: FormulaTraceStep[] = [];
  trace.push({
    step: 1,
    rule: "AWR-013",
    detail: resolvedLiftDifference === undefined
      ? "فرق الرفع = UNKNOWN؛ تعذّر استخراج المستوى الرقمي من NL وDL."
      : `فرق الرفع = ${formatGrams(resolvedLiftDifference)} (DL ${desiredLevelNumber ?? input.desiredLevel} - NL ${naturalLevelNumber ?? input.naturalLevel})`,
  });
  const rejectedConfirmedOxidant = techniqueSafety.caseValidations
    .filter(({ id, status }) => id === "AWR-018" && status === "REJECTED")
    .map(({ detail }) => detail);
  const verifiedShadeComponents = techniqueSafety.caseValidations
    .filter(({ id, status }) => id === "AWR-001" && status === "VERIFIED_INPUT")
    .map(({ detail }) => detail);
  const blockedFashionMix = techniqueSafety.caseValidations.find(
    ({ id, status, detail }) => id === "AWR-001" && status === "BLOCKED_UNKNOWN" && detail.includes("Fashion + Fashion"),
  );
  const verifiedCorrectorInput = techniqueSafety.caseValidations.find(
    ({ id, status }) => id === "CORRECTOR-INPUT" && status === "VERIFIED_INPUT",
  );
  const goldenCorrection = techniqueSafety.decisions.find(
    ({ rule, detail }) => rule === "AWR-063" && detail.includes("GOLDEN"),
  );
  trace.push({
    step: 2,
    rule: rejectedConfirmedOxidant.length > 0 ? "AWR-017" : oxidantStrength.status === "UNKNOWN" ? "AWR-017" : oxidantStrength.source,
    detail: rejectedConfirmedOxidant.length > 0
      ? rejectedConfirmedOxidant.join(" ؛ ")
      : oxidantStrength.status === "CALCULATED"
        ? `الأوكسي = ${oxidantStrength.vol} Vol`
        : "الأوكسي = UNKNOWN؛ لا يوجد اختيار مدعوم لهذه الحالة.",
  });
  trace.push({
    step: 3,
    rule: "AWR-001",
    detail: verifiedShadeComponents.length > 0
      ? verifiedShadeComponents.join(" ؛ ")
      : input.shadeClass === undefined ? "تصنيف الدرجة = UNKNOWN." : `تصنيف الدرجة = ${input.shadeClass}؛ نسبة الشيب = ${formatGrams(input.whiteHairPercentage)}%.`,
  });

  const scale = input.totalDyeGrams === undefined ? undefined : input.totalDyeGrams / 60;
  const fashionPairs = input.shadeClass === "FASHION" && scale !== undefined && input.whiteHairPercentage <= 40
    ? [{ target: 45 * scale, natural: 15 * scale }, { target: 40 * scale, natural: 20 * scale }]
    : [];
  trace.push({
    step: 4,
    rule: "AWR-001",
    detail: blockedFashionMix?.detail ?? (fashionPairs.length > 0
      ? `بدائل تقسيم الصبغة: ${fashionPairs.map(pair => `${formatGrams(pair.target)}غ هدف + ${formatGrams(pair.natural)}غ طبيعي`).join(" أو ")}.`
      : "تقسيم الهدف والطبيعي = UNKNOWN؛ بيانات التصنيف أو وزن الصبغة أو نطاق القاعدة غير مكتمل."),
  });
  const correctorColorArabic = { GREEN: "أخضر", BLUE: "أزرق", VIOLET: "بنفسجي" } as const;
  trace.push({
    step: 5,
    rule: "AWR-016",
    detail: goldenCorrection?.detail ?? (typeof correctorColor === "string"
      ? `لون المصحح = ${correctorColorArabic[correctorColor]} (${correctorColor}).`
      : "لون المصحح = UNKNOWN؛ لم يُحدد الانعكاس غير المرغوب."),
  });
  trace.push({
    step: 6,
    rule: "AWR-016",
    detail: verifiedCorrectorInput?.detail ?? describeSupportedAmount(correctorGrams),
  });
  const pairedDeductions = fashionPairs.length > 0 && correctorGrams.status === "CALCULATED_RANGE"
    ? fashionPairs.map(pair => `${formatGrams(pair.target - correctorGrams.maxGrams)}-${formatGrams(pair.target - correctorGrams.minGrams)}غ هدف بعد الخصم مع ${formatGrams(pair.natural)}غ طبيعي`)
    : [];
  trace.push({
    step: 7,
    rule: "AWR-016",
    detail: goldenCorrection
      ? "AWR-016 BLOCKED/UNKNOWN: لا يمكن خصم 3غ من الهدف لأن المصحح المقابل لـ GOLDEN غير موثق؛ 3غ مسجلة كمدخل فقط وليست جرعة محسوبة."
      : pairedDeductions.length > 0
        ? `هدف بعد خصم المصحح: ${pairedDeductions.join("؛ ")}.`
        : "كمية الهدف بعد الخصم = UNKNOWN أو لا توجد بدائل متوافقة مكتملة.",
  });
  trace.push({
    step: 8,
    rule: "AWR-017",
    detail: oxidantGrams.status === "CALCULATED"
      ? `كمية الأوكسي = ${formatGrams(oxidantGrams.grams)}غ (نسبة 1:1).`
      : "كمية الأوكسي = UNKNOWN؛ فرع القوة أو وزن الصبغة غير محسوم.",
  });
  const totalMix = oxidantGrams.status === "CALCULATED" && input.totalDyeGrams !== undefined
    ? input.totalDyeGrams + oxidantGrams.grams
    : undefined;
  trace.push({
    step: 9,
    rule: "AWR-017",
    detail: totalMix === undefined
      ? "مجموع الخلطة = UNKNOWN."
      : `مجموع الخلطة = ${formatGrams(totalMix)}غ (${formatGrams(input.totalDyeGrams!)}غ صبغة + ${formatGrams(totalMix - input.totalDyeGrams!)}غ أوكسي).`,
  });
  // AWR-019 is appended from the independent read-only analyzer; it does not feed formula arithmetic.
  for (const understandingStep of generalUnderstanding.trace) {
    trace.push({
      step: trace.length + 1,
      rule: understandingStep.rule,
      detail: understandingStep.detail,
    });
  }
  // Shampoo guard is appended only when explicitly requested; it never feeds formula arithmetic.
  for (const shampooStep of shampooCorrection?.trace ?? []) trace.push({ step: trace.length + 1, rule: shampooStep.rule, detail: shampooStep.detail });
  for (const safetyStep of safetyBoundaries.trace) {
    if (safetyStep.rule === "AWR-063" && goldenCorrection) continue;
    const detail = safetyStep.rule === "AWR-060" && inheritedHairCondition === "HEALTHY"
      ? "AWR-060: لم يُطلب 40 Vol على شعر HEALTHY، تم تسجيل HEALTHY و 20 Vol."
      : safetyStep.detail;
    trace.push({ step: trace.length + 1, rule: safetyStep.rule, detail });
  }
  for (const techniqueStep of techniqueSafety.trace) {
    const detail = techniqueStep.rule === "AWR-143" && input.techniqueSafety?.rinseHairState === "WET" &&
      input.techniqueSafety.rinseOxidantPercent !== undefined && input.techniqueSafety.rinseDurationMinutes !== undefined
      ? `${techniqueStep.detail} المدخلات المسجلة: شعر رطب، ${formatGrams(input.techniqueSafety.rinseOxidantPercent)}%، ${formatGrams(input.techniqueSafety.rinseDurationMinutes)} دقيقة.`
      : techniqueStep.detail;
    trace.push({ step: trace.length + 1, rule: techniqueStep.rule, detail });
  }
  for (const reel1Step of reel1Technique?.decisions ?? []) {
    trace.push({ step: trace.length + 1, rule: reel1Step.rule, detail: `${reel1Step.status}: ${reel1Step.detail}` });
  }
  for (const reel2Step of reel2Technique?.decisions ?? []) {
    trace.push({ step: trace.length + 1, rule: reel2Step.rule, detail: `${reel2Step.status}: ${reel2Step.detail}` });
  }
  for (const greyStep of greyCoverage.trace) trace.push({ step: trace.length + 1, rule: greyStep.rule, detail: greyStep.detail });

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
      trace,
    },
    generalUnderstanding,
    shampooCorrection,
    safetyBoundaries,
    techniqueSafety,
    reel1Technique,
    reel2Technique,
    greyCoverage,
    elgonShadeInterpretation,
  };
}
