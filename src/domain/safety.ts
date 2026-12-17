export type HennaType = "NONE" | "NATURAL" | "BLACK" | "UNKNOWN";
export type SafetyHairCondition = "HEALTHY" | "POROUS" | "DAMAGED" | "ELASTIC" | "UNKNOWN";
export type FashionColor = "PINK" | "BLUE" | "VIOLET" | "GREEN";
export type FashionLiftLevel = 7 | 8 | 9 | 10;

export interface SafetyInput {
  hasHenna: boolean;
  hennaType: HennaType;
  hennaLastAppliedAt: string | null;
  hennaApplications: number | null;
  hasMetallicOrCheapBoxDye: boolean;
  fashionColor: FashionColor | null;
  wantsFashionColor: boolean;
  liftedLevel: FashionLiftLevel | null;
  underlyingIsOrange: boolean;
  tonerCompleted: boolean;
  hairCondition: SafetyHairCondition;
  strandTest: "NOT_DONE" | "PASSED" | "FAILED";
  serviceIncludesLightening: boolean;
}

export interface SafetyPreview {
  status: "CLEAR_FOR_REVIEW" | "HOLD_TEMPORARY" | "STOP";
  stopReason: "BLACK_HENNA" | "NATURAL_HENNA_LIGHTENING" | "METALLIC_DYE_LIGHTENING" | "DAMAGED_HAIR" | "ELASTIC_HAIR" | "UNKNOWN_HAIR_CONDITION" | null;
  strandTestRequired: boolean;
  mixtureAllowedInPreview: boolean;
  redWarning: string | null;
  fashionStatus: "NOT_REQUESTED" | "BLOCKED_LEVEL" | "BLOCKED_ORANGE" | "TONER_REQUIRED" | "READY_FOR_PROFESSIONAL_REVIEW";
  fashionMethod: "MODA_ONLY" | null;
  fashionMaintenanceWarning: string | null;
  warnings: string[];
  adoptedWorkingRule: "ADOPTED_INTERNAL_RULE";
  sourceBasis: "CROSS_BRAND_CONSENSUS";
  approved_for_formula_execution: false;
  canExport: false;
  canPrint: false;
}

export const ADOPTED_SAFETY_RULE: SafetyPreview["adoptedWorkingRule"] =
  "ADOPTED_INTERNAL_RULE";

export function safetyDefaultsFromDiagnosis(diagnosis: {
  chemicalHistory: { entries: Array<{ treatment: string; occurredAt: string | null; details: string | null }> };
  zones: Record<string, { condition: string }>;
}): Pick<SafetyInput, "hasHenna" | "hennaType" | "hennaLastAppliedAt" | "hennaApplications" | "hasMetallicOrCheapBoxDye" | "hairCondition"> {
  const henna = diagnosis.chemicalHistory.entries.filter(entry => entry.treatment === "henna");
  const metallic = diagnosis.chemicalHistory.entries.some(entry => entry.treatment === "metallicDye");
  const latestHennaDate = henna.map(entry => entry.occurredAt).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const hennaDetails = henna.map(entry => entry.details ?? "").join(" ").toLowerCase();
  const hennaType: HennaType = /black|\u0623\u0633\u0648\u062f|\u0633\u0648\u062f\u0627\u0621/.test(hennaDetails)
    ? "BLACK"
    : /natural|\u0637\u0628\u064a\u0639\u064a\u0629|\u0637\u0628\u064a\u0639\u064a/.test(hennaDetails)
      ? "NATURAL"
      : henna.length > 0 ? "UNKNOWN" : "NONE";
  const countMatch = hennaDetails.match(/(\d+)\s*(?:times|applications|مرات)/i);
  const hennaApplications = henna.length === 0 ? null : countMatch ? Number(countMatch[1]) : henna.length;
  const conditions = Object.values(diagnosis.zones).map(zone => zone.condition);
  const hairCondition: SafetyHairCondition = conditions.includes("elasticityConcern") ? "ELASTIC"
    : conditions.includes("damaged") ? "DAMAGED"
      : conditions.includes("unknown") ? "UNKNOWN"
        : conditions.every(condition => condition === "healthy") ? "HEALTHY" : "POROUS";
  return {
    hasHenna: henna.length > 0,
    hennaType,
    hennaLastAppliedAt: latestHennaDate,
    hennaApplications,
    hasMetallicOrCheapBoxDye: metallic,
    hairCondition
  };
}

export function previewSafety(input: SafetyInput): SafetyPreview {
  const warnings: string[] = [ADOPTED_SAFETY_RULE];
  let stopReason: SafetyPreview["stopReason"] = null;
  let status: SafetyPreview["status"] = "CLEAR_FOR_REVIEW";
  let strandTestRequired = false;

  if (input.hairCondition === "UNKNOWN") {
    stopReason = "UNKNOWN_HAIR_CONDITION";
    status = "STOP";
    strandTestRequired = true;
    warnings.push("حالة الشعر غير محسومة في التشخيص؛ توقيف المعاينة الكيميائية وطلب تقييم واختبار خصلة.");
  } else if (input.hairCondition === "ELASTIC") {
    stopReason = "ELASTIC_HAIR";
    status = "STOP";
    strandTestRequired = true;
    warnings.push("الشعر المطاطي: توقيف كامل، اختبار خصلة إجباري، ولا تُعرض خلطة.");
  } else if (input.hairCondition === "DAMAGED") {
    stopReason = "DAMAGED_HAIR";
    status = "STOP";
    strandTestRequired = true;
    warnings.push("الشعر التالف: توقيف الخدمة ومراجعة الحالة قبل أي خلطة.");
  } else if (input.hasHenna && input.hennaType === "BLACK" && input.serviceIncludesLightening) {
    stopReason = "BLACK_HENNA";
    status = "STOP";
    strandTestRequired = true;
    warnings.push("حنة سودا سابقة مع سحب: توقيف كامل؛ ممنوع السحب، مع خطر تفاعل/تلف شديد للشعر.");
  } else if (input.hasHenna && input.hennaType === "NATURAL" && input.serviceIncludesLightening) {
    stopReason = "NATURAL_HENNA_LIGHTENING";
    status = "HOLD_TEMPORARY";
    strandTestRequired = true;
    warnings.push("حنة طبيعية سابقة مع سحب: توقيف مؤقت، اختبار خصلة إجباري، وانتظار نتيجة التقييم؛ النتيجة غير مضمونة ويجب شرح ذلك للزبونة.");
    if (!input.hennaLastAppliedAt) warnings.push("تاريخ آخر حنة غير مسجل؛ لا تفترضي مدة انتظار.");
  } else if (input.hasMetallicOrCheapBoxDye && input.serviceIncludesLightening) {
    stopReason = "METALLIC_DYE_LIGHTENING";
    status = input.strandTest === "PASSED" ? "CLEAR_FOR_REVIEW" : "HOLD_TEMPORARY";
    strandTestRequired = input.strandTest !== "PASSED";
    warnings.push("صبغة معدنية/صندوقية رخيصة سابقة مع سحب: توقيف واختبار خصلة؛ لا خلطة قبل ظهور نتيجة الاختبار.");
    if (input.strandTest === "FAILED") {
      status = "STOP";
      warnings.push("اختبار الخصلة فشل: توقيف كامل وعدم متابعة السحب.");
    }
  }

  if (input.hasHenna && input.hennaType === "UNKNOWN") {
    status = "STOP";
    stopReason = "BLACK_HENNA";
    strandTestRequired = true;
    warnings.push("نوع الحنة غير معروف؛ لا سحب ولا خلطة حتى تحديد النوع وتقييم السلامة.");
  }
  if (input.hasHenna && input.hennaType === "NATURAL" && input.strandTest !== "PASSED") {
    strandTestRequired = true;
  }

  let fashionStatus: SafetyPreview["fashionStatus"] = "NOT_REQUESTED";
  if (input.wantsFashionColor) {
    if (input.underlyingIsOrange) {
      fashionStatus = "BLOCKED_ORANGE";
      warnings.push("ممنوع تطبيق لون فاشن على خلفية برتقالية.");
    } else if (input.liftedLevel !== 9 && input.liftedLevel !== 10) {
      fashionStatus = "BLOCKED_LEVEL";
      warnings.push("لون الفاشن يتطلب الوصول أولاً إلى مستوى 9 أو 10.");
    } else if (!input.tonerCompleted) {
      fashionStatus = "TONER_REQUIRED";
      warnings.push("يجب إتمام الرينساج أولاً قبل لون الفاشن؛ ألوان الفاشن تُنفذ بـ Moda فقط دون إضافة منتج جديد.");
    } else {
      fashionStatus = "READY_FOR_PROFESSIONAL_REVIEW";
      warnings.push("وصل الشعر إلى مستوى 9 أو 10 وتم تسجيل إتمام الرينساج؛ لون الفاشن بـ Moda فقط.");
      warnings.push("ألوان الفاشن قد تبهت بسرعة وتتطلب صيانة دورية.");
    }
  }

  const isStopped = status === "STOP" || status === "HOLD_TEMPORARY";
  return {
    status,
    stopReason,
    strandTestRequired,
    mixtureAllowedInPreview: !isStopped && fashionStatus !== "BLOCKED_LEVEL" && fashionStatus !== "BLOCKED_ORANGE" && fashionStatus !== "TONER_REQUIRED",
    redWarning: isStopped ? "وقفي — اختبار خصلة إجباري — ممنوع عرض الخلطة حالياً." : null,
    fashionStatus,
    fashionMethod: input.wantsFashionColor ? "MODA_ONLY" : null,
    fashionMaintenanceWarning: input.wantsFashionColor
      ? "الفاشن قد يبهت بسرعة ويحتاج صيانة دورية."
      : null,
    warnings,
    adoptedWorkingRule: ADOPTED_SAFETY_RULE,
    sourceBasis: "CROSS_BRAND_CONSENSUS",
    approved_for_formula_execution: false,
    canExport: false,
    canPrint: false
  };
}
