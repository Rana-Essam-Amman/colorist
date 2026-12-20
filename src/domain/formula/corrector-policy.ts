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
  doseTrace?: CorrectorDoseTrace;
}
const codeByReflection: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, CorrectorCode> = {
  RED: "ANTI-RED", ORANGE: "BLUE", YELLOW: "VIOLET", GREEN: "RED",
};
const gramsPer60: Record<UnwantedReflectionSeverity, number> = { LIGHT: 1.5, MEDIUM: 3.5, STRONG: 4.5 };

export function diagnosedNeutralizationDose(input: DiagnosedNeutralizationInput, code: string): CorrectorDoseResult | null {
  if (!input.severity || !Number.isFinite(input.weight) || input.weight <= 0) return null;
  const reduced = input.targetFamily === "NEUTRALIZES" || input.highPorosity || input.dryOrSlightlyDamaged;
  const reasons = [
    ...(input.targetFamily === "NEUTRALIZES" ? ["TARGET_REFLECTION_NEUTRALIZES_DIAGNOSED"] : []),
    ...(input.highPorosity ? ["HIGH_POROSITY"] : []),
    ...(input.dryOrSlightlyDamaged ? ["DRY_OR_SLIGHTLY_DAMAGED"] : []),
  ];
  const baseGramsPer60 = gramsPer60[input.severity];
  const finalGrams = Number((input.weight * baseGramsPer60 / 60 * (reduced ? 0.5 : 1)).toFixed(6));
  return { totalGrams: finalGrams, components: [{ purpose: "DIAGNOSED_NEUTRALIZATION", code,
    baseGramsPer60, targetLevel: null, severity: input.severity,
    modifier: reduced ? "HALF" : "NONE", modifierReason: reasons.length ? reasons.join("|") : null, finalGrams }] };
}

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
  const dose = diagnosedNeutralizationDose(input, code);
  if (!dose) return { ...base, blockedReason: "MISSING_SEVERITY" };
  const reductionReasons = [
    ...(input.targetFamily === "NEUTRALIZES" ? ["TARGET_REFLECTION_NEUTRALIZES_DIAGNOSED"] : []),
    ...(input.highPorosity ? ["HIGH_POROSITY"] : []),
    ...(input.dryOrSlightlyDamaged ? ["DRY_OR_SLIGHTLY_DAMAGED"] : []),
  ];
  const doseTrace = dose.components[0];
  if (!doseTrace) return { ...base, blockedReason: "MISSING_SEVERITY" };
  if (anticipated && anticipated.code !== code) return { ...base, blockedReason: "CONFLICTING_CORRECTORS", stacking: "BLOCKED" };
  const finalGrams = anticipated ? Math.max(dose.totalGrams, anticipated.grams) : dose.totalGrams;
  return { ...base, purpose: "DIAGNOSED_NEUTRALIZATION", code, grams: finalGrams,
    doseReduced: doseTrace.modifier === "HALF", reductionReasons,
    stacking: anticipated ? "LARGER_DOSE_SELECTED" : "NONE",
    doseTrace: { ...doseTrace, finalGrams } };
}


export interface CorrectorDoseTrace {
  purpose: CorrectorPurpose;
  code: string;
  baseGramsPer60: number;
  targetLevel: number | null;
  severity: UnwantedReflectionSeverity | null;
  modifier: "NONE" | "HALF";
  modifierReason: string | null;
  finalGrams: number;
}

export interface CorrectorDoseResult {
  components: CorrectorDoseTrace[];
  totalGrams: number;
}

const anticipatedDosePlans: Record<number, { codes: string[]; percentage: number; neutralizingReflections: number[]; note: string }> = {
  5: { codes: ["BLUE", "ANTI-RED"], percentage: 10, neutralizingReflections: [1, 9], note: "ضفنا مصحح أزرق ومضاد أحمر ضد الأحمر البرتقالي." },
  6: { codes: ["BLUE"], percentage: 8, neutralizingReflections: [1], note: "ضفنا مصحح أزرق ضد البرتقالي." },
  7: { codes: ["BLUE"], percentage: 6, neutralizingReflections: [1], note: "ضفنا مصحح أزرق ضد البرتقالي." },
  8: { codes: ["BLUE", "VIOLET"], percentage: 4, neutralizingReflections: [1, 2, 7], note: "ضفنا مصحح أزرق وبنفسجي ضد الأصفر الذهبي." },
  9: { codes: ["VIOLET"], percentage: 2, neutralizingReflections: [2, 7], note: "ضفنا مصحح بنفسجي ضد الأصفر." },
  10: { codes: ["VIOLET"], percentage: 1, neutralizingReflections: [2, 7], note: "ضفنا مصحح بنفسجي ضد الأصفر." },
};

export function anticipatedCorrectorPlan(targetLevel: number, targetReflection: string): {
  codes: string[]; percentage: number; neutralizingReflections: number[]; note: string;
} | null {
  const plan = anticipatedDosePlans[targetLevel];
  if (!plan) return null;
  const digits = targetReflection === "NATURAL" ? [0]
    : targetReflection.startsWith("/") ? Array.from(targetReflection.slice(1), Number) : [];
  if (digits.length === 0 || digits.some((digit) => !Number.isInteger(digit))) return null;
  if (digits.every((digit) => [3, 4, 5, 6].includes(digit))) return null;
  return plan;
}

export function anticipatedCorrectorDose(input: {
  targetLevel: number; targetReflection: string; weight: number;
  highPorosity: boolean; dryOrSlightlyDamaged: boolean;
}): CorrectorDoseResult | null {
  const plan = anticipatedCorrectorPlan(input.targetLevel, input.targetReflection);
  if (!plan || !Number.isFinite(input.weight) || input.weight <= 0) return null;
  const neutralizing = plan.neutralizingReflections.some((reflection) =>
    input.targetReflection !== "NATURAL" && input.targetReflection.startsWith("/") &&
    input.targetReflection.slice(1).includes(String(reflection)));
  const reduced = neutralizing || input.highPorosity || input.dryOrSlightlyDamaged;
  const reasons = [
    ...(neutralizing ? ["TARGET_REFLECTION_NEUTRALIZED"] : []),
    ...(input.highPorosity ? ["HIGH_POROSITY"] : []),
    ...(input.dryOrSlightlyDamaged ? ["DRY_OR_SLIGHTLY_DAMAGED"] : []),
  ];
  const reason = reasons.length ? reasons.join("|") : null;
  const baseTotalPer60 = Math.min(6, plan.percentage * 60 / 100);
  const totalGrams = Number((baseTotalPer60 * input.weight / 60 * (reduced ? 0.5 : 1)).toFixed(6));
  const first = plan.codes.length === 1 ? totalGrams : Math.ceil(totalGrams * 5) / 10;
  const grams = plan.codes.length === 1 ? [totalGrams] : [first, Number((totalGrams - first).toFixed(6))];
  return { totalGrams, components: plan.codes.flatMap((code, index) => {
    const finalGrams = grams[index] ?? 0;
    return finalGrams > 0 ? [{ purpose: "ANTICIPATED_UNDERTONE" as const, code,
      baseGramsPer60: baseTotalPer60 / plan.codes.length,
      targetLevel: input.targetLevel, severity: null,
      modifier: reduced ? "HALF" as const : "NONE" as const,
      modifierReason: reason, finalGrams }] : [];
  }) };
}

export function intensifyCorrectorDose(input: {
  targetLevel: number; strength: "LIGHT" | "STRONG"; weight: number;
  highPorosity: boolean; dryOrSlightlyDamaged: boolean; code?: string;
}): CorrectorDoseResult | null {
  if (!Number.isFinite(input.targetLevel) || input.targetLevel < 3 || input.targetLevel > 10 ||
      !Number.isFinite(input.weight) || input.weight <= 0) return null;
  const levelDoses: Record<number, number> = { 3: 6, 4: 5, 5: 4, 6: 3, 7: 2, 8: 1.5, 9: 1, 10: 0.5 };
  const lower = Math.floor(input.targetLevel), upper = Math.ceil(input.targetLevel);
  const lowDose = levelDoses[lower], highDose = levelDoses[upper];
  if (lowDose === undefined || highDose === undefined) return null;
  const strongBase = lowDose + (highDose - lowDose) * (input.targetLevel - lower);
  const baseGramsPer60 = input.strength === "LIGHT" ? strongBase / 2 : strongBase;
  const reduced = input.highPorosity || input.dryOrSlightlyDamaged;
  const finalGrams = Number((baseGramsPer60 * input.weight / 60 * (reduced ? 0.5 : 1)).toFixed(6));
  return { totalGrams: finalGrams, components: [{ purpose: "INTENSIFY", code: input.code ?? "INTENSIFY",
    baseGramsPer60, targetLevel: input.targetLevel, severity: null,
    modifier: reduced ? "HALF" : "NONE",
    modifierReason: [
      ...(input.highPorosity ? ["HIGH_POROSITY"] : []),
      ...(input.dryOrSlightlyDamaged ? ["DRY_OR_SLIGHTLY_DAMAGED"] : []),
    ].join("|") || null,
    finalGrams }] };
}
