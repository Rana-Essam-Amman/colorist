export const TARGET_REFLECTION_FAMILIES = [
  "ASH", "BEIGE", "BLUE", "COPPER", "GOLD", "GREEN", "NATURAL", "RED", "VIOLET",
] as const;
export const TARGET_SHINE_LEVELS = ["LOW", "MEDIUM", "HIGH", "UNKNOWN"] as const;

export interface TargetIntensityRange { min: number; max: number; }
export interface TargetAppearance {
  primaryReflectionFamily: (typeof TARGET_REFLECTION_FAMILIES)[number];
  primaryIntensityPercent: TargetIntensityRange;
  secondaryReflectionFamily: (typeof TARGET_REFLECTION_FAMILIES)[number] | null;
  secondaryIntensityPercent: number | null;
  shine: (typeof TARGET_SHINE_LEVELS)[number];
}
export interface TargetAppearanceValidationError {
  code: "INPUT_NOT_OBJECT" | "UNKNOWN_FIELD" | "REQUIRED_FIELD_ABSENT" |
    "INVALID_TYPE" | "INVALID_ENUM_VALUE" | "NUMBER_OUT_OF_RANGE" |
    "INTENSITY_RANGE_INVALID" | "DUPLICATE_REFLECTION_FAMILY";
  path: string;
}
export interface TargetAppearanceValidation { valid: boolean; errors: TargetAppearanceValidationError[]; }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function knownFamily(value: string): boolean {
  return TARGET_REFLECTION_FAMILIES.some((family) => family === value);
}
function knownShine(value: string): boolean {
  return TARGET_SHINE_LEVELS.some((shine) => shine === value);
}
function isTargetAppearance(input: unknown): input is TargetAppearance {
  return validateTargetAppearance(input).valid;
}

export function validateTargetAppearance(input: unknown): TargetAppearanceValidation {
  const errors: TargetAppearanceValidationError[] = [];
  const add = (code: TargetAppearanceValidationError["code"], path: string): void => {
    errors.push({ code, path });
  };
  if (!isRecord(input)) {
    return { valid: false, errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }] };
  }
  const fields = [
    "primaryReflectionFamily", "primaryIntensityPercent",
    "secondaryReflectionFamily", "secondaryIntensityPercent", "shine",
  ] as const;
  for (const key of Object.keys(input)) {
    if (!fields.some((field) => field === key)) add("UNKNOWN_FIELD", key);
  }
  for (const key of fields) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) {
      add("REQUIRED_FIELD_ABSENT", key);
    }
  }
  const primary = input.primaryReflectionFamily;
  const secondary = input.secondaryReflectionFamily;
  if (typeof primary !== "string") add("INVALID_TYPE", "primaryReflectionFamily");
  else if (!knownFamily(primary)) add("INVALID_ENUM_VALUE", "primaryReflectionFamily");
  if (secondary !== null) {
    if (typeof secondary !== "string") add("INVALID_TYPE", "secondaryReflectionFamily");
    else if (!knownFamily(secondary)) add("INVALID_ENUM_VALUE", "secondaryReflectionFamily");
  }
  if (typeof primary === "string" && primary === secondary) {
    add("DUPLICATE_REFLECTION_FAMILY", "secondaryReflectionFamily");
  }
  const range = input.primaryIntensityPercent;
  if (!isRecord(range)) {
    add("INVALID_TYPE", "primaryIntensityPercent");
  } else {
    for (const key of Object.keys(range)) {
      if (key !== "min" && key !== "max") add("UNKNOWN_FIELD", "primaryIntensityPercent." + key);
    }
    for (const key of ["min", "max"] as const) {
      if (!Object.prototype.hasOwnProperty.call(range, key)) {
        add("REQUIRED_FIELD_ABSENT", "primaryIntensityPercent." + key);
      } else {
        const value = range[key];
        if (typeof value !== "number" || !Number.isFinite(value)) {
          add("INVALID_TYPE", "primaryIntensityPercent." + key);
        } else if (value < 0 || value > 100) {
          add("NUMBER_OUT_OF_RANGE", "primaryIntensityPercent." + key);
        }
      }
    }
    if (typeof range.min === "number" && typeof range.max === "number" && range.min > range.max) {
      add("INTENSITY_RANGE_INVALID", "primaryIntensityPercent");
    }
  }
  const secondaryIntensity = input.secondaryIntensityPercent;
  if (secondaryIntensity !== null) {
    if (typeof secondaryIntensity !== "number" || !Number.isFinite(secondaryIntensity)) {
      add("INVALID_TYPE", "secondaryIntensityPercent");
    } else if (secondaryIntensity < 0 || secondaryIntensity > 100) {
      add("NUMBER_OUT_OF_RANGE", "secondaryIntensityPercent");
    }
  }
  if (typeof input.shine !== "string") add("INVALID_TYPE", "shine");
  else if (!knownShine(input.shine)) add("INVALID_ENUM_VALUE", "shine");
  return { valid: errors.length === 0, errors };
}

export function createTargetAppearance(input: unknown): Readonly<TargetAppearance> {
  const validation = validateTargetAppearance(input);
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new Error(first ? first.code + ":" + first.path : "INVALID_TARGET_APPEARANCE");
  }
  if (!isTargetAppearance(input)) throw new Error("INVALID_TARGET_APPEARANCE");
  return Object.freeze(structuredClone(input));
}
