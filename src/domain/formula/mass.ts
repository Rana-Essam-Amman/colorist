/**
 * Deterministic mass arithmetic for salon formula planning.
 *
 * All masses are integer milligrams. This module performs arithmetic only;
 * it does not select products, oxidants, ratios, or chemical procedures.
 */

export type Milligrams = number;

export interface MixingRatio {
  /** Number of ratio parts represented by the color product. */
  readonly colorParts: number;
  /** Number of ratio parts represented by the oxidant. */
  readonly oxidantParts: number;
}

export interface MixtureMass {
  readonly colorMassMg: Milligrams;
  readonly oxidantMassMg: Milligrams;
  readonly totalMassMg: Milligrams;
  readonly ratio: MixingRatio;
}

export type FormulaMathErrorCode =
  | "INVALID_COLOR_MASS"
  | "INVALID_RATIO"
  | "RESULT_OUT_OF_RANGE";

export class FormulaMathError extends Error {
  public readonly code: FormulaMathErrorCode;

  public constructor(code: FormulaMathErrorCode, message: string) {
    super(message);
    this.name = "FormulaMathError";
    this.code = code;
  }
}

function assertSafePositiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

/** Round a non-negative rational value to the nearest integer, ties upward. */
function divideRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

/**
 * Calculate oxidant mass from an explicitly supplied ratio.
 * Example: 60_000 mg color at 1:1.5 => 90_000 mg oxidant.
 */
export function calculateMixtureMass(
  colorMassMg: Milligrams,
  ratio: MixingRatio
): MixtureMass {
  if (!assertSafePositiveInteger(colorMassMg)) {
    throw new FormulaMathError(
      "INVALID_COLOR_MASS",
      "Color mass must be a positive safe integer number of milligrams."
    );
  }

  if (
    !assertSafePositiveInteger(ratio.colorParts) ||
    !assertSafePositiveInteger(ratio.oxidantParts)
  ) {
    throw new FormulaMathError(
      "INVALID_RATIO",
      "Both ratio parts must be positive safe integers."
    );
  }

  const numerator = BigInt(colorMassMg) * BigInt(ratio.oxidantParts);
  const denominator = BigInt(ratio.colorParts);
  const oxidantMassBigInt = divideRoundHalfUp(numerator, denominator);
  const totalMassBigInt = BigInt(colorMassMg) + oxidantMassBigInt;

  if (
    oxidantMassBigInt > BigInt(Number.MAX_SAFE_INTEGER) ||
    totalMassBigInt > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw new FormulaMathError(
      "RESULT_OUT_OF_RANGE",
      "The resulting mixture mass exceeds safe integer precision."
    );
  }

  return {
    colorMassMg,
    oxidantMassMg: Number(oxidantMassBigInt),
    totalMassMg: Number(totalMassBigInt),
    ratio: { ...ratio }
  };
}
