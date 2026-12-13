export interface ManualBatchBreakdown {
  totalMixGrams: number;
  colorGrams: number;
  developerGrams: number;
}

/** Splits only a staff-entered total batch using the already-selected developer ratio. */
export function deriveManualBatchBreakdown(
  totalMixGrams: number | null,
  developerParts: 1 | 2
): ManualBatchBreakdown | null {
  if (totalMixGrams === null || !Number.isFinite(totalMixGrams) || totalMixGrams <= 0) return null;
  const colorGrams = totalMixGrams / (1 + developerParts);
  const developerGrams = totalMixGrams - colorGrams;
  return { totalMixGrams, colorGrams, developerGrams };
}
