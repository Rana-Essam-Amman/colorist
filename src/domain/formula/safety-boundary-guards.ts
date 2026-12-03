export type SafetyHairCondition = "HEALTHY" | "WEAK" | "BURNED" | "PREVIOUSLY_LIGHTENED" | "UNKNOWN";
export type SafetyMoisture = "DRY" | "NORMAL" | "HEALTHY";
export type SafetyHue = "ORANGE" | "YELLOW" | "YELLOW_ORANGE" | "RED" | "GREEN";
export type SafetyCorrector = "BLUE" | "VIOLET" | "GREEN" | "RED";
export interface VerifiedElgonInterval { minimumDays: number; sourceId: string; status: "DUAL_SOURCE_VERIFIED" | "UNKNOWN"; }
export interface VerifiedElgonMaximumDeveloper { maximumVol: 5 | 10 | 20 | 25 | 30 | 35 | 40; sourceId: string; status: "DUAL_SOURCE_VERIFIED"; }
export interface SafetyBoundaryInput {
  selectedDeveloperVol?: 5 | 10 | 20 | 25 | 30 | 35 | 40; hairCondition?: SafetyHairCondition;
  maximumDeveloper?: VerifiedElgonMaximumDeveloper; lastColorDate?: string; assessmentDate?: string;
  officialColorInterval?: VerifiedElgonInterval; moisture?: SafetyMoisture;
  unwantedHue?: SafetyHue; selectedCorrector?: SafetyCorrector;
}
export type SafetyDecisionStatus = "ALLOWED_SCREEN_ONLY" | "REJECTED" | "BLOCKED_UNKNOWN" | "BLOCKED_TREATMENT_REQUIRED";
export interface SafetyRuleDecision { rule: "AWR-060" | "AWR-061" | "AWR-062" | "AWR-063"; status: SafetyDecisionStatus; detail: string; suggestedCorrector?: SafetyCorrector; }
export interface SafetyBoundaryResult {
  status: "CLEAR_SCREEN_ONLY" | "BLOCKED"; decisions: SafetyRuleDecision[];
  trace: Array<{ rule: SafetyRuleDecision["rule"]; detail: string }>; executionAuthorized: false;
}
const opposite: Record<SafetyHue, SafetyCorrector> = { ORANGE: "BLUE", YELLOW: "VIOLET", RED: "GREEN", GREEN: "RED", YELLOW_ORANGE: "BLUE" };
function dateValue(value?: string): number | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const result = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(result) && new Date(result).toISOString().slice(0, 10) === value ? result : undefined;
}
/** Elgon-only screening barriers; never creates a dose, timing, or executable formula. */
export function evaluateSafetyBoundaries(input: SafetyBoundaryInput = {}): SafetyBoundaryResult {
  const decisions: SafetyRuleDecision[] = [];
  const weak = input.hairCondition === "WEAK" || input.hairCondition === "BURNED" || input.hairCondition === "PREVIOUSLY_LIGHTENED";
  let d: SafetyRuleDecision;
  if (input.selectedDeveloperVol === undefined || !input.hairCondition || input.hairCondition === "UNKNOWN")
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: قوة الأوكسي أو حالة الشعر مفقودة؛ حد Elgon غير معروف." };
  else if (input.selectedDeveloperVol === 40 && weak)
    d = { rule: "AWR-060", status: "REJECTED", detail: "AWR-060 REJECTED: 40 Vol ممنوع على الشعر الضعيف أو المحروق أو المفتّح سابقاً." };
  else if (weak && !input.maximumDeveloper)
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: الحد الأقصى للشعر الضعيف غير مثبت ببروتوكول Elgon رسمي موثق." };
  else if (input.selectedDeveloperVol === 40 && !input.maximumDeveloper)
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: لا يوجد بروتوكول Elgon رسمي موثق يثبت أهلية 40 Vol." };
  else if (input.maximumDeveloper && (input.maximumDeveloper.status !== "DUAL_SOURCE_VERIFIED" || !input.maximumDeveloper.sourceId.trim()))
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: دليل الحد الأقصى غير موثق ثنائياً أو بلا مصدر Elgon محدد." };
  else if (input.maximumDeveloper && input.selectedDeveloperVol > input.maximumDeveloper.maximumVol)
    d = { rule: "AWR-060", status: "REJECTED", detail: "AWR-060 REJECTED: قوة الأوكسي تتجاوز الحد الأقصى الموثق لبروتوكول Elgon." };
  else d = { rule: "AWR-060", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-060: لم يُطلب 40 Vol على شعر ضعيف؛ فحص حاجز فقط." };
  decisions.push(d);

  const last = dateValue(input.lastColorDate), today = dateValue(input.assessmentDate);
  if (last === undefined) d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: تاريخ آخر صبغة مفقود أو غير صالح؛ تُرفض الخلطة." };
  else if (today === undefined || today < last) d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: تاريخ التقييم مفقود أو غير صالح؛ لا يمكن حساب الفاصل." };
  else if (!input.officialColorInterval || input.officialColorInterval.status !== "DUAL_SOURCE_VERIFIED" || !input.officialColorInterval.sourceId.trim() ||
    !Number.isInteger(input.officialColorInterval.minimumDays) || input.officialColorInterval.minimumDays < 0) {
    const days = Math.floor((today - last) / 86400000);
    d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: `AWR-061 BLOCKED/UNKNOWN: مضى ${days} يوم، لكن بروتوكول Elgon الرسمي للفاصل غير موجود/غير موثق؛ لا يُخترع حد أدنى وتُرفض الخلطة.` };
  } else {
    const days = Math.floor((today - last) / 86400000), tooSoon = days < input.officialColorInterval.minimumDays;
    d = { rule: "AWR-061", status: tooSoon ? "REJECTED" : "ALLOWED_SCREEN_ONLY",
      detail: tooSoon ? `AWR-061 REJECTED: ${days} يوم أقل من الحد الموثق في ${input.officialColorInterval.sourceId}.` : `AWR-061: ${days} يوم يحقق الحد الموثق؛ فحص حاجز فقط.` };
  }
  decisions.push(d);

  d = !input.moisture ? { rule: "AWR-062", status: "BLOCKED_UNKNOWN", detail: "AWR-062 BLOCKED/UNKNOWN: حقل Moisture إلزامي ومفقود؛ أوقف تقييم الخلطة." }
    : input.moisture === "DRY" ? { rule: "AWR-062", status: "BLOCKED_TREATMENT_REQUIRED", detail: "AWR-062 BLOCKED: الشعر جاف؛ يلزم تسجيل علاج/ترطيب وإعادة تقييمه قبل الصبغة." }
    : { rule: "AWR-062", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-062: تم تسجيل Moisture = ${input.moisture}؛ فحص حاجز فقط.` };
  decisions.push(d);

  if (!input.unwantedHue || !input.selectedCorrector)
    d = { rule: "AWR-063", status: "BLOCKED_UNKNOWN", detail: "AWR-063 BLOCKED/UNKNOWN: اللون غير المرغوب أو المصحح مفقود؛ لا اقتراح بالتخمين." };
  else {
    const correct = opposite[input.unwantedHue];
    d = input.selectedCorrector === correct
      ? { rule: "AWR-063", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-063: ${correct} هو المقابل لـ ${input.unwantedHue} حسب AWR-023.` }
      : { rule: "AWR-063", status: "REJECTED", suggestedCorrector: correct, detail: `AWR-063 REJECTED: المصحح غير مطابق؛ المقابل الصحيح حسب AWR-023 هو ${correct}.` };
  }
  decisions.push(d);
  return { status: decisions.some(x => x.status !== "ALLOWED_SCREEN_ONLY") ? "BLOCKED" : "CLEAR_SCREEN_ONLY",
    decisions, trace: decisions.map(({ rule, detail }) => ({ rule, detail })), executionAuthorized: false };
}
