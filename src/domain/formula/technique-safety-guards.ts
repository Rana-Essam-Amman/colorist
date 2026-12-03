import { resolveAwr023Corrector } from "./safety-boundary-guards";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";
import type {
  TechniqueCaseValidation, TechniqueDecision, TechniqueSafetyInput, TechniqueSafetyResult,
} from "./technique-safety-types";

export function validateTechniqueTargetShadeCodes(
  codes: readonly string[] = [],
  mode?: "SINGLE" | "MIXING",
): Array<{ code: string; status: "VERIFIED" | "UNKNOWN" }> {
  const modeValid = mode === undefined || (mode === "SINGLE" && codes.length === 1) ||
    (mode === "MIXING" && codes.length >= 2);
  return codes.map((code) => ({
    code,
    status: modeValid && classifyModaStylingShadeCode(code).status === "KNOWN" ? "VERIFIED" : "UNKNOWN",
  }));
}

function parseCurrentHairCode(code: string): { level: number; reflection: number } | undefined {
  const match = /^(10|[1-9])\.([0-9])$/.exec(code.trim());
  if (!match) return undefined;
  const level = Number(match[1]);
  const reflection = Number(match[2]);
  if (level === 2) return undefined;
  return { level, reflection };
}

function baseBuilder(input: TechniqueSafetyInput): TechniqueDecision {
  if (input.currentHairCode === undefined)
    return { rule: "AWR-140", status: "BLOCKED_UNKNOWN", detail: "AWR-140 BLOCKED/UNKNOWN: كود مستوى الشعر الرقمي مفقود." };
  const parsed = parseCurrentHairCode(input.currentHairCode);
  if (!parsed) return { rule: "AWR-140", status: "BLOCKED_UNKNOWN", detail: "AWR-140 BLOCKED/UNKNOWN: كود الشعر الرقمي غير صالح أو غير موثق." };
  if (parsed.level < 8) {
    return {
      rule: "AWR-140",
      status: "NOT_APPLICABLE",
      detail: `AWR-140 NOT_APPLICABLE: مستوى الشعر ${parsed.level} من الكود ${input.currentHairCode} أقل من 8؛ Base Builder مكتمل كمعلومة فقط ولا يغيّر نطاق القاعدة.`,
    };
  }
  return {
    rule: "AWR-140",
    status: "BLOCKED_UNKNOWN",
    detail: "AWR-140 BLOCKED/UNKNOWN: مستوى الشعر 8+؛ كود الهدف الرقمي وحده لا يثبت فئة النهاية المطلوبة للقاعدة، ولا يجوز استنتاجها من أسماء الألوان.",
  };
}

function numericReflectionCorrector(input: TechniqueSafetyInput): TechniqueDecision {
  const code = input.unwantedReflectionCode?.trim();
  const match = code ? /^\.([0-9])$/.exec(code) : null;
  if (!match) return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", detail: "AWR-141 BLOCKED/UNKNOWN: رقم الانعكاس غير المرغوب مفقود أو غير صالح." };
  const digit = match[1];
  if (digit === "3" && input.unwantedReflectionName === "GOLDEN") {
    return {
      rule: "AWR-141",
      status: "BLOCKED_UNKNOWN",
      detail: "AWR-063 BLOCKED/UNKNOWN: تم تسجيل .3 / GOLDEN كقيمة مستقلة وفق كتالوج Elgon؛ المصحح المقابل لـ GOLDEN غير موثق من Elgon. لا مساواة مع YELLOW ولا اختيار VIOLET.",
    };
  }
  const expected = digit === "4" ? "BLUE" : digit === "5" ? "GREEN" : undefined;
  const awr023Expected = digit === "4"
    ? resolveAwr023Corrector("ORANGE")
    : digit === "5"
      ? resolveAwr023Corrector("RED")
      : undefined;
  if (!expected || expected !== awr023Expected)
    return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", detail: `AWR-141 BLOCKED/UNKNOWN: الانعكاس الرقمي .${digit} لا يملك ربطاً موثقاً إلى AWR-023؛ لا يتم تخمين المصحح.` };
  const amount = input.correctorAmountGrams;
  if (!Number.isFinite(amount) || amount === undefined || amount <= 0)
    return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", suggestedCorrectorHue: expected, detail: "AWR-141 BLOCKED/UNKNOWN: كمية المصحح بالغرام مفقودة أو غير صالحة؛ الحد التعليمي الأقصى 4غ." };
  if (amount > 4)
    return { rule: "AWR-141", status: "REJECTED", suggestedCorrectorHue: expected, detail: `AWR-141 REJECTED: ${amount}غ تتجاوز الحد التعليمي الأقصى 4غ.` };
  if (input.selectedCorrectorHue !== expected)
    return { rule: "AWR-141", status: "REJECTED", suggestedCorrectorHue: expected, detail: `AWR-141 REJECTED: المصحح المحدد لا يطابق AWR-023؛ المطلوب ${expected}، والكمية ${amount}غ ضمن حد 4غ.` };
  return { rule: "AWR-141", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-141: كمية ${amount}غ ضمن الحد التعليمي الأقصى 4غ، وربط الانعكاس إلى AWR-023 متحقق؛ فحص تعليمي فقط وليس جرعة Elgon أو إذناً بالتنفيذ.` };
}

function darkCorrector(input: TechniqueSafetyInput): TechniqueDecision {
  if (input.unwantedReflectionCode === undefined)
    return { rule: "AWR-141", status: "BLOCKED_UNKNOWN", detail: "AWR-141 BLOCKED/UNKNOWN: رقم الانعكاس الرقمي غير المرغوب مفقود." };
  return numericReflectionCorrector(input);
}
function twoStageLift(input: TechniqueSafetyInput, desiredLevel?: string): TechniqueDecision {
  const componentLevels = (input.shadeComponents ?? []).map(({ code }) => {
    const parsed = /^(10|[1-9])\.[0-9]$/.exec(code.trim());
    return parsed ? Number(parsed[1]) : undefined;
  });
  const parsedDesired = desiredLevel ? /^\s*(\d+(?:\.\d+)?)\s*$/.exec(desiredLevel) : null;
  const level = componentLevels.length > 0
    ? Math.max(...componentLevels.filter((value): value is number => value !== undefined), 0)
    : parsedDesired ? Number(parsedDesired[1]) : undefined;
  if (level === undefined) return { rule: "AWR-142", status: "BLOCKED_UNKNOWN", detail: "AWR-142 BLOCKED/UNKNOWN: مستوى الهدف غير صالح أو مفقود." };
  if (level < 9 || level > 10) return { rule: "AWR-142", status: "NOT_APPLICABLE", detail: "AWR-142: الهدف ليس ضمن مستوى 9–10." };
  return input.liftAndToneOrder?.length === 2 &&
    input.liftAndToneOrder[0] === "LIFT" && input.liftAndToneOrder[1] === "TONER"
    ? { rule: "AWR-142", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-142: تم تسجيل مرحلتين بالترتيب: السحب ثم التونر." }
    : { rule: "AWR-142", status: "BLOCKED", detail: "AWR-142 BLOCKED: مستوى 9–10 يتطلب مرحلتين منفصلتين بالترتيب: السحب ثم التونر." };
}

function rinse(input: TechniqueSafetyInput): TechniqueDecision {
  const { rinseHairState: hair, rinseOxidantPercent: oxidant, rinseDurationMinutes: minutes } = input;
  if (hair === "DRY" || (Number.isFinite(minutes) && minutes! > 20))
    return { rule: "AWR-143", status: "WARNING", detail: `${hair === "DRY" ? "AWR-143 WARNING: الشعر جاف ويجب أن يكون رطباً" : ""}${hair === "DRY" && Number.isFinite(minutes) && minutes! > 20 ? "؛ " : ""}${Number.isFinite(minutes) && minutes! > 20 ? "AWR-143 WARNING: الوقت أطول من 20 دقيقة" : ""}.` };
  if (![ "WET", "DRY" ].includes(hair ?? "") || !Number.isFinite(oxidant) || !Number.isFinite(minutes))
    return { rule: "AWR-143", status: "BLOCKED_UNKNOWN", detail: "AWR-143 BLOCKED/UNKNOWN: حالة رطوبة الشعر أو تركيز الأوكسي أو الوقت مفقود." };
  if (oxidant! < 1.5 || oxidant! > 3 || minutes! < 10)
    return { rule: "AWR-143", status: "BLOCKED_UNKNOWN", detail: "AWR-143 BLOCKED/UNKNOWN: القيم لا تطابق النطاق التعليمي المحدد؛ لا يتم استنتاج بديل." };
  return { rule: "AWR-143", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-143: فحص تعليمي فقط؛ شعر رطب، أوكسي 1.5%–3%، ووقت 10–20 دقيقة." };
}

function validateCaseInputs(input: TechniqueSafetyInput): TechniqueCaseValidation[] {
  const validations: TechniqueCaseValidation[] = [];
  const components = input.shadeComponents ?? [];
  if (input.unwantedReflectionCode?.trim() === ".3" && input.unwantedReflectionName === "GOLDEN") {
    validations.push({
      id: "AWR-063",
      status: "BLOCKED_UNKNOWN",
      detail: "AWR-063 BLOCKED/UNKNOWN: .3 / GOLDEN محفوظ كقيمة مستقلة؛ لا يوجد مصحح مقابل موثق من Elgon.",
    });
  }
  if (input.correctorAmountGrams !== undefined) validations.push({
    id: "CORRECTOR-INPUT",
    status: input.correctorAmountGrams >= 3 && input.correctorAmountGrams <= 4 ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
    detail: input.correctorAmountGrams >= 3 && input.correctorAmountGrams <= 4
      ? `${input.correctorAmountGrams}غ مدخل مؤكد ضمن نطاق الإدخال 3–4غ؛ لا يثبت هوية المصحح ولا يحوّلها إلى جرعة Elgon.`
      : `CORRECTOR-INPUT BLOCKED/UNKNOWN: ${input.correctorAmountGrams}غ خارج نطاق الإدخال 3–4غ.`,
  });
  if (components.length > 0) {
    for (const component of components) {
      const known = classifyModaStylingShadeCode(component.code).status === "KNOWN";
      validations.push({
        id: "AWR-001",
        status: known && Number.isFinite(component.grams) && component.grams > 0 ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
        detail: known
          ? `مدخل مكوّن منفصل: ${component.code} موثق؛ الوزن ${component.grams}غ مدخل مسجل وليس ناتج حساب AWR-001.`
          : `AWR-001 BLOCKED/UNKNOWN: كود المكوّن ${component.code} غير موثق.`,
      });
    }
    const classifications = components.map(({ code }) => classifyModaStylingShadeCode(code));
    const allFashion = classifications.every((classification) =>
      classification.status === "KNOWN" && classification.shadeClass === "FASHION");
    if (components.length > 1 && allFashion) validations.push({
      id: "AWR-001",
      status: "BLOCKED_UNKNOWN",
      detail: "AWR-001 BLOCKED/UNKNOWN: خلطة Fashion + Fashion؛ Elgon لم يوثق حساب أوزان هذا التركيب. الأوزان المدخلة لا تُنسب إلى حساب AWR-001.",
    });
  }
  if (input.confirmedOxidantVol !== undefined && input.currentHairCode !== undefined) {
    const current = parseCurrentHairCode(input.currentHairCode);
    for (const component of components) {
      const target = /^(10|[1-9])\.[0-9]$/.exec(component.code.trim());
      if (!current || !target) continue;
      const difference = Number(target[1]) - current.level;
      if (difference > 2 && input.confirmedOxidantVol === 20) validations.push({
        id: "AWR-018",
        status: "REJECTED",
        detail: `20 Vol مدخل مؤكد؛ REJECTED لعدم المطابقة: فرق الرفع ${difference} من ${current.level} إلى ${target[1]} لا يطابق 20 Vol. لم يتم استبداله تلقائياً.`,
      });
      else validations.push({
        id: "AWR-018",
        status: "VERIFIED_INPUT",
        detail: `${input.confirmedOxidantVol} Vol مدخل مؤكد للمكوّن ${component.code}؛ فرق الرفع ${difference}.`,
      });
    }
  }
  return validations;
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
    targetShadeValidation: validateTechniqueTargetShadeCodes(input.targetShadeCodes, input.targetMode),
    caseValidations: validateCaseInputs(input),
    executionAuthorized: false,
  };
}
