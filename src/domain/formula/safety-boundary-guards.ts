export type SafetyHairCondition = "HEALTHY" | "WEAK" | "BURNED" | "PREVIOUSLY_LIGHTENED" | "UNKNOWN";
export type SafetyMoisture = "DRY" | "NORMAL" | "HEALTHY";
export type SafetyHue = "ORANGE" | "YELLOW" | "YELLOW_ORANGE" | "RED" | "GREEN";
export type SafetyCorrector = "BLUE" | "VIOLET" | "GREEN" | "RED";
export interface VerifiedElgonInterval { minimumDays: number; sourceId: string; status: "DUAL_SOURCE_VERIFIED"; }
export interface VerifiedElgonMaximumDeveloper { maximumVol: 5 | 10 | 20 | 25 | 30 | 35 | 40; sourceId: string; status: "DUAL_SOURCE_VERIFIED"; }
export interface SafetyBoundaryInput {
  selectedDeveloperVol?: 5 | 10 | 20 | 25 | 30 | 35 | 40;
  hairCondition?: SafetyHairCondition;
  maximumDeveloper?: VerifiedElgonMaximumDeveloper;
  lastColorDate?: string;
  assessmentDate?: string;
  officialColorInterval?: VerifiedElgonInterval;
  moisture?: SafetyMoisture;
  unwantedHue?: SafetyHue;
  selectedCorrector?: SafetyCorrector;
}
export type SafetyDecisionStatus = "ALLOWED_SCREEN_ONLY" | "REJECTED" | "BLOCKED_UNKNOWN" | "BLOCKED_TREATMENT_REQUIRED";
export interface SafetyRuleDecision {
  rule: "AWR-060" | "AWR-061" | "AWR-062" | "AWR-063";
  status: SafetyDecisionStatus;
  detail: string;
  suggestedCorrector?: SafetyCorrector;
}
export interface SafetyBoundaryResult {
  status: "CLEAR_SCREEN_ONLY" | "BLOCKED";
  decisions: SafetyRuleDecision[];
  trace: Array<{ rule: SafetyRuleDecision["rule"]; detail: string }>;
  executionAuthorized: false;
}
const expectedCorrector: Record<SafetyHue, SafetyCorrector> = {
  ORANGE: "BLUE", YELLOW: "VIOLET", RED: "GREEN", GREEN: "RED", YELLOW_ORANGE: "BLUE",
};
function parseIsoDate(value: string | undefined): number | undefined {
  if (!value || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return undefined;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return undefined;
  return timestamp;
}
/** Elgon-only safety barriers; never creates a dose, timing, or executable formula. */
export function evaluateSafetyBoundaries(input: SafetyBoundaryInput = {}): SafetyBoundaryResult {
  const decisions: SafetyRuleDecision[] = [];
  const weakHair = input.hairCondition === "WEAK" || input.hairCondition === "BURNED" ||
    input.hairCondition === "PREVIOUSLY_LIGHTENED";
  let oxidantDecision: SafetyRuleDecision;
  if (input.selectedDeveloperVol === undefined || input.hairCondition === undefined || input.hairCondition === "UNKNOWN") {
    oxidantDecision = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: قوة الأوكسي أو حالة الشعر مفقودة؛ الحد الآمن من مرجع Elgon غير معروف." };
  } else if (input.selectedDeveloperVol === 40 && weakHair) {
    oxidantDecision = { rule: "AWR-060", status: "REJECTED", detail: "AWR-060 REJECTED: 40 Vol ممنوع على الشعر الضعيف أو المحروق أو المفتّح سابقاً." };
  } else if (weakHair && !input.maximumDeveloper) {
    oxidantDecision = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: الحد الأقصى المسموح للشعر الضعيف غير مثبت ببروتوكول Elgon رسمي موثق في المستودع." };
  } else if (input.selectedDeveloperVol === 40 && !input.maximumDeveloper) {
    oxidantDecision = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: لا يوجد بروتوكول Elgon رسمي موثق يثبت أهلية 40 Vol لهذه الحالة." };
  } else if (input.maximumDeveloper &&
    (input.maximumDeveloper.status !== "DUAL_SOURCE_VERIFIED" || !input.maximumDeveloper.sourceId.trim() ||
     input.selectedDeveloperVol > input.maximumDeveloper.maximumVol)) {
    oxidantDecision = { rule: "AWR-060", status: "REJECTED", detail: "AWR-060 REJECTED: قوة الأوكسي تتجاوز الحد الأقصى الموثق لبروتوكول Elgon المنطبق." };
  } else {
    oxidantDecision = { rule: "AWR-060", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-060: لم يُطلب 40 Vol على شعر ضعيف؛ فحص حاجز فقط وليس تصريحاً بالتنفيذ." };
  }
  decisions.push(oxidantDecision);

  const last = parseIsoDate(input.lastColorDate), assessed = parseIsoDate(input.assessmentDate);
  let intervalDecision: SafetyRuleDecision;
  if (last === undefined) {
    intervalDecision = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: تاريخ آخر صبغة مفقود أو غير صالح؛ تُرفض متابعة الخلطة." };
  } else if (assessed === undefined || assessed < last) {
    intervalDecision = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: تاريخ التقييم مفقود أو غير صالح؛ لا يمكن حساب الفاصل." };
  } else if (!input.officialColorInterval || input.officialColorInterval.status !== "DUAL_SOURCE_VERIFIED" ||
    !input.officialColorInterval.sourceId.trim() || !Number.isInteger(input.officialColorInterval.minimumDays) ||
    input.officialColorInterval.minimumDays < 0) {
    const days = Math.floor((assessed - last) / 86400000);
    intervalDecision = { rule: "AWR-061", status: "BLOCKED_UNKNOWN",
      detail: `AWR-061 BLOCKED/UNKNOWN: مضى ${days} يوم منذ آخر صبغة، لكن بروتوكول Elgon الرسمي للفاصل غير موجود/غير موثق في المستودع؛ لا يُخترع حد أدنى وتُرفض الخلطة.` };
  } else {
    const days = Math.floor((assessed - last) / 86400000), tooSoon = days < input.officialColorInterval.minimumDays;
    intervalDecision = { rule: "AWR-061", status: tooSoon ? "REJECTED" : "ALLOWED_SCREEN_ONLY",
      detail: tooSoon ? `AWR-061 REJECTED: ${days} يوم منذ آخر صبغة، أقل من الحد الموثق في مرجع Elgon ${input.officialColorInterval.sourceId}.`
        : `AWR-061: الفاصل ${days} يوم يحقق الحد الموثق في مرجع Elgon؛ فحص حاجز فقط.` };
  }
  decisions.push(intervalDecision);

  const moistureDecision: SafetyRuleDecision = !input.moisture
    ? { rule: "AWR-062", status: "BLOCKED_UNKNOWN", detail: "AWR-062 BLOCKED/UNKNOWN: حقل Moisture إلزامي ومفقود؛ أوقف تقييم الخلطة." }
    : input.moisture === "DRY"
      ? { rule: "AWR-062", status: "BLOCKED_TREATMENT_REQUIRED", detail: "AWR-062 BLOCKED: الشعر جاف؛ يلزم تسجيل خطوة علاج/ترطيب وإعادة تقييم الحالة قبل الصبغة." }
      : { rule: "AWR-062", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-062: تم تسجيل Moisture = ${input.moisture}؛ فحص حاجز فقط.` };
  decisions.push(moistureDecision);

  let correctorDecision: SafetyRuleDecision;
  if (!input.unwantedHue || !input.selectedCorrector) {
    correctorDecision = { rule: "AWR-063", status: "BLOCKED_UNKNOWN", detail: "AWR-063 BLOCKED/UNKNOWN: اللون غير المرغوب أو المصحح المختار مفقود؛ لا يُقترح مصحح بالتخمين." };
  } else {
    const expected = expectedCorrector[input.unwantedHue];
    correctorDecision = input.selectedCorrector === expected
      ? { rule: "AWR-063", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-063: المصحح ${expected} هو المقابل للون ${input.unwantedHue} حسب AWR-023.` }
      : { rule: "AWR-063", status: "REJECTED", suggestedCorrector: expected,
          detail: `AWR-063 REJECTED: المصحح ${input.selectedCorrector} ليس المقابل للون ${input.unwantedHue}؛ المصحح المقابل حسب AWR-023 هو ${expected}.` };
  }
  decisions.push(correctorDecision);
  const blocked = decisions.some(d => d.status !== "ALLOWED_SCREEN_ONLY");
  return { status: blocked ? "BLOCKED" : "CLEAR_SCREEN_ONLY", decisions,
    trace: decisions.map(({ rule, detail }) => ({ rule, detail })), executionAuthorized: false };
}
