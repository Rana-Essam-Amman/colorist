export type SafetyHairCondition = "HEALTHY" | "WEAK" | "BURNED" | "PREVIOUSLY_LIGHTENED" | "UNKNOWN";
export type SafetyMoisture = "DRY" | "NORMAL" | "HEALTHY";
export type SafetyHue = "ORANGE" | "YELLOW" | "YELLOW_ORANGE" | "RED" | "GREEN";
export type SafetyCorrector = "BLUE" | "VIOLET" | "GREEN" | "RED";
export interface SafetyBoundaryInput {
  hairCondition?: SafetyHairCondition;
  lastColorDate?: string; assessmentDate?: string; moisture?: SafetyMoisture;
  unwantedHue?: SafetyHue; selectedCorrector?: SafetyCorrector;
}
export type SafetyDecisionStatus = "ALLOWED_SCREEN_ONLY" | "REJECTED" | "BLOCKED_UNKNOWN" | "BLOCKED_TREATMENT_REQUIRED";
export interface SafetyRuleDecision { rule: "AWR-060" | "AWR-061" | "AWR-062" | "AWR-063"; status: SafetyDecisionStatus; detail: string; suggestedCorrector?: SafetyCorrector; requiredAction?: "MOISTURE_TREATMENT_AND_REASSESSMENT"; }
export interface SafetyBoundaryResult {
  status: "CLEAR_SCREEN_ONLY" | "BLOCKED"; decisions: SafetyRuleDecision[];
  trace: Array<{ rule: SafetyRuleDecision["rule"]; detail: string }>; executionAuthorized: false;
}
const opposite: Record<SafetyHue, SafetyCorrector> = { ORANGE: "BLUE", YELLOW: "VIOLET", RED: "GREEN", GREEN: "RED", YELLOW_ORANGE: "BLUE" };
export function resolveAwr023Corrector(hue: "RED"): "GREEN";
export function resolveAwr023Corrector(hue: "ORANGE"): "BLUE";
export function resolveAwr023Corrector(hue: SafetyHue): SafetyCorrector;
export function resolveAwr023Corrector(hue: SafetyHue): SafetyCorrector {
  return opposite[hue];
}
// No dual-source Elgon maximum for compromised hair or re-colour interval exists in the repository.
const ELGON_COMPROMISED_HAIR_MAXIMUM_VERIFIED = false;
const ELGON_RECOLOUR_INTERVAL_VERIFIED = false;
function dateValue(value?: string): number | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const result = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(result) && new Date(result).toISOString().slice(0, 10) === value ? result : undefined;
}
/** Elgon-only screening barriers; never creates a dose, timing, or executable formula. */
export function evaluateSafetyBoundaries(input: SafetyBoundaryInput = {}, selectedDeveloperVol?: 5 | 10 | 20 | 25 | 30 | 35 | 40): SafetyBoundaryResult {
  const decisions: SafetyRuleDecision[] = [];
  const weak = input.hairCondition === "WEAK" || input.hairCondition === "BURNED" || input.hairCondition === "PREVIOUSLY_LIGHTENED";
  let d: SafetyRuleDecision;
  if (![5, 10, 20, 25, 30, 35, 40].includes(selectedDeveloperVol ?? -1) || !["HEALTHY", "WEAK", "BURNED", "PREVIOUSLY_LIGHTENED", "UNKNOWN"].includes(input.hairCondition ?? ""))
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: قوة الأوكسي أو حالة الشعر مفقودة؛ حد Elgon غير معروف." };
  else if (selectedDeveloperVol === 40 && weak)
    d = { rule: "AWR-060", status: "REJECTED", detail: "AWR-060 REJECTED: 40 Vol ممنوع على الشعر الضعيف أو المحروق أو المفتّح سابقاً." };
  else if (weak && !ELGON_COMPROMISED_HAIR_MAXIMUM_VERIFIED)
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: الحد الأقصى للشعر الضعيف غير مثبت بكتالوج/بروتوكول Elgon رسمي في المستودع." };
  else if (selectedDeveloperVol === 40)
    d = { rule: "AWR-060", status: "BLOCKED_UNKNOWN", detail: "AWR-060 BLOCKED/UNKNOWN: لا يوجد بروتوكول Elgon رسمي موثق في المستودع يثبت أهلية 40 Vol لهذه الحالة." };
  else d = { rule: "AWR-060", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-060: لم يُطلب 40 Vol على شعر ضعيف؛ فحص حاجز فقط." };
  decisions.push(d);

  const last = dateValue(input.lastColorDate), today = dateValue(input.assessmentDate);
  if (last === undefined) d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: تاريخ آخر صبغة مفقود أو غير صالح؛ يجب إدخال التاريخ قبل التقييم." };
  else if (today === undefined || today < last) d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: تاريخ التقييم مفقود أو غير صالح أو يسبق آخر صبغة؛ لا يمكن تقييم الحالة." };
  else if (!input.hairCondition || input.hairCondition === "UNKNOWN") d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: حالة الشعر مفقودة أو UNKNOWN؛ يجب سؤال المستخدم عن حالة الشعر وتوثيقها." };
  else if (!ELGON_RECOLOUR_INTERVAL_VERIFIED) {
    const elapsedDays = Math.floor((today - last) / 86400000);
    d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: `AWR-061 BLOCKED/UNKNOWN: مضى ${elapsedDays} يوم منذ آخر صبغة (معلومة زمنية فقط وليست حداً آمناً)؛ لا يوجد بروتوكول Elgon رسمي موثق للحد الأدنى بين الصبغتين، لذلك لا تُقارن المدة بحد مخترع وتبقى الخلطة BLOCKED.` };
  } else d = { rule: "AWR-061", status: "BLOCKED_UNKNOWN", detail: "AWR-061 BLOCKED/UNKNOWN: لا يجوز تجاوز حاجز الفاصل دون مصدر Elgon الرسمي المعتمد ومراجعته." };
  decisions.push(d);

  d = !input.moisture ? { rule: "AWR-062", status: "BLOCKED_UNKNOWN", detail: "AWR-062 BLOCKED/UNKNOWN: حقل Moisture إلزامي ومفقود؛ أوقف تقييم الخلطة." }
    : input.moisture === "DRY" ? { rule: "AWR-062", status: "BLOCKED_TREATMENT_REQUIRED", requiredAction: "MOISTURE_TREATMENT_AND_REASSESSMENT", detail: "AWR-062 BLOCKED: الشعر جاف؛ أُضيفت خطوة علاج/ترطيب وإعادة تقييم قبل الصبغة." }
    : { rule: "AWR-062", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-062: تم تسجيل Moisture = ${input.moisture}؛ فحص حاجز فقط.` };
  decisions.push(d);

  if (!input.unwantedHue || !Object.prototype.hasOwnProperty.call(opposite, input.unwantedHue) || !["BLUE", "VIOLET", "GREEN", "RED"].includes(input.selectedCorrector ?? ""))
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
