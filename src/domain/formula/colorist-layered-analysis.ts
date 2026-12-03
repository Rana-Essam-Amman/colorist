import modaStylingChart from "../../../data/elgon/italy/moda-styling.technical-chart.json";
import {
  normalizeBrand,
  oppositeFamily,
  parseShadeCode,
  type ColorBrand,
  type ColorFamily,
  type ParsedShade,
} from "./colorist-color-model";
import {
  analyzeCorrectorMix,
  crazyColorCode,
  selectOppositeCorrector,
  type CorrectorColor,
} from "./colorist-correction-theory";

export type UnwantedReflection = "ORANGE" | "RED" | "YELLOW" | "GREEN" | "VIOLET" | "NONE";
export interface ColoristLayeredInput {
  brand?: string;
  productLine?: string;
  currentLevel?: string;
  currentShade?: string;
  targetShade?: string;
  unwantedReflection?: UnwantedReflection;
  correctorColors?: CorrectorColor[];
  neutralBrownGoal?: boolean;
  crazyColorCorrector?: boolean;
  elgonCorrectorPrintedShade?: string;
}

export interface LayerTraceStep {
  step: number;
  layer: number;
  rule: string;
  detail: string;
}

export interface ColoristLayeredResult {
  status: "ANALYZED" | "UNKNOWN";
  brand: ColorBrand | null;
  parsedTarget: ParsedShade | null;
  levelDecision: "PRE_LIGHTEN_REQUIRED" | "NO_LIFT_STEP_INDICATED" | "UNKNOWN";
  reflectionConflict: boolean | null;
  mix: ReturnType<typeof analyzeCorrectorMix> | null;
  diagnosis: { status: "SELECTED" | "NO_CORRECTOR" | "UNKNOWN"; color: CorrectorColor | null; crazyCode: string | null };
  dose: { status: "REFERENCE_ONLY" | "UNKNOWN"; percent: number | null; basis: "total_mixture" | null; reason: string };
  validation: { status: "PASS" | "UNKNOWN"; reasons: string[] };
  trace: LayerTraceStep[];
}

const oppositePairs: ReadonlyArray<readonly [ColorFamily, ColorFamily]> = [
  ["BLUE", "ORANGE"], ["GREEN", "RED"], ["VIOLET", "YELLOW"],
];

function findReflectionConflict(
  current: ParsedShade | null,
  target: ParsedShade | null,
): boolean | null {
  const currentFamily = current?.reflection1?.family;
  const targetFamily = target?.reflection1?.family;
  if (currentFamily === undefined || currentFamily === null ||
      targetFamily === undefined || targetFamily === null) return null;
  return oppositePairs.some(([first, second]) =>
    (currentFamily === first && targetFamily === second) ||
    (currentFamily === second && targetFamily === first));
}

function unknownResult(brand: ColorBrand | null, reason: string): ColoristLayeredResult {
  const trace: LayerTraceStep[] = [
    { step: 1, layer: 0, rule: "AWR-036", detail: reason },
    { step: 2, layer: 1, rule: "AWR-030", detail: "Parsing = UNKNOWN؛ أُوقف التحليل عند Brand Gate." },
    { step: 3, layer: 2, rule: "AWR-031", detail: "Level Logic = UNKNOWN؛ لا توجد عملية حساب." },
    { step: 4, layer: 3, rule: "AWR-032", detail: "Reflection Mapping = UNKNOWN؛ لا توجد عملية حساب." },
    { step: 5, layer: 4, rule: "AWR-020", detail: "Corrector Mixing = UNKNOWN؛ لا توجد عملية حساب." },
    { step: 6, layer: 5, rule: "AWR-024", detail: "Diagnosis Gate = UNKNOWN؛ لا يوجد اختيار مصحح." },
    { step: 7, layer: 6, rule: "AWR-026", detail: "Corrector Dose = UNKNOWN؛ لا توجد كمية." },
    { step: 8, layer: 7, rule: "AWR-017", detail: "Oxidant validation = UNKNOWN؛ لم يتم حساب أوكسي." },
    { step: 9, layer: 8, rule: "AWR-036", detail: "Final validation = UNKNOWN بسبب فشل Brand Gate." },
  ];
  return {
    status: "UNKNOWN", brand, parsedTarget: null, levelDecision: "UNKNOWN",
    reflectionConflict: null, mix: null,
    diagnosis: { status: "UNKNOWN", color: null, crazyCode: null },
    dose: { status: "UNKNOWN", percent: null, basis: null, reason },
    validation: { status: "UNKNOWN", reasons: [reason] }, trace,
  };
}

function resolveDose(input: ColoristLayeredInput, brand: ColorBrand) {
  if (brand !== "ELGON" || input.productLine !== "Moda&Styling") {
    return { status: "UNKNOWN" as const, percent: null, basis: null, reason: "النسبة غير متاحة لهذا البراند أو خط المنتج؛ لا يتم التعميم." };
  }
  const shade = input.elgonCorrectorPrintedShade;
  if (shade === undefined || !/^[1-6]$/.test(shade)) {
    return { status: "UNKNOWN" as const, percent: null, basis: null, reason: "لون المصحح لا يحدد رقمه المطبوع 1–6؛ الربط بين أسماء المصححات والأرقام غير محسوم في التشارت." };
  }
  const entry = modaStylingChart.correctors.neutralisationPercentByPrintedShade.find(
    (item) => item.printedShade === shade,
  );
  if (entry === undefined) {
    return { status: "UNKNOWN" as const, percent: null, basis: null, reason: "لا توجد نسبة موثقة لهذا الرقم المطبوع." };
  }
  return {
    status: "REFERENCE_ONLY" as const,
    percent: entry.percent,
    basis: "total_mixture" as const,
    reason: "نسبة مرجعية من تشارت Moda&Styling الرسمي؛ بيانات التشارت قيد المراجعة وexecutionEnabled=false، وليست وصفة تنفيذ.",
  };
}

export function evaluateColoristLayers(input: ColoristLayeredInput): ColoristLayeredResult {
  const brand = normalizeBrand(input.brand);
  if (brand === null) return unknownResult(null, "Brand فارغ أو غير معروف؛ Brand Gate يمنع كل الحسابات.");

  const target = input.targetShade === undefined ? null : parseShadeCode(input.targetShade, brand);
  const currentShade = input.currentShade === undefined ? null : parseShadeCode(input.currentShade, brand);
  const currentLevel = input.currentLevel === undefined ? Number.NaN : Number(input.currentLevel);
  const levelDecision = target === null || target.levelLabel === null || !Number.isFinite(currentLevel)
    ? "UNKNOWN"
    : target.level > currentLevel ? "PRE_LIGHTEN_REQUIRED" : "NO_LIFT_STEP_INDICATED";
  const reflectionConflict = findReflectionConflict(currentShade, target);

  const mix = input.correctorColors === undefined
    ? { status: "UNKNOWN" as const, result: "MIXED" as const, neutralizationConflict: false, explanation: "لم تُدخل ألوان المصححات." }
    : analyzeCorrectorMix(input.correctorColors, input.neutralBrownGoal === true);

  const unwanted = input.unwantedReflection;
  const opposite = unwanted === undefined || unwanted === "NONE"
    ? null
    : selectOppositeCorrector(unwanted);
  const diagnosis = unwanted === undefined
    ? { status: "UNKNOWN" as const, color: null, crazyCode: null }
    : unwanted === "NONE"
      ? { status: "NO_CORRECTOR" as const, color: null, crazyCode: null }
      : opposite === null
        ? { status: "UNKNOWN" as const, color: null, crazyCode: null }
        : { status: "SELECTED" as const, color: opposite, crazyCode: input.crazyColorCorrector && brand !== "ELGON" ? crazyColorCode(opposite) : null };

  const dose = resolveDose(input, brand);
  const reasons: string[] = [];
  if (target === null) reasons.push("صيغة الدرجة المطلوبة غير قابلة للتحليل.");
  if (target?.reflection1?.label === "UNKNOWN" || target?.reflection2?.label === "UNKNOWN") {
    reasons.push("رمز الانعكاس غير موجود في جدول البراند المحدد.");
  }
  if (levelDecision === "UNKNOWN") reasons.push("المستوى الحالي أو المطلوب غير محسوم.");
  if (reflectionConflict === null && currentShade !== null && target !== null) reasons.push("عائلة الانعكاس غير محددة بما يكفي لفحص التعارض.");
  if (unwanted === undefined) reasons.push("Unwanted_Reflection مطلوب قبل اختيار أي مصحح.");
  if (levelDecision === "PRE_LIGHTEN_REQUIRED") reasons.push("المستوى المطلوب أفتح؛ يلزم مسار تفتيح منفصل قبل الصبغة ولا تُحسب خلطة مباشرة.");
  if (reflectionConflict === true) reasons.push("يوجد تعارض انعكاس؛ يلزم تنبيه ومراجعة قبل أي وصفة.");
  if (mix.neutralizationConflict) reasons.push("Neutralization Conflict.");
  if (diagnosis.status === "UNKNOWN" && unwanted !== undefined) reasons.push("لم يتم حسم اختيار المصحح.");
  if (diagnosis.status === "SELECTED" && dose.status === "UNKNOWN") reasons.push(dose.reason);

  const trace: LayerTraceStep[] = [
    { step: 1, layer: 0, rule: "AWR-036", detail: `Brand Gate = ${brand}; تم اختيار جدول ${brand} فقط.` },
    { step: 2, layer: 1, rule: "AWR-030", detail: target === null ? "Parsing = UNKNOWN؛ لم يتم إدخال Level صالح." : `Level=${target.level}; Reflection1=${target.reflection1?.code ?? "none"}; Reflection2=${target.reflection2?.code ?? "none"}.` },
    { step: 3, layer: 1, rule: "AWR-033", detail: target?.reflection1 === null || target === null ? "ترتيب الانعكاس = لا يوجد انعكاس أول." : `الانعكاس الأول ${target.reflection1.label} مسيطر، والثاني داعم فقط.` },
    { step: 4, layer: 2, rule: "AWR-031", detail: levelDecision === "PRE_LIGHTEN_REQUIRED" ? "المطلوب أفتح من الحالي؛ PRE-LIGHTEN مطلوب قبل الصبغة." : levelDecision === "NO_LIFT_STEP_INDICATED" ? "لم يُطلب رفع المستوى مقارنة بالمستوى الحالي." : "Level Logic = UNKNOWN؛ لا يتم افتراض مستوى." },
    { step: 5, layer: 3, rule: "AWR-032", detail: target === null ? "Reflection Mapping = UNKNOWN." : `Brand-scoped reflection map: ${target.reflection1?.label ?? "natural/none"}.` },
    { step: 6, layer: 3, rule: "AWR-035", detail: reflectionConflict === true ? "Conflict: الانعكاس المطلوب يقابل الانعكاس الحالي." : reflectionConflict === false ? "لا يوجد تعارض متقابل مكتشف." : "فحص التعارض = UNKNOWN؛ بيانات الانعكاس غير كافية." },
    { step: 7, layer: 4, rule: "AWR-020", detail: mix.explanation },
    { step: 8, layer: 4, rule: "AWR-021", detail: mix.result === "NEUTRAL_BROWN" ? "الألوان الأساسية الثلاثة = بني محايد." : `نتيجة المزج = ${mix.result}.` },
    { step: 9, layer: 4, rule: "AWR-022", detail: mix.neutralizationConflict ? "Neutralization Conflict." : "لا يوجد تعارض إلغاء في ألوان المصححات المدخلة." },
    { step: 10, layer: 5, rule: "AWR-024", detail: diagnosis.status === "SELECTED" ? `المصحح المقابل = ${diagnosis.color}.` : diagnosis.status === "NO_CORRECTOR" ? "None: لا يلزم مصحح." : "Diagnosis Gate = UNKNOWN؛ Unwanted_Reflection مطلوب." },
    { step: 11, layer: 5, rule: "AWR-023", detail: diagnosis.crazyCode === null ? "لا يوجد كود CRAZY مؤكد لهذا الاختيار." : `CRAZY Color Corrector code = ${diagnosis.crazyCode}.` },
    { step: 12, layer: 6, rule: "AWR-026", detail: dose.status === "REFERENCE_ONLY" ? `Corrector dose reference = ${dose.percent}% من ${dose.basis}؛ لا تُحوّل إلى غرامات.` : `Corrector dose = UNKNOWN؛ ${dose.reason}` },
    { step: 13, layer: 6, rule: "AWR-016", detail: "المصحح إضافة إلى Base_Color؛ لا تُحسب كمية أو تُخصم دون قاعدة موثقة لهذا المنتج." },
    { step: 14, layer: 7, rule: "AWR-017", detail: "Oxidant grams remain owned by the existing AWR-017 engine; this analysis layer does not calculate them." },
    { step: 15, layer: 7, rule: "AWR-018", detail: "AWR-018 remains unchanged; this analysis layer does not select or alter oxidant strength." },
    { step: 16, layer: 8, rule: "AWR-036", detail: reasons.length === 0 ? "التحقق البنيوي مكتمل؛ لا يعني اعتماد وصفة أو السماح بالتنفيذ." : `النتيجة غير مكتملة: ${reasons.join(" ")}` },
  ];

  return {
    status: reasons.length === 0 ? "ANALYZED" : "UNKNOWN",
    brand,
    parsedTarget: target,
    levelDecision,
    reflectionConflict,
    mix,
    diagnosis,
    dose,
    validation: { status: reasons.length === 0 ? "PASS" : "UNKNOWN", reasons },
    trace,
  };
}
