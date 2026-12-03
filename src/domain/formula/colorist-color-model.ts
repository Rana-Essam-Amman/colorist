export type ColorBrand = "GENERIC" | "LILAX" | "ELGON";
export type ColorFamily = "BLUE" | "YELLOW" | "RED" | "GREEN" | "ORANGE" | "VIOLET" | "GREY" | "BROWN" | "BEIGE" | "GOLD" | "COPPER" | "MAHOGANY" | "ASH" | "RED_VIOLET";

export interface ParsedShade {
  code: string;
  level: number;
  levelLabel: string | null;
  reflection1: { code: string; label: string; family: ColorFamily | null } | null;
  reflection2: { code: string; label: string; family: ColorFamily | null } | null;
  natural: boolean;
}

const GENERIC_LEVELS: Readonly<Record<number, string>> = {
  2: "أسود",
  4: "بني",
  6: "أشقر غامق",
  8: "أشقر فاتح",
  9: "أشقر فاتح جداً",
  10: "أشقر فاتح جداً جداً",
  11: "بلاتيني",
};

const ELGON_LEVELS: Readonly<Record<number, string>> = {
  1: "أسود",
  3: "بني غامق",
  4: "بني",
  5: "بني فاتح",
  6: "أشقر غامق",
  7: "أشقر",
  8: "أشقر فاتح",
  9: "أشقر فاتح جداً",
  10: "بلاتيني",
};

interface ReflectionDefinition {
  label: string;
  family: ColorFamily | null;
}

const GENERIC_REFLECTIONS: Readonly<Record<string, ReflectionDefinition>> = {
  "0": { label: "طبيعي", family: null },
  "1": { label: "رمادي", family: "GREY" },
  "2": { label: "بنفسجي", family: "VIOLET" },
  "3": { label: "ذهبي", family: "YELLOW" },
  "4": { label: "نحاسي", family: "ORANGE" },
  "5": { label: "أحمر بنفسجي", family: "RED_VIOLET" },
  "6": { label: "أحمر", family: "RED" },
  "7": { label: "بني مطفي", family: "GREEN" },
  "8": { label: "أزرق", family: "BLUE" },
};

// Elgon mapping is transcribed from the official Elgon numbering guide.
// .2 Beige, .7 Violet and .8 Brown are intentionally not borrowed from GENERIC/LILAX.
const ELGON_REFLECTIONS: Readonly<Record<string, ReflectionDefinition>> = {
  "0": { label: "طبيعي", family: null },
  "1": { label: "رمادي / Ash", family: "ASH" },
  "2": { label: "Beige", family: "BEIGE" },
  "3": { label: "ذهبي / Golden", family: "GOLD" },
  "4": { label: "نحاسي / Copper", family: "COPPER" },
  "5": { label: "أحمر / Red", family: "RED" },
  "6": { label: "ماهوجني / Mahogany", family: "MAHOGANY" },
  "7": { label: "بنفسجي / Violet", family: "VIOLET" },
  "8": { label: "بني / Brown", family: "BROWN" },
};

export function normalizeBrand(value: unknown): ColorBrand | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return normalized === "GENERIC" || normalized === "LILAX" || normalized === "ELGON"
    ? normalized
    : null;
}

export function parseShadeCode(value: string, brand: ColorBrand): ParsedShade | null {
  const match = /^\s*(\d{1,2})(?:[./](\d{1,2}))?\s*$/.exec(value);
  const levelCode = match?.[1];
  if (levelCode === undefined) return null;

  const level = Number(levelCode);
  const reflectionDigits = match?.[2] ?? "";
  const definitions = brand === "ELGON" ? ELGON_REFLECTIONS : GENERIC_REFLECTIONS;
  const resolveReflection = (code: string) => {
    if (code.length === 0 || code === "0") return null;
    const definition = definitions[code];
    return definition === undefined
      ? { code, label: "UNKNOWN", family: null }
      : { code, label: definition.label, family: definition.family };
  };
  const firstDigit = reflectionDigits.charAt(0);
  const secondDigit = reflectionDigits.charAt(1);
  const natural = reflectionDigits === "0";
  const first = natural ? null : resolveReflection(firstDigit);
  const second = natural ? null : resolveReflection(secondDigit);

  return {
    code: value.trim().replace("/", "."),
    level,
    levelLabel: (brand === "ELGON" ? ELGON_LEVELS : GENERIC_LEVELS)[level] ?? null,
    reflection1: first,
    reflection2: second,
    natural,
  };
}

export function oppositeFamily(family: ColorFamily | null): ColorFamily | null {
  switch (family) {
    case "BLUE": return "ORANGE";
    case "ORANGE": return "BLUE";
    case "GREEN": return "RED";
    case "RED": return "GREEN";
    case "VIOLET": return "YELLOW";
    case "YELLOW": return "VIOLET";
    default: return null;
  }
}
