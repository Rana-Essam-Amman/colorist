import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
export type CatalogEntry = typeof catalog.entries[number];
export type SaturationBand = "low" | "medium-low" | "medium" | "high";
export type TargetZoneId = "global" | "roots" | "mid-lengths" | "ends" | "face-frame";
export function isTargetZoneId(value: string): value is TargetZoneId {
  return ["global", "roots", "mid-lengths", "ends", "face-frame"].includes(value);
}
export type HairHistory = "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";

export interface TargetProfile {
  zoneId: TargetZoneId;
  targetLevel: number;
  primaryReflection: number;
  secondaryReflection?: number;
  mutingReflection?: number;
  saturation: SaturationBand;
  source: "EMPLOYEE_CONFIRMED";
}

export interface TargetSimulationDiagnosis {
  currentLevel: number;
  hairHistory: HairHistory;
  greyPercentage?: number;
  porosity?: "LOW" | "NORMAL" | "HIGH" | "UNKNOWN";
  dyeGrams?: number | null;
  zoneLevels?: readonly number[];
  greyStrategy?: "FULL_COVERAGE" | "GREY_BLENDING";
  mutingStrength?: number;
}

export interface CandidateReason {
  code: string;
  outcome: "positive" | "negative";
  message: string;
}

export interface RankedShadeCandidate {
  code: string;
  level: number;
  family: string;
  reflections: number[];
  score: number;
  rank: number;
  reasons: string[];
  reasonDetails: CandidateReason[];
}

export interface SimulationMixPart {
  role: "Main" | "Support" | "Diluter";
  code: string;
  percentage: number;
  grams: number | null;
}

export interface TargetCandidateSimulation {
  status: "SIMULATION_ONLY" | "CONSULTATION_REQUIRED" | "BLOCKED";
  targetProfile: TargetProfile;
  rankedCandidates: RankedShadeCandidate[];
  mix: SimulationMixPart[] | null;
  totalDyeGrams: number | null;
  developerGrams: number | null;
  reasonCodes: string[];
  developer: {
    volume: 10 | 20 | 30 | null;
    grams: number | null;
    ratio: "1:1" | null;
    timeMinutes: { min: number; max: number } | null;
  } | null;
  incompleteInputs: string[];
  explanation: string[];
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
  executionAllowed: false;
  exportAllowed: false;
  printAllowed: false;
}

function isCandidateShade(entry: CatalogEntry): entry is CatalogEntry & { entryType: "shade"; depth: number } {
  return entry.entryType === "shade" && typeof entry.depth === "number" &&
    entry.family !== "Toners" && entry.family !== "Chroma" && entry.family !== "Ultra Blondes";
}

/** Internal simulation calibration only; explicitly not an official Elgon rule. */
export const TARGET_CANDIDATE_RANKING_POLICY = {
  id: "V045_TARGET_CANDIDATE_RANKING_INTERNAL",
  version: "1.0.0",
  status: "PROVISIONAL",
  provenance: {
    source: "INTERNAL_CALIBRATION",
    officialElgonRule: false,
    description: "Internal ranking and ratio calibration for employee education simulation; not manufacturer guidance.",
  },
  scoring: {
    levelProximity: 20,
    levelDistancePenaltyPerLevel: 10,
    primaryReflection: 40,
    secondaryReflection: 15,
    mutingReflection: 15,
    saturationFit: 10,
    liftCompatibility: 10,
    singleReflectionSaturationPenalty: 12,
  },
  ratios: {
    low: [60, 25, 15],
    "medium-low": [70, 20, 10],
    medium: [75, 20, 5],
    high: [85, 15, 0],
  },
  mutingAdjustment: { highStrengthFrom: 7, lowStrengthThrough: 3, maxPercentagePointShift: 10 },
  supportConstraint: { maximumDepth: "FLOOR_TARGET_LEVEL" },
} as const;

const shadeEntries = catalog.entries.filter(isCandidateShade);
export const candidateDiluterEntry = catalog.entries.find((entry) =>
  entry.entryType === "auxiliary_color_product" && entry.code === "0/0"
);

export function parseReflectionDigits(code: string): number[] {
  const slash = code.indexOf("/");
  if (slash < 0) return [];
  return code.slice(slash + 1).split("").map(Number).filter(Number.isInteger);
}

function roundTenths(value: number): number {
  return Math.round(value * 10) / 10;
}

export function mainOnlyPercentages(): [number, number, number] {
  return [100, 0, 0];
}

/** Temporary internal calibration only: low 60/25/15, medium-low 70/20/10, medium 75/20/5, high 85/15/0. Muting strength 7–10 shifts up to 10 points Main→Support; 0–3 shifts up to 10 points Support→Main. */
export function candidatePercentages(
  saturation: SaturationBand,
  mutingStrength?: number,
): [number, number, number] {
  const configured = TARGET_CANDIDATE_RANKING_POLICY.ratios[saturation];
  const base: [number, number, number] = [configured[0], configured[1], configured[2]];
  if (mutingStrength === undefined) return base;
  if (!Number.isFinite(mutingStrength) || mutingStrength < 0 || mutingStrength > 10) {
    throw new Error("Muting strength must be between 0 and 10.");
  }
  if (mutingStrength >= TARGET_CANDIDATE_RANKING_POLICY.mutingAdjustment.highStrengthFrom) {
    const shift = Math.min(TARGET_CANDIDATE_RANKING_POLICY.mutingAdjustment.maxPercentagePointShift, base[0] - 50);
    return [base[0] - shift, base[1] + shift, base[2]];
  }
  if (mutingStrength <= TARGET_CANDIDATE_RANKING_POLICY.mutingAdjustment.lowStrengthThrough) {
    const shift = Math.min(TARGET_CANDIDATE_RANKING_POLICY.mutingAdjustment.maxPercentagePointShift, base[1]);
    return [base[0] + shift, base[1] - shift, base[2]];
  }
  return base;
}

function incompleteDiagnosis(diagnosis: TargetSimulationDiagnosis): string[] {
  const incomplete: string[] = [];
  if (diagnosis.greyPercentage === undefined) incomplete.push("نسبة الشيب غير معروفة");
  if (!diagnosis.porosity || diagnosis.porosity === "UNKNOWN") incomplete.push("مسامية الشعر غير معروفة");
  if (!diagnosis.zoneLevels || diagnosis.zoneLevels.length === 0) incomplete.push("قراءات إضافية داخل المنطقة المختارة غير موثقة");
  return incomplete;
}

/** Score weights: level proximity 20, primary 40, secondary 15, muting 15, saturation fit 10, lift feasibility 10; single-reflection saturation penalty 12. */
export function scoreCandidate(
  entry: CatalogEntry,
  target: TargetProfile,
  diagnosis: TargetSimulationDiagnosis,
): { score: number; reasons: string[]; reasonDetails: CandidateReason[] } {
  const level = typeof entry.depth === "number" ? entry.depth : 0;
  const reflections = parseReflectionDigits(entry.code);
  const hasPrimary = reflections.includes(target.primaryReflection);
  const hasSecondary = target.secondaryReflection !== undefined &&
    reflections.includes(target.secondaryReflection);
  const hasMuting = target.mutingReflection !== undefined &&
    reflections.includes(target.mutingReflection);
  const distance = Math.abs(level - target.targetLevel);
  const weights = TARGET_CANDIDATE_RANKING_POLICY.scoring;
  const levelPoints = Math.max(0, weights.levelProximity - distance * weights.levelDistancePenaltyPerLevel);
  const saturationPenalty = (target.saturation === "low" || target.saturation === "medium-low") &&
    reflections.length === 1 ? weights.singleReflectionSaturationPenalty : 0;
  const zoneLevels = diagnosis.zoneLevels && diagnosis.zoneLevels.length > 0
    ? diagnosis.zoneLevels : [diagnosis.currentLevel];
  const liftAllowed = zoneLevels.every((currentLevel) =>
    target.targetLevel <= currentLevel ||
    (diagnosis.hairHistory === "NATURAL" && target.targetLevel - currentLevel <= 3));
  const score = (hasPrimary ? weights.primaryReflection : 0) +
    (hasSecondary ? weights.secondaryReflection : 0) +
    (hasMuting ? weights.mutingReflection : 0) + levelPoints +
    (saturationPenalty === 0 ? weights.saturationFit : 0) +
    (liftAllowed ? weights.liftCompatibility : 0) - saturationPenalty;
  const reasons: string[] = [];
  const reasonDetails: CandidateReason[] = [];
  const addReason = (code: string, outcome: CandidateReason["outcome"], message: string) => {
    reasons.push(message);
    reasonDetails.push({ code, outcome, message });
  };
  if (distance === 0) addReason("LEVEL_MATCH", "positive", `مستواه يطابق المستوى البصري ${target.targetLevel}.`);
  else addReason(level < target.targetLevel ? "LEVEL_BELOW_TARGET" : "LEVEL_ABOVE_TARGET", "negative",
    level < target.targetLevel
      ? `مستواه ${level} أغمق من الهدف البصري ${target.targetLevel}.`
      : `مستواه ${level} أفتح من الهدف البصري ${target.targetLevel}.`);
  addReason(hasPrimary ? "PRIMARY_REFLECTION_COVERED" : "PRIMARY_REFLECTION_NOT_COVERED",
    hasPrimary ? "positive" : "negative",
    hasPrimary ? `يغطي الانعكاس الأساسي ${target.primaryReflection}.` : `لا يغطي الانعكاس الأساسي ${target.primaryReflection}.`);
  if (target.secondaryReflection !== undefined) addReason(
    hasSecondary ? "SECONDARY_REFLECTION_COVERED" : "SECONDARY_REFLECTION_NOT_COVERED",
    hasSecondary ? "positive" : "negative",
    hasSecondary ? `يدعم الانعكاس الثاني ${target.secondaryReflection}.` : `لا يغطي الانعكاس الثاني ${target.secondaryReflection}.`);
  if (target.mutingReflection !== undefined) addReason(
    hasMuting ? "MUTING_REFLECTION_COVERED" : "MUTING_REFLECTION_NOT_COVERED",
    hasMuting ? "positive" : "negative",
    hasMuting ? `يدعم التغبير ${target.mutingReflection}.` : `لا يغطي التغبير ${target.mutingReflection}.`);
  addReason(saturationPenalty > 0 ? "SATURATION_HIGHER_THAN_TARGET" : "SATURATION_FIT",
    saturationPenalty > 0 ? "negative" : "positive",
    saturationPenalty > 0
      ? "تشبّع الانعكاس المفرد أعلى من نطاق الهدف في سياسة المعايرة المؤقتة."
      : "ملاءمة التشبع أفضل ضمن سياسة المعايرة المؤقتة.");
  addReason(liftAllowed ? "LIFT_COMPATIBLE_WITH_DIAGNOSIS" : "LIFT_NOT_ASSUMED",
    liftAllowed ? "positive" : "negative",
    liftAllowed ? "قابلية الرفع متوافقة مع مستوى التشخيص وتاريخه."
      : "تاريخ الصبغة السابقة لا يسمح بافتراض رفع اللون.");
  return { score, reasons, reasonDetails };
}

export function rankShadeCandidates(target: TargetProfile, diagnosis: TargetSimulationDiagnosis): RankedShadeCandidate[] {
  return rankCatalogShadeCandidates(target, diagnosis, shadeEntries);
}
/** Original V0.4.5 Support selection, retained without policy changes. */
export function selectSupportShade(target: TargetProfile): CatalogEntry | undefined {
  const wanted = [target.secondaryReflection, target.mutingReflection]
    .filter((value): value is number => value !== undefined);
  if (wanted.length === 0) return undefined;
  return shadeEntries.filter((entry) => {
    const digits = parseReflectionDigits(entry.code);
    return wanted.some((reflection) => digits.includes(reflection)) &&
      typeof entry.depth === "number" &&
      entry.depth <= (TARGET_CANDIDATE_RANKING_POLICY.supportConstraint.maximumDepth === "FLOOR_TARGET_LEVEL"
        ? Math.floor(target.targetLevel) : target.targetLevel);
  }).map((entry) => ({
    entry,
    covered: wanted.filter((reflection) => parseReflectionDigits(entry.code).includes(reflection)).length,
    distance: Math.abs((entry.depth ?? 0) - (target.targetLevel - 1)),
  })).sort((left, right) => right.covered - left.covered ||
    left.distance - right.distance || left.entry.code.localeCompare(right.entry.code, "en"))[0]?.entry;
}
/** Reuse V0.4.5 scoring and tie-break for a catalog subset such as Toners. */
export function rankCatalogShadeCandidates(
  target: TargetProfile, diagnosis: TargetSimulationDiagnosis, entries: readonly CatalogEntry[],
): RankedShadeCandidate[] {
  return entries.filter(isCatalogDepthShade)
    .filter((entry) => parseReflectionDigits(entry.code).includes(target.primaryReflection))
    .map((entry) => {
    const scored = scoreCandidate(entry, target, diagnosis);
    return {
      code: entry.code, level: entry.depth, family: entry.family,
      reflections: parseReflectionDigits(entry.code), score: scored.score, rank: 0,
      reasons: scored.reasons, reasonDetails: scored.reasonDetails,
    };
  }).sort((left, right) => right.score - left.score ||
    Math.abs(left.level - target.targetLevel) - Math.abs(right.level - target.targetLevel) ||
    left.code.localeCompare(right.code, "en"))
    .map((candidate, index) => ({ ...candidate, rank: index + 1 }));
}
function isCatalogDepthShade(entry: CatalogEntry): entry is CatalogEntry & { entryType: "shade"; depth: number } {
  return entry.entryType === "shade" && typeof entry.depth === "number";
}
export function selectShadeForReflection(
  target: TargetProfile, reflection: number, excludedCodes: readonly string[] = [],
): CatalogEntry | undefined {
  const excluded = new Set(excludedCodes);
  return shadeEntries.filter((entry) => !excluded.has(entry.code) &&
    parseReflectionDigits(entry.code).includes(reflection) && typeof entry.depth === "number" &&
    entry.depth <= (TARGET_CANDIDATE_RANKING_POLICY.supportConstraint.maximumDepth === "FLOOR_TARGET_LEVEL"
      ? Math.floor(target.targetLevel) : target.targetLevel))
    .sort((left, right) => Math.abs((left.depth ?? 0) - (target.targetLevel - 1)) -
      Math.abs((right.depth ?? 0) - (target.targetLevel - 1)) ||
      left.code.localeCompare(right.code, "en"))[0];
}

