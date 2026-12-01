import { assessDiagnosis } from "./client-diagnosis-assessment.js";
import type { ClientDiagnosis, DiagnosisAssessment } from "./client-diagnosis-types.js";

export type DiagnosisEvidenceStatus =
  | "not_resolved"
  | "manufacturer_confirmation_required"
  | "conflict"
  | "verified";

export type DiagnosisDecisionStatus =
  | "DO_NOT_PROCEED"
  | "MORE_INFORMATION_REQUIRED"
  | "STRAND_TEST_REQUIRED"
  | "MANUFACTURER_CONFIRMATION_REQUIRED"
  | "PROFESSIONAL_REVIEW_REQUIRED";

export type DiagnosisDecisionAction =
  | "stop_service"
  | "complete_diagnosis"
  | "perform_strand_test"
  | "obtain_manufacturer_confirmation"
  | "submit_for_professional_review";

export interface GoldenRuleColorNeed {
  requiredLift: number | null;
  artificialColorMustBeLifted: boolean;
  correctorPercent: number | null;
  strandTest: "notRequired" | "pending" | "passed" | "failed";
}

export interface GoldenRuleElgonRule {
  evidenceStatus: "verified" | "unresolved" | "conflict";
  maxLift: number | null;
  canLiftArtificialColor: boolean | null;
  maxCorrectorPercent: number | null;
  productRef: string | null;
  instructionRef: string | null;
}

export interface GoldenRuleGateResult {
  decision: "PROCEED" | "DO_NOT_PROCEED" | "STRAND_TEST_REQUIRED" | "MORE_DIAGNOSIS_REQUIRED";
  reason: string;
  alternative: string | null;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

export interface GoldenRuleGateInput {
  colorNeed: GoldenRuleColorNeed;
  elgonRule: GoldenRuleElgonRule;
}

export const goldenRuleGate = (
  colorNeed: GoldenRuleColorNeed,
  elgonRule: GoldenRuleElgonRule
): GoldenRuleGateResult => {
  const block = (decision: GoldenRuleGateResult["decision"], reason: string, alternative: string | null = null): GoldenRuleGateResult => ({
    decision, reason, alternative, formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  });

  if (
    colorNeed.requiredLift === null ||
    colorNeed.correctorPercent === null ||
    !Number.isFinite(colorNeed.requiredLift) ||
    colorNeed.requiredLift < 0 ||
    !Number.isFinite(colorNeed.correctorPercent) ||
    colorNeed.correctorPercent < 0
  ) {
    return block("MORE_DIAGNOSIS_REQUIRED", "سجّلي مقدار التفتيح ونسبة المصحح المطلوبة قبل مقارنة الخطة بتعليمات المنتج.");
  }

  if (colorNeed.strandTest === "failed") {
    return block("DO_NOT_PROCEED", "اختبار الخصلة لم ينجح؛ أوقفي هذا المسار الكيميائي.", "أعيدي تقييم حالة الشعر واختاري خدمة بديلة مناسبة.");
  }
  if (colorNeed.strandTest === "pending") {
    return block("STRAND_TEST_REQUIRED", "لازم اختبار خصلة قبل اعتماد المسار.", "نفّذي اختبار الخصلة وقيّمي النتيجة قبل المتابعة.");
  }

  if (elgonRule.evidenceStatus === "conflict") {
    return block("DO_NOT_PROCEED", "تعليمات المنتج فيها تعارض؛ لا يمكن اعتماد خلطة تنفيذية.", "اختاري مساراً بقاعدة منتج واضحة أو أوقفي الخدمة لحين حسم التعارض.");
  }

  if (
    elgonRule.evidenceStatus !== "verified" ||
    elgonRule.maxLift === null ||
    elgonRule.canLiftArtificialColor === null ||
    elgonRule.maxCorrectorPercent === null ||
    !elgonRule.productRef?.trim() ||
    !elgonRule.instructionRef?.trim()
  ) {
    return block("MORE_DIAGNOSIS_REQUIRED", "قاعدة Elgon الخاصة بالمنتج والسوق غير مكتملة أو غير متحققة؛ لا تعرضي خلطة.");
  }

  if (
    !Number.isFinite(elgonRule.maxLift) ||
    elgonRule.maxLift < 0 ||
    !Number.isFinite(elgonRule.maxCorrectorPercent) ||
    elgonRule.maxCorrectorPercent < 0
  ) {
    return block("MORE_DIAGNOSIS_REQUIRED", "قيم قاعدة المنتج غير صالحة أو ناقصة؛ راجعي مرجع المنتج.");
  }

  if (colorNeed.requiredLift > elgonRule.maxLift) {
    return block("DO_NOT_PROCEED", "التفتيح المطلوب أعلى من الحد الذي تسمح به قاعدة المنتج.", "اختاري مسار تفتيح منفصل مناسب ثم أعيدي تقييم اللون.");
  }
  if (colorNeed.artificialColorMustBeLifted && !elgonRule.canLiftArtificialColor) {
    return block("DO_NOT_PROCEED", "الهدف أفتح من لون صناعي سابق، وقاعدة المنتج لا تسمح برفع هذا اللون بالصبغة.", "قيّمي سحب اللون أو اتركي الأطوال على لونها ثم أعيدي التشخيص.");
  }
  if (colorNeed.correctorPercent > elgonRule.maxCorrectorPercent) {
    return block("DO_NOT_PROCEED", "نسبة المصحح المطلوبة تتجاوز الحد الموثق للمنتج.", "أعيدي تحليل الانعكاس أو اختاري مسار تصحيح آخر مدعوماً.");
  }

  return block("PROCEED", "متطلبات اللون متوافقة مع قاعدة المنتج المتحققة؛ ما زالت مراجعة المختصة مطلوبة قبل أي تنفيذ.");
};

export interface DiagnosisDecisionContext {
  asOfDate: string;
  evidenceStatus: DiagnosisEvidenceStatus;
  goldenRule?: GoldenRuleGateInput;
}

export interface DiagnosisDecision {
  status: DiagnosisDecisionStatus;
  nextAction: DiagnosisDecisionAction;
  diagnosisAssessment: DiagnosisAssessment;
  goldenRuleGate?: GoldenRuleGateResult;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

export const evaluateDiagnosisDecision = (
  diagnosis: ClientDiagnosis,
  context: DiagnosisDecisionContext
): DiagnosisDecision => {
  const assessment = assessDiagnosis(diagnosis, context.asOfDate);
  const gate = context.goldenRule
    ? goldenRuleGate(context.goldenRule.colorNeed, context.goldenRule.elgonRule)
    : undefined;

  if (assessment.status === "hold_for_professional_assessment") {
    return {
      status: "DO_NOT_PROCEED",
      nextAction: "stop_service",
      diagnosisAssessment: assessment,
      ...(gate ? { goldenRuleGate: gate } : {}),
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  if (assessment.status === "needs_input" || context.evidenceStatus === "not_resolved") {
    return {
      status: "MORE_INFORMATION_REQUIRED",
      nextAction: "complete_diagnosis",
      diagnosisAssessment: assessment,
      ...(gate ? { goldenRuleGate: gate } : {}),
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  if (
    context.evidenceStatus === "manufacturer_confirmation_required" ||
    context.evidenceStatus === "conflict"
  ) {
    return {
      status: "MANUFACTURER_CONFIRMATION_REQUIRED",
      nextAction: "obtain_manufacturer_confirmation",
      diagnosisAssessment: assessment,
      ...(gate ? { goldenRuleGate: gate } : {}),
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  if (gate && gate.decision !== "PROCEED") {
    const status = gate.decision === "STRAND_TEST_REQUIRED"
      ? "STRAND_TEST_REQUIRED"
      : gate.decision === "MORE_DIAGNOSIS_REQUIRED"
        ? "MORE_INFORMATION_REQUIRED"
        : "DO_NOT_PROCEED";
    const nextAction = gate.decision === "STRAND_TEST_REQUIRED"
      ? "perform_strand_test"
      : gate.decision === "MORE_DIAGNOSIS_REQUIRED"
        ? "complete_diagnosis"
        : "stop_service";
    return {
      status,
      nextAction,
      diagnosisAssessment: assessment,
      goldenRuleGate: gate,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  return {
    status: "PROFESSIONAL_REVIEW_REQUIRED",
    nextAction: "submit_for_professional_review",
    diagnosisAssessment: assessment,
    ...(gate ? { goldenRuleGate: gate } : {}),
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
};
