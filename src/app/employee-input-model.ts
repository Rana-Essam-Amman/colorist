import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import type { UnwantedReflection, UnwantedReflectionSeverity } from "../domain/formula/corrector-policy.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import { addHairConditionWarning } from "./dye-formula-adjustments.js";
import {
  catalogHasShade,
  catalogHasTonerShade,
  catalogHasChromaShade,
  chromaShadeCodes,
  catalogShadeLevel,
  level12EligibleReflectionSuffixes,
  tonerShadeCodes,
} from "./employee-input-catalog.js";
import { type EmployeeInputExecutableResult, type EmployeeInputResult, type EmployeeInputZonesResult } from "./employee-input-result.js";
import { applyEmployeeDyeDeveloperSelection } from "./employee-dye-developer-selection.js";
import { adaptEmployeeDyeFormula } from "./employee-dye-adapter.js";
import { buildEmployeeInputTrace, createEmployeeInputTrace } from "./employee-input-trace.js";
import type { EmployeeCorrectorReinforcement, EmployeeHairCondition, EmployeeHairHistory, EmployeeInputValues, EmployeeServiceType, EmployeeZeroZeroRemovalStrength, EmployeeZeroZeroUse } from "./employee-input-values.js";
export type { EmployeeCorrectorReinforcement, EmployeeHairCondition, EmployeeHairHistory, EmployeeInputValues, EmployeeServiceType, EmployeeZeroZeroRemovalStrength, EmployeeZeroZeroUse } from "./employee-input-values.js";

export type { EmployeeInputExecutableResult, EmployeeInputResult, EmployeeInputStatus, EmployeeInputZonesResult, EmployeeRepigmentationStep } from "./employee-input-result.js";

export type EmployeeInputBlockingReason = "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" | "HAIR_CONDITION_REQUIRES_ASSESSMENT" | "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED";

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
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult(values.serviceType === "TONER"
    ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل التونر."
    : "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل الكروما.");
  if (values.serviceType === "CHROMA") {
    return deriveChromaResult(values, totalWeight, currentLevel, values.targetReflection);
  }
  if (values.serviceType === "TONER") {
    const tonerCode = values.targetReflection === "NATURAL" ? "" : `${values.targetLevel}${values.targetReflection}`;
    return deriveTonerResult(values, totalWeight, currentLevel, tonerCode);
  }
  return blockedZoneResult("نوع الخدمة غير مدعوم في مسار TONER أو CHROMA.");
}

function normalizeEmployeeServiceValues(
  values: EmployeeInputValues,
): EmployeeInputValues {
  const serviceType = values.serviceType;
  if (serviceType === "TONER" || serviceType === "CHROMA") {
    return {
      ...values, greyCoverageStrategy: undefined, stubbornGrey: false,
      unwantedReflection: undefined, unwantedReflectionSeverity: undefined,
      correctorReinforcement: undefined, zeroZeroUse: "NONE",
    };
  }
  if (serviceType === "DYE" && values.targetLevel === "12") {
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
  if (values.serviceType === "DYE") return adaptEmployeeDyeFormula(values, totalWeight);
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
  return deriveEmployeeInputBase(values, totalWeight);
}

export function deriveEmployeeInput(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const normalizedValues = normalizeEmployeeServiceValues(values);
  const result = deriveEmployeeInputCore(normalizedValues, totalWeight);
  const tracedResult = result.formula === null && Number(normalizedValues.targetLevel) !== 12
    ? applyEmployeeDyeDeveloperSelection(
        result,
        normalizedValues,
        catalogShadeLevel(normalizedValues.currentShadeCode),
        Number(normalizedValues.targetLevel),
        totalWeight,
        false,
        true,
      )
    : result;
  const chemicalTrace = tracedResult.chemicalTrace ?? result.chemicalTrace;
  if (!chemicalTrace) return createEmployeeInputTrace(normalizedValues, totalWeight, result);
  return createEmployeeInputTrace(normalizedValues, totalWeight, {
    ...result,
    ...(chemicalTrace ? { chemicalTrace } : {}),
  });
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
  if (values.serviceType !== "TONER" && numericTargetLevel !== 12 && hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(numericTargetLevel) && numericTargetLevel > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (values.serviceType === "DYE") {
    return deriveEmployeeInput({
      serviceType: values.serviceType,
      hairHistory: values.hairHistory,
      currentShadeCode: values.currentShadeCode,
      targetLevel,
      targetReflection,
      greyPercentage: values.greyPercentage,
      porosity: values.porosity,
      ...(values.stubbornGrey === undefined ? {} : { stubbornGrey: values.stubbornGrey }),
      ...(values.greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy: values.greyCoverageStrategy }),
      ...(values.unwantedReflection === undefined ? {} : { unwantedReflection: values.unwantedReflection }),
      ...(values.unwantedReflectionSeverity === undefined ? {} : { unwantedReflectionSeverity: values.unwantedReflectionSeverity }),
      ...(values.hairCondition === undefined ? {} : { hairCondition: values.hairCondition }),
      ...(values.correctorReinforcement === undefined ? {} : { correctorReinforcement: values.correctorReinforcement }),
      ...(values.zeroZeroUse === undefined ? {} : { zeroZeroUse: values.zeroZeroUse }),
      ...(values.longHairDilution === undefined ? {} : { longHairDilution: values.longHairDilution }),
      ...(values.zeroZeroRemovalStrength === undefined ? {} : { zeroZeroRemovalStrength: values.zeroZeroRemovalStrength }),
      ...(values.strandTestAccepted === undefined ? {} : { strandTestAccepted: values.strandTestAccepted }),
      ...(values.colourRemovalAssessmentPending === undefined ? {} : { colourRemovalAssessmentPending: values.colourRemovalAssessmentPending }),
    }, values.weight);
  }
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
