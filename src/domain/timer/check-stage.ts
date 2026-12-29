import type { GreyCoverageBand, Porosity } from "../diagnosis/client-diagnosis-types.js";

export interface CheckStageSignals {
  greyPercentages: readonly (number | null)[];
  greyCoverageBands: readonly (GreyCoverageBand | null | undefined)[];
  rootsLevel: number | null;
  endsLevel: number | null;
  rootsShadeCode: string | null;
  endsShadeCode: string | null;
  porosities: readonly Porosity[];
}

export interface FormulaCheckStage {
  check_after_minutes: number | null;
  check_message: string;
  check_required: boolean;
}

/**
 * Creates a salon observation reminder only. The midpoint is inherited from
 * the existing processing timer convention; it is not a chemical instruction.
 */
export function deriveFormulaCheckStage(
  signals: CheckStageSignals,
  processingMinutes: number
): FormulaCheckStage {
  const highGrey = signals.greyPercentages.some((value) => value !== null && value > 50) ||
    signals.greyCoverageBands.some((band) => band === "41-70" || band === "71-100");
  const levelBand = signals.rootsLevel !== null && signals.endsLevel !== null &&
    signals.rootsLevel !== signals.endsLevel;
  const shadeBand = Boolean(signals.rootsShadeCode && signals.endsShadeCode &&
    signals.rootsShadeCode !== signals.endsShadeCode);
  const hasBand = levelBand || shadeBand;
  const highPorosity = signals.porosities.includes("high");
  const messages = [
    ...(highGrey ? ["افحصي تغطية الشيب"] : []),
    ...(hasBand ? ["افحصي لون الأطراف"] : []),
    ...(highPorosity ? ["افحصي سحب اللون"] : [])
  ];
  const checkRequired = messages.length > 0;
  const validDuration = Number.isFinite(processingMinutes) && processingMinutes > 0;
  const checkAfterMinutes = checkRequired && validDuration
    ? Math.max(1, Math.floor(processingMinutes / 2))
    : null;

  return {
    check_after_minutes: checkAfterMinutes,
    check_message: messages.join("؛ "),
    check_required: checkRequired
  };
}
