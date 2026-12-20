export type CorrectorPurpose = "ANTICIPATED_UNDERTONE" | "DIAGNOSED_NEUTRALIZATION" | "INTENSIFY";
export type UnwantedReflection = "NONE" | "RED" | "ORANGE" | "YELLOW" | "GREEN" | "UNKNOWN";
export type UnwantedReflectionSeverity = "LIGHT" | "MEDIUM" | "STRONG";
export type CorrectorCode = "ANTI-RED" | "BLUE" | "VIOLET" | "RED";
export interface DiagnosedNeutralizationInput {
  reflection: UnwantedReflection;
  severity?: UnwantedReflectionSeverity;
  weight: number;
  targetReflection: string;
  targetFamily: "NEUTRALIZES" | "REINFORCES" | "OTHER" | "UNVERIFIED";
  highPorosity: boolean;
  dryOrSlightlyDamaged: boolean;
}
export interface CorrectorPolicyDecision {
  purpose: CorrectorPurpose | null;
  diagnosedReflection: UnwantedReflection | null;
  severity: UnwantedReflectionSeverity | null;
  code: CorrectorCode | null;
  grams: number | null;
  doseReduced: boolean;
  reductionReasons: string[];
  stacking: "NONE" | "LARGER_DOSE_SELECTED" | "BLOCKED";
  blockedReason: "UNKNOWN_REFLECTION" | "MISSING_SEVERITY" | "GREY_PRESENT" | "MISSING_CATALOG_CORRECTOR" | "CONFLICTING_CORRECTORS" | "TARGET_REINFORCES_UNWANTED" | "UNVERIFIED_TARGET_FAMILY" | "INTENSIFY_CONFLICT" | null;
}
const codeByReflection: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, CorrectorCode> = {
  RED: "ANTI-RED", ORANGE: "BLUE", YELLOW: "VIOLET", GREEN: "RED",
};
const gramsPer60: Record<UnwantedReflectionSeverity, number> = { LIGHT: 1.5, MEDIUM: 3.5, STRONG: 4.5 };
export function diagnosedNeutralizationPolicy(input: DiagnosedNeutralizationInput, correctorAvailable: (code: string) => boolean,
  anticipated: { code: string; grams: number } | null, intensifySelected: boolean): CorrectorPolicyDecision {
  const base: CorrectorPolicyDecision = { purpose: null, diagnosedReflection: input.reflection === "NONE" ? null : input.reflection,
    severity: input.reflection === "NONE" || input.reflection === "UNKNOWN" ? null : input.severity ?? null,
    code: null, grams: null, doseReduced: false, reductionReasons: [], stacking: "NONE", blockedReason: null };
  if (input.reflection === "NONE") return base;
  if (input.reflection === "UNKNOWN") return { ...base, blockedReason: "UNKNOWN_REFLECTION" };
  if (!input.severity) return { ...base, blockedReason: "MISSING_SEVERITY" };
  if (input.weight <= 0 || !Number.isFinite(input.weight)) return { ...base, blockedReason: "MISSING_SEVERITY" };
  if (input.targetFamily === "UNVERIFIED") return { ...base, blockedReason: "UNVERIFIED_TARGET_FAMILY" };
  if (input.targetFamily === "REINFORCES") return { ...base, blockedReason: "TARGET_REINFORCES_UNWANTED" };
  const code = codeByReflection[input.reflection];
  if (!correctorAvailable(code)) return { ...base, blockedReason: "MISSING_CATALOG_CORRECTOR" };
  if (intensifySelected) return { ...base, blockedReason: "INTENSIFY_CONFLICT" };
  const reduced = input.targetFamily === "NEUTRALIZES" || input.highPorosity || input.dryOrSlightlyDamaged;
  const reductionReasons = [
    ...(input.targetFamily === "NEUTRALIZES" ? ["TARGET_REFLECTION_NEUTRALIZES_DIAGNOSED"] : []),
    ...(input.highPorosity ? ["HIGH_POROSITY"] : []),
    ...(input.dryOrSlightlyDamaged ? ["DRY_OR_SLIGHTLY_DAMAGED"] : []),
  ];
  const baseGrams = input.weight * gramsPer60[input.severity] / 60;
  const grams = Number((baseGrams * (reduced ? 0.5 : 1)).toFixed(6));
  if (anticipated && anticipated.code !== code) return { ...base, blockedReason: "CONFLICTING_CORRECTORS", stacking: "BLOCKED" };
  if (anticipated) return { ...base, purpose: "DIAGNOSED_NEUTRALIZATION", code,
    grams: Math.max(grams, anticipated.grams), doseReduced: reduced, reductionReasons,
    stacking: "LARGER_DOSE_SELECTED" };
  return { ...base, purpose: "DIAGNOSED_NEUTRALIZATION", code, grams, doseReduced: reduced, reductionReasons };
}
