import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { decideDyeDeveloper } from "./dye-developer-decision.js";

type CatalogEntry = typeof catalog.entries[number];
type SaturationBand = "low" | "medium-low" | "medium" | "high";
export type TargetZoneId = "global" | "roots" | "mid-lengths" | "ends" | "face-frame";
export function isTargetZoneId(value: string): value is TargetZoneId {
  return ["global", "roots", "mid-lengths", "ends", "face-frame"].includes(value);
}
type HairHistory = "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";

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
const diluterEntry = catalog.entries.find((entry) =>
  entry.entryType === "auxiliary_color_product" && entry.code === "0/0"
);

function reflectionDigits(code: string): number[] {
  const slash = code.indexOf("/");
  if (slash < 0) return [];
  return code.slice(slash + 1).split("").map(Number).filter(Number.isInteger);
}

function roundTenths(value: number): number {
  return Math.round(value * 10) / 10;
}

function allocation(total: number, percentages: readonly [number, number, number]): [number, number, number] {
  const raw = percentages.map((percentage) => total * percentage / 100);
  const rounded: [number, number, number] = [roundTenths(raw[0] ?? 0), roundTenths(raw[1] ?? 0), roundTenths(raw[2] ?? 0)];
  const remainder = roundTenths(total - rounded.reduce((sum, value) => sum + value, 0));
  rounded[0] = roundTenths((rounded[0] ?? 0) + remainder);
  return rounded;
}

function mainOnlyPercentages(): [number, number, number] {
  return [100, 0, 0];
}

/** Temporary internal calibration only: low 60/25/15, medium-low 70/20/10, medium 75/20/5, high 85/15/0. Muting strength 7–10 shifts up to 10 points Main→Support; 0–3 shifts up to 10 points Support→Main. */
function percentagesFor(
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
function candidateScore(
  entry: CatalogEntry,
  target: TargetProfile,
  diagnosis: TargetSimulationDiagnosis,
): { score: number; reasons: string[]; reasonDetails: CandidateReason[] } {
  const level = typeof entry.depth === "number" ? entry.depth : 0;
  const reflections = reflectionDigits(entry.code);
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

function buildRankedCandidates(
  target: TargetProfile,
  diagnosis: TargetSimulationDiagnosis,
): RankedShadeCandidate[] {
  return shadeEntries
    .filter((entry) => reflectionDigits(entry.code).includes(target.primaryReflection))
    .map((entry) => {
      const { score, reasons, reasonDetails } = candidateScore(entry, target, diagnosis);
      return {
        code: entry.code,
        level: entry.depth,
        family: entry.family,
        reflections: reflectionDigits(entry.code),
        score,
        rank: 0,
        reasons,
        reasonDetails,
      };
    })
    // Deterministic tie-break: score descending, level distance ascending, then catalog code ascending.
    .sort((left, right) => right.score - left.score ||
      Math.abs(left.level - target.targetLevel) - Math.abs(right.level - target.targetLevel) ||
      left.code.localeCompare(right.code, "en"))
    .map((candidate, index) => ({ ...candidate, rank: index + 1 }));
}

/** Prefer a shade covering the most requested secondary/muting digits; then nearest lower level, then code order. */
function bestSupport(target: TargetProfile): CatalogEntry | undefined {
  const wanted = [target.secondaryReflection, target.mutingReflection]
    .filter((value): value is number => value !== undefined);
  if (wanted.length === 0) return undefined;
  return shadeEntries
    .filter((entry) => {
      const digits = reflectionDigits(entry.code);
      return wanted.some((reflection) => digits.includes(reflection)) &&
        typeof entry.depth === "number" && entry.depth <= (TARGET_CANDIDATE_RANKING_POLICY.supportConstraint.maximumDepth === "FLOOR_TARGET_LEVEL"
          ? Math.floor(target.targetLevel) : target.targetLevel);
    })
    .map((entry) => ({
      entry,
      covered: wanted.filter((reflection) => reflectionDigits(entry.code).includes(reflection)).length,
      distance: Math.abs((entry.depth ?? 0) - (target.targetLevel - 1)),
    }))
    .sort((left, right) => right.covered - left.covered ||
      left.distance - right.distance || left.entry.code.localeCompare(right.entry.code, "en"))[0]?.entry;
}

/** Deterministic, non-executable ranking simulation; ratios are provisional calibration, not Elgon rules. */
export function simulateTargetCandidates(
  target: TargetProfile,
  diagnosis: TargetSimulationDiagnosis,
): TargetCandidateSimulation {
  if (target.source !== "EMPLOYEE_CONFIRMED" ||
      !isTargetZoneId(target.zoneId) ||
      !Number.isFinite(target.targetLevel) || target.targetLevel < 1 || target.targetLevel > 10 ||
      !Number.isInteger(target.primaryReflection) || target.primaryReflection < 0 || target.primaryReflection > 9 ||
      (target.secondaryReflection !== undefined && (!Number.isInteger(target.secondaryReflection) || target.secondaryReflection < 0 || target.secondaryReflection > 9)) ||
      (target.mutingReflection !== undefined && (!Number.isInteger(target.mutingReflection) || target.mutingReflection < 0 || target.mutingReflection > 9)) ||
      !["low", "medium-low", "medium", "high"].includes(target.saturation) ||
      !Number.isFinite(diagnosis.currentLevel) ||
      (diagnosis.dyeGrams !== undefined && diagnosis.dyeGrams !== null &&
        (!Number.isFinite(diagnosis.dyeGrams) || diagnosis.dyeGrams <= 0)) ||
      (diagnosis.greyPercentage !== undefined && (!Number.isFinite(diagnosis.greyPercentage) || diagnosis.greyPercentage < 0 || diagnosis.greyPercentage > 100)) ||
      (diagnosis.mutingStrength !== undefined && (!Number.isFinite(diagnosis.mutingStrength) || diagnosis.mutingStrength < 0 || diagnosis.mutingStrength > 10)) ||
      (diagnosis.zoneLevels !== undefined && diagnosis.zoneLevels.some((level) => !Number.isFinite(level) || level < 1 || level > 10))) {
    const invalidWeight = diagnosis.dyeGrams !== undefined && diagnosis.dyeGrams !== null &&
      (!Number.isFinite(diagnosis.dyeGrams) || diagnosis.dyeGrams <= 0);
    return {
      status: "BLOCKED", targetProfile: target, rankedCandidates: [], mix: null,
      totalDyeGrams: null, developerGrams: null,
      reasonCodes: [invalidWeight ? "INVALID_DYE_GRAMS" : "INVALID_SIMULATION_INPUT"], developer: null,
      incompleteInputs: [], explanation: [invalidWeight
        ? "وزن الصبغة غير صالح؛ أدخلي رقماً أكبر من صفر أو اتركيه فارغاً للمحاكاة بالنسب فقط."
        : "مدخلات الهدف أو التشخيص غير صالحة؛ لم يتم توليد مرشحين."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      executionAllowed: false, exportAllowed: false, printAllowed: false,
    };
  }

  const incompleteInputs = incompleteDiagnosis(diagnosis);
  const rankedCandidates = buildRankedCandidates(target, diagnosis);
  const topMain = rankedCandidates[0];
  const support = bestSupport(target);
  const supportRequired = target.secondaryReflection !== undefined || target.mutingReflection !== undefined;
  const zoneLevels = diagnosis.zoneLevels && diagnosis.zoneLevels.length > 0
    ? diagnosis.zoneLevels : [diagnosis.currentLevel];
  const liftNeeded = zoneLevels.some((currentLevel) => target.targetLevel > currentLevel);
  if (diagnosis.hairHistory !== "NATURAL" && liftNeeded) {
    return {
      status: "CONSULTATION_REQUIRED", targetProfile: target, rankedCandidates, mix: null,
      totalDyeGrams: null, developerGrams: null, reasonCodes: ["CONSULTATION_REQUIRED"], developer: null,
      incompleteInputs, explanation: ["الشعر مصبوغ أو مفتّح سابقاً والهدف أفتح؛ يلزم مسار استشارة وإعادة تشخيص، ولا تُعرض خلطة أو توصية بليتش."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      executionAllowed: false, exportAllowed: false, printAllowed: false,
    };
  }
  if (!topMain || (supportRequired && !support) || !diluterEntry) {
    return {
      status: "BLOCKED", targetProfile: target, rankedCandidates, mix: null,
      totalDyeGrams: null, developerGrams: null, reasonCodes: ["NO_CATALOG_ROLE_AVAILABLE"], developer: null,
      incompleteInputs, explanation: ["لم تتوفر أدوار Main وSupport و0/0 Diluter من إدخالات الكتالوج المطلوبة؛ المحاكاة محجوبة."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      executionAllowed: false, exportAllowed: false, printAllowed: false,
    };
  }

  const percentages = support
    ? percentagesFor(target.saturation, diagnosis.mutingStrength)
    : mainOnlyPercentages();
  const grams: [number | null, number | null, number | null] =
    diagnosis.dyeGrams === undefined || diagnosis.dyeGrams === null
      ? [null, null, null] : allocation(diagnosis.dyeGrams, percentages);
  const mix: SimulationMixPart[] = [
    { role: "Main", code: topMain.code, percentage: percentages[0], grams: grams[0] },
  ];
  if (support && percentages[1] > 0) {
    mix.push({ role: "Support", code: support.code, percentage: percentages[1], grams: grams[1] });
  }
  if (percentages[2] > 0) {
    mix.push({ role: "Diluter", code: diluterEntry.code, percentage: percentages[2], grams: grams[2] });
  }
  const greyPercentage = diagnosis.greyPercentage;
  const zoneLevelsAgree = zoneLevels.every((level) => level === zoneLevels[0]);
  const developerCurrentLevel = zoneLevels[0] ?? diagnosis.currentLevel;
  const developerDecision = greyPercentage === undefined || !zoneLevelsAgree ||
    diagnosis.dyeGrams === undefined || diagnosis.dyeGrams === null ? null : decideDyeDeveloper({
    serviceType: "DYE",
    hairHistory: diagnosis.hairHistory,
    currentLevel: developerCurrentLevel,
    targetLevel: target.targetLevel,
    greyPercentage,
    greyStrategy: diagnosis.greyStrategy ?? null,
    stubbornGrey: false,
    hairTexture: "UNKNOWN",
    hairResistance: "UNKNOWN",
    porosity: diagnosis.porosity ?? "UNKNOWN",
    hairCondition: "UNKNOWN",
    dyeGrams: diagnosis.dyeGrams,
  });
  const developer: TargetCandidateSimulation["developer"] = developerDecision?.status === "selected" ? {
    volume: developerDecision.developerVolume,
    grams: developerDecision.developerGrams,
    ratio: "1:1",
    timeMinutes: developerDecision.processingWindowMinutes,
  } : null;
  const explanation = [
    "المستوى الكسري هدف بصري مركّب وليس درجة كتالوج مستقلة.",
    "هذه محاكاة ترتيب تعليمية وليست وصفة تنفيذ أو قاعدة رسمية من Elgon.",
    "النسب ناتجة عن سياسة معايرة داخلية مؤقتة تتغير حسب التشبع وقوة التغبير.",
    ...(developer ? [`سياسة المطوّر الحالية: ${developer.volume} Vol بنسبة 1:1 ووقت ${developer.timeMinutes?.min}-${developer.timeMinutes?.max} دقيقة.`] : ["لم تُعرض توصية أكسجين أو وقت لأن مدخلات سياسة المطوّر غير مكتملة أو تتطلب تقييماً."]),
    ...(diagnosis.dyeGrams === undefined || diagnosis.dyeGrams === null
      ? ["لم يُدخل وزن الصبغة؛ عُرضت النسب والترتيب والتفسير دون غرامات، ويظل إجمالي الصبغة وغرامات المطوّر غير متاحين."] : []),
    ...(incompleteInputs.length > 0 ? [`المحاكاة مؤقتة؛ المدخلات الناقصة: ${incompleteInputs.join("، ")}.`] : ["اكتملت مدخلات التشخيص المطلوبة لهذه المحاكاة، مع بقاء التنفيذ مغلقاً."]),
    ...(!zoneLevelsAgree ? ["قراءات المستوى داخل المنطقة المختارة غير متطابقة؛ لم يُحسم قرار الأكسجين والوقت."] : []),
  ];
  return {
    status: "SIMULATION_ONLY", targetProfile: target, rankedCandidates, mix,
    totalDyeGrams: diagnosis.dyeGrams ?? null,
    developerGrams: developer?.grams ?? null,
    reasonCodes: [], developer,
    incompleteInputs, explanation, approvedForFormulaExecution: false,
    developerGramsConfirmed: null, executionAllowed: false, exportAllowed: false, printAllowed: false,
  };
}
