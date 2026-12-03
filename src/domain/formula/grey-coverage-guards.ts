import { interpretElgonShadeCode } from "./elgon-shade-code";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";
import type {
  GreyCoverageDecision, GreyCoverageInput, GreyCoverageResult,
} from "./grey-coverage-types";

const DISTRIBUTIONS = ["FRONT", "FULL", "SCATTERED"] as const;

export function isGreyHairDistribution(value: unknown): value is "FRONT" | "FULL" | "SCATTERED" {
  return typeof value === "string" && DISTRIBUTIONS.includes(value as typeof DISTRIBUTIONS[number]);
}

function greyFields(percentage: number | undefined, input: GreyCoverageInput): GreyCoverageDecision {
  if (!Number.isFinite(percentage) || percentage === undefined || percentage < 0 || percentage > 100)
    return { rule: "AWR-150", status: "BLOCKED_UNKNOWN", detail: "AWR-150 BLOCKED/UNKNOWN: نسبة الشيب مفقودة أو خارج 0–100%." };
  if (!isGreyHairDistribution(input.distribution))
    return { rule: "AWR-150", status: "BLOCKED_UNKNOWN", detail: "AWR-150 BLOCKED/UNKNOWN: توزيع الشيب مطلوب ويجب أن يكون أمامياً أو كاملاً أو متفرقاً." };
  if (percentage === 0)
    return { rule: "AWR-150", status: "NOT_APPLICABLE", detail: "AWR-150: نسبة الشيب 0%؛ لا ينطبق تسجيل توزيع الشيب كحالة موجودة." };
  return { rule: "AWR-150", status: "ALLOWED_SCREEN_ONLY", detail: `AWR-150: تم تسجيل نسبة الشيب ${percentage}% وتوزيعه ${input.distribution}؛ بيانات تشخيصية فقط.` };
}

function greyApplication(percentage: number | undefined, input: GreyCoverageInput): GreyCoverageDecision {
  if (percentage === undefined || !Number.isFinite(percentage) || percentage < 0 || percentage > 100)
    return { rule: "AWR-151", status: "BLOCKED_UNKNOWN", detail: "AWR-151 BLOCKED/UNKNOWN: نسبة الشيب غير صالحة." };
  if (percentage === 0)
    return { rule: "AWR-151", status: "NOT_APPLICABLE", detail: "AWR-151: لا توجد نسبة شيب مسجلة؛ شرط التطبيق الخاص بالشيب غير منطبق." };
  if (input.applicationHairState === undefined || !Number.isFinite(input.applicationDurationMinutes))
    return { rule: "AWR-151", status: "BLOCKED_UNKNOWN", detail: "AWR-151 BLOCKED/UNKNOWN: حالة الشعر أو وقت التطبيق مفقود." };
  if (input.applicationHairState !== "DRY" || input.applicationDurationMinutes! < 30 || input.applicationDurationMinutes! > 40)
    return { rule: "AWR-151", status: "BLOCKED", detail: "AWR-151 BLOCKED: فحص التعليمات العامة يتطلب شعراً جافاً ووقتاً بين 30 و40 دقيقة؛ هذا ليس بروتوكول Elgon ولا يجيز التنفيذ." };
  return { rule: "AWR-151", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-151: تم تسجيل شعر جاف ووقت 30–40 دقيقة؛ فحص تعليمي عام فقط وليس تعليمات منتج Elgon." };
}

function greyOverFifty(
  percentage: number | undefined,
  coverageShadeCode: string | undefined,
  targetLevel: string | undefined,
  productLine: "MODA_STYLING" | undefined,
): GreyCoverageDecision {
  if (percentage === undefined || !Number.isFinite(percentage) || percentage < 0 || percentage > 100)
    return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: "AWR-152 BLOCKED/UNKNOWN: نسبة الشيب غير صالحة." };
  if (percentage <= 50)
    return { rule: "AWR-152", status: "NOT_APPLICABLE", detail: "AWR-152: نسبة الشيب لا تتجاوز 50%." };
  if (!coverageShadeCode?.trim())
    return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: "AWR-152 BLOCKED/UNKNOWN: يلزم تحديد كود تغطية طبيعي أو أغمق من كتالوج Elgon؛ لا يُقبل اللون الفاتح وحده." };
  if (productLine !== "MODA_STYLING")
    return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: "AWR-152 BLOCKED/UNKNOWN: خط Elgon غير محدد؛ لا يتم تخمين كتالوج التغطية." };
  const catalogueClass = classifyModaStylingShadeCode(coverageShadeCode);
  const shade = interpretElgonShadeCode(coverageShadeCode, productLine);
  if (catalogueClass.status === "UNKNOWN")
    return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: `AWR-152 BLOCKED/UNKNOWN: كود Elgon ${coverageShadeCode} غير مدرج في كتالوج Moda&Styling (${catalogueClass.reason})؛ لا يتم تخمين كود طبيعي/غامق.` };
  if (shade.status === "UNKNOWN")
    return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: `AWR-152 BLOCKED/UNKNOWN: كود Elgon ${coverageShadeCode} غير معروف (${shade.reason})؛ لا يتم تخمين كود طبيعي/غامق.` };
  const targetMatch = targetLevel ? /^\s*(\d+(?:\.\d+)?)\s*$/.exec(targetLevel) : null;
  if (!targetMatch)
    return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: "AWR-152 BLOCKED/UNKNOWN: مستوى الهدف غير صالح لتحديد ما إذا كان كود التغطية طبيعياً أو أغمق." };
  const target = Math.floor(Number(targetMatch[1]));
  const isNatural = catalogueClass.shadeClass === "NATURAL" && shade.primaryReflection === "NATURAL";
  const isDarker = shade.level < target;
  if (!isNatural && !isDarker)
    return { rule: "AWR-152", status: "REJECTED", detail: `AWR-152 REJECTED: رُفض اللون الفاتح وحده عند شيب ${percentage}%؛ يجب إضافة لون طبيعي أو أغمق من كتالوج Elgon. لا يُحدد كود أو نسبة تغطية لأن جدول Elgon الرسمي المعتمد غير متاح.` };
  return { rule: "AWR-152", status: "BLOCKED_UNKNOWN", detail: "AWR-152 BLOCKED/UNKNOWN: كود Elgon معروف كقاعدة طبيعية أو أغمق، لكن جدول تغطية الشيب المتاح قيد المراجعة وسوقه/خطه غير معتمدين؛ لا تُستنتج نسبة أو خلطة." };
}

function strandTest(input: GreyCoverageInput): GreyCoverageDecision {
  if (input.resistantGrey === undefined || input.previouslyBlackColored === undefined)
    return { rule: "AWR-153", status: "BLOCKED_UNKNOWN", detail: "AWR-153 BLOCKED/UNKNOWN: يجب توثيق ما إذا كان الشيب عنيداً وما إذا كان الشعر مصبوغاً سابقاً بالأسود." };
  if (!input.resistantGrey && !input.previouslyBlackColored)
    return { rule: "AWR-153", status: "NOT_APPLICABLE", detail: "AWR-153: لا يوجد شيب عنيد ولا تاريخ صبغ أسود مسجل." };
  if (input.strandTestCompleted !== true)
    return { rule: "AWR-153", status: "BLOCKED", detail: "AWR-153 BLOCKED: الشيب العنيد أو تاريخ الصبغ الأسود يتطلب اختبار خصلة موثقاً قبل أي خلطة كاملة." };
  return { rule: "AWR-153", status: "ALLOWED_SCREEN_ONLY", detail: "AWR-153: تم تسجيل إكمال اختبار الخصلة؛ هذا لا يثبت توافقاً كيميائياً ولا يجيز التنفيذ." };
}

export function evaluateGreyCoverage(
  percentage: number | undefined,
  input: GreyCoverageInput = {},
  targetLevel?: string,
): GreyCoverageResult {
  const decisions = [
    greyFields(percentage, input),
    greyApplication(percentage, input),
    greyOverFifty(percentage, input.coverageShadeCode, targetLevel, input.productLine),
    strandTest(input),
  ];
  return {
    status: decisions.every(({ status }) => status === "ALLOWED_SCREEN_ONLY" || status === "NOT_APPLICABLE")
      ? "CLEAR_SCREEN_ONLY" : "BLOCKED",
    decisions,
    trace: decisions.map(({ rule, detail }) => ({ rule, detail })),
    executionAuthorized: false,
  };
}
