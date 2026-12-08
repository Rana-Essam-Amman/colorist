import type { ClientDiagnosis } from "../diagnosis/client-diagnosis-types.js";

export type PreviousColor = "BOX_BLACK" | "RED" | "ORANGE" | "DYED_DARK_BROWN" | "UNKNOWN";
export type CorrectionCondition = "HEALTHY" | "POROUS" | "DAMAGED" | "ELASTIC" | "UNKNOWN";
export type CorrectionTarget = "BLONDE" | "GREY" | "LIGHT_BROWN";
export type StrandTestStatus = "NOT_DONE" | "PASSED" | "FAILED";

export interface ComplexCorrectionInput {
  previousColor: PreviousColor;
  previousColorApplications: number | null;
  hairCondition: CorrectionCondition;
  target: CorrectionTarget;
  strandTest: StrandTestStatus;
}

export interface ComplexCorrectionPreview {
  status: "DRAFT_ADOPTED_WORKING_RULE";
  sessions: "TWO_SESSIONS" | "STOP" | "ASSESS_AFTER_STRAND_TEST";
  powder: "ELGON_LIGHTENING_POWDER_SKU_TO_BE_CONFIRMED_FROM_STOCK";
  powderRatio: "1:2";
  powderGrams: { fullHead: 60; partial: 30 };
  developerGrams: { fullHead: 120; partial: 60 };
  developerVol: {
    onScalpMaximum: 20;
    offScalpMaximum: 30;
    fortyVolAllowedOnScalp: false;
  };
  sessionTiming: { checkEveryMinutes: 10; maximumMinutes: 45 };
  fillerRequired: boolean;
  fillerShadeOffsetLevels: 2 | null;
  fillerRatio: "1:1" | null;
  fillerMinutes: 10 | null;
  fillerFormula: string | null;
  modaFinalRatio: "1:1";
  modaFinalFormula: string;
  stages: string[];
  warnings: string[];
  adoptedWorkingRule: "ADOPTED_WORKING_RULE - pending Elgon confirmation - salon standard";
  approved_for_formula_execution: false;
  canExport: false;
  canPrint: false;
}


export function correctionDefaultsFromDiagnosis(diagnosis: ClientDiagnosis): ComplexCorrectionInput {
  const entries = diagnosis.chemicalHistory.entries.filter(entry => entry.treatment !== "none");
  const historyText = entries.map(entry => entry.details ?? "").join(" ").toLowerCase();
  const previousColor: PreviousColor = /black\\s*box|box\\s*black|black dye|أسود صندوقي|صبغة سوداء/.test(historyText)
    ? "BOX_BLACK"
    : /red|أحمر/.test(historyText) ? "RED"
      : /orange|برتقالي/.test(historyText) ? "ORANGE"
        : entries.length > 0 ? "DYED_DARK_BROWN" : "UNKNOWN";
  const countMatch = historyText.match(/(\\d+)\\s*(?:times|applications|مرات)/i);
  const wordCount = /three/.test(historyText) ? 3 : /two/.test(historyText) ? 2 : /once|one/.test(historyText) ? 1 : null;
  const previousColorApplications = entries.length === 0 ? null
    : countMatch ? Number(countMatch[1]) : wordCount ?? entries.length;
  const conditions = Object.values(diagnosis.zones).map(zone => zone.condition);
  const hairCondition: CorrectionCondition = conditions.includes("elasticityConcern") ? "ELASTIC"
    : conditions.includes("damaged") ? "DAMAGED"
      : conditions.includes("unknown") ? "UNKNOWN"
        : conditions.includes("porous") || conditions.includes("dry") ? "POROUS"
          : conditions.every(value => value === "healthy") ? "HEALTHY" : "UNKNOWN";
  const targetText = `${diagnosis.targetSwatchId ?? ""} ${diagnosis.notes}`.toLowerCase();
  const targetLevel = Number(/^\\s*(\\d{1,2})/.exec(diagnosis.targetSwatchId ?? "")?.[1] ?? NaN);
  const target: CorrectionTarget = /grey|gray|رمادي/.test(targetText) ? "GREY"
    : Number.isFinite(targetLevel) && targetLevel >= 8 ? "BLONDE" : "LIGHT_BROWN";
  const strandTest: StrandTestStatus = diagnosis.strandTest === "passed" ? "PASSED"
    : diagnosis.strandTest === "failed" ? "FAILED" : "NOT_DONE";
  return { previousColor, previousColorApplications, hairCondition, target, strandTest };
}

const adoptedWorkingRule =
  "ADOPTED_WORKING_RULE - pending Elgon confirmation - salon standard";

/**
 * Temporary salon working rules supplied by the project owner.
 * These are not represented as official Elgon instructions and cannot authorize execution.
 * Moda colour mixture remains 1:1; lightening powder mixture remains 1:2.
 */
export function previewComplexCorrection(input: ComplexCorrectionInput): ComplexCorrectionPreview {
  const stages: string[] = [];
  const warnings: string[] = [
    adoptedWorkingRule,
    "صحن التفتيح القياسي: 60غ بودرة + 120غ Oxi-Cream للراس الكامل، أو 30غ + 60غ للجزئي.",
    "حدود الأوكسجين: على الفروة حتى 20 Vol؛ خارج الفروة حتى 30 Vol؛ 40 Vol ممنوع على الفروة.",
    "تشييك كل 10 دقائق، والحد الأقصى 45 دقيقة. أوقفي الخدمة فور ظهور علامة ضرر."
  ];

  let sessions: ComplexCorrectionPreview["sessions"] = "ASSESS_AFTER_STRAND_TEST";
  let fillerRequired = false;
  let fillerShadeOffsetLevels: 2 | null = null;
  let fillerRatio: "1:1" | null = null;
  let fillerMinutes: 10 | null = null;
  let fillerFormula: string | null = null;

  if (input.strandTest === "FAILED" || input.hairCondition === "ELASTIC") {
    sessions = "STOP";
    warnings.push(input.hairCondition === "ELASTIC"
      ? "الشعر المطاطي: توقيف كامل؛ اختبار خصلة إلزامي قبل أي إعادة تقييم. لا تبدئي التفتيح."
      : "اختبار الخصلة فشل: توقيف كامل وعدم متابعة التفتيح.");
  } else if (input.hairCondition === "UNKNOWN" || input.previousColor === "UNKNOWN") {
    sessions = "ASSESS_AFTER_STRAND_TEST";
    warnings.push("التشخيص لا يحدد حالة الشعر أو تاريخ اللون القديم بما يكفي؛ لا تفترضي HEALTHY أو نوع صبغة سابق.");
  } else if (input.previousColor === "BOX_BLACK" && input.hairCondition === "DAMAGED") {
    sessions = "STOP";
    warnings.push("أسود صندوقي مع شعر تالف: توقيف الخدمة؛ لا تخططي لجلسة تفتيح.");
  } else if (input.previousColor === "BOX_BLACK" && input.hairCondition === "POROUS") {
    sessions = "ASSESS_AFTER_STRAND_TEST";
    warnings.push("أسود صندوقي مع مسامية عالية/حالة مسامية: اختبار خصلة وتقييم النتيجة قبل تحديد عدد جلسات السحب.");
  } else if (input.previousColor === "BOX_BLACK" && input.hairCondition === "HEALTHY") {
    sessions = "TWO_SESSIONS";
    warnings.push("أسود صندوقي مع شعر سليم: خطّة جلستين، مع إعادة تقييم واختبار خصلة قبل الجلسة الثانية.");
  } else if (input.strandTest === "NOT_DONE") {
    warnings.push("اختبار الخصلة غير مسجل؛ لا تبدئي الخدمة قبل الاختبار وتوثيق نتيجته.");
  }

  if (input.previousColor === "RED" && input.target === "GREY") {
    fillerRequired = true;
    fillerShadeOffsetLevels = 2;
    fillerRatio = "1:1";
    fillerMinutes = 10;
    fillerFormula = "Moda بدرجة أغمق بدرجتين من الهدف + Oxi-Cream بوزن مساوٍ (1:1)؛ 10 دقائق.";
    stages.push("تنظيف اللون الأحمر القديم: مرحلة مطلوبة؛ التنفيذ يحدد بعد اختبار الخصلة.");
    stages.push("فيلر Moda بدرجتين أغمق من الهدف، بنسبة 1:1، لمدة 10 دقائق.");
    stages.push("خلطة Moda النهائية بنسبة 1:1 بعد تقييم نتيجة الفيلر.");
    warnings.push("الأحمر القديم إلى الرمادي: ممنوع الانتقال مباشرة إلى الرمادي دون التنظيف والفيلر.");
  }

  if (input.strandTest === "NOT_DONE" && input.hairCondition !== "ELASTIC") {
    warnings.push("اختبار الخصلة مطلوب قبل التنفيذ؛ هذه معاينة قاعدة عمل مؤقتة فقط.");
  }

  return {
    status: "DRAFT_ADOPTED_WORKING_RULE",
    sessions,
    powder: "ELGON_LIGHTENING_POWDER_SKU_TO_BE_CONFIRMED_FROM_STOCK",
    powderRatio: "1:2",
    powderGrams: { fullHead: 60, partial: 30 },
    developerGrams: { fullHead: 120, partial: 60 },
    developerVol: { onScalpMaximum: 20, offScalpMaximum: 30, fortyVolAllowedOnScalp: false },
    sessionTiming: { checkEveryMinutes: 10, maximumMinutes: 45 },
    fillerRequired,
    fillerShadeOffsetLevels,
    fillerRatio,
    fillerMinutes,
    fillerFormula,
    modaFinalRatio: "1:1",
    modaFinalFormula: "Moda X غ + Oxi-Cream X غ (وزنان متساويان؛ الكمية النهائية حسب كمية اللون المطلوبة).",
    stages,
    warnings,
    adoptedWorkingRule,
    approved_for_formula_execution: false,
    canExport: false,
    canPrint: false
  };
}
