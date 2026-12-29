export type ElgonReflection =
  | "NATURAL"
  | "ASH"
  | "BEIGE"
  | "GOLDEN"
  | "COPPER"
  | "RED"
  | "MAHOGANY"
  | "VIOLET"
  | "BROWN"
  | "OLIVE";

export interface KnownElgonShadeCode {
  status: "KNOWN";
  originalCode: string;
  level: number;
  primaryReflection: ElgonReflection | null;
  secondaryReflection: ElgonReflection | null;
}

export interface UnknownElgonShadeCode {
  status: "UNKNOWN";
  originalCode: string;
  reason: "INVALID_FORMAT" | "UNDEFINED_LEVEL_2" | "UNSUPPORTED_LEVEL" | "UNSUPPORTED_REFLECTION" | "UNLISTED_HIGH_LIFT_SHADE" | "UNSCOPED_PRODUCT_LINE";
}

export type ElgonShadeCodeResult = KnownElgonShadeCode | UnknownElgonShadeCode;

const REFLECTIONS: Readonly<Record<string, ElgonReflection>> = {
  "0": "NATURAL",
  "1": "ASH",
  "2": "BEIGE",
  "3": "GOLDEN",
  "4": "COPPER",
  "5": "RED",
  "6": "MAHOGANY",
  "7": "VIOLET",
  "8": "BROWN",
  "9": "OLIVE",
};

const SUPPORTED_LEVELS = new Set([1, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
const MODA_STYLING_LEVEL_12_CODES = new Set(["0", "1", "11", "13", "17", "72"]);

/** Moda&Styling-only Elgon catalogue parser; it does not alter the protected AWR-019 analyzer. */
export function interpretElgonShadeCode(value: string, productLine?: "MODA_STYLING"): ElgonShadeCodeResult {
  const originalCode = value.trim();
  if (productLine !== "MODA_STYLING") {
    return { status: "UNKNOWN", originalCode, reason: "UNSCOPED_PRODUCT_LINE" };
  }
  const match = /^(12|11|10|[1-9])(?:[.,/](\d{1,2}))?$/.exec(originalCode);
  if (!match) return { status: "UNKNOWN", originalCode, reason: "INVALID_FORMAT" };

  const level = Number(match[1]);
  if (level === 2) return { status: "UNKNOWN", originalCode, reason: "UNDEFINED_LEVEL_2" };
  if (!SUPPORTED_LEVELS.has(level)) {
    return { status: "UNKNOWN", originalCode, reason: "UNSUPPORTED_LEVEL" };
  }

  const reflectionDigits = match[2] ?? "";
  if (level === 12 && !MODA_STYLING_LEVEL_12_CODES.has(reflectionDigits)) {
    return { status: "UNKNOWN", originalCode, reason: "UNLISTED_HIGH_LIFT_SHADE" };
  }
  const primaryDigit = reflectionDigits.charAt(0);
  const secondaryDigit = reflectionDigits.charAt(1);
  const primaryReflection = primaryDigit === "" ? null : REFLECTIONS[primaryDigit];
  const secondaryReflection = secondaryDigit === "" ? null : REFLECTIONS[secondaryDigit];
  if ((primaryDigit !== "" && primaryReflection === undefined) ||
      (secondaryDigit !== "" && secondaryReflection === undefined)) {
    return { status: "UNKNOWN", originalCode, reason: "UNSUPPORTED_REFLECTION" };
  }

  return {
    status: "KNOWN",
    originalCode,
    level,
    primaryReflection: primaryReflection ?? null,
    secondaryReflection: secondaryReflection ?? null,
  };
}
