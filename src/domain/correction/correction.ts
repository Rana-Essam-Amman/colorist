export type PreviousColor = "BOX_BLACK" | "RED" | "ORANGE" | "DYED_DARK_BROWN";
export type CorrectionCondition = "HEALTHY" | "POROUS" | "DAMAGED" | "ELASTIC";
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
  status: "DRAFT_BLOCKED";
  sessions: "ONE_SESSION" | "TWO_SESSIONS_OR_STOP" | "PROHIBITED" | "UNKNOWN";
  powder: null;
  powderRatio: null;
  developerVol: null;
  developerGrams: null;
  powderGrams: null;
  sessionMinutes: null;
  fillerRequired: boolean | null;
  fillerGrams: null;
  modaDyeGrams: null;
  modaDeveloperGrams: null;
  stages: string[];
  warnings: string[];
  approved_for_formula_execution: false;
  canExport: false;
  canPrint: false;
}

export function previewComplexCorrection(input: ComplexCorrectionInput): ComplexCorrectionPreview {
  const warnings = [
    "قيم البودرة والنسبة والأوكسجين والغرامات والأوقات والفيلر وخلطة Moda UNKNOWN / BLOCKED لغياب مرجع Elgon المعتمد لكل قيمة.",
    "لا تكملي بدون اختبار خصلة موثق."
  ];
  let sessions: ComplexCorrectionPreview["sessions"] = "UNKNOWN";
  let fillerRequired: boolean | null = null;
  const stages: string[] = [];

  if (input.hairCondition === "ELASTIC" || input.strandTest === "FAILED") {
    sessions = "PROHIBITED";
    warnings.push(input.hairCondition === "ELASTIC"
      ? "الشعر المطاطي: توقيف كامل وطلب تقييم اختبار خصلة؛ لا تعرضي خطة تفتيح."
      : "اختبار الخصلة فشل: توقيف كامل.");
  } else if (
    input.previousColor === "BOX_BLACK" &&
    input.previousColorApplications === 3 &&
    input.hairCondition === "DAMAGED" &&
    input.target === "BLONDE"
  ) {
    sessions = "TWO_SESSIONS_OR_STOP";
    warnings.push("أسود صندوقي 3 مرات مع شعر تالف: ممنوع بلاتيني بجلسة واحدة؛ جلستان كحد أقصى للتخطيط أو توقيف الخدمة، ولا يبدأ أي تنفيذ دون اختبار خصلة ومراجعة مختصة.");
  } else if (input.strandTest === "NOT_DONE") {
    warnings.push("اختبار الخصلة غير مسجل؛ الحالة محجوبة حتى تسجيل نتيجته.");
  }

  if (input.previousColor === "RED" && input.target === "GREY") {
    fillerRequired = true;
    stages.push("مرحلة تنضيف اللون القديم: مطلوبة، تفاصيلها UNKNOWN / BLOCKED.");
    stages.push("مرحلة الفيلر قبل الرمادي: مطلوبة، الكمية UNKNOWN / BLOCKED.");
    stages.push("مرحلة Moda النهائية: UNKNOWN / BLOCKED.");
    warnings.push("الأحمر القديم إلى الرمادي لا ينتقل مباشرة إلى الرمادي.");
  }

  return {
    status: "DRAFT_BLOCKED", sessions, powder: null, powderRatio: null,
    developerVol: null, developerGrams: null, powderGrams: null, sessionMinutes: null,
    fillerRequired, fillerGrams: null, modaDyeGrams: null, modaDeveloperGrams: null,
    stages, warnings, approved_for_formula_execution: false, canExport: false, canPrint: false
  };
}
