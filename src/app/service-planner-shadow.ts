import type { ServicePlanDecision, HairDiagnosisSnapshot, EvidenceProvenance } from "./inference-evidence-contracts.js";
import type { TargetProfile, TargetZoneId } from "./target-profile-candidate-ranking.js";
import { classifyDiagnosisMovement } from "./diagnosis-movement-classifier.js";

export type ServicePattern = "GLOBAL" | "BALAYAGE" | "ROOT_MELT" | "LOWLIGHT" | "HIGHLIGHTS";
export type GreyCoverageStrategy = "FULL_COVERAGE" | "GREY_BLENDING";
export type ServiceAction =
  | "DEPOSIT_ONLY"
  | "LIFT_AND_DEPOSIT"
  | "LIGHTEN_AND_TONE"
  | "DEEPEN_ROOT"
  | "LOWLIGHT"
  | "TONE_ONLY"
  | "STRAND_TEST_FIRST"
  | "CORRECTIVE_CONSULTATION";
export type ServiceRole = "GLOBAL" | "ROOT_DEPTH" | "MID_BLEND" | "END_LIGHTNESS" | "FACE_FRAME" | "LOWLIGHT_PANEL";

export interface ServicePlannerZoneInput {
  targetProfile: TargetProfile;
  diagnosis: HairDiagnosisSnapshot;
  pattern: ServicePattern;
  greyStrategy?: GreyCoverageStrategy;
}
export interface ServicePlannerZoneTargetInput {
  targetProfile: TargetProfile;
  diagnosis: HairDiagnosisSnapshot;
  greyStrategy?: GreyCoverageStrategy;
}
export interface ServicePlannerStep {
  stepId: string;
  action: ServiceAction;
  role: ServiceRole;
  zoneId: TargetZoneId;
  description: string;
}
export interface ServicePlannerZoneDecision extends Omit<ServicePlanDecision, "serviceKind" | "steps"> {
  zoneId: TargetZoneId;
  action: ServiceAction;
  role: ServiceRole;
  serviceKind: ServiceAction;
  steps: readonly ServicePlannerStep[];
  saferAlternative: string | null;
  confidence: number;
  developerVol: null;
}
export interface ServicePlannerShadowResult {
  zones: readonly ServicePlannerZoneDecision[];
  roleSequence: readonly ServiceRole[];
  highestRisk: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  requiredConsultation: boolean;
  consultationReasons: readonly string[];
  saferAlternative: string | null;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}

const zoneRoles: Record<TargetZoneId, ServiceRole> = {
  global: "GLOBAL",
  roots: "ROOT_DEPTH",
  "mid-lengths": "MID_BLEND",
  ends: "END_LIGHTNESS",
  "face-frame": "FACE_FRAME",
};
const policyEvidence = (id: string, status: "PROVISIONAL" | "DISPUTED", confidence: number | null): EvidenceProvenance => ({
  sourceKind: "INTERNAL_CALIBRATION",
  status,
  version: "V0.4.7",
  confidence,
  assumptions: [id],
});

function clampConfidence(value: number): number {
  return Math.max(0, Math.min(1, value));
}
function roleFor(zoneId: TargetZoneId, pattern: ServicePattern): ServiceRole {
  if (pattern === "LOWLIGHT" && zoneId !== "roots") return "LOWLIGHT_PANEL";
  return zoneRoles[zoneId];
}
function diagnosisHistory(diagnosis: HairDiagnosisSnapshot) {
  return diagnosis.previousLightening === true ? "PREVIOUSLY_LIGHTENED" : diagnosis.dyeHistory;
}
function mapClassification(diagnosis: HairDiagnosisSnapshot, target: TargetProfile, greyStrategy?: GreyCoverageStrategy) {
  return classifyDiagnosisMovement({
    currentLevel: diagnosis.currentLevel,
    targetLevel: target.targetLevel,
    hairHistory: diagnosisHistory(diagnosis),
    greyPercentage: diagnosis.greyPercentage,
    ...(greyStrategy === undefined ? {} : { greyCoverageStrategy: greyStrategy }),
    porosity: diagnosis.porosity,
    ...(diagnosis.damage === null ? {} : { hairCondition: diagnosis.damage }),
  });
}

function buildZoneDecision(input: ServicePlannerZoneInput, preserveLegacyGreyConsultation = false): ServicePlannerZoneDecision {
  const { diagnosis, targetProfile, pattern } = input;
  const zoneId = diagnosis.zoneId;
  const role = roleFor(zoneId, pattern);
  const classification = mapClassification(diagnosis, targetProfile, input.greyStrategy);
  const delta = classification.levelDelta;
  const history = diagnosisHistory(diagnosis);
  const highDamage = diagnosis.damage === "CLEARLY_DAMAGED" || diagnosis.damage === "ELASTIC_OR_BREAKING";
  const highPorosity = diagnosis.porosity === "HIGH";
  const unknownPorosity = diagnosis.porosity === null || diagnosis.porosity === "UNKNOWN";
  const unprovidedHistory = history === "";
  const reasons: string[] = [];
  const blockers: string[] = [];
  const evidence: EvidenceProvenance[] = [
    ...diagnosis.evidence,
    policyEvidence("V047_SERVICE_TRANSLATION", "PROVISIONAL", diagnosis.confidence),
  ];
  let action: ServiceAction;
  let requiredConsultation = false;
  let saferAlternative: string | null = null;
  let confidence = clampConfidence(diagnosis.confidence ?? 0.35);

  if (classification.reasonCode === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED") {
    if (highDamage || highPorosity || unknownPorosity) {
      action = "STRAND_TEST_FIRST";
      reasons.push("سبق تلوين الشعر أو تفتيحه؛ لا يُفترض أن الصبغة ترفع اللون السابق.");
      blockers.push(classification.reasonCode);
      requiredConsultation = true;
    } else {
      action = "CORRECTIVE_CONSULTATION";
      reasons.push("الهدف أفتح من شعر سبق تلوينه أو تفتيحه؛ يلزم تقييم تصحيحي قبل تحديد الخدمة.");
      blockers.push(classification.reasonCode);
      requiredConsultation = true;
    }
    saferAlternative = "إعادة التشخيص وتقييم إمكانية التصحيح قبل اعتماد أي خدمة تفتيح.";
    confidence = Math.min(confidence, 0.35);
  } else if ((highDamage || highPorosity) && classification.movement === "lift") {
    action = "STRAND_TEST_FIRST";
    reasons.push("التلف أو المسامية العالية مع التفتيح يفرضان اختبار خصلة وتقييماً مسبقاً.");
    blockers.push("HAIR_CONDITION_REQUIRES_ASSESSMENT");
    requiredConsultation = true;
    saferAlternative = "تأجيل التفتيح والاكتفاء بتقييم الحالة إلى حين ظهور نتيجة اختبار الخصلة.";
    confidence = Math.min(confidence, 0.3);
  } else if (classification.reasonCode === "GREY_STRATEGY_REQUIRED" &&
      !(diagnosis.greyPercentage !== null && diagnosis.greyPercentage > 50 && !preserveLegacyGreyConsultation)) {
    action = "CORRECTIVE_CONSULTATION";
    reasons.push("استراتيجية تغطية الشيب غير محددة؛ لا تُحسم نسبة Natural أو أي خلطة.");
    blockers.push("GREY_STRATEGY_REQUIRED");
    requiredConsultation = true;
    saferAlternative = "تحديد هدف التغطية صراحة ثم إعادة تقييم خطة الخدمة.";
    confidence = Math.min(confidence, 0.4);
    evidence.push(policyEvidence("NATURAL_GREY_COVERAGE_RATIO", "DISPUTED", null));
  } else if (classification.reasonCode === "HAIR_CONDITION_REQUIRES_ASSESSMENT") {
    action = "STRAND_TEST_FIRST";
    reasons.push("حالة الشعر غير مكتملة أو تتطلب تقييماً قبل الخدمة.");
    blockers.push(classification.reasonCode);
    requiredConsultation = true;
    saferAlternative = "تقييم الحالة واختبار خصلة قبل أي تفتيح.";
    confidence = Math.min(confidence, 0.3);
  } else if (classification.reasonCode === "POROSITY_UNKNOWN" || unknownPorosity) {
    action = classification.movement === "lift" ? "STRAND_TEST_FIRST" : "CORRECTIVE_CONSULTATION";
    reasons.push("المسامية غير مقدمة؛ الثقة منخفضة ولا يُفترض مستوى تحمّل الشعر.");
    blockers.push("POROSITY_UNKNOWN");
    requiredConsultation = classification.movement === "lift";
    saferAlternative = "استكمال تشخيص المسامية قبل اعتماد الخدمة.";
    confidence = Math.min(confidence, 0.35);
  } else if (delta !== null && delta >= 3) {
    action = "LIGHTEN_AND_TONE";
    reasons.push("حركة المستوى كبيرة وتحتاج فصل التفتيح عن مرحلة التونينغ في خطة الخدمة.");
    evidence.push(policyEvidence("AWR_018_AND_DARK_BASE_COOL_BLONDE_EXCEPTION", "DISPUTED", null));
    confidence = Math.min(confidence, 0.45);
    if (unprovidedHistory) {
      blockers.push("HAIR_HISTORY_REQUIRED");
      requiredConsultation = true;
      saferAlternative = "استكمال تاريخ الشعر واختبار خصلة قبل اعتماد التفتيح.";
    }
  } else if (classification.movement === "lift" && delta !== null && delta > 0) {
    action = "LIFT_AND_DEPOSIT";
    reasons.push("الهدف أفتح بمستوى أو مستويين على شعر طبيعي دون حواجز مصنفة.");
    if (unprovidedHistory || unknownPorosity) {
      confidence = Math.min(confidence, 0.4);
      requiredConsultation = true;
      saferAlternative = "استكمال التاريخ والمسامية واختبار خصلة قبل اعتماد التفتيح.";
    }
  } else if (classification.movement === "same-level tone shift" && history === "PREVIOUSLY_LIGHTENED") {
    action = "TONE_ONLY";
    reasons.push("الشعر مفتّح سابقاً ووصل إلى مستوى الهدف؛ التغيير المطلوب انعكاسي فقط.");
    evidence.push(policyEvidence("10_VOL_MULTI_STEP_SERVICE_POLICY", "DISPUTED", null));
    confidence = Math.min(confidence, 0.6);
  } else if (classification.movement === "deposit") {
    action = pattern === "ROOT_MELT" && zoneId === "roots"
      ? "DEEPEN_ROOT"
      : pattern === "LOWLIGHT" && zoneId !== "roots" ? "LOWLIGHT" : "DEPOSIT_ONLY";
    reasons.push("الهدف أغمق من المستوى الحالي؛ القرار ترسيب وليس رفعاً.");
  } else {
    action = "CORRECTIVE_CONSULTATION";
    reasons.push("الحركة أو مدخلات التشخيص لا تكفي لتصنيف خدمة آمنة.");
    blockers.push(classification.reasonCode ?? "MOVEMENT_UNDETERMINED");
    requiredConsultation = true;
    saferAlternative = "استكمال التشخيص ومراجعة الهدف قبل تحديد الخدمة.";
    confidence = Math.min(confidence, 0.25);
  }

  if (delta !== null && delta >= 3 && !evidence.some((item) =>
    item.assumptions?.includes("AWR_018_AND_DARK_BASE_COOL_BLONDE_EXCEPTION"),
  )) {
    evidence.push(policyEvidence("AWR_018_AND_DARK_BASE_COOL_BLONDE_EXCEPTION", "DISPUTED", null));
  }

  if (diagnosis.greyPercentage !== null && diagnosis.greyPercentage > 50) {
    reasons.push("نسبة الشيب مرتفعة؛ توجد مخاطرة تغطية تحتاج استراتيجية صريحة.");
    if (input.greyStrategy === undefined) {
      if (!blockers.includes("GREY_STRATEGY_REQUIRED")) blockers.push("GREY_STRATEGY_REQUIRED");
      requiredConsultation = true;
    }
    evidence.push(policyEvidence("NATURAL_GREY_COVERAGE_RATIO", "DISPUTED", null));
    confidence = Math.min(confidence, 0.45);
  }
  if (diagnosis.unprovidedFields.length > 0) {
    confidence = clampConfidence(confidence - Math.min(0.25, diagnosis.unprovidedFields.length * 0.05));
    reasons.push("توجد حقول تشخيص غير مقدمة؛ خُفّضت الثقة دون استنتاج قيم بديلة.");
  }
  if (pattern === "BALAYAGE" || pattern === "ROOT_MELT") {
    reasons.push("تم تصنيف هذه المنطقة بصورة مستقلة ضمن نمط متعدد المناطق.");
  }

  const steps: ServicePlannerStep[] = [{
    stepId: `${zoneId}-${action.toLowerCase()}`,
    action,
    role,
    zoneId,
    description: `قرار Shadow لدور ${role} في المنطقة ${zoneId}.`,
  }];
  return {
    zoneId,
    action,
    role,
    serviceKind: action,
    steps,
    reasons,
    blockers,
    requiredConsultation,
    saferAlternative,
    confidence,
    evidence,
    developerVol: null,
  };
}

const zoneOrder: readonly TargetZoneId[] = ["roots", "mid-lengths", "ends", "face-frame", "global"];

function buildServicePlannerResult(inputs: readonly ServicePlannerZoneInput[], preserveLegacyGreyConsultation = false): ServicePlannerShadowResult {
  const orderedInputs = [...inputs].sort((left, right) =>
    zoneOrder.indexOf(left.diagnosis.zoneId) - zoneOrder.indexOf(right.diagnosis.zoneId),
  );
  const zones = orderedInputs.map((input) => buildZoneDecision(input, preserveLegacyGreyConsultation));
  const roleSequence = zones.map((zone) => zone.role);
  const requiredConsultation = zones.some((zone) => zone.requiredConsultation);
  const consultationReasons = zones.flatMap((zone) =>
    zone.requiredConsultation ? zone.reasons : [],
  );
  const riskScore = zones.reduce((highest, zone) => {
    const risk = zone.blockers.length > 0 ? 3 : zone.requiredConsultation ? 2 : zone.action === "LIGHTEN_AND_TONE" ? 2 : 1;
    return Math.max(highest, risk);
  }, 0);
  const highestRisk = riskScore >= 3 ? "CRITICAL" : riskScore === 2 ? "HIGH" : riskScore === 1 ? "MEDIUM" : "LOW";
  const saferAlternative = zones.find((zone) => zone.saferAlternative !== null)?.saferAlternative ?? null;
  return {
    zones, roleSequence, highestRisk, requiredConsultation, consultationReasons, saferAlternative,
    approvedForFormulaExecution: false, developerGramsConfirmed: null,
  };
}

/** One deterministic plan; each supplied zone is classified against its own confirmed target. */
export function planServiceForZoneTargetsShadow(
  zoneInputs: readonly ServicePlannerZoneTargetInput[],
  pattern: ServicePattern,
): ServicePlannerShadowResult {
  if (zoneInputs.length === 0) throw new Error("EMPTY_ZONE_INPUTS");
  const seen = new Set<TargetZoneId>();
  for (const input of zoneInputs) {
    if (input.targetProfile.zoneId !== input.diagnosis.zoneId) throw new Error("ZONE_ID_MISMATCH");
    if (seen.has(input.diagnosis.zoneId)) throw new Error("DUPLICATE_ZONE");
    seen.add(input.diagnosis.zoneId);
  }
  return buildServicePlannerResult(zoneInputs.map((input) => ({ ...input, pattern })));
}

/** Backward-compatible shared-target entry point; preserves the original V0.4.7 behavior. */
export function planServiceShadow(
  targetProfile: TargetProfile,
  hairDiagnosis: readonly HairDiagnosisSnapshot[],
  pattern: ServicePattern,
): ServicePlannerShadowResult {
  return buildServicePlannerResult(hairDiagnosis.map((diagnosis) => ({
    targetProfile, diagnosis, pattern,
  })), true);
}
