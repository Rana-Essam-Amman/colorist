export type ShampooHairHue = "ORANGE" | "DARK_YELLOW" | "PALE_YELLOW" | "YELLOW" | "OTHER" | "UNKNOWN";
export type ShampooPigment = "BLUE" | "VIOLET" | "RED" | "YELLOW" | "GREEN";

export interface ShampooCorrectionInput {
  brand: "ELGON";
  currentHairHue: ShampooHairHue;
  targetFinish: "PLATINUM" | "OTHER";
  /** Raw ingredient declaration copied from an Elgon manufacturer page or package. */
  inci: string;
  /** The caller must identify whether the INCI came from an applicable Elgon source. */
  ingredientEvidence: "MANUFACTURER_SOURCE" | "PACKAGE_LABEL" | "UNVERIFIED";
  /** A descriptive strength supplied by the consultation; never treated as a dose. */
  pigmentStrength: "LIGHT" | "STANDARD" | "STRONG" | "UNKNOWN";
}

export interface ShampooCorrectionResult {
  status: "RECOMMENDATION_ALLOWED" | "REJECTED_OLIVE_RISK" | "REJECTED_TONE_MISMATCH" | "BLOCKED_PRELIGHTENING" | "BLOCKED_UNKNOWN";
  pigments: ShampooPigment[];
  unknownColorants: string[];
  oliveRisk: boolean;
  reasons: string[];
  executionAuthorized: false;
  trace: Array<{ rule: "AWR-050" | "AWR-051" | "AWR-052" | "AWR-053"; detail: string }>;
}

function detectPigments(inci: string): ShampooPigment[] {
  const normalized = inci.toUpperCase();
  const pigments: ShampooPigment[] = [];
  if (/ACID BLUE\s*9|CI\s*42090|BRILLIANT BLUE FCF|FD&C BLUE\s*1/.test(normalized)) pigments.push("BLUE");
  if (/ACID VIOLET\s*43|CI\s*60730/.test(normalized)) pigments.push("VIOLET");
  if (/ACID RED|CI\s*\d+[^,]*(?:RED)|RED\s*\d+/.test(normalized)) pigments.push("RED");
  if (/ACID YELLOW|CI\s*\d+[^,]*(?:YELLOW)|YELLOW\s*\d+/.test(normalized)) pigments.push("YELLOW");
  if (/ACID GREEN|CI\s*\d+[^,]*(?:GREEN)|GREEN\s*\d+/.test(normalized)) pigments.push("GREEN");
  return [...new Set(pigments)];
}

/**
 * Educational, Elgon-scoped consultation guard. It never selects a SKU, dose,
 * processing time, or chemical procedure. Ingredient claims remain bounded by
 * the supplied evidence status; a user-supplied INCI string is not self-verifying.
 */
export function evaluateShampooCorrection(input: ShampooCorrectionInput): ShampooCorrectionResult {
  const inci = typeof input.inci === "string" ? input.inci : "";
  const pigments = detectPigments(inci);
  const colorIndexCodes = Array.from(inci.toUpperCase().matchAll(/\bCI\s*(\d{5})\b/g), (match) => match[1] ?? "");
  const unknownColorants = [...new Set(colorIndexCodes.filter((code) => !["42090", "60730"].includes(code)))];
  const sourceKnown = input.brand === "ELGON" && inci.trim().length > 0 &&
    (input.ingredientEvidence === "MANUFACTURER_SOURCE" || input.ingredientEvidence === "PACKAGE_LABEL");
  const ingredientKnown = sourceKnown && pigments.length > 0 && unknownColorants.length === 0;
  const hasBlue = pigments.includes("BLUE");
  const hasViolet = pigments.includes("VIOLET");
  const orangeOrDarkYellow = input.currentHairHue === "ORANGE" || input.currentHairHue === "DARK_YELLOW";
  const oliveRisk = sourceKnown && hasBlue && (
    input.currentHairHue === "ORANGE" ||
    input.currentHairHue === "DARK_YELLOW" ||
    input.currentHairHue === "YELLOW" ||
    input.currentHairHue === "PALE_YELLOW"
  );
  const reasons: string[] = [];
  let status: ShampooCorrectionResult["status"] = "BLOCKED_UNKNOWN";

  if (!ingredientKnown) {
    reasons.push("تركيبة INCI أو مصدرها غير مثبت؛ لا يجوز افتراض أصباغ الشامبو.");
  }
  if (oliveRisk) {
    reasons.push("وجود صباغ أزرق مع بقايا أصفر قد ينتج انعكاساً أخضر/زيتونياً؛ يُرفض الاقتراح.");
    status = "REJECTED_OLIVE_RISK";
  }
  if (sourceKnown && orangeOrDarkYellow && (hasViolet || hasBlue) && !oliveRisk) {
    reasons.push("AWR-051: يُرفض الشامبو البنفسجي/الفضي على البرتقالي أو الأصفر الغامق.");
    status = "REJECTED_TONE_MISMATCH";
  }
  if (status !== "REJECTED_OLIVE_RISK" && status !== "REJECTED_TONE_MISMATCH" && !ingredientKnown) {
    status = "BLOCKED_UNKNOWN";
  } else if (status !== "REJECTED_OLIVE_RISK" && status !== "REJECTED_TONE_MISMATCH" &&
      input.targetFinish === "PLATINUM" &&
      input.currentHairHue !== "PALE_YELLOW") {
    reasons.push("AWR-053: البلاتيني يتطلب الوصول أولاً إلى أصفر فاتح جداً؛ التصحيح لا يعوّض التفتيح.");
    status = "BLOCKED_PRELIGHTENING";
  } else if (status !== "REJECTED_OLIVE_RISK" && status !== "REJECTED_TONE_MISMATCH" &&
      ingredientKnown &&
      input.currentHairHue === "PALE_YELLOW" &&
      hasViolet &&
      !hasBlue &&
      input.pigmentStrength === "LIGHT") {
    reasons.push("أصفر فاتح جداً + صباغ بنفسجي خفيف دون أزرق مثبت: يسمح بتصحيح تعليمي حذر وفق تعليمات المنتج.");
    status = "RECOMMENDATION_ALLOWED";
  } else if (status !== "REJECTED_OLIVE_RISK" && status !== "REJECTED_TONE_MISMATCH") {
    reasons.push("لا تتوفر شروط كافية للسماح بالاقتراح؛ النتيجة UNKNOWN/BLOCKED.");
    status = "BLOCKED_UNKNOWN";
  }

  const trace: ShampooCorrectionResult["trace"] = [
    {
      rule: "AWR-052",
      detail: ingredientKnown
        ? `تحليل INCI: الأصباغ المكتشفة = ${pigments.join("، ")}؛ مصدر التركيبة = ${input.ingredientEvidence}.`
        : unknownColorants.length > 0
          ? `تحليل INCI = UNKNOWN؛ رموز ألوان غير مصنفة = ${unknownColorants.join("، ")}.`
          : "تحليل INCI = UNKNOWN؛ التركيبة أو مصدرها غير مثبت، ولا يجوز افتراض صبغة زرقاء أو بنفسجية.",
    },
    {
      rule: "AWR-050",
      detail: !sourceKnown
        ? "صبغة الشامبو غير مثبتة؛ لا يمكن تقرير وجود الأزرق."
        : hasBlue
        ? oliveRisk
          ? "تم رصد صباغ أزرق مع لون شعر يحتوي أصفر؛ تحذير احتمال الأخضر الزيتوني ورفض الاقتراح."
          : "تم رصد صباغ أزرق؛ لا يُسجل خطر الزيتوني دون وجود أصفر ظاهر في الشعر."
        : "لم يُثبت وجود صباغ أزرق في INCI؛ لا يُفترض أن كل شامبو بنفسجي يحتوي أزرق.",
    },
    {
      rule: "AWR-051",
      detail: sourceKnown && orangeOrDarkYellow && (hasViolet || hasBlue)
        ? "رفض الشامبو البنفسجي/الفضي على الشعر البرتقالي أو الأصفر الغامق."
        : "فحص منع الشامبو البنفسجي/الفضي على البرتقالي أو الأصفر الغامق: لا ينطبق على الحالة المدخلة.",
    },
    {
      rule: "AWR-053",
      detail: input.targetFinish === "PLATINUM"
        ? input.currentHairHue === "PALE_YELLOW"
          ? "الشعر أصفر فاتح جداً؛ يمكن تقييم تصحيح خفيف فقط بعد ثبوت التركيبة."
          : "البلاتيني محجوب: يلزم الوصول أولاً إلى أصفر فاتح جداً؛ الشامبو لا يفتح الشعر البرتقالي."
        : "الهدف ليس بلاتينياً؛ لم يُطلب شرط التفتيح المسبق الخاص بالبلاتيني.",
    },
  ];

  return { status, pigments, unknownColorants, oliveRisk, reasons, executionAuthorized: false, trace };
}
