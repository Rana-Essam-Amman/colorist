export interface GeneralColorUnderstandingInput {
  tone: string;
  comparisonTones?: readonly string[];
}

export interface GeneralColorUnderstandingShade {
  code: string;
  level: number;
  dominantReflection: { code: string; label: string } | null;
  secondaryReflection: { code: string } | null;
  naturalNeutral: boolean;
}

export interface GeneralColorUnderstandingConflict {
  firstShade: string;
  secondShade: string;
  description: string;
}

export interface GeneralColorUnderstandingResult {
  status: "ANALYZED" | "INSUFFICIENT_DATA";
  shade: GeneralColorUnderstandingShade | null;
  conflicts: GeneralColorUnderstandingConflict[];
  explanation: string[];
  trace: Array<{ rule: "AWR-019"; detail: string }>;
}

function extractShadeCodes(value: string): string[] {
  const pattern = /(?:^|[^\d])((?:10|[1-9])(?:\.\d{1,2})?)(?=$|[^\d])/g;
  return Array.from(value.matchAll(pattern), (match) => match[1]).filter(
    (code): code is string => code !== undefined,
  );
}

function parseShade(code: string): GeneralColorUnderstandingShade | null {
  const match = /^(10|[1-9])(?:\.(\d{1,2}))?$/.exec(code);
  if (!match) return null;
  const levelCode = match[1];
  if (levelCode === undefined) return null;

  const reflectionDigits = match[2] ?? "";
  const naturalNeutral = reflectionDigits === "0";
  const dominantCode = reflectionDigits.length > 0 && !naturalNeutral
    ? reflectionDigits.charAt(0)
    : null;
  const secondaryCode = reflectionDigits.length > 1 ? reflectionDigits.charAt(1) : null;
  const dominantLabel = dominantCode === "1"
    ? "رمادي"
    : dominantCode === "4"
      ? "نحاسي"
      : dominantCode === null
        ? null
        : `انعكاس رقم ${dominantCode}`;

  return {
    code,
    level: Number(levelCode),
    dominantReflection: dominantCode === null ? null : { code: dominantCode, label: dominantLabel ?? "" },
    secondaryReflection: secondaryCode === null ? null : { code: secondaryCode },
    naturalNeutral,
  };
}

/**
 * Read-only interpretation layer. It never returns or changes formula amounts,
 * oxidant strength, or any Elgon calculation selector.
 */
export function analyzeGeneralColorUnderstanding(
  input: GeneralColorUnderstandingInput,
): GeneralColorUnderstandingResult {
  const primaryCodes = extractShadeCodes(input.tone);
  const primaryCode = primaryCodes.at(0);
  const primaryShade = primaryCode === undefined ? null : parseShade(primaryCode);
  const comparisonCodes = (input.comparisonTones ?? []).flatMap(extractShadeCodes);
  const allCodes = [...new Set([...primaryCodes, ...comparisonCodes])];
  const parsedShades = allCodes.map(parseShade).filter(
    (shade): shade is GeneralColorUnderstandingShade => shade !== null,
  );

  const greyShade = parsedShades.find((shade) => shade.dominantReflection?.code === "1");
  const copperShade = parsedShades.find((shade) => shade.dominantReflection?.code === "4");
  const conflicts: GeneralColorUnderstandingConflict[] =
    greyShade !== undefined && copperShade !== undefined && greyShade.code !== copperShade.code
      ? [{
          firstShade: greyShade.code,
          secondShade: copperShade.code,
          description: "تعارض انعكاس: رمادي (.1) مقابل نحاسي (.4).",
        }]
      : [];

  const explanation = primaryShade === null
    ? ["تعذّر تحليل المستوى والانعكاس؛ صيغة الدرجة الرقمية غير متاحة."]
    : [
        `المستوى ${primaryShade.level}: الرقم الأساسي يحدد الغمق والفتح؛ المستوى الأعلى أفتح والأدنى أغمق.`,
        primaryShade.dominantReflection === null
          ? "لا يوجد انعكاس مسيطر محدد في الدرجة."
          : `الانعكاس المسيطر هو .${primaryShade.dominantReflection.code} (${primaryShade.dominantReflection.label}).`,
        primaryShade.secondaryReflection === null
          ? "لا توجد لمسة انعكاس ثانوية محددة."
          : `الانعكاس .${primaryShade.secondaryReflection.code} لمسة ثانوية فوق الانعكاس المسيطر.`,
        primaryShade.naturalNeutral
          ? ".0 طبيعي: بدون انعكاس مسيطر، ويُستخدم لإلغاء انعكاس غير مرغوب أو بناء لون نظيف."
          : ".0 غير مطبق على الدرجة المدخلة.",
        ...(conflicts.length > 0 ? conflicts.map((conflict) => conflict.description) : ["لم يُكتشف تعارض بين الانعكاسات المقارنة."]),
      ];

  const trace = [
    {
      rule: "AWR-019" as const,
      detail: primaryShade === null
        ? "المستوى = UNKNOWN؛ لم تُحلل صيغة درجة رقمية."
        : `المستوى = ${primaryShade.level}; الأعلى أفتح والأدنى أغمق.`,
    },
    {
      rule: "AWR-019" as const,
      detail: primaryShade?.dominantReflection === null || primaryShade === null
        ? "ترتيب الانعكاس = لا يوجد انعكاس مسيطر قابل للتحليل."
        : `المسيطر = .${primaryShade.dominantReflection.code}; الثانوي = ${primaryShade.secondaryReflection === null ? "غير محدد" : `.${primaryShade.secondaryReflection.code}`}.`,
    },
    {
      rule: "AWR-019" as const,
      detail: primaryShade?.naturalNeutral
        ? ".0 = طبيعي؛ بدون انعكاس مسيطر، ويُستخدم لإلغاء انعكاس غير مرغوب أو بناء لون نظيف."
        : ".0 = طبيعي؛ الدرجة الحالية لا تستخدم رمز .0.",
    },
    {
      rule: "AWR-019" as const,
      detail: conflicts.length > 0
        ? conflicts.map((conflict) => conflict.description).join(" ")
        : "فحص التعارضات = لا يوجد تعارض مكتشف في الدرجات المقارنة المدخلة.",
    },
  ];

  return {
    status: primaryShade === null ? "INSUFFICIENT_DATA" : "ANALYZED",
    shade: primaryShade,
    conflicts,
    explanation,
    trace,
  };
}
