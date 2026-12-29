/**
 * Deterministic mass arithmetic using integer milligrams.
 * This module performs arithmetic and display conversion only; it does not
 * select products, oxidants, ratios, or chemical procedures.
 */
import { FormulaMathError } from "./mass-contract.js";
import type { MixingRatio, Milligrams, MixtureMass } from "./mass-contract.js";
export { FormulaMathError } from "./mass-contract.js";
export type { FormulaMathErrorCode, MixingRatio, Milligrams, MixtureMass } from "./mass-contract.js";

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

/** Exact display conversion: integer mg to a two-decimal gram string. */
export const formatMassGrams = (massMg: number): string => {
  if (!Number.isSafeInteger(massMg) || massMg < 0) throw new RangeError("Mass must be a non-negative safe integer in milligrams.");
  return (massMg / 1000).toFixed(2);
};
