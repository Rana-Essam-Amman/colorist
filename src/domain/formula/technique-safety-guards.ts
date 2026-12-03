import { resolveAwr023Corrector } from "./safety-boundary-guards";
import type {
  TechniqueDecision, TechniqueSafetyInput, TechniqueSafetyResult,
} from "./technique-safety-types";

function baseBuilder(input: TechniqueSafetyInput): TechniqueDecision {
  const { currentHairLevel: level, currentHairHue: hue, targetFinish: finish } = input;
  if (level === undefined || !Number.isInteger(level) || level < 1 || level > 10 ||
    !["YELLOW", "OTHER"].includes(hue ?? "") || !["SILVER", "PEARL", "LILAC", "OTHER"].includes(finish ?? ""))
    return { rule: "AWR-140", status: "BLOCKED_UNKNOWN", detail: "AWR-140 BLOCKED/UNKNOWN: مستوى الشعر أو الانعكاس أو الهدف غير مكتمل." };
  if (level < 8 || hue !== "YELLOW" || !["SILVER", "PEARL", "LILAC"].includes(finish ?? ""))
    return { rule: "AWR-140", status: "NOT_APPLICABLE", detail: "AWR-140: شرط الأصفر مستوى 8+ مع هدف فضي/لؤلؤي/ليلكي غير متحقق." };
  return input.baseBuilderCompleted === true
    ? { rule: "AWR-140", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-140: تم تسجيل Base Builder قبل اللون النهائي؛ فحص تسلسل فقط." }
    : { rule: "AWR-140", status: "BLOCKED", detail: "AWR-140 BLOCKED: يجب تنفيذ Base Builder قبل اللون النهائي." };
}

function darkCorrector(input: TechniqueSafetyInput): TechniqueDecision {
  const hue = input.unwantedHue;
  if (!["RED", "ORANGE", "OTHER"].includes(hue ?? "")) return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", detail: "AWR-141 BLOCKED/UNKNOWN: الانعكاس غير المرغوب مفقود أو غير صالح." };
  if (hue === "OTHER") return { rule: "AWR-141", status: "NOT_APPLICABLE", detail: "AWR-141: لا يوجد أحمر أو برتقالي مزعج محدد." };
  const expected = hue === "RED" ? resolveAwr023Corrector("RED") : resolveAwr023Corrector("ORANGE");
  if (!["FINGER_JOINT_OR_LESS", "ABOVE_FINGER_JOINT"].includes(input.darkCorrectorAmount ?? ""))
    return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", suggestedCorrectorHue: expected, detail: `AWR-141 BLOCKED/UNKNOWN: حد الكمية مفقود أو غير صالح؛ المصحح المقابل حسب AWR-023 هو ${expected}.` };
  if (input.darkCorrectorAmount === "ABOVE_FINGER_JOINT")
    return { rule: "AWR-141", status: "REJECTED", suggestedCorrectorHue: expected, detail: `AWR-141 REJECTED: الكمية أكبر من عقلة إصبع؛ الحد الأقصى عقلة إصبع فقط. المصحح المقابل حسب AWR-023 هو ${expected}.` };
  if (!input.selectedCorrectorHue)
    return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", suggestedCorrectorHue: expected, detail: `AWR-141 BLOCKED/UNKNOWN: لون المصحح غير محدد؛ المقابل حسب AWR-023 هو ${expected}.` };
  const wrong = input.selectedCorrectorHue !== expected;
  return wrong
    ? { rule: "AWR-141", status: "REJECTED", suggestedCorrectorHue: expected, detail: `AWR-141 REJECTED: المصحح لا يطابق AWR-023؛ المقابل الصحيح ${expected}، والحد الأقصى عقلة إصبع.` }
    : { rule: "AWR-141", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-141: ${expected} حسب AWR-023 وبحد أقصى عقلة إصبع؛ لا تُحوّل إلى وزن أو جرعة.` };
}

function twoStageLift(input: TechniqueSafetyInput, desiredLevel?: string): TechniqueDecision {
  const match = desiredLevel ? /^\s*(\d+(?:\.\d+)?)\s*$/.exec(desiredLevel) : null;
  if (!match) return { rule: "AWR-142", status: "BLOCKED_UNKNOWN", detail: "AWR-142 BLOCKED/UNKNOWN: مستوى الهدف غير صالح أو مفقود." };
  const level = Number(match[1]);
  if (level < 9 || level > 10) return { rule: "AWR-142", status: "NOT_APPLICABLE", detail: "AWR-142: الهدف ليس ضمن مستوى 9–10." };
  return input.liftAndToneOrder?.length === 2 &&
    input.liftAndToneOrder[0] === "LIFT" && input.liftAndToneOrder[1] === "TONER"
    ? { rule: "AWR-142", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-142: تم تسجيل مرحلتين بالترتيب: السحب ثم التونر." }
    : { rule: "AWR-142", status: "BLOCKED", detail: "AWR-142 BLOCKED: مستوى 9–10 يتطلب مرحلتين منفصلتين بالترتيب: السحب ثم التونر." };
}

function rinse(input: TechniqueSafetyInput): TechniqueDecision {
  const { rinseHairState: hair, rinseOxidantPercent: oxidant, rinseDurationMinutes: minutes } = input;
  if (hair === "DRY" || (Number.isFinite(minutes) && minutes! > 20))
    return { rule: "AWR-143", status: "WARNING", detail: `AWR-143 WARNING: ${hair === "DRY" ? "الشعر جاف ويجب أن يكون رطباً" : ""}${hair === "DRY" && Number.isFinite(minutes) && minutes! > 20 ? "؛ " : ""}${Number.isFinite(minutes) && minutes! > 20 ? "الوقت أطول من 20 دقيقة" : ""}.` };
  if (!["WET", "DRY"].includes(hair ?? "") || !Number.isFinite(oxidant) || !Number.isFinite(minutes))
    return { rule: "AWR-143", status: "BLOCKED_UNKNOWN", detail: "AWR-143 BLOCKED/UNKNOWN: حالة رطوبة الشعر أو تركيز الأوكسي أو الوقت مفقود." };
  if (oxidant! < 1.5 || oxidant! > 3 || minutes! < 10)
    return { rule: "AWR-143", status: "BLOCKED_UNKNOWN", detail: "AWR-143 BLOCKED/UNKNOWN: القيم لا تطابق النطاق التعليمي المحدد؛ لا يتم استنتاج بديل." };
  return { rule: "AWR-143", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-143: فحص تعليمي فقط؛ شعر رطب، أوكسي 1.5%–3%، ووقت 10–20 دقيقة." };
}

export function evaluateTechniqueSafety(
  input: TechniqueSafetyInput = {},
  desiredLevel?: string,
): TechniqueSafetyResult {
  const decisions = [
    baseBuilder(input), darkCorrector(input), twoStageLift(input, desiredLevel), rinse(input),
  ];
  return {
    status: decisions.every(({ status }) => status === "ALLOWED_SCREEN_ONLY" || status === "NOT_APPLICABLE")
      ? "CLEAR_SCREEN_ONLY" : "BLOCKED",
    decisions,
    trace: decisions.map(({ rule, detail }) => ({ rule, detail })),
    executionAuthorized: false,
  };
}
