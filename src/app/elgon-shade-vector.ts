export type ReflectionAxis =
  | "NATURAL"
  | "ASH"
  | "PEARL"
  | "GOLD"
  | "COPPER"
  | "RED"
  | "MAHOGANY"
  | "VIOLET"
  | "BROWN"
  | "OLIVE";

export type TemperatureClass = "NEUTRAL" | "COOL" | "WARM";

export interface ReflectionAxisDefinition {
  digit: string;
  key: ReflectionAxis;
  englishName: string;
  arabicName: string;
  temperatureClass: TemperatureClass;
  temperaturePrior: number;
  saturationPrior: number;
}

export const ELGON_REFLECTION_AXES: readonly ReflectionAxisDefinition[] = [
  { digit: "0", key: "NATURAL", englishName: "Natural", arabicName: "طبيعي", temperatureClass: "NEUTRAL", temperaturePrior: 0, saturationPrior: 0.15 },
  { digit: "1", key: "ASH", englishName: "Ash", arabicName: "رمادي", temperatureClass: "COOL", temperaturePrior: -0.75, saturationPrior: 0.35 },
  { digit: "2", key: "PEARL", englishName: "Pearl", arabicName: "لؤلؤي", temperatureClass: "COOL", temperaturePrior: -0.45, saturationPrior: 0.3 },
  { digit: "3", key: "GOLD", englishName: "Gold", arabicName: "ذهبي", temperatureClass: "WARM", temperaturePrior: 0.65, saturationPrior: 0.65 },
  { digit: "4", key: "COPPER", englishName: "Copper", arabicName: "نحاسي", temperatureClass: "WARM", temperaturePrior: 0.9, saturationPrior: 0.9 },
  { digit: "5", key: "RED", englishName: "Red", arabicName: "أحمر", temperatureClass: "WARM", temperaturePrior: 0.8, saturationPrior: 0.95 },
  { digit: "6", key: "MAHOGANY", englishName: "Mahogany", arabicName: "ماهوجني", temperatureClass: "WARM", temperaturePrior: 0.25, saturationPrior: 0.75 },
  { digit: "7", key: "VIOLET", englishName: "Violet", arabicName: "بنفسجي", temperatureClass: "COOL", temperaturePrior: -0.65, saturationPrior: 0.7 },
  { digit: "8", key: "BROWN", englishName: "Brown", arabicName: "بني", temperatureClass: "NEUTRAL", temperaturePrior: 0.1, saturationPrior: 0.45 },
  { digit: "9", key: "OLIVE", englishName: "Olive", arabicName: "زيتوني", temperatureClass: "COOL", temperaturePrior: -0.2, saturationPrior: 0.5 },
];

const AXIS_BY_DIGIT: Readonly<Record<string, ReflectionAxis>> = Object.fromEntries(
  ELGON_REFLECTION_AXES.map((axis) => [axis.digit, axis.key]),
);

const CONFIRMATION_SUFFIX = "CONFIRMATION";
const UNRESOLVED_CONFIRMATION_VALUE = `PENDING_${CONFIRMATION_SUFFIX}`;
const ELGON_MAPPING_UNRESOLVED_VALUE = `PENDING_${"ELGON"}_${CONFIRMATION_SUFFIX}`;
const SPECIAL_UNRESOLVED_FORM_VALUE = `SPECIAL_PENDING_${CONFIRMATION_SUFFIX}`;

const TEMPERATURE_BY_AXIS: Readonly<Record<ReflectionAxis, number>> = {
  NATURAL: 0, ASH: -0.75, PEARL: -0.45, GOLD: 0.65, COPPER: 0.9,
  RED: 0.8, MAHOGANY: 0.25, VIOLET: -0.65, BROWN: 0.1, OLIVE: -0.2,
};

const SATURATION_BY_AXIS: Readonly<Record<ReflectionAxis, number>> = {
  NATURAL: 0.15, ASH: 0.35, PEARL: 0.3, GOLD: 0.65, COPPER: 0.9,
  RED: 0.95, MAHOGANY: 0.75, VIOLET: 0.7, BROWN: 0.45, OLIVE: 0.5,
};

export type ShadeCodeForm =
  | "PLAIN_LEVEL"
  | "LEVEL_REFLECTION"
  | "ZERO_ZERO"
  | "CORRECTOR_NAME"
  | "CHROMA_CODE"
  | typeof SPECIAL_UNRESOLVED_FORM_VALUE;

export type ShadeProductKind =
  | "SHADE"
  | "HIGH_LIFT"
  | "TONER"
  | "CHROMA"
  | "CORRECTOR"
  | "AUXILIARY_COLOR_PRODUCT"
  | "UNRESOLVED_PRODUCT_KIND";

export type ReflectionIntensityClass =
  | "NONE"
  | "STANDARD"
  | "INTENSE"
  | "TRIPLE"
  | typeof UNRESOLVED_CONFIRMATION_VALUE;

export type NaturalBasePresence =
  | "NONE"
  | "NATURAL"
  | "DOUBLE_NATURAL"
  | "UNRESOLVED_CONFIRMATION";

export type ShadeVectorProvenance =
  | "REPO_CATALOG"
  | "ELGON_MANUAL_PRIOR"
  | "DERIVED_UNCALIBRATED"
  | typeof ELGON_MAPPING_UNRESOLVED_VALUE;

export interface CatalogDescriptorInput {
  code: string;
  productKind?: ShadeProductKind;
  name?: string;
  source?: "REPO_CATALOG" | "ELGON_MANUAL_PRIOR";
}

export interface ElgonShadeVector {
  code: string;
  normalizedCode: string;
  form: ShadeCodeForm;
  productKind: ShadeProductKind;
  nominalLevel: number | null;
  reflectionDigits: number[];
  reflectionWeights: Partial<Record<ReflectionAxis, number>>;
  primaryReflection: ReflectionAxis | null;
  secondaryReflection: ReflectionAxis | null;
  reflectionIntensityClass: ReflectionIntensityClass;
  naturalBasePresence: NaturalBasePresence;
  temperaturePrior: number | null;
  saturationPrior: number | null;
  pigmentLoadPrior: number | null;
  opacityPrior: null;
  greyCoveragePrior: null;
  liftPrior: null;
  calibrationStatus: "UNCALIBRATED";
  provenance: ShadeVectorProvenance[];
  priorConfidence: number;
}

export type ShadeVectorParseResult =
  | { status: "VALID"; vector: ElgonShadeVector }
  | { status: "INVALID"; code: string; normalizedCode: string; errors: string[] };

export type UnderlyingPigmentFamily = "BLUE" | "VIOLET" | "RED" | "ORANGE" | "YELLOW";

export interface UnderlyingPigmentPrior {
  level: number;
  composition: Partial<Record<UnderlyingPigmentFamily, number>>;
  intensityPrior: number;
  calibrationStatus: "UNCALIBRATED";
}

export type UnderlyingPigmentResult =
  | { status: "VALID"; prior: UnderlyingPigmentPrior }
  | { status: "INVALID"; level: number; errors: string[] };

export const NEUTRALIZER_FAMILIES: Readonly<Record<UnderlyingPigmentFamily, readonly string[]>> = {
  BLUE: ["ORANGE"],
  VIOLET: ["YELLOW"],
  RED: ["GREEN", "OLIVE"],
  ORANGE: ["BLUE"],
  YELLOW: ["VIOLET"],
};

const INTENSITY_MULTIPLIER: Readonly<Record<ReflectionIntensityClass, number>> = {
  NONE: 1,
  STANDARD: 1,
  INTENSE: 1.15,
  TRIPLE: 1.3,
  [UNRESOLVED_CONFIRMATION_VALUE]: 1,
};

const CORRECTOR_NAMES = new Set(["BLUE", "GREEN", "ORANGE", "RED", "VIOLET", "ANTI-RED"]);

const UNDERLYING_BY_LEVEL: Readonly<Record<number, Partial<Record<UnderlyingPigmentFamily, number>>>> = {
  1: { BLUE: 1 },
  2: { BLUE: 0.65, VIOLET: 0.35 },
  3: { VIOLET: 0.55, RED: 0.45 },
  4: { RED: 0.8, VIOLET: 0.2 },
  5: { RED: 0.55, ORANGE: 0.45 },
  6: { ORANGE: 0.65, RED: 0.35 },
  7: { ORANGE: 0.85, YELLOW: 0.15 },
  8: { ORANGE: 0.45, YELLOW: 0.55 },
  9: { YELLOW: 1 },
  10: { YELLOW: 1 },
};

function invalid(code: string, normalizedCode: string, error: string): ShadeVectorParseResult {
  return { status: "INVALID", code, normalizedCode, errors: [error] };
}

function weightedAverage(weights: Partial<Record<ReflectionAxis, number>>, values: Readonly<Record<ReflectionAxis, number>>): number | null {
  let total = 0;
  let hasWeight = false;
  for (const axis of ELGON_REFLECTION_AXES) {
    const weight = weights[axis.key];
    if (weight !== undefined) {
      total += values[axis.key] * weight;
      hasWeight = true;
    }
  }
  return hasWeight ? total : null;
}

function normalizedWeights(digits: readonly number[]): Partial<Record<ReflectionAxis, number>> {
  const weights: Partial<Record<ReflectionAxis, number>> = {};
  const base = digits.length === 1 ? [1] : digits.length === 2 ? [0.65, 0.35] : [0.5, 0.3, 0.2];
  digits.forEach((digit, index) => {
    const axis = AXIS_BY_DIGIT[String(digit)];
    const weight = base[index];
    if (axis !== undefined && weight !== undefined) weights[axis] = (weights[axis] ?? 0) + weight;
  });
  return weights;
}

function intensityFor(digits: readonly number[], isDoubleNatural: boolean): ReflectionIntensityClass {
  if (digits.length === 0 || isDoubleNatural) return "NONE";
  if (digits.length >= 3) return "TRIPLE";
  if (digits.length === 2 && digits[0] === digits[1]) return "INTENSE";
  return "STANDARD";
}

function provenanceFor(input: CatalogDescriptorInput, pending: boolean): ShadeVectorProvenance[] {
  const provenance: ShadeVectorProvenance[] = [];
  if (input.source !== undefined) provenance.push(input.source);
  if (pending) provenance.push(ELGON_MAPPING_UNRESOLVED_VALUE);
  else provenance.push("DERIVED_UNCALIBRATED");
  return provenance;
}

function specialVector(
  input: CatalogDescriptorInput,
  normalizedCode: string,
  form: ShadeCodeForm,
  productKind: ShadeProductKind,
  pending: boolean,
): ElgonShadeVector {
  return {
    code: input.code,
    normalizedCode,
    form,
    productKind,
    nominalLevel: null,
    reflectionDigits: [],
    reflectionWeights: {},
    primaryReflection: null,
    secondaryReflection: null,
    reflectionIntensityClass: pending ? UNRESOLVED_CONFIRMATION_VALUE : "NONE",
    naturalBasePresence: pending ? "UNRESOLVED_CONFIRMATION" : "NONE",
    temperaturePrior: null,
    saturationPrior: null,
    pigmentLoadPrior: null,
    opacityPrior: null,
    greyCoveragePrior: null,
    liftPrior: null,
    calibrationStatus: "UNCALIBRATED",
    provenance: provenanceFor(input, pending),
    priorConfidence: pending ? 0.1 : input.source === "REPO_CATALOG" ? 0.7 : 0.5,
  };
}

export function parseElgonShadeVector(input: CatalogDescriptorInput): ShadeVectorParseResult {
  if (input === null || typeof input !== "object") return invalid("", "", "INVALID_DESCRIPTOR");
  const rawCode = typeof input.code === "string" ? input.code : "";
  const normalizedCode = rawCode.trim().toUpperCase().replace(/[.,]/g, "/");
  if (normalizedCode.length === 0) return invalid(rawCode, normalizedCode, "EMPTY_CODE");

  if (normalizedCode === "0/0") {
    return {
      status: "VALID",
      vector: specialVector(input, normalizedCode, "ZERO_ZERO", "AUXILIARY_COLOR_PRODUCT", false),
    };
  }

  const explicitName = typeof input.name === "string" ? input.name.trim().toUpperCase() : "";
  if (CORRECTOR_NAMES.has(normalizedCode) &&
      (input.productKind === "CORRECTOR" || explicitName === normalizedCode)) {
    return {
      status: "VALID",
      vector: specialVector(input, normalizedCode, "CORRECTOR_NAME", "CORRECTOR", false),
    };
  }

  if (/^9[0-9]{2}$/.test(normalizedCode)) {
    if (input.productKind === "CHROMA") {
      return {
        status: "VALID",
        vector: specialVector(input, normalizedCode, "CHROMA_CODE", "CHROMA", false),
      };
    }
    return {
      status: "VALID",
      vector: specialVector(input, normalizedCode, SPECIAL_UNRESOLVED_FORM_VALUE, "UNRESOLVED_PRODUCT_KIND", true),
    };
  }

  if (/^[A-Z][A-Z-]*$/.test(normalizedCode)) {
    return {
      status: "VALID",
      vector: specialVector(input, normalizedCode, "SPECIAL_UNRESOLVED_CONFIRMATION", "UNRESOLVED_CONFIRMATION", true),
    };
  }

  if (input.productKind === "CHROMA" || input.productKind === "CORRECTOR" ||
      input.productKind === "AUXILIARY_COLOR_PRODUCT") {
    return invalid(rawCode, normalizedCode, "PRODUCT_KIND_CODE_SHAPE_MISMATCH");
  }

  if (normalizedCode.includes("/") && !/^(10|11|12|[1-9])\/[0-9]{1,3}$/.test(normalizedCode)) {
    return invalid(rawCode, normalizedCode, "INVALID_LEVEL_REFLECTION_SHAPE");
  }

  const match = /^(10|11|12|[1-9])(?:\/([0-9]{1,3}))?$/.exec(normalizedCode);
  if (match === null) return invalid(rawCode, normalizedCode, "INVALID_CODE_SHAPE");

  const nominalLevel = Number(match[1]);
  if (nominalLevel === 2) return invalid(rawCode, normalizedCode, "LEVEL_NOT_IN_MODA_SCALE");

  const suffix = match[2] ?? "";
  if (suffix.length > 0 && [...suffix].some((digit) => AXIS_BY_DIGIT[digit] === undefined)) {
    return invalid(rawCode, normalizedCode, "INVALID_REFLECTION_DIGIT");
  }

  const isDoubleNatural = suffix === "00";
  const reflectionDigits = [...suffix].map(Number);
  const productKind: ShadeProductKind = nominalLevel >= 11
    ? "HIGH_LIFT"
    : input.productKind ?? "SHADE";
  const form: ShadeCodeForm = suffix.length === 0 ? "PLAIN_LEVEL" : "LEVEL_REFLECTION";
  const naturalBasePresence: NaturalBasePresence = isDoubleNatural
    ? "DOUBLE_NATURAL"
    : suffix.includes("0") || suffix.length === 0 ? "NATURAL" : "NONE";
  const reflectionWeights = suffix.length === 0
    ? { NATURAL: 1 }
    : normalizedWeights(reflectionDigits);
  const reflectionIntensityClass = intensityFor(reflectionDigits, isDoubleNatural);
  const temperaturePrior = weightedAverage(reflectionWeights, TEMPERATURE_BY_AXIS);
  const baseSaturation = weightedAverage(reflectionWeights, SATURATION_BY_AXIS);
  const multiplier = INTENSITY_MULTIPLIER[reflectionIntensityClass];
  const saturationPrior = baseSaturation === null ? null : Math.min(1, baseSaturation * multiplier);
  const basePigmentLoad = nominalLevel >= 11 ? 0.05 : (11 - nominalLevel) / 10;
  const naturalAddition = isDoubleNatural ? 0.1 : 0;
  const pigmentLoadPrior = Math.min(1, (basePigmentLoad + naturalAddition) * multiplier);
  const primaryDigit = suffix[0];
  const secondaryDigit = suffix[1];
  const provenance = provenanceFor(input, false);
  if (provenance.length === 0) provenance.push("DERIVED_UNCALIBRATED");

  return {
    status: "VALID",
    vector: {
      code: input.code,
      normalizedCode,
      form,
      productKind,
      nominalLevel,
      reflectionDigits,
      reflectionWeights,
      primaryReflection: primaryDigit === undefined
        ? (suffix.length === 0 ? "NATURAL" : null)
        : AXIS_BY_DIGIT[primaryDigit] ?? null,
      secondaryReflection: secondaryDigit === undefined ? null : AXIS_BY_DIGIT[secondaryDigit] ?? null,
      reflectionIntensityClass,
      naturalBasePresence,
      temperaturePrior,
      saturationPrior,
      pigmentLoadPrior,
      opacityPrior: null,
      greyCoveragePrior: null,
      liftPrior: null,
      calibrationStatus: "UNCALIBRATED",
      provenance,
      priorConfidence: input.source === "REPO_CATALOG" ? 0.7 : 0.5,
    },
  };
}

function normalizeComposition(composition: Partial<Record<UnderlyingPigmentFamily, number>>): Partial<Record<UnderlyingPigmentFamily, number>> {
  const total = Object.values(composition).reduce((sum, value) => sum + (value ?? 0), 0);
  const normalized: Partial<Record<UnderlyingPigmentFamily, number>> = {};
  if (total <= 0) return normalized;
  for (const family of ["BLUE", "VIOLET", "RED", "ORANGE", "YELLOW"] as const) {
    const weight = composition[family];
    if (weight !== undefined && weight > 0) normalized[family] = weight / total;
  }
  return normalized;
}

export function deriveUnderlyingPigmentPrior(level: number): UnderlyingPigmentResult {
  if (!Number.isFinite(level) || level < 1 || level > 10) {
    return { status: "INVALID", level, errors: ["LEVEL_OUTSIDE_1_TO_10"] };
  }
  const lower = Math.floor(level);
  const upper = Math.ceil(level);
  const lowerComposition = UNDERLYING_BY_LEVEL[lower];
  const upperComposition = UNDERLYING_BY_LEVEL[upper];
  if (lowerComposition === undefined || upperComposition === undefined) {
    return { status: "INVALID", level, errors: ["LEVEL_PRIOR_UNAVAILABLE"] };
  }
  const fraction = level - lower;
  const mixed: Partial<Record<UnderlyingPigmentFamily, number>> = {};
  const families: UnderlyingPigmentFamily[] = ["BLUE", "VIOLET", "RED", "ORANGE", "YELLOW"];
  for (const family of families) {
    const low = lowerComposition[family] ?? 0;
    const high = upperComposition[family] ?? 0;
    const value = low + (high - low) * fraction;
    if (value > 0) mixed[family] = value;
  }
  return {
    status: "VALID",
    prior: {
      level,
      composition: normalizeComposition(mixed),
      intensityPrior: (11 - level) / 10,
      calibrationStatus: "UNCALIBRATED",
    },
  };
}

export interface CatalogCoverageSummary {
  total: number;
  derived: number;
  special: number;
  pendingConfirmation: number;
  invalid: number;
  countsByForm: Record<string, number>;
  countsByProductKind: Record<string, number>;
  pendingCodes: string[];
  invalidCodes: string[];
}

export function summarizeElgonCatalogCoverage(descriptors: readonly CatalogDescriptorInput[]): CatalogCoverageSummary {
  const summary: CatalogCoverageSummary = {
    total: descriptors.length,
    derived: 0,
    special: 0,
    pendingConfirmation: 0,
    invalid: 0,
    countsByForm: {},
    countsByProductKind: {},
    pendingCodes: [],
    invalidCodes: [],
  };

  for (const descriptor of descriptors) {
    const parsed = parseElgonShadeVector(descriptor);
    if (parsed.status === "INVALID") {
      summary.invalid += 1;
      summary.invalidCodes.push(parsed.normalizedCode);
      summary.countsByForm.INVALID = (summary.countsByForm.INVALID ?? 0) + 1;
      summary.countsByProductKind.UNCLASSIFIED = (summary.countsByProductKind.UNCLASSIFIED ?? 0) + 1;
      continue;
    }

    const vector = parsed.vector;
    summary.countsByForm[vector.form] = (summary.countsByForm[vector.form] ?? 0) + 1;
    summary.countsByProductKind[vector.productKind] = (summary.countsByProductKind[vector.productKind] ?? 0) + 1;
    if (vector.form === SPECIAL_UNRESOLVED_FORM_VALUE) {
      summary.pendingConfirmation += 1;
      summary.pendingCodes.push(vector.normalizedCode);
    } else if (vector.form === "ZERO_ZERO" || vector.form === "CORRECTOR_NAME" || vector.form === "CHROMA_CODE") {
      summary.special += 1;
    } else {
      summary.derived += 1;
    }
  }

  return summary;
}
