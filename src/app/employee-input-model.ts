import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { anticipatedCorrectorDose, anticipatedCorrectorPlan, diagnosedNeutralizationPolicy, intensifyCorrectorDose, type UnwantedReflection, type UnwantedReflectionSeverity } from "../domain/formula/corrector-policy.js";
import {
  deriveChemicalBrain,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import {
  catalogHasOrdinaryEmployeeShade,
  catalogHasShade,
  catalogHasTonerShade,
  catalogHasChromaShade,
  catalogHasCorrector,
  chromaShadeCodes,
  catalogShadeLevel,
  targetReflectionOptionsForLevel,
  level12EligibleReflectionSuffixes,
  tonerShadeCodes,
} from "./employee-input-catalog.js";
import { presentEmployeeInputResult, type EmployeeInputExecutableResult, type EmployeeInputResult, type EmployeeInputZonesResult } from "./employee-input-result.js";
import { decideEmployeeDyeDeveloper } from "./employee-dye-developer-decision.js";

export type { EmployeeInputExecutableResult, EmployeeInputResult, EmployeeInputStatus, EmployeeInputZonesResult, EmployeeRepigmentationStep } from "./employee-input-result.js";

function employeeGreyDistributionLevel(
  values: Pick<EmployeeInputValues, "serviceType" | "hairHistory" | "greyPercentage" | "greyCoverageStrategy" | "stubbornGrey" | "porosity" | "hairCondition">,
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

function applyEmployeeDyeDeveloperSelection(
  result: EmployeeInputResult,
  values: Pick<EmployeeInputValues, "serviceType" | "hairHistory" | "greyPercentage" | "greyCoverageStrategy" | "stubbornGrey" | "porosity" | "hairCondition">,
  currentLevel: number | null,
  targetLevel: number,
  dyeGrams: number | null,
  forceDecision = false,
): EmployeeInputResult {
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
  const chemicalTrace = [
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
  ];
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


export type EmployeeHairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type EmployeeServiceType = "DYE" | "TONER" | "CHROMA" | "CLEAR_GLOSS" | "FANTASY_PASTEL" | "TONE_ON_TONE_STRANDS" | "ZERO_ZERO_COLOUR_REMOVAL";
export type EmployeeZeroZeroRemovalStrength = "LIGHT" | "STRONG";
export type EmployeeHairCondition = "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
export type EmployeeCorrectorReinforcement = "NONE" | "LIGHT" | "STRONG";
export type EmployeeZeroZeroUse = "NONE" | "LIGHT_DILUTION" | "STRONG_DILUTION" | "RESISTANT_GREY" | "LIGHTENING_ENHANCEMENT";
export type EmployeeInputBlockingReason = "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" | "HAIR_CONDITION_REQUIRES_ASSESSMENT" | "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED";

export interface EmployeeInputValues {
  zeroZeroRemovalStrength?: EmployeeZeroZeroRemovalStrength;
  strandTestAccepted?: boolean;
  colourRemovalAssessmentPending?: boolean;
  serviceType?: EmployeeServiceType | undefined;
  longHairDilution?: boolean;
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number | null;
  porosity: HairPorosity;
  stubbornGrey?: boolean;
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING" | undefined;
  unwantedReflection?: UnwantedReflection | undefined;
  unwantedReflectionSeverity?: UnwantedReflectionSeverity | undefined;
  hairCondition?: EmployeeHairCondition;
  correctorReinforcement?: EmployeeCorrectorReinforcement | undefined;
  zeroZeroUse?: EmployeeZeroZeroUse | undefined;
}


function tonerAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_TONER_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false };
}

function deriveTonerResult(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number | null,
  targetCode: string,
): EmployeeInputResult {
  if (!tonerShadeCodes.some((code) => code === targetCode) ||
      catalogShadeLevel(targetCode) !== 10 || !catalogHasTonerShade(targetCode)) {
    return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`كود التونر غير موجود ضمن أكواد عائلة Toners المؤهلة: ${targetCode}.`],
      approvedForFormulaExecution: false };
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) {
    return { status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: ["أدخلي وزناً موجباً للتونر قبل عرض الخلطة."],
      approvedForFormulaExecution: false };
  }
  if (values.hairHistory !== "PREVIOUSLY_LIGHTENED") {
    return tonerAssessmentResult("التونر في هذا المسار مخصص للشعر المسحوب أو المفتّح سابقاً فقط؛ يلزم تقييم تونر.");
  }
  if (currentLevel !== 9 && currentLevel !== 10) {
    return tonerAssessmentResult("المستوى الحالي خارج نطاق أهلية التونر؛ يلزم تقييم تونر قبل تحديد أي خلطة.");
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "CLEARLY_DAMAGED" && values.porosity === "HIGH") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ومساميتُه عالية ويحتاج تقييم حالة قبل التونر.");
  }
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL" && values.porosity !== "HIGH") {
    return tonerAssessmentResult("حددي مسامية الشعر قبل تقييم أهلية التونر.");
  }
  const validWeight = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;
  const longHairDilution = values.longHairDilution === true;
  const mixingRatio: "1:1" | "1:2" = longHairDilution ? "1:2" : "1:1";
  const oxidantMultiplier = longHairDilution ? 2 : 1;
  const checkpoint = hairCondition !== "HEALTHY" ? 5
    : values.porosity === "HIGH" ? 5
      : values.porosity === "NORMAL" ? 10 : 15;
  const officialElgonProtocol = targetCode === "10/18" || targetCode === "10/71";
  const protocolDescription = officialElgonProtocol
    ? "بروتوكول Nude من OFFICIAL_ELGON_CATALOG: ترسيب فقط على شعر مفتّح سابقاً، 1:1 مع 10 Vol، حد أقصى 20 دقيقة؛ 1:2 للشعر الطويل فقط."
    : "بروتوكول Mineral من INTERNAL_ENGINEERING_DECISION: تطبيق 1:1 مع 10 Vol، حد أقصى 20 دقيقة؛ 1:2 للشعر الطويل فقط.";
  const result: EmployeeInputResult = {
    status: "DIRECT_MATCH",
    formula: [{ code: targetCode, fraction: { numerator: 1, denominator: 1 },
      grams: validWeight ? totalWeight : null, explanation: "كود تونر واحد من عائلة Toners." }],
    mixingRatio,
    oxidantGrams: validWeight ? totalWeight * oxidantMultiplier : null,
    oxidantVolume: 10,
    processingTimeMin: 20,
    processingTimeMax: 20,
    processingCheckpointMinutes: checkpoint,
    explanation: [protocolDescription,
      "قواعد الأهلية ونقاط الفحص: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS."],
    approvedForFormulaExecution: false,
    ...(currentLevel === 9 ? { salonNote: "على مستوى 9 التونر بعطي لون خفيف وما بفتّح" } : {}),
    ...(hairCondition !== "HEALTHY" ? {
      conditionWarning: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
        ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
        : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.",
      salonNote: [currentLevel === 9 ? "على مستوى 9 التونر بعطي لون خفيف وما بفتّح" : "",
        "افحصي اللون بصرياً مبكراً عند نقطة الفحص، ولا تتجاوزي 20 دقيقة."].filter(Boolean).join(" · "),
    } : {}),
  };
  return result;
}

function chromaAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_CHROMA_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false };
}

function deriveChromaResult(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number | null,
  targetCode: string,
): EmployeeInputResult {
  if (!chromaShadeCodes.includes(targetCode) || !catalogHasChromaShade(targetCode)) {
    return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`كود الكروما غير موجود ضمن أكواد عائلة Chroma المؤهلة: ${targetCode}.`],
      approvedForFormulaExecution: false };
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) {
    return { status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: ["أدخلي وزناً موجباً للكروما قبل عرض الخلطة."],
      approvedForFormulaExecution: false };
  }
  if (values.hairHistory !== "PREVIOUSLY_LIGHTENED") {
    return chromaAssessmentResult("الكروما في هذا المسار مخصصة للشعر المسحوب أو المفتّح سابقاً فقط؛ يلزم تقييم كروما.");
  }
  if (currentLevel !== 9 && currentLevel !== 10) {
    return chromaAssessmentResult("المستوى الحالي خارج نطاق أهلية الكروما؛ يلزم تقييم كروما قبل تحديد أي خلطة.");
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "CLEARLY_DAMAGED" && values.porosity === "HIGH") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ومساميتُه عالية ويحتاج تقييم حالة قبل الكروما.");
  }
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL" && values.porosity !== "HIGH") {
    return chromaAssessmentResult("حددي مسامية الشعر قبل تقييم أهلية الكروما.");
  }
  const validCondition = hairCondition === "HEALTHY" ||
    hairCondition === "DRY_OR_SLIGHTLY_DAMAGED" || hairCondition === "CLEARLY_DAMAGED";
  if (!validCondition) return conditionAssessmentResult("وقفي، الشعر يحتاج تقييم حالة قبل الكروما.");
  const earlyCheck = currentLevel === 9 || values.porosity === "HIGH" || hairCondition !== "HEALTHY";
  if (earlyCheck) {
    return { ...chromaAssessmentResult("هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي."), blockingReason: "UNAVAILABLE_OXIDANT_VOLUME" };
  }
  const oxidantVolume: 10 = 10;
  const checkpoint = earlyCheck ? 5 : values.porosity === "NORMAL" ? 10 : 15;
  const conditionWarning = hairCondition === "HEALTHY" ? undefined
    : hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
      ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
      : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.";
  return {
    status: "DIRECT_MATCH",
    formula: [{ code: targetCode, fraction: { numerator: 1, denominator: 1 },
      grams: totalWeight, explanation: "كود Chroma واحد من الكتالوج، دون خلط مع درجات أخرى." }],
    mixingRatio: "1:1",
    oxidantGrams: totalWeight,
    oxidantVolume,
    processingTimeMin: 5,
    processingTimeMax: 20,
    processingCheckpointMinutes: checkpoint,
    explanation: [
      "بروتوكول Chroma: OFFICIAL_ELGON_CATALOG؛ على شعر مفتّح سابقاً، Chroma وحدها دون خلط، بنسبة 1:1، وأكسجين 10 Vol، ووقت 5–20 دقيقة.",
      "قواعد الأهلية واختيار Vol ونقاط الفحص: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS.",
    ],
    approvedForFormulaExecution: false,
    salonNote: "الكروما لحالها، ما بتنخلط مع درجة ثانية.",
    ...(conditionWarning ? { conditionWarning } : {}),
  };
}

function conditionAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_CONDITION_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false, blockingReason: "HAIR_CONDITION_REQUIRES_ASSESSMENT" };
}

function addHairConditionWarning(result: EmployeeInputResult, hairCondition: EmployeeHairCondition): EmployeeInputResult {
  if (!result.formula || hairCondition === "HEALTHY") return result;
  const conditionWarning = hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
    ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
    : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.";
  return { ...result, conditionWarning };
}


function repigmentationAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS REPIGMENTATION ASSESSMENT", formula: null, mixingRatio: null,
    oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [explanation], approvedForFormulaExecution: false };
}

// Protocol source: OFFICIAL_ELGON_CATALOG — Ultra Blondes: 1:2, 40 Vol, 45–60 minutes.
// Eligibility source: ADOPTED_INTERNAL_RULE; CROSS_BRAND_CONSENSUS. These gates are not attributed to Elgon.
function highLiftAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_HIGH_LIFT_ASSESSMENT", formula: null, mixingRatio: null,
    oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [explanation], approvedForFormulaExecution: false };
}

function deriveLevel12UltraBlonde(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number | null,
  targetCode: string,
): EmployeeInputResult {
  if (!level12EligibleReflectionSuffixes.some((suffix) => targetCode === `12${suffix}`)) {
    return { status: "NOT IN CATALOG", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: [`انعكاس مستوى 12 غير مؤهل في كتالوج Ultra Blondes: ${targetCode}.`],
      approvedForFormulaExecution: false };
  }
  if (!values.hairHistory) {
    return { status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false };
  }
  if (values.hairHistory !== "NATURAL") {
    return { status: "NEEDS LIGHTENING ASSESSMENT", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
      approvedForFormulaExecution: false,
      blockingReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" };
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "ELASTIC_OR_BREAKING") {
    return conditionAssessmentResult("وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  }
  if (hairCondition === "DRY_OR_SLIGHTLY_DAMAGED") {
    return conditionAssessmentResult("شعر جاف أو متضرر شوي ما بنفع لمستوى 12. وقفي وراجعي المسؤولة.");
  }
  if (hairCondition === "CLEARLY_DAMAGED") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ويحتاج تقييم حالة قبل أي تفتيح.");
  }
  if (currentLevel === null || currentLevel < 6 || currentLevel > 8) {
    return highLiftAssessmentResult("المستوى الحالي خارج نطاق تقييم الهاي لفت الداخلي لهذا المسار؛ يلزم تقييم تفتيح.");
  }
  if (values.greyPercentage !== 0) {
    return highLiftAssessmentResult("مستوى 12 في هذا المسار يتطلب شيب 0%؛ يلزم تقييم تفتيح قبل أي تركيبة.");
  }
  if (values.porosity === "HIGH") {
    return highLiftAssessmentResult("المسامية العالية محجوبة في مسار مستوى 12 وتحتاج تقييم تفتيح.");
  }
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL") {
    return highLiftAssessmentResult("اختيار المسامية غير مؤهل لمسار مستوى 12؛ يلزم تقييم تفتيح.");
  }
  const validWeight = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;
  return addHairConditionWarning({
    status: "DIRECT_MATCH",
    formula: [{ code: targetCode, fraction: { numerator: 1, denominator: 1 },
      grams: validWeight ? totalWeight : null, explanation: "مكوّن واحد من كود Ultra Blondes المختار." }],
    mixingRatio: "1:2",
    oxidantGrams: validWeight ? totalWeight * 2 : null,
    oxidantVolume: 40,
    processingTimeMin: 45,
    processingTimeMax: 60,
    processingCheckpointMinutes: 45,
    explanation: ["بروتوكول الخلط والأكسجين والوقت: OFFICIAL_ELGON_CATALOG.",
      "قواعد الأهلية: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS."],
    approvedForFormulaExecution: false,
  }, hairCondition);
}

function correctorReinforcementAssessment(
  message: string,
  chemicalTrace?: EmployeeInputResult["chemicalTrace"],
): EmployeeInputResult {
  return {
    ...(chemicalTrace ? { chemicalTrace } : {}),
    status: "NEEDS_CORRECTOR_ASSESSMENT",
    formula: null,
    mixingRatio: null,
    oxidantGrams: null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    explanation: [message],
    approvedForFormulaExecution: false,
  };
}

function hasSelectedCorrectorReinforcement(values: EmployeeInputValues): boolean {
  return values.correctorReinforcement === "LIGHT" || values.correctorReinforcement === "STRONG";
}

function selectedCorrectorCode(targetReflection: string): string | null {
  if (targetReflection === "NATURAL" || targetReflection === "/3" || targetReflection.startsWith("/3") ||
      targetReflection.startsWith("/8")) return null;
  if (targetReflection.startsWith("/17")) return "VIOLET";
  if (targetReflection.startsWith("/1")) return "BLUE";
  if (targetReflection.startsWith("/2") || targetReflection.startsWith("/7")) return "VIOLET";
  if (targetReflection.startsWith("/4")) return "ORANGE";
  if (targetReflection.startsWith("/5") || targetReflection.startsWith("/6")) return "RED";
  if (targetReflection.startsWith("/9")) return "ANTI-RED";
  return null;
}

function applySelectedCorrectorReinforcement(
  result: EmployeeInputResult,
  values: EmployeeInputValues,
  targetLevel: number,
  totalWeight: number | null,
  hairCondition: EmployeeHairCondition,
  anticipatedComponents: Array<{ code: string; grams: number }> = [],
): EmployeeInputResult {
  const reinforcement = values.correctorReinforcement;
  if (reinforcement !== "LIGHT" && reinforcement !== "STRONG") return result;
  const code = selectedCorrectorCode(values.targetReflection);
  if (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") return result;
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return result;
  if (values.greyPercentage !== 0) {
    return correctorReinforcementAssessment("تقوية الانعكاس مع الشيب ممكن تضعف التغطية؛ يلزم تقييم مصحح.");
  }
  if (!code) {
    return correctorReinforcementAssessment("ما في مصحح مناسب لتقوية هالانعكاس؛ يلزم تقييم مصحح.");
  }
  if (!catalogHasCorrector(code)) {
    return correctorReinforcementAssessment("ما في مصحح مناسب لتقوية هالانعكاس؛ يلزم تقييم مصحح.");
  }
  if (values.serviceType !== "DYE" ||
      !Number.isFinite(targetLevel) || targetLevel < 4 || targetLevel > 10) {
    return correctorReinforcementAssessment("مستوى الهدف خارج نطاق تقوية الانعكاس؛ يلزم تقييم مصحح.");
  }
  if (result.repigmentationStep !== undefined || !result.formula ||
      result.mixingRatio !== "1:1" || result.oxidantGrams === null ||
      result.formula.some((part) => part.grams === null)) return result;
  const restrictedPorosity = values.porosity === "HIGH";
  const restrictedCondition = hairCondition === "DRY_OR_SLIGHTLY_DAMAGED" || hairCondition === "CLEARLY_DAMAGED";
  if (reinforcement === "STRONG" && restrictedPorosity) {
    return correctorReinforcementAssessment("المسامية عالية؛ التقوية القوية محجوبة وتحتاج تقييم مصحح.");
  }
  if (reinforcement === "STRONG" && restrictedCondition) {
    return correctorReinforcementAssessment("حالة الشعر لا تتحمل التقوية القوية؛ يلزم تقييم مصحح.");
  }
  const dose = intensifyCorrectorDose({
    targetLevel, strength: reinforcement, weight: totalWeight,
    highPorosity: restrictedPorosity,
    dryOrSlightlyDamaged: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED",
    code,
  });
  const roundedCorrectorGrams = Number((dose?.totalGrams ?? 0).toFixed(6));
  if (roundedCorrectorGrams <= 0 || roundedCorrectorGrams > totalWeight * 0.1) {
    return correctorReinforcementAssessment("ما قدرنا نحدد جرعة تقوية صالحة؛ يلزم تقييم مصحح.");
  }
  const finalCorrectors = anticipatedComponents.map((component) => ({ ...component }));
  const sameCodeIndex = finalCorrectors.findIndex((component) => component.code === code);
  if (sameCodeIndex >= 0) {
    const existing = finalCorrectors[sameCodeIndex];
    if (existing) finalCorrectors[sameCodeIndex] = { code, grams: Math.max(existing.grams, roundedCorrectorGrams) };
  } else {
    finalCorrectors.push({ code, grams: roundedCorrectorGrams });
  }
  const finalCorrectorTotal = Number(finalCorrectors.reduce((sum, component) => sum + component.grams, 0).toFixed(6));
  if (finalCorrectorTotal > totalWeight * 0.1) {
    const attemptedComponents = finalCorrectors.map((component) => `${component.code} ${component.grams}g`).join(" + ");
    const ceilingGrams = Number((totalWeight * 0.1).toFixed(6));
    return correctorReinforcementAssessment(
      "مجموع المصححات سيتجاوز 6غ لكل 60غ؛ التقوية محجوبة وتحتاج تقييم مصحح مع الحفاظ على خطة الرفع المتوقع.",
      [{ rule: "CORRECTOR_TOTAL_CEILING", detail: `${attemptedComponents} = ${finalCorrectorTotal}g; ceiling ${ceilingGrams}g` }],
    );
  }
  const targetGrams = Number((totalWeight - finalCorrectorTotal).toFixed(6));
  const originalFormula = result.formula.filter((part) =>
    part.code !== "BLUE" && part.code !== "VIOLET" && part.code !== "RED" &&
    part.code !== "ANTI-RED" && part.code !== "ORANGE" && part.code !== "0/0");
  const originalTotal = originalFormula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (targetGrams <= 0 || originalTotal <= 0) {
    return correctorReinforcementAssessment("ما قدرنا نحدد خلطة تقوية مناسبة؛ يلزم تقييم مصحح.");
  }
  const scaledGrams = originalFormula.map((part) =>
    Number(((part.grams ?? 0) * targetGrams / originalTotal).toFixed(6)));
  const scaledTotal = scaledGrams.reduce((sum, grams) => sum + grams, 0);
  const roundingDifference = Number((targetGrams - scaledTotal).toFixed(6));
  const largestComponentIndex = scaledGrams.reduce((largestIndex, grams, index, all) =>
    grams > (all[largestIndex] ?? 0) ? index : largestIndex, 0);
  const targetFormula = originalFormula.map((part, index) => {
    const grams = Number(((scaledGrams[index] ?? 0) +
      (index === largestComponentIndex ? roundingDifference : 0)).toFixed(6));
    return {
      ...part,
      fraction: { numerator: Math.round(grams * 1_000_000), denominator: Math.round(totalWeight * 1_000_000) },
      grams,
    };
  });
  return {
    ...result,
    formula: [...targetFormula, ...finalCorrectors.map((component) => ({
      code: component.code,
      fraction: { numerator: Math.round(component.grams * 1_000_000), denominator: Math.round(totalWeight * 1_000_000) },
      grams: component.grams,
      explanation: anticipatedComponents.some((anticipated) => anticipated.code === component.code)
        ? "مصحح من خطة الرفع المتوقع؛ اختيرت الجرعة الأكبر دون جمع."
        : "مكوّن تقوية الانعكاس.",
    }))],
    explanation: [...result.explanation, `قوّينا الانعكاس بـ${code}`],
    approvedForFormulaExecution: false,
  };
}


function unwantedReflectionAssessment(message: string): EmployeeInputResult {
  return { status: "NEEDS_CORRECTOR_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [message], approvedForFormulaExecution: false };
}

function catalogShadeFamily(code: string): string | null {
  return modaStylingCatalog.entries.find((entry) => entry.entryType === "shade" && entry.code === code)?.family ?? null;
}

function targetReflectionFamily(targetLevel: string, reflection: string, unwanted: Exclude<UnwantedReflection, "NONE" | "UNKNOWN">): "NEUTRALIZES" | "REINFORCES" | "OTHER" | "UNVERIFIED" {
  const numericLevel = Number(targetLevel);
  if (!Number.isFinite(numericLevel) || numericLevel <= 0) return "UNVERIFIED";
  const componentLevels = Number.isInteger(numericLevel)
    ? [numericLevel]
    : [Math.floor(numericLevel), Math.ceil(numericLevel)];
  const componentFamilies = componentLevels.map((level) => {
    if (reflection === "NATURAL") return catalogShadeFamily(String(level));
    const exactCode = `${level}${reflection}`;
    return catalogShadeFamily(exactCode);
  });
  const family = componentFamilies[0];
  if (!family || componentFamilies.some((componentFamily) => componentFamily !== family)) return "UNVERIFIED";
  const reinforcingFamilies: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, string[]> = {
    RED: ["Red", "Mahogany and Violet"],
    ORANGE: ["Copper"],
    YELLOW: ["Golden", "Golden Blondes", "Golden Ash"],
    GREEN: ["Olive"],
  };
  const neutralizingFamilies: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, string[]> = {
    RED: ["Olive"],
    ORANGE: ["Ash", "Ash Pearl", "Intense Gray"],
    YELLOW: ["Pearl", "Ash Pearl", "Mahogany and Violet"],
    GREEN: ["Red", "Mahogany and Violet"],
  };
  if (reinforcingFamilies[unwanted].includes(family)) return "REINFORCES";
  if (neutralizingFamilies[unwanted].includes(family)) return "NEUTRALIZES";
  return "OTHER";
}

function applyDiagnosedNeutralization(result: EmployeeInputResult, values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const service = values.serviceType;
  if (service !== "DYE" || values.targetLevel === "12") return result;
  const reflection = values.unwantedReflection;
  const previouslyProcessed = values.hairHistory === "PREVIOUSLY_COLORED" || values.hairHistory === "PREVIOUSLY_LIGHTENED";
  const validReflection = reflection === undefined || reflection === "NONE" || reflection === "RED" ||
    reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN" || reflection === "UNKNOWN";
  if (!validReflection) return unwantedReflectionAssessment("قيمة تشخيص الانعكاس غير صالحة؛ أعيدي تحديد التشخيص قبل الخلطة.");
  if (previouslyProcessed && reflection === undefined) return unwantedReflectionAssessment("حددي الانعكاس المزعج الموجود قبل الخلطة.");
  if (reflection === undefined || reflection === "NONE") return result;
  if (reflection === "UNKNOWN") return unwantedReflectionAssessment("الانعكاس الموجود مش واضح؛ وقفي وراجعي المسؤولة قبل الخلطة.");
  const severity = values.unwantedReflectionSeverity;
  if (severity !== "LIGHT" && severity !== "MEDIUM" && severity !== "STRONG") {
    return unwantedReflectionAssessment("حددي قديش الانعكاس واضح قبل الخلطة.");
  }
  if (values.greyPercentage !== null && values.greyPercentage > 0) return unwantedReflectionAssessment("تصحيح الانعكاس مع الشيب بده تقييم قبل الخلطة.");
  if (values.correctorReinforcement === "LIGHT" || values.correctorReinforcement === "STRONG") {
    return unwantedReflectionAssessment("اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة.");
  }
  if (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") return result;
  if (!result.formula || totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 ||
      result.formula.some(part => part.grams === null) || result.mixingRatio !== "1:1") return result;
  const codeByReflection: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, string> = {
    RED: "ANTI-RED", ORANGE: "BLUE", YELLOW: "VIOLET", GREEN: "RED",
  };
  const expectedCode = codeByReflection[reflection];
  const anticipatedParts = result.formula.filter(part => ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code));
  if (anticipatedParts.length > 1) return unwantedReflectionAssessment("في أكثر من انعكاس بده معالجة؛ وقفي وراجعي المسؤولة قبل الخلطة.");
  const firstAnticipatedPart = anticipatedParts[0];
  const anticipated = firstAnticipatedPart
    ? { code: firstAnticipatedPart.code, grams: firstAnticipatedPart.grams ?? 0 } : null;
  const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
  const decision = diagnosedNeutralizationPolicy({
    reflection, severity, weight: totalWeight, targetReflection: values.targetReflection,
    targetFamily: family, highPorosity: values.porosity === "HIGH",
    dryOrSlightlyDamaged: (values.hairCondition ?? "HEALTHY") === "DRY_OR_SLIGHTLY_DAMAGED",
  }, catalogHasCorrector, anticipated, false);
  if (decision.blockedReason === "TARGET_REINFORCES_UNWANTED") return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
  if (decision.blockedReason === "UNVERIFIED_TARGET_FAMILY") return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
  if (decision.blockedReason === "MISSING_CATALOG_CORRECTOR") return unwantedReflectionAssessment("المصحح المطلوب غير متوفر بالكتالوج؛ يلزم تقييم قبل الخلطة.");
  if (decision.blockedReason === "CONFLICTING_CORRECTORS") return unwantedReflectionAssessment("في أكثر من انعكاس بده معالجة؛ وقفي وراجعي المسؤولة قبل الخلطة.");
  if (!decision.code || !decision.doseTrace) return result;
  const correctorGrams = decision.doseTrace.finalGrams;
  const formulaWithoutCorrectors = result.formula.filter(part => !["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code));
  const baseTotal = formulaWithoutCorrectors.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  const targetGrams = Number((totalWeight - correctorGrams).toFixed(6));
  if (baseTotal <= 0 || targetGrams <= 0) return unwantedReflectionAssessment("تعذر توزيع مكونات التحييد؛ يلزم تقييم قبل الخلطة.");
  const scaled = formulaWithoutCorrectors.map(part => (part.grams ?? 0) * targetGrams / baseTotal);
  const scaledTotal = scaled.reduce((sum, grams) => sum + grams, 0);
  const difference = targetGrams - scaledTotal;
  const largest = scaled.reduce((best, grams, index, all) => grams > (all[best] ?? 0) ? index : best, 0);
  const formula = formulaWithoutCorrectors.map((part, index) => {
    const grams = (scaled[index] ?? 0) + (index === largest ? difference : 0);
    return { ...part, grams, fraction: { numerator: Math.round(grams / totalWeight * 1_000_000), denominator: 1_000_000 } };
  });
  formula.push({ code: decision.code, fraction: { numerator: Math.round(correctorGrams / totalWeight * 1_000_000), denominator: 1_000_000 },
    grams: correctorGrams, explanation: "مصحح لتحييد انعكاس مزعج تم تشخيصه." });
  const fractionTotalNumerator = formula.reduce((sum, part) => sum + part.fraction.numerator, 0);
  const fractionDifference = 1_000_000 - fractionTotalNumerator;
  const largestFractionIndex = formula.reduce((best, part, index, all) =>
    (part.grams ?? 0) > (all[best]?.grams ?? 0) ? index : best, 0);
  const normalizedFormula = formula.map((part, index) => index === largestFractionIndex
    ? { ...part, fraction: { ...part.fraction, numerator: part.fraction.numerator + fractionDifference } }
    : part);
  return { ...result, formula: normalizedFormula, explanation: [...result.explanation, "تمت إضافة مصحح لتحييد الانعكاس المشخّص."], approvedForFormulaExecution: false };
}


function applyAutomaticCorrectors(
  result: EmployeeInputResult,
  values: EmployeeInputValues,
  currentLevel: number | null,
  targetLevel: number,
  totalWeight: number | null,
): EmployeeInputResult {
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hasSelectedCorrectorReinforcement(values)) {
    if (values.serviceType !== "DYE" || totalWeight === null) return result;
    if (!Number.isFinite(targetLevel) || targetLevel < 4 || targetLevel > 10) {
      return correctorReinforcementAssessment("مستوى الهدف خارج نطاق تقوية الانعكاس؛ يلزم تقييم مصحح.");
    }
    const anticipatedEligible = values.hairHistory === "NATURAL" &&
      values.greyPercentage === 0 && values.stubbornGrey !== true &&
      values.porosity !== "UNKNOWN" && Number.isInteger(targetLevel) &&
      targetLevel >= 5 && targetLevel <= 10 && currentLevel !== null &&
      targetLevel - currentLevel >= 2 &&
      hairCondition !== "CLEARLY_DAMAGED" && hairCondition !== "ELASTIC_OR_BREAKING" &&
      result.status === "DIRECT_MATCH" && result.repigmentationStep === undefined &&
      result.formula !== null && result.oxidantGrams !== null &&
      result.formula.every((part) => part.grams !== null);
    const plan = anticipatedEligible ? anticipatedCorrectorPlan(targetLevel, values.targetReflection) : null;
    const anticipatedDose = plan && plan.codes.every(catalogHasCorrector)
      ? anticipatedCorrectorDose({
        targetLevel, targetReflection: values.targetReflection, weight: totalWeight,
        highPorosity: values.porosity === "HIGH",
        dryOrSlightlyDamaged: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED",
      })
      : null;
    const anticipatedComponents = anticipatedDose?.components.map((component) => ({
      code: component.code, grams: Number(component.finalGrams.toFixed(6)),
    })) ?? [];
    return applySelectedCorrectorReinforcement(
      result, values, targetLevel, totalWeight, hairCondition, anticipatedComponents,
    );
  }
  if (values.serviceType !== "DYE" ||
      values.hairHistory !== "NATURAL" ||
      values.greyPercentage !== 0 ||
      values.stubbornGrey === true ||
      values.porosity === "UNKNOWN" ||
      !Number.isInteger(targetLevel) ||
      targetLevel < 5 || targetLevel > 10 ||
      currentLevel === null || targetLevel - currentLevel < 2 ||
      hairCondition === "CLEARLY_DAMAGED" ||
      hairCondition === "ELASTIC_OR_BREAKING" ||
      result.status !== "DIRECT_MATCH" ||
      result.repigmentationStep !== undefined ||
      !result.formula ||
      totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 ||
      result.formula.some((part) => part.grams === null) ||
      result.oxidantGrams === null) {
    return result;
  }

  const plan = anticipatedCorrectorPlan(targetLevel, values.targetReflection);
  if (!plan || !plan.codes.every(catalogHasCorrector)) return result;
  const dose = anticipatedCorrectorDose({
    targetLevel, targetReflection: values.targetReflection, weight: totalWeight,
    highPorosity: values.porosity === "HIGH",
    dryOrSlightlyDamaged: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED",
  });
  if (!dose) return result;
  const correctorTotalGrams = Number(dose.totalGrams.toFixed(6));
  if (correctorTotalGrams <= 0) return result;
  const originalFormula = result.formula;
  const originalFormulaTotal = originalFormula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (originalFormulaTotal <= 0) return result;
  const targetFormulaGrams = Number((totalWeight - correctorTotalGrams).toFixed(6));
  if (targetFormulaGrams <= 0) return result;

  let allocatedGrams = 0;
  const scaledFormula = originalFormula.map((part, index) => {
    const grams = index === originalFormula.length - 1
      ? targetFormulaGrams - allocatedGrams
      : (part.grams ?? 0) * targetFormulaGrams / originalFormulaTotal;
    allocatedGrams += grams;
    return {
      ...part,
      fraction: {
        numerator: Math.round((grams / totalWeight) * 1_000_000) / 1000,
        denominator: 1000,
      },
      grams,
    };
  });

  const correctorWeights = dose.components.map((component) => Number(component.finalGrams.toFixed(6)));
  const correctorComponents = plan.codes.flatMap((code, index) => {
    const grams = correctorWeights[index] ?? 0;
    return grams > 0 ? [{
      code,
      fraction: {
        numerator: Math.round((grams / totalWeight) * 1_000_000) / 1000,
        denominator: 1000,
      },
      grams,
      explanation: "مصحح لتقوية الانعكاس المختار.",
    }] : [];
  });

  return {
    ...result,
    formula: [...scaledFormula, ...correctorComponents],
    explanation: [
      ...result.explanation,
      plan.note,
    ],
    approvedForFormulaExecution: false,
  };
}

function deriveFantasyPastelResult(_values: EmployeeInputValues, _totalWeight: number | null): EmployeeInputResult {
  return {
    status: "BLOCKED - NO VALID DERIVATION",
    formula: null,
    mixingRatio: null,
    oxidantGrams: null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    explanation: ["هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي."],
    approvedForFormulaExecution: false,
    blockingReason: "UNAVAILABLE_OXIDANT_VOLUME",
  };
}

function deriveClearGlossResult(_values: EmployeeInputValues, _totalWeight: number | null): EmployeeInputResult {
  return {
    status: "BLOCKED - NO VALID DERIVATION",
    formula: null,
    mixingRatio: null,
    oxidantGrams: null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    explanation: ["هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي."],
    approvedForFormulaExecution: false,
    blockingReason: "UNAVAILABLE_OXIDANT_VOLUME",
  };
}
function deriveToneOnToneStrandsResult(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const blocked = (message: string): EmployeeInputResult => ({
    status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  });
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetLevel = catalogShadeLevel(values.targetReflection);
  const condition = values.hairCondition ?? "HEALTHY";
  if (values.porosity === "HIGH") return blocked("المسامية عالية؛ خصل tone-on-tone بدها تقييم قبل التطبيق.");
  if (values.porosity === "UNKNOWN") return blocked("المسامية غير محددة؛ حدديها منخفضة أو عادية قبل خصل tone-on-tone.");
  if (condition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ ما بنعمل خصل tone-on-tone قبل تقييم حالته.");
  if (condition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع خصل tone-on-tone ويلزم تقييم وعلاج قبل أي خلطة.");
  if (currentLevel === null || !catalogHasShade(values.currentShadeCode) ||
      targetLevel === null || !catalogHasShade(values.targetReflection) ||
      values.targetReflection === "0/0" || targetLevel === 12) {
    return blocked("اختاري درجة خصل موجودة بنفس المستوى أو أغمق بدرجة وحدة.");
  }
  if (targetLevel > currentLevel) return blocked("هاي خصل تفتيح، مش tone-on-tone؛ اختاري درجة بنفس المستوى أو أغمق بدرجة وحدة.");
  if (targetLevel < currentLevel - 1) return blocked("الفرق أكبر من درجة وحدة بيطلع خصل غامقة قوية، مش tone-on-tone.");
  if (values.targetLevel !== "SOFT" && values.targetLevel !== "DEFINED") return blocked("اختاري قوة الخصل قبل عرض النتيجة.");
  if (!values.hairHistory || values.greyPercentage === null || !Number.isFinite(values.greyPercentage) || values.greyPercentage < 0 || values.greyPercentage > 100) {
    return blocked("أكملي تاريخ الشعر ونسبة الشيب قبل عرض خصل tone-on-tone.");
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return blocked("أدخلي وزناً موجباً للون الكلي قبل الأكسجين.");
  const share = values.targetLevel === "SOFT" ? 50 : 75;
  const shadeGrams = Math.round(totalWeight * share / 100 * 10) / 10;
  const zeroGrams = Number((totalWeight - shadeGrams).toFixed(1));
  if (shadeGrams <= 0 || zeroGrams <= 0) return blocked("الوزن المدخل لا يسمح بتوزيع موجب لدرجة الخصل و0/0.");
  const note = "النتيجة بُعد لوني بنفس المستوى تقريباً؛ مش تفتيح ومش تغطية شيب.";
  return {
    status: "DIRECT_MATCH",
    formula: [
      { code: values.targetReflection, fraction: { numerator: shadeGrams, denominator: totalWeight }, grams: shadeGrams, explanation: "درجة الخصل tone-on-tone." },
      { code: "0/0", fraction: { numerator: zeroGrams, denominator: totalWeight }, grams: zeroGrams, explanation: "0/0 لتخفيف درجة الخصل." },
    ],
    mixingRatio: "1:1", oxidantGrams: totalWeight, oxidantVolume: 10,
    processingTimeMin: 20, processingTimeMax: 30, processingCheckpointMinutes: 20,
    explanation: [note], approvedForFormulaExecution: false, salonNote: note,
  };
}

function deriveZeroZeroColourRemovalResult(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const blocked = (message: string): EmployeeInputResult => ({
    status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  });
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const condition = values.hairCondition ?? "HEALTHY";
  const strength = values.zeroZeroRemovalStrength;
  if (values.hairHistory === "NATURAL") return blocked("الشعر طبيعي؛ ما في لون صناعي نشيله بـ0/0.");
  if (values.hairHistory === "PREVIOUSLY_LIGHTENED") return blocked("الشعر مفتّح مسبقاً؛ إزالة لون 0/0 ممكن تجهده وبدها تقييم قبل أي خلطة.");
  if (values.hairHistory !== "PREVIOUSLY_COLORED") return blocked("حددي تاريخ الشعر المصبوغ تجميلياً قبل إزالة اللون.");
  if (currentLevel === null || !catalogHasShade(values.currentShadeCode)) return blocked("اختاري المستوى الحالي من الكتالوج قبل إزالة اللون.");
  if (currentLevel > 7) return blocked("اللون الحالي فاتح؛ إزالة 0/0 ممكن تجهد الشعر وما تعطي فرق واضح.");
  if (values.strandTestAccepted !== true) return blocked("اعملي خصلة اختبار أولاً؛ نتيجة إزالة اللون بتختلف حسب تراكم الصبغة.");
  if (strength !== "LIGHT" && strength !== "STRONG") return blocked("اختاري قوة الإزالة قبل عرض النتيجة.");
  if (strength === "STRONG" && condition === "DRY_OR_SLIGHTLY_DAMAGED") return blocked("الإزالة الأقوى مع شعر جاف أو متضرر شوي مخاطرة؛ اختاري إزالة خفيفة أو قيّمي الحالة.");
  if (values.porosity === "HIGH") return blocked("المسامية عالية؛ إزالة لون 0/0 بدها تقييم قبل التطبيق.");
  if (values.porosity === "UNKNOWN") return blocked("المسامية غير محددة؛ حدديها منخفضة أو عادية قبل إزالة اللون.");
  if (condition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ ما بنعمل إزالة لون 0/0 قبل تقييم حالته.");
  if (condition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع إزالة لون 0/0 ويلزم تقييم وعلاج قبل أي خلطة.");
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL") return blocked("حددي مسامية الشعر قبل إزالة اللون.");
  if (condition !== "HEALTHY" && !(strength === "LIGHT" && condition === "DRY_OR_SLIGHTLY_DAMAGED")) return blocked("حالة الشعر تحتاج تقييماً قبل إزالة اللون.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return blocked("أدخلي وزناً موجباً لـ0/0 قبل عرض إزالة اللون.");
  const zeroGrams = Number((Math.round(totalWeight * 10) / 10).toFixed(1));
  if (zeroGrams <= 0) return blocked("وزن 0/0 بعد التقريب يجب أن يكون أكبر من صفر.");
  const oxidantVolume = strength === "LIGHT" ? 20 : 30;
  const checkpoint = strength === "LIGHT" ? 15 : 10;
  const maximum = strength === "LIGHT" ? 25 : 20;
  const oxidantGrams = Number((zeroGrams * 2).toFixed(1));
  const note = "بيخفف اللون الصناعي تدريجياً؛ مش سحب لون ومش مضمون يوصل لدرجة معينة.";
  return {
    status: "DIRECT_MATCH",
    formula: [{ code: "0/0", fraction: { numerator: 1, denominator: 1 }, grams: zeroGrams, explanation: "0/0 لتخفيف اللون الصناعي تدريجياً." }],
    mixingRatio: "1:2", oxidantGrams, oxidantVolume,
    processingTimeMin: checkpoint, processingTimeMax: maximum, processingCheckpointMinutes: checkpoint,
    explanation: [note], approvedForFormulaExecution: false, salonNote: note,
  };
}

function deriveEmployeeInputBase(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  if (values.serviceType === "CLEAR_GLOSS") return deriveClearGlossResult(values, totalWeight);
  if (values.serviceType !== "TONER" && values.serviceType !== "CHROMA" && values.greyPercentage === null) {
    return blockedZoneResult("نسبة الشيب غير معروفة؛ أكملي التشخيص قبل اشتقاق الصبغة.");
  }
  const greyPercentage = values.greyPercentage;
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetNumber = Number(values.targetLevel);
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult(values.serviceType === "TONER"
    ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل التونر."
    : values.serviceType === "CHROMA"
      ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل الكروما."
      : "وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  if (values.serviceType === "CHROMA") {
    return deriveChromaResult(values, totalWeight, currentLevel, values.targetReflection);
  }
  if (values.serviceType === "TONER") {
    const tonerCode = values.targetReflection === "NATURAL" ? "" : `${values.targetLevel}${values.targetReflection}`;
    return deriveTonerResult(values, totalWeight, currentLevel, tonerCode);
  }
  if (greyPercentage === null) return blockedZoneResult("نسبة الشيب غير معروفة؛ أكملي التشخيص قبل اشتقاق الصبغة.");
  if (targetNumber !== 12 && hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(targetNumber) && targetNumber > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (totalWeight !== null && (!Number.isFinite(totalWeight) || totalWeight <= 0)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط."],
      approvedForFormulaExecution: false,
    };
  }
  const isWholeLevel = Number.isInteger(targetNumber);
  const isValidQuarterLevel = Number.isFinite(targetNumber) &&
    Number.isInteger(targetNumber * 4) &&
    !isWholeLevel &&
    targetNumber > 1 && targetNumber < 10;
  if (!Number.isFinite(targetNumber) ||
      (isWholeLevel ? targetNumber < 1 || (targetNumber > 10 && targetNumber !== 12) : !isValidQuarterLevel)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["اختاري مستوى صحيحاً من 1 إلى 12 أو مستوى كسرياً صالحاً بزيادات الربع ضمن النطاق المتاح."],
      approvedForFormulaExecution: false,
    };
  }

  if (!values.hairHistory && targetNumber !== 12) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null, stubbornGrey: values.stubbornGrey === true, greyDistributionLevel: 0,
      explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false,
    };
  }
  const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
  const lighteningBlock = (target: number): EmployeeInputResult | null => {
    if (currentLevel === null) return null;
    const targetLift = target - currentLevel;
    const previousColorOrLightening = values.hairHistory === "PREVIOUSLY_COLORED" ||
      values.hairHistory === "PREVIOUSLY_LIGHTENED";
    if (previousColorOrLightening && targetLift > 0) {
      return {
        status: "NEEDS LIGHTENING ASSESSMENT", formula: null,
        mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
        explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
        approvedForFormulaExecution: false,
        blockingReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED",
      };
    }
    if (values.hairHistory === "NATURAL" && targetLift > 3) {
      return {
        status: "NEEDS LIGHTENING ASSESSMENT", formula: null,
        mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
        explanation: ["التفتيح المطلوب أكثر من 3 درجات، خارج قدرة الدرجات العادية في هذا المسار."],
        approvedForFormulaExecution: false,
        blockingReason: "NATURAL_LIFT_EXCEEDS_THREE_LEVELS",
      };
    }
    return null;
  };
  if (isWholeLevel) {
    const targetCode = `${targetNumber}${suffix}`;
    const selectedReflectionIsAvailable = targetReflectionOptionsForLevel(values.targetLevel)
      .some((option) => option.value === values.targetReflection);
    if (!selectedReflectionIsAvailable || !catalogHasOrdinaryEmployeeShade(targetCode)) {
      return {
        status: "NOT IN CATALOG", formula: null,
        mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
        explanation: [`كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: ${targetCode}.`],
        approvedForFormulaExecution: false,
      };
    }

    if (targetNumber === 12) {
      const level12Result = deriveLevel12UltraBlonde(values, totalWeight, currentLevel, targetCode);
      // A stale reinforcement selector must not alter the independent Level 12 service path.
      return level12Result;
    }

    if (values.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel !== null &&
        currentLevel - targetNumber > 2) {
      return repigmentationAssessmentResult("النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة.");
    }
    const blockedForLightening = lighteningBlock(targetNumber);
    if (blockedForLightening) return blockedForLightening;
    const result = deriveChemicalBrain({
      currentHairColor: values.currentShadeCode,
      targetColor: targetCode,
      greyPercentage,
      porosity: values.porosity,
      greyCoverageStrategy: values.greyCoverageStrategy,
      stubbornGrey: values.stubbornGrey === true,
    });
    return applyAutomaticCorrectors(
      addHairConditionWarning(applyEmployeeDyeDeveloperSelection(presentEmployeeInputResult(result, suffix, totalWeight), values, currentLevel, targetNumber, totalWeight), hairCondition),
      values, currentLevel, targetNumber, totalWeight,
    );
  }

  const lowerLevel = Math.floor(targetNumber);
  const expectedCodes = [`${lowerLevel}${suffix}`, `${lowerLevel + 1}${suffix}`];
  if (!expectedCodes.every(catalogHasShade)) {
    const reflection = values.unwantedReflection;
    if ((reflection === "RED" || reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN") &&
        values.greyPercentage === 0 && values.unwantedReflectionSeverity &&
        !hasSelectedCorrectorReinforcement(values)) {
      const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
      if (family === "REINFORCES") {
        return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
      }
      if (family === "UNVERIFIED") {
        return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
      }
    }
    return {
      status: "NOT IN CATALOG", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: ${expectedCodes.join(" و")}.`],
      approvedForFormulaExecution: false,
    };
  }

  if (values.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel !== null &&
      currentLevel - targetNumber > 2) {
    return repigmentationAssessmentResult("النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة.");
  }
  const blockedForLightening = lighteningBlock(targetNumber);
  if (blockedForLightening) return blockedForLightening;
  const result = deriveChemicalBrain({
    currentHairColor: values.currentShadeCode,
    targetColor: suffix ? `${values.targetLevel}${suffix}` : values.targetLevel,
    greyPercentage,
    porosity: values.porosity,
    greyCoverageStrategy: values.greyCoverageStrategy,
    stubbornGrey: values.stubbornGrey === true,
  });
    return applyAutomaticCorrectors(
      addHairConditionWarning(applyEmployeeDyeDeveloperSelection(presentEmployeeInputResult(result, suffix, totalWeight), values, currentLevel, targetNumber, totalWeight), hairCondition),
      values, currentLevel, targetNumber, totalWeight,
    );
}


function zeroZeroAssessmentResult(message: string): EmployeeInputResult {
  return {
    status: "يلزم تقييم قبل استعمال 0/0", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  };
}

function applyEmployeeZeroZero(
  result: EmployeeInputResult,
  values: EmployeeInputValues,
  totalWeight: number | null,
  allowDiagnosedCorrector = false,
): EmployeeInputResult {
  const use = values.zeroZeroUse ?? "NONE";
  if (use === "NONE" || values.serviceType !== "DYE") return result;
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const grey = values.greyPercentage;
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetLevel = Number(values.targetLevel);
  const resistantGrey = use === "RESISTANT_GREY";
  const dilution = use === "LIGHT_DILUTION" || use === "STRONG_DILUTION";
  const blocked = (message: string) => zeroZeroAssessmentResult(message);

  if (values.serviceType !== "DYE") return blocked("خيار 0/0 متاح مع الصبغة فقط.");
  if (targetLevel === 12) return result;
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT") return result;
  if (result.repigmentationStep !== undefined || result.status === "READY_WITH_REPIGMENTATION_PLAN") return blocked("مع إعادة التصبغ ما بنضيف 0/0؛ يلزم تقييم الخلطة.");
  const lighteningEnhancement = use === "LIGHTENING_ENHANCEMENT";
  const diagnosedReflectionSelected = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
    values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
  if (lighteningEnhancement && diagnosedReflectionSelected) {
    return conditionAssessmentResult("ما بنجمع تصحيح الانعكاس المشخّص مع تقوية التفتيح بـ0/0 بنفس الخلطة؛ يلزم تقييم.");
  }
  if (lighteningEnhancement) {
    if (values.hairHistory !== "NATURAL") return blocked("تقوية التفتيح مخصصة للشعر الطبيعي فقط؛ التاريخ التجميلي أو التفتيح السابق يحتاج تقييم قبل أي خلطة.");
    if (grey !== 0) return blocked("تقوية التفتيح غير متاحة مع وجود شيب؛ يلزم اختيار مسار الصبغة المناسب دون 0/0.");
    if (values.stubbornGrey === true) return blocked("أوقفي خيار الشيب العنيد قبل تقوية التفتيح؛ لا يجتمع المساران في المنطقة نفسها.");
    if (values.porosity !== "LOW" && values.porosity !== "NORMAL") {
      return blocked(values.porosity === "HIGH"
        ? "المسامية العالية لا تناسب تقوية التفتيح؛ يلزم تقييم الشعر قبل تحديد الخلطة."
        : "المسامية غير محددة؛ حدديها منخفضة أو عادية قبل تقوية التفتيح.");
    }
    if (hairCondition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع تقوية التفتيح ويلزم تقييم وعلاج قبل أي خلطة.");
    if (hairCondition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ تقوية التفتيح غير مناسبة ويلزم تقييم حالة الشعر أولاً.");
    if (currentLevel === null || !Number.isInteger(targetLevel)) return blocked("مستوى الشعر الحالي أو الهدف غير واضح؛ لا يمكن التحقق من أهلية تقوية التفتيح.");
    if (targetLevel - currentLevel < 2) return blocked("تقوية التفتيح لا تُستخدم لرفع مستوى واحد؛ يلزم فرق مستويين على الأقل.");
    if (targetLevel - currentLevel > 3) return blocked("الهدف يتجاوز نطاق تقوية التفتيح؛ لا تتجاوزي فرق ثلاثة مستويات.");
  }
  if (hairCondition === "CLEARLY_DAMAGED" || hairCondition === "ELASTIC_OR_BREAKING") return blocked(hairCondition === "ELASTIC_OR_BREAKING"
    ? "الشعر مطاطي أو بيقطع؛ يلزم تقييم وعلاج قبل استعمال 0/0."
    : "الشعر متضرر بوضوح؛ يلزم تقييم حالته قبل استعمال 0/0.");
  if (values.correctorReinforcement === "LIGHT" || values.correctorReinforcement === "STRONG") return blocked("ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة.");
  if (resistantGrey && (grey === null || grey <= 0 || values.stubbornGrey !== true)) return blocked("مساعدة الشيب العنيد بدها شيب موجود وخيار الشيب العنيد مفعّل.");
  if (dilution && grey !== 0) return blocked("تخفيف اللون متاح لما تكون نسبة الشيب 0% فقط.");
  if (dilution && values.porosity !== "LOW" && values.porosity !== "NORMAL") return blocked("المسامية العالية بدها تقييم قبل تخفيف اللون.");
  if (dilution && (currentLevel === null || !Number.isFinite(targetLevel) || targetLevel < currentLevel)) return blocked("تخفيف اللون ما بناسب هدف أغمق من اللون الحالي.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 || !Number.isInteger(totalWeight * 10) ||
      !result.formula || (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") ||
      result.formula.some((part) => part.grams === null || part.code === "0/0")) {
    return blocked(totalWeight !== null && Number.isFinite(totalWeight) && !Number.isInteger(totalWeight * 10) ? "وزن اللون لازم يكون بمضاعفات 0.1 غ قبل إضافة 0/0." : "ما في خلطة صبغة أصلية مكتملة نقدر نعدّلها بأمان؛ يلزم تقييم.");
  }
  const containsCorrector = result.formula.some((part) => catalogHasCorrector(part.code));
  const automaticPlan = anticipatedCorrectorPlan(targetLevel, values.targetReflection);
  const automaticCorrectorRequired = values.hairHistory === "NATURAL" &&
    values.porosity !== "UNKNOWN" && Number.isInteger(targetLevel) &&
    targetLevel >= 5 && targetLevel <= 10 && currentLevel !== null &&
    targetLevel - currentLevel >= 2 && automaticPlan !== null &&
    automaticPlan.codes.every(catalogHasCorrector);
  const blocksAutomaticCorrectorCoexistence = use !== "LIGHTENING_ENHANCEMENT";
  if (blocksAutomaticCorrectorCoexistence && ((containsCorrector && !allowDiagnosedCorrector) || automaticCorrectorRequired)) {
    return blocked("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
  }
  if (result.mixingRatio !== "1:1" || result.oxidantGrams === null || result.oxidantVolume === null ||
      result.processingTimeMin === null || result.processingTimeMax === null ||
      result.processingCheckpointMinutes === null) return blocked("بيانات خلطة الصبغة الأصلية مش مكتملة؛ ما بنقدر نضيف 0/0.");

  const percentage = resistantGrey ? 10 : use === "LIGHT_DILUTION" ? 20 : lighteningEnhancement ? (100 / 6) : 50;
  const zeroZeroGrams = Number((totalWeight * percentage / 100).toFixed(1));
  const originalTargetGrams = Number((totalWeight - zeroZeroGrams).toFixed(1));
  const originalTotal = result.formula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (originalTotal <= 0 || originalTargetGrams <= 0) return blocked("ما قدرنا نوزّع وزن اللون بشكل صحيح؛ يلزم تقييم.");
  const scaled = result.formula.map((part) => {
    const proportionalGrams = (part.grams ?? 0) * originalTargetGrams / originalTotal;
    return allowDiagnosedCorrector ? proportionalGrams : Number(proportionalGrams.toFixed(1));
  });
  const scaledTotal = scaled.reduce((sum, grams) => sum + grams, 0);
  const roundingDifference = originalTargetGrams - scaledTotal;
  const largestIndex = scaled.reduce((largest, grams, index, all) => grams > (all[largest] ?? 0) ? index : largest, 0);
  const formula = result.formula.map((part, index) => {
    const grams = (scaled[index] ?? 0) + (index === largestIndex ? roundingDifference : 0);
    return { ...part, fraction: { numerator: Math.round(grams / totalWeight * 1_000_000), denominator: 1_000_000 }, grams };
  });
  formula.push({
    code: "0/0",
    fraction: { numerator: Math.round(zeroZeroGrams / totalWeight * 1_000_000), denominator: 1_000_000 },
    grams: zeroZeroGrams,
    explanation: resistantGrey ? "0/0 للمساعدة على اختراق الشيب العنيد." : lighteningEnhancement ? "0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب." : "0/0 لتخفيف اللون.",
  });
  const baseSalonNote = resistantGrey
    ? "0/0 للمساعدة على اختراق الشيب العنيد، دون وعد بتغطية كاملة."
    : "النتيجة بتكون أخف وأفتح من الدرجة المختارة، بدون تحديد درجة رقمية.";
  const oxidantGrams = totalWeight;
  const salonNote = lighteningEnhancement
    ? "0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب، دون وعد بدرجة إضافية أو نتيجة مضمونة."
    : baseSalonNote;
  return { ...result, formula, oxidantGrams, salonNote,
    explanation: [...result.explanation, salonNote], approvedForFormulaExecution: false };
}

/** Applies the optional 0/0 adjustment only after the existing dye formula is fully derived. */
function buildEmployeeInputTrace(
  values: EmployeeInputTraceValues,
  totalWeight: number | null,
  result: EmployeeInputResult,
  zone: "الجذور" | "الأطوال" | "مفردة" = "مفردة",
): import("./employee-input-result.js").EmployeeInputTrace {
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

function normalizeEmployeeServiceValues(
  values: EmployeeInputValues,
): EmployeeInputValues {
  const serviceType = values.serviceType === undefined ? undefined : values.targetLevel === "12" ? "LEVEL_12" : values.serviceType;
  if (serviceType === "TONER" || serviceType === "CHROMA") {
    return {
      ...values, greyCoverageStrategy: undefined, stubbornGrey: false,
      unwantedReflection: undefined, unwantedReflectionSeverity: undefined,
      correctorReinforcement: undefined, zeroZeroUse: "NONE",
    };
  }
  if (serviceType === "LEVEL_12") {
    return {
      ...values, stubbornGrey: false, unwantedReflection: undefined,
      unwantedReflectionSeverity: undefined, correctorReinforcement: undefined, zeroZeroUse: "NONE",
    };
  }
  if (serviceType === "FANTASY_PASTEL" || serviceType === "CLEAR_GLOSS" ||
      serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL") {
    return {
      ...values, unwantedReflection: undefined, unwantedReflectionSeverity: undefined,
      correctorReinforcement: undefined, greyCoverageStrategy: undefined, stubbornGrey: false,
      zeroZeroUse: "NONE",
    };
  }
  return values;
}

function traceForZone(
  result: EmployeeInputResult,
  values: EmployeeInputZoneValues & Pick<EmployeeInputValues, "targetLevel" | "targetReflection">,
  zone: "الجذور" | "الأطوال",
  weight: number | null,
): NonNullable<EmployeeInputResult["trace"]> {
  return result.trace ?? buildEmployeeInputTrace(values, weight, result, zone);
}

function createEmployeeInputTrace(
  values: EmployeeInputValues,
  totalWeight: number | null,
  result: EmployeeInputResult,
  zone: "الجذور" | "الأطوال" | "مفردة" = "مفردة",
): EmployeeInputResult {
  const { chemicalTrace, ...publicResult } = result;
  return { ...publicResult, trace: buildEmployeeInputTrace(values, totalWeight, result, zone) };
}

function deriveEmployeeInputCore(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  if (values.serviceType === "DYE" && values.targetLevel === "12") {
    if (totalWeight !== null && (!Number.isFinite(totalWeight) || totalWeight <= 0)) {
      return blockedZoneResult("أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط.");
    }
    const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
    return deriveLevel12UltraBlonde(values, totalWeight, catalogShadeLevel(values.currentShadeCode), `12${suffix}`);
  }
  if (!values.serviceType) {
    return applyEmployeeDyeDeveloperSelection({
      status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["SERVICE_TYPE_REQUIRED: اختاري نوع الخدمة قبل تحديد الأكسجين والوقت."],
      approvedForFormulaExecution: false,
    }, values, catalogShadeLevel(values.currentShadeCode), Number(values.targetLevel), totalWeight, true);
  }
  if (values.serviceType === "DYE" && !values.hairHistory) {
    return applyEmployeeDyeDeveloperSelection({
      status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false,
    }, values, catalogShadeLevel(values.currentShadeCode), Number(values.targetLevel), totalWeight, true);
  }
  if (values.serviceType === "DYE" && values.greyPercentage !== null &&
      values.greyPercentage > 0 && !values.greyCoverageStrategy) {
    return applyEmployeeDyeDeveloperSelection({
      status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["GREY_STRATEGY_REQUIRED: اختاري تغطية كاملة أو دمج الشيب قبل تحديد الأكسجين."],
      approvedForFormulaExecution: false,
    }, values, catalogShadeLevel(values.currentShadeCode), Number(values.targetLevel), totalWeight, true);
  }
  if (values.colourRemovalAssessmentPending === true && values.serviceType !== "ZERO_ZERO_COLOUR_REMOVAL") {
    return {
      status: "NEEDS_POST_REMOVAL_ASSESSMENT", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["تمت إزالة اللون أو تغيير الحالة الكيميائية؛ افحصي خصلة الاختبار وأعيدي تشخيص المستوى والحالة قبل اشتقاق صبغة جديدة."],
      approvedForFormulaExecution: false,
      blockingReason: "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED",
    };
  }
  if (values.greyPercentage === null && values.serviceType !== "TONER" && values.serviceType !== "CHROMA") {
    return blockedZoneResult("نسبة الشيب غير معروفة؛ أكملي التشخيص قبل اشتقاق الصبغة.");
  }
  if (values.serviceType === "FANTASY_PASTEL") return deriveFantasyPastelResult(values, totalWeight);
  if (values.serviceType === "CLEAR_GLOSS") return deriveClearGlossResult(values, totalWeight);
  if (values.serviceType === "TONE_ON_TONE_STRANDS") return deriveToneOnToneStrandsResult(values, totalWeight);
  if (values.serviceType === "ZERO_ZERO_COLOUR_REMOVAL") return deriveZeroZeroColourRemovalResult(values, totalWeight);
  const derivedBase = deriveEmployeeInputBase(values, totalWeight);
  const base = values.serviceType === "DYE"
    ? applyEmployeeDyeDeveloperSelection(
      derivedBase, values, catalogShadeLevel(values.currentShadeCode), Number(values.targetLevel), totalWeight,
    )
    : derivedBase;
  const hasAnticipatedCorrector = base.formula?.some((part) => catalogHasCorrector(part.code)) ?? false;
  const hasDiagnosedReflection = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
    values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
  const allowDiagnosedZeroZero = hasDiagnosedReflection && !hasAnticipatedCorrector;
  // Preserve every pre-existing domain barrier and its salon-facing reason.
  // The preflight may allow the diagnosed-corrector path only when the base formula
  // contains no anticipated corrector; automatic lift plans remain independently blocked.
  const existingZeroZeroResult = applyEmployeeZeroZero(base, values, totalWeight, allowDiagnosedZeroZero);
  if (!base.formula) {
    const selectedReflection = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
      values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
    if (selectedReflection && base.status === "NOT IN CATALOG" && values.greyPercentage === 0 &&
        values.unwantedReflectionSeverity && !hasSelectedCorrectorReinforcement(values)) {
      const reflection = values.unwantedReflection;
      if (reflection === "RED" || reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN") {
        const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
        if (family === "REINFORCES") return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
        if (family === "UNVERIFIED") return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
      }
    }
    if (selectedReflection && hasSelectedCorrectorReinforcement(values) && base.status === "NEEDS_CORRECTOR_ASSESSMENT") {
      return unwantedReflectionAssessment("اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة.");
    }
    return existingZeroZeroResult;
  }
  if (!existingZeroZeroResult.formula) return existingZeroZeroResult;
  const dyeService = values.serviceType === "DYE";
  if (dyeService && values.targetLevel !== "12") {
    const processed = values.hairHistory === "PREVIOUSLY_COLORED" || values.hairHistory === "PREVIOUSLY_LIGHTENED";
    if (processed && values.unwantedReflection === undefined) return unwantedReflectionAssessment("حددي الانعكاس المزعج الموجود قبل الخلطة.");
    if (values.unwantedReflection === "UNKNOWN") return unwantedReflectionAssessment("الانعكاس الموجود مش واضح؛ وقفي وراجعي المسؤولة قبل الخلطة.");
    const selectedReflection = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
      values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
    if (selectedReflection && !values.unwantedReflectionSeverity) return unwantedReflectionAssessment("حددي قديش الانعكاس واضح قبل الخلطة.");
    if (selectedReflection && values.greyPercentage !== null && values.greyPercentage > 0) return unwantedReflectionAssessment("تصحيح الانعكاس مع الشيب بده تقييم قبل الخلطة.");
    if (selectedReflection && hasSelectedCorrectorReinforcement(values)) return unwantedReflectionAssessment("اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة.");
  }
  const diagnosed = applyDiagnosedNeutralization(base, values, totalWeight);
  if (!diagnosed.formula) return diagnosed;
  return applyEmployeeZeroZero(diagnosed, values, totalWeight, allowDiagnosedZeroZero);
}


export function deriveEmployeeInput(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const normalizedValues = normalizeEmployeeServiceValues(values);
  const result = deriveEmployeeInputCore(normalizedValues, totalWeight);
  return createEmployeeInputTrace(normalizedValues, totalWeight, result);
}

export type EmployeeInputTraceValues = EmployeeInputValues | (Omit<EmployeeInputZoneValues, "weight"> & Pick<EmployeeInputValues, "targetLevel" | "targetReflection">);

export interface EmployeeInputZoneValues {
  serviceType?: EmployeeServiceType | undefined;
  longHairDilution?: boolean;
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  greyPercentage: number | null;
  porosity: HairPorosity;
  weight: number | null;
  stubbornGrey?: boolean;
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING" | undefined;
  unwantedReflection?: UnwantedReflection | undefined;
  unwantedReflectionSeverity?: UnwantedReflectionSeverity | undefined;
  hairCondition?: EmployeeHairCondition;
  correctorReinforcement?: EmployeeCorrectorReinforcement | undefined;
  zeroZeroUse?: EmployeeZeroZeroUse | undefined;
  zeroZeroRemovalStrength?: EmployeeZeroZeroRemovalStrength;
  strandTestAccepted?: boolean;
  colourRemovalAssessmentPending?: boolean;
}

function blockedZoneResult(explanation: string): EmployeeInputResult {
  return {
    status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
    oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
    processingTimeMax: null, processingCheckpointMinutes: null, stubbornGrey: false, greyDistributionLevel: 0, explanation: [explanation], approvedForFormulaExecution: false,
  };
}

function deriveEmployeeZoneCore(
  zoneName: "الجذور" | "الأطوال",
  values: EmployeeInputZoneValues,
  targetLevel: string,
  targetReflection: string,
): EmployeeInputResult {
  if (!values.serviceType) {
    return applyEmployeeDyeDeveloperSelection({
      status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: [`SERVICE_TYPE_REQUIRED: اختاري نوع خدمة ${zoneName} قبل الاشتقاق.`],
      approvedForFormulaExecution: false,
    }, values, catalogShadeLevel(values.currentShadeCode), Number(targetLevel), values.weight, true);
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const numericTargetLevel = Number(targetLevel);
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult(values.serviceType === "TONER"
    ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل التونر."
    : values.serviceType === "CHROMA"
      ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل الكروما."
      : "وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  if (values.serviceType === "CHROMA") {
    if (!chromaShadeCodes.includes(targetReflection) || !catalogHasChromaShade(targetReflection)) {
      return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
        oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
        processingCheckpointMinutes: null, explanation: [`كود الكروما غير موجود ضمن أكواد عائلة Chroma المؤهلة: ${targetReflection}.`],
        approvedForFormulaExecution: false };
    }
  }
  if (values.serviceType === "TONER") {
    const tonerCode = `${targetLevel}${targetReflection}`;
    if (!tonerShadeCodes.some((code) => code === tonerCode) || catalogShadeLevel(tonerCode) !== 10 || !catalogHasTonerShade(tonerCode)) {
      return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
        oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
        processingCheckpointMinutes: null, explanation: [`كود التونر غير موجود ضمن أكواد عائلة Toners المؤهلة: ${tonerCode}.`],
        approvedForFormulaExecution: false };
    }
  }
  if (values.serviceType !== "TONER" && numericTargetLevel !== 12 && hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(numericTargetLevel) && numericTargetLevel > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (values.weight === null || !Number.isFinite(values.weight) || values.weight <= 0) {
    return blockedZoneResult(`وزن صبغة ${zoneName} يجب أن يكون أكبر من صفر.`);
  }
  const greyIsNotApplicable = values.serviceType === "TONER" || values.serviceType === "CHROMA";
  if ((!values.hairHistory && targetLevel !== "12") || !values.currentShadeCode ||
      (!greyIsNotApplicable && (values.greyPercentage === null || !Number.isFinite(values.greyPercentage))) || values.porosity === "UNKNOWN" ||
      !targetLevel || !targetReflection) {
    return blockedZoneResult(`أكملي تشخيص ${zoneName} والهدف المشترك قبل الاشتقاق.`);
  }
  const result = deriveEmployeeInput({
    serviceType: values.serviceType,
    hairHistory: values.hairHistory, currentShadeCode: values.currentShadeCode,
    targetLevel, targetReflection, greyPercentage: values.greyPercentage, porosity: values.porosity, stubbornGrey: values.stubbornGrey === true,
    greyCoverageStrategy: values.greyCoverageStrategy,
    unwantedReflection: values.unwantedReflection,
    unwantedReflectionSeverity: values.unwantedReflectionSeverity,
    longHairDilution: values.longHairDilution === true, hairCondition,
    ...(values.correctorReinforcement ? { correctorReinforcement: values.correctorReinforcement } : {}),
    zeroZeroUse: values.zeroZeroUse ?? "NONE",
    ...(values.zeroZeroRemovalStrength ? { zeroZeroRemovalStrength: values.zeroZeroRemovalStrength } : {}),
    ...(values.strandTestAccepted !== undefined ? { strandTestAccepted: values.strandTestAccepted } : {}),
    ...(values.colourRemovalAssessmentPending !== undefined ? { colourRemovalAssessmentPending: values.colourRemovalAssessmentPending } : {}),
  }, values.weight);
  if (!result.formula) return result;
  const componentTotal = result.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0);
  if (result.formula.some((component) => component.grams === null) ||
      Math.abs(componentTotal - values.weight) > 0.000001) {
    return blockedZoneResult(`مجموع مكونات خلطة ${zoneName} لا يساوي وزن الصبغة المدخل؛ أوقفي الاشتقاق.`);
  }
  if ((result.mixingRatio !== "1:1" && result.mixingRatio !== "1:2") || result.oxidantGrams === null ||
      result.oxidantVolume === null || result.processingTimeMin === null ||
      result.processingTimeMax === null || result.processingCheckpointMinutes === null) {
    return blockedZoneResult(`لا تتوفر بيانات تنفيذ مكتملة لخلطة ${zoneName}؛ أوقفي العمل.`);
  }
  return addHairConditionWarning(result, hairCondition);
}

function deriveEmployeeZone(
  zoneName: "الجذور" | "الأطوال",
  values: EmployeeInputZoneValues,
  targetLevel: string,
  targetReflection: string,
): EmployeeInputResult {
  const normalizedValues = normalizeEmployeeServiceValues({ ...values, targetLevel, targetReflection });
  const result = deriveEmployeeZoneCore(zoneName, { ...values, ...normalizedValues }, targetLevel, targetReflection);
  const trace = result.trace ?? buildEmployeeInputTrace({
    serviceType: values.serviceType,
    hairHistory: values.hairHistory,
    currentShadeCode: values.currentShadeCode,
    targetLevel,
    targetReflection,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
    stubbornGrey: values.stubbornGrey === true,
    greyCoverageStrategy: values.greyCoverageStrategy,
    unwantedReflection: values.unwantedReflection,
    unwantedReflectionSeverity: values.unwantedReflectionSeverity,
    hairCondition: values.hairCondition ?? "HEALTHY",
    correctorReinforcement: values.correctorReinforcement,
    zeroZeroUse: values.zeroZeroUse ?? "NONE",
    longHairDilution: values.longHairDilution === true,
    ...(values.zeroZeroRemovalStrength ? { zeroZeroRemovalStrength: values.zeroZeroRemovalStrength } : {}),
    strandTestAccepted: values.strandTestAccepted === true,
    colourRemovalAssessmentPending: values.colourRemovalAssessmentPending === true,
  }, values.weight, result, zoneName);
  return { ...result, trace: { ...trace, zone: zoneName,
    ...(trace.mix ? { mix: { ...trace.mix, vesselKey: `${zoneName}:${trace.serviceType}` } } : {}),
  } };
}

function isExecutableEmployeeInputResult(
  result: EmployeeInputResult,
): result is EmployeeInputExecutableResult {
  return result.formula !== null &&
    result.formula.length > 0 &&
    result.formula.every((component) => typeof component.grams === "number") &&
    (result.mixingRatio === "1:1" || result.mixingRatio === "1:2") &&
    result.oxidantGrams !== null &&
    result.oxidantVolume !== null &&
    result.processingTimeMin !== null &&
    result.processingTimeMax !== null &&
    typeof result.processingCheckpointMinutes === "number";
}

/** Reuses the existing single-region derivation independently for roots and lengths. */
export function deriveEmployeeInputZones(
  target: {
    targetLevel: string;
    targetReflection: string;
    serviceType?: EmployeeServiceType;
    lengthsServiceType?: EmployeeServiceType;
    lengthsTargetLevel?: string;
    lengthsTargetReflection?: string;
    correctorReinforcement?: EmployeeCorrectorReinforcement;
  },
  roots: EmployeeInputZoneValues,
  lengths: EmployeeInputZoneValues,
): EmployeeInputZonesResult {
  const rootServiceType = target.serviceType ?? roots.serviceType;
  const rootsResult = deriveEmployeeZone("الجذور", {
    ...roots, serviceType: rootServiceType,
    ...(rootServiceType === "DYE" && target.correctorReinforcement ? { correctorReinforcement: target.correctorReinforcement } : {}),
  }, target.targetLevel, target.targetReflection);
  const lengthsServiceType = rootServiceType === "DYE"
    ? target.lengthsServiceType ?? lengths.serviceType ?? rootServiceType
    : rootServiceType ?? target.lengthsServiceType ?? lengths.serviceType;
  const lengthsResult = deriveEmployeeZone("الأطوال", {
    ...lengths, serviceType: lengthsServiceType,
    ...(rootServiceType === "DYE" && lengthsServiceType === "DYE" && target.correctorReinforcement
      ? { correctorReinforcement: target.correctorReinforcement } : {}),
  }, target.lengthsTargetLevel ?? target.targetLevel, target.lengthsTargetReflection ?? target.targetReflection);

  if (rootServiceType === "DYE" && lengthsServiceType !== "DYE" && rootsResult.status === "READY_WITH_REPIGMENTATION_PLAN") {
    const explanation = "مع إعادة تصبغ الجذور ما بنركّب تونر أو Chroma للأطوال بنفس الشغل؛ يلزم تقييم.";
    return {
      roots: null, lengths: null,
      blockedZones: [{ zone: "الجذور", status: "NEEDS REPIGMENTATION ASSESSMENT", explanation: [explanation], trace: traceForZone(rootsResult, { ...roots, serviceType: rootServiceType, targetLevel: target.targetLevel, targetReflection: target.targetReflection }, "الجذور", roots.weight) }],
      zoneTraces: [{ zone: "الجذور", trace: traceForZone(rootsResult, { ...roots, serviceType: rootServiceType, targetLevel: target.targetLevel, targetReflection: target.targetReflection }, "الجذور", roots.weight) }, { zone: "الأطوال", trace: traceForZone(lengthsResult, { ...lengths, serviceType: lengthsServiceType, targetLevel: target.lengthsTargetLevel ?? target.targetLevel, targetReflection: target.lengthsTargetReflection ?? target.targetReflection }, "الأطوال", lengths.weight) }],
      executionReady: false, totalDyeGrams: null, totalOxidantGrams: null,
      productTotals: null, oxidantTotals: null, startOrder: null, staggerMinutes: null, applicationInstruction: null,
    };
  }
  const rootsReady = isExecutableEmployeeInputResult(rootsResult);
  const lengthsReady = isExecutableEmployeeInputResult(lengthsResult);
  if (!rootsReady || !lengthsReady) {
    const blockedZoneInputs: Array<{ zone: "الجذور" | "الأطوال"; result: EmployeeInputResult; ready: boolean }> = [
      { zone: "الجذور", result: rootsResult, ready: rootsReady },
      { zone: "الأطوال", result: lengthsResult, ready: lengthsReady },
    ];
    const blockedZones = blockedZoneInputs.filter(({ ready }) => !ready)
      .map(({ zone, result }) => ({
        zone, status: result.status, explanation: result.explanation, trace: traceForZone(result, { ...(zone === "الجذور" ? roots : lengths), serviceType: zone === "الجذور" ? rootServiceType : lengthsServiceType, targetLevel: zone === "الجذور" ? target.targetLevel : target.lengthsTargetLevel ?? target.targetLevel, targetReflection: zone === "الجذور" ? target.targetReflection : target.lengthsTargetReflection ?? target.targetReflection }, zone, zone === "الجذور" ? roots.weight : lengths.weight),
      }));
    return {
      roots: null, lengths: null, blockedZones,
      zoneTraces: [{ zone: "الجذور", trace: traceForZone(rootsResult, { ...roots, serviceType: rootServiceType, targetLevel: target.targetLevel, targetReflection: target.targetReflection }, "الجذور", roots.weight) }, { zone: "الأطوال", trace: traceForZone(lengthsResult, { ...lengths, serviceType: lengthsServiceType, targetLevel: target.lengthsTargetLevel ?? target.targetLevel, targetReflection: target.lengthsTargetReflection ?? target.targetReflection }, "الأطوال", lengths.weight) }], executionReady: false,
      totalDyeGrams: null, totalOxidantGrams: null, productTotals: null, oxidantTotals: null, startOrder: null,
      staggerMinutes: null, applicationInstruction: null,
    };
  }
  const rootsCheckpoint = rootsResult.processingCheckpointMinutes;
  const lengthsCheckpoint = lengthsResult.processingCheckpointMinutes;
  const rootsDuration = rootsResult.totalProcessingMinutes ?? rootsCheckpoint;
  const lengthsDuration = lengthsResult.totalProcessingMinutes ?? lengthsCheckpoint;
  const mixedService = rootServiceType === "DYE" && (lengthsServiceType === "TONER" || lengthsServiceType === "CHROMA");
  const staggerMinutes = mixedService ? Math.max(0, rootsDuration - lengthsDuration) : Math.abs(rootsDuration - lengthsDuration);
  const startOrder: "ROOTS_FIRST" | "LENGTHS_FIRST" | "TOGETHER" = mixedService ? "ROOTS_FIRST" : rootsDuration === lengthsDuration ? "TOGETHER"
    : rootsDuration > lengthsDuration ? "ROOTS_FIRST" : "LENGTHS_FIRST";
  const applicationInstruction = mixedService
    ? staggerMinutes > 0 ? `بلشي بالجذور، وبعد ${staggerMinutes} دقيقة حطي الأطوال` : "حطي الجذور والأطوال ورا بعض"
    : startOrder === "TOGETHER" ? "بلشي بالجذور والأطوال مع بعض بنفس الوقت."
      : startOrder === "ROOTS_FIRST"
        ? `بلشي بالجذور، وبعد ${staggerMinutes} دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.`
        : `بلشي بالأطوال، وبعد ${staggerMinutes} دقيقة حطي الجذور، حتى توصلوا لنقطة الفحص مع بعض.`;
  const rootsDyeGrams = rootsResult.formula.reduce((sum, component) => sum + component.grams, 0) +
    (rootsResult.repigmentationStep?.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0) ?? 0);
  const lengthsDyeGrams = lengthsResult.formula.reduce((sum, component) => sum + component.grams, 0) +
    (lengthsResult.repigmentationStep?.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0) ?? 0);
  const productParts = [
    ...rootsResult.formula.map((part) => ({ code: part.code, grams: part.grams })),
    ...lengthsResult.formula.map((part) => ({ code: part.code, grams: part.grams })),
    ...(rootsResult.repigmentationStep?.formula.filter((part) => part.grams !== null).map((part) => ({ code: part.code, grams: part.grams ?? 0 })) ?? []),
    ...(lengthsResult.repigmentationStep?.formula.filter((part) => part.grams !== null).map((part) => ({ code: part.code, grams: part.grams ?? 0 })) ?? []),
  ];
  const productTotals = productParts.reduce<Array<{ code: string; grams: number }>>((totals, part) => {
    const current = totals.find((entry) => entry.code === part.code);
    if (current) current.grams += part.grams;
    else totals.push({ code: part.code, grams: part.grams });
    return totals;
  }, []);
  const oxygenParts = [rootsResult, lengthsResult].flatMap((zone) => [
    ...(zone.oxidantVolume !== null ? [{ volume: zone.oxidantVolume, grams: zone.oxidantGrams }] : []),
    ...(zone.repigmentationStep ? [{ volume: zone.repigmentationStep.oxidantVolume, grams: zone.repigmentationStep.oxidantGrams }] : []),
  ]);
  const oxidantTotals = oxygenParts.reduce<Array<{ volume: 10 | 20 | 30 | 40; grams: number }>>((totals, part) => {
    const current = totals.find((entry) => entry.volume === part.volume);
    if (current) current.grams += part.grams;
    else totals.push({ volume: part.volume, grams: part.grams });
    return totals;
  }, []);
  const soleOxidantTotal = oxidantTotals.length === 1 ? oxidantTotals[0] : undefined;
  const totalOxidantGrams = mixedService ? soleOxidantTotal?.grams ?? null
    : rootsResult.oxidantGrams + (rootsResult.repigmentationStep?.oxidantGrams ?? 0) +
      lengthsResult.oxidantGrams + (lengthsResult.repigmentationStep?.oxidantGrams ?? 0);
  return {
    roots: rootsResult, lengths: lengthsResult, blockedZones: [],
    zoneTraces: [{ zone: "الجذور", trace: traceForZone(rootsResult, { ...roots, serviceType: rootServiceType, targetLevel: target.targetLevel, targetReflection: target.targetReflection }, "الجذور", roots.weight) }, { zone: "الأطوال", trace: traceForZone(lengthsResult, { ...lengths, serviceType: lengthsServiceType, targetLevel: target.lengthsTargetLevel ?? target.targetLevel, targetReflection: target.lengthsTargetReflection ?? target.targetReflection }, "الأطوال", lengths.weight) }], executionReady: true,
    totalDyeGrams: rootsDyeGrams + lengthsDyeGrams,
    totalOxidantGrams,
    productTotals, oxidantTotals, startOrder, staggerMinutes, applicationInstruction,
  };
}
