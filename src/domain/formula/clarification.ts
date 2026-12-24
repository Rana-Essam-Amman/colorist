import { assessDiagnosis } from "../diagnosis/client-diagnosis.js";
import type { ClientDiagnosis } from "../diagnosis/client-diagnosis.js";
import { interpretElgonShadeCode } from "./elgon-shade-code.js";
import modaStylingCatalog from "../../../data/elgon/italy/moda-styling.catalog.json";
import type { GreyCoverageBand } from "../diagnosis/client-diagnosis-types.js";

/**
 * Closed salon catalogue and educational calculation layer.
 * Only Elgon Moda & Styling, Oxi-Cream, and the three listed powders are addressable.
 * Calculation previews never authorize chemical execution.
 */

export type LineId = "MODA";
export type BleachId = "BLEACH_GREEN_STRONG" | "BLEACH_PURPLE_ANTI_YELLOW" | "BLEACH_GREEN_CLAY";
export type OxiVol = 10 | 20 | 30 | 40;
export type TimeSpec = {
  nominalMinutes: number;
  minMinutes: number;
  maxMinutes: number;
  phases: { label: string; minutes: number }[];
};

export type DiagnosisInput = {
  currentLevelRoots: number;
  currentLevelLengths: number;
  targetLevel: number;
  targetShade: string;
  greyPercent: number | null;
  greyCoverageBand: GreyCoverageBand | null;
  greyResistant: boolean;
  porosity: "LOW" | "MEDIUM" | "HIGH";
  elasticity: "GOOD" | "SLOW_RETURN" | "GUMMY" | "BREAKS";
  patchTestPassed48h: boolean;
  previousColored: boolean;
  previousColorLevel: number | null;
  keratinType: "NONE" | "NORMAL" | "FORMALDEHYDE";
  scalpCondition: "HEALTHY" | "WOUNDED" | "INFLAMED";
  unwantedTone: "NONE" | "ORANGE" | "YELLOW" | "RED" | "YELLOW_ORANGE";
  wantStrongerReflection: boolean;
  service: "FULL" | "RETOUCH";
  bleachId: BleachId | null;
  totalColorGrams: number;
  correctorStrength?: "LIGHT" | "MEDIUM" | "STRONG";
  intensifierStrength?: "LIGHT" | "STRONG";
  booster0_0Grams?: number;
  highLift?: boolean;
  keratinDaysAgo?: number | null;
  keratinSequence?: "KERATIN_THEN_DYE" | "DYE_THEN_KERATIN";
};


export type DiagnosisInputResolution =
  | { status: "READY"; input: DiagnosisInput }
  | { status: "BLOCKED"; missingFields: string[] };

/**
 * Bridge the existing salon diagnosis into the Moda preview contract.
 * This maps recorded diagnosis data only; it does not calculate or authorize a formula.
 */
export function createDiagnosisInputFromDiagnosis(diagnosis: ClientDiagnosis, totalColorGrams: number): DiagnosisInputResolution {
  const assessment = assessDiagnosis(diagnosis);
  const permittedDefaultIssues = new Set(["zone_porosity_unknown"]);
  const missingFields = assessment.issues
    .filter((issue) => !permittedDefaultIssues.has(issue.code))
    .map((issue) => issue.field);

  const root = diagnosis.zones.roots;
  const midLengths = diagnosis.zones.midLengths;
  const ends = diagnosis.zones.ends;
  const currentLevelRoots = root.artificialLevel ?? root.naturalLevel;
  const currentLevelLengths = midLengths.artificialLevel ?? midLengths.naturalLevel;
  const parsedTarget = diagnosis.targetSwatchId
    ? interpretElgonShadeCode(diagnosis.targetSwatchId, "MODA_STYLING")
    : null;
  const targetLevel = parsedTarget?.status === "KNOWN" ? parsedTarget.level : null;
  // Moda catalog records natural 6 as "6"; accept salon notation 6.0/6/0
  // as the same existing natural shade, without inventing a new catalogue entry.
  const targetShade = parsedTarget?.status === "KNOWN" &&
    parsedTarget.primaryReflection === "NATURAL" &&
    /^\d{1,2}[.,/]0$/.test(diagnosis.targetSwatchId ?? "")
      ? String(parsedTarget.level)
      : diagnosis.targetSwatchId;

  if (currentLevelRoots === null) missingFields.push("zones.roots.currentLevel");
  if (currentLevelLengths === null) missingFields.push("zones.midLengths.currentLevel");
  if (targetLevel === null || targetLevel < 1 || targetLevel > 12) missingFields.push("targetSwatchId.level");
  if (root.resistantOrCoarse === null) missingFields.push("zones.roots.resistantOrCoarse");

  const conditions = [root.condition, midLengths.condition, ends.condition];
  const elasticity = conditions.includes("elasticityConcern") ? "GUMMY"
    : conditions.includes("damaged") ? "BREAKS"
      : conditions.every((condition) => condition === "healthy") ? "GOOD" : "SLOW_RETURN";

  const keratinEntries = diagnosis.chemicalHistory.entries.filter((entry) => entry.treatment === "keratin");
  if (keratinEntries.length > 0) missingFields.push("chemicalHistory.keratinType");

  const family = root.pigmentObservation?.dominantFamily;
  const unwantedTone = family === "orange" ? "ORANGE"
    : family === "yellow" ? "YELLOW"
      : family === "red" ? "RED"
        : family === undefined || family === "unclear" ? null : null;
  if (unwantedTone === null) missingFields.push("zones.roots.pigmentObservation.dominantFamily");

  const service = diagnosis.service === "rootRetouch" ? "RETOUCH"
    : diagnosis.service !== null && [
      "fullColor", "greyCoverage", "colorUnification", "lightening", "bleachAndColor",
      "colorCorrection", "highlightsOnly", "babylights", "balayage", "ombre", "foilyage",
      "partialHighlights", "fullHighlights", "lowlights", "repigmentation"
    ].includes(diagnosis.service) ? "FULL" : null;
  if (service === null) missingFields.push("service");

  if (missingFields.length > 0) {
    return { status: "BLOCKED", missingFields: [...new Set(missingFields)] };
  }

  const knownTreatments = diagnosis.chemicalHistory.entries.filter((entry) => entry.treatment !== "none");
  const previousColored = knownTreatments.length > 0;
  const previousColorLevel = previousColored
    ? root.artificialLevel ?? midLengths.artificialLevel ?? ends.artificialLevel
    : null;

  const zonePorosities = [root.porosity, midLengths.porosity, ends.porosity];
  const porosity = zonePorosities.includes("unknown")
    ? "MEDIUM"
    : zonePorosities.includes("high")
      ? "HIGH"
      : zonePorosities.every((value) => value === "low")
        ? "LOW" : "MEDIUM";

  const greyPercent = root.greyPercent;
  const greyCoverageBand = root.greyCoverageBand ?? null;
  const allergyTest = diagnosis.allergyAlertTest;
  const testDurationMs = allergyTest.performedAt && allergyTest.observationCompletedAt
    ? Date.parse(`${allergyTest.observationCompletedAt}T00:00:00.000Z`) -
      Date.parse(`${allergyTest.performedAt}T00:00:00.000Z`)
    : 0;
  const patchTestPassed48h = allergyTest.status === "noReaction" &&
    allergyTest.instructionsFollowed &&
    Boolean(allergyTest.testedProductRef?.trim()) &&
    Boolean(allergyTest.instructionSourceRef?.trim()) &&
    testDurationMs >= 48 * 60 * 60 * 1000;

  return {
    status: "READY",
    input: {
      currentLevelRoots: currentLevelRoots!,
      currentLevelLengths: currentLevelLengths!,
      targetLevel: targetLevel!,
      targetShade: targetShade!,
      greyPercent,
      greyCoverageBand,
      greyResistant: root.resistantOrCoarse!,
      porosity,
      elasticity: elasticity!,
      patchTestPassed48h,
      previousColored,
      previousColorLevel,
      keratinType: "NONE",
      scalpCondition: diagnosis.scalpAssessment === "normal" ? "HEALTHY"
        : diagnosis.scalpAssessment === "wounded" ? "WOUNDED" : "INFLAMED",
      unwantedTone: unwantedTone!,
      wantStrongerReflection: false,
      service: service!,
      bleachId: null,
      totalColorGrams
    }
  };
}

export type GreyBand = GreyCoverageBand;
export type CoverageSplit = {
  band: GreyBand;
  fashionPercent: number;
  naturalPercent: number;
};

const naturalShadeCodes = new Set(
  modaStylingCatalog.entries
    .filter((entry) => entry.entryType === "shade" && entry.family === "Naturals")
    .map((entry) => entry.code)
);
const doubleNaturalShadeCodes = new Set(
  modaStylingCatalog.entries
    .filter((entry) => entry.entryType === "shade" && entry.family === "Intense Naturals")
    .map((entry) => entry.code)
);

type NaturalBaseResolution = { shade: string; downgradedFromDoubleNatural: boolean };

function resolveNaturalBaseShade(targetLevel: number, band: GreyBand): NaturalBaseResolution | null {
  const singleNatural = `${targetLevel}/0`;
  const naturalCatalogueCode = String(targetLevel);
  if (band === "41-70") {
    if (naturalShadeCodes.has(singleNatural)) {
      return { shade: singleNatural, downgradedFromDoubleNatural: false };
    }
    if (naturalShadeCodes.has(naturalCatalogueCode)) {
      return { shade: naturalCatalogueCode, downgradedFromDoubleNatural: false };
    }
    return null;
  }
  const doubleNatural = `${targetLevel}/00`;
  if (doubleNaturalShadeCodes.has(doubleNatural)) {
    return { shade: doubleNatural, downgradedFromDoubleNatural: false };
  }
  if (naturalShadeCodes.has(singleNatural)) {
    return { shade: singleNatural, downgradedFromDoubleNatural: true };
  }
  if (naturalShadeCodes.has(naturalCatalogueCode)) {
    return { shade: naturalCatalogueCode, downgradedFromDoubleNatural: true };
  }
  return null;
}

type NaturalTargetBase = { shade: string; fallbackWarning?: string; missingCodes?: string[] };
function resolveNaturalTargetBase(level: number, band: GreyBand): NaturalTargetBase {
  const targetCode = String(level);
  if (!naturalShadeCodes.has(targetCode)) return {
    shade: targetCode,
    missingCodes: band === "71-100" ? [`${level}/00`, targetCode] : [targetCode],
  };
  if (band === "0-40") return { shade: targetCode };
  if (band === "41-70") return { shade: targetCode };
  const doubleNatural = `${level}/00`;
  if (doubleNaturalShadeCodes.has(doubleNatural)) return { shade: doubleNatural };
  return {
    shade: targetCode,
    fallbackWarning: `ELGON-GREY-BAND-COVERAGE [line_id=MODA]: كود /00 للمستوى ${level} غير متوفر؛ أبقينا هدف Natural /0 ${targetCode} واستخدمناه كأساس من المستوى نفسه مع دمج الوزن.`,
  };
}

export type Route = "DIRECT" | "COLOR_REMOVER_FIRST" | "BLEACH_CHECK" | "FILLER_THEN_COLOR" | "BLOCKED";
export type RouteResult = {
  route: Route;
  secondaryRoutes: string[];
  planSteps: string[];
  safetyReasons: string[];
};

export type FormulaResult = {
  status: "DRAFT_EDUCATIONAL_PREVIEW" | "BLOCKED";
  provenance: "INFERRED_ELGON_UNVERIFIED";
  lineId: LineId;
  approved_for_formula_execution: false;
  executionAllowed: false;
  canExport: false;
  canPrint: false;
  colorParts: { shade: string; grams: number; role: "FASHION" | "NATURAL" | "CORRECTOR" | "INTENSIFIER" | "BOOSTER_0_0" }[];
  developer: { product: "OXI_CREAM"; vol: OxiVol; lengthsVol: OxiVol; grams: number };
  totalColorGrams: number;
  totalMixGrams: number;
  timeMinutes: number;
  timeSpec: TimeSpec;
  route: Route;
  secondaryRoutes: string[];
  planSteps: string[];
  steps: string[];
  warnings: string[];
  awrUsed: string[];
  trace: string[];
};

export type BleachPreviewInput = {
  bleachId: BleachId;
  powderGrams: number;
  developerVol: OxiVol;
  application: "FULL_HEAD" | "OFF_SCALP" | "BALAYAGE_FREEHAND_NO_FOIL";
  startingLevel?: number;
  targetLevel?: number;
  deepLiftFromBlack?: boolean;
  patchTestPassed48h?: boolean;
  elasticity?: "GOOD" | "SLOW_RETURN" | "GUMMY" | "BREAKS";
  scalpCondition?: "HEALTHY" | "WOUNDED" | "INFLAMED";
  strandTestPassed?: boolean;
};
export type BleachPreviewResult = {
  status: "DRAFT_EDUCATIONAL_PREVIEW" | "NOT_IN_SALON" | "INVALID_COMBINATION" | "BLOCKED";
  provenance: "INFERRED_ELGON_UNVERIFIED";
  lineId: LineId;
  bleachId: BleachId;
  powderGrams: number;
  developer: { product: "OXI_CREAM"; vol: OxiVol; grams: number };
  ratio: "1:2";
  timeSpec: TimeSpec;
  checksEveryMinutes: 10;
  maximumMinutes: 50;
  warnings: string[];
  awrUsed: string[];
  trace: string[];
  approved_for_formula_execution: false;
  executionAllowed: false;
  canExport: false;
  canPrint: false;
};

export const SALON_CATALOGUE = {
  dye: [{ id: "MODA", brand: "Elgon", name: "Moda & Styling", packageSizeMl: 125 }],
  developer: [{ id: "OXI_CREAM", brand: "Elgon", name: "Oxi-Cream", volumes: [10, 20, 30, 40] as const }],
  bleach: [
    { id: "BLEACH_GREEN_STRONG", brand: "Elgon", name: "Super 9", identity: "green strong" },
    { id: "BLEACH_PURPLE_ANTI_YELLOW", brand: "Elgon", name: "Ultra Violet", identity: "purple anti-yellow" },
    { id: "BLEACH_GREEN_CLAY", brand: "Elgon", name: "Freehand Clay", identity: "green clay" },
  ],
} as const;

const PREVIEW_WARNING = "Not Elgon official, requires licensed professional + patch test 48h + strand test.";
const roundGram = (value: number): number => Math.round(value);
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export type CatalogueResolution =
  | { status: "AVAILABLE"; catalogueId: string }
  | { status: "NOT_IN_SALON"; requested: string };

export function resolveSalonProduct(requested: string): CatalogueResolution {
  const ids = [
    "MODA", "OXI_CREAM",
    "BLEACH_GREEN_STRONG", "BLEACH_PURPLE_ANTI_YELLOW", "BLEACH_GREEN_CLAY",
  ];
  return ids.includes(requested)
    ? { status: "AVAILABLE", catalogueId: requested }
    : { status: "NOT_IN_SALON", requested };
}

export function getGreyBand(greyPercent: number): GreyBand {
  if (!Number.isFinite(greyPercent) || greyPercent < 0 || greyPercent > 100) {
    throw new RangeError("greyPercent must be between 0 and 100");
  }
  return greyPercent <= 40 ? "0-40" : greyPercent <= 70 ? "41-70" : "71-100";
}

/** Elgon grey-band decision approved 2026-12-24; exact percentage is optional when a band is recorded. */
export function getCoverageSplit(
  greyPercent: number | null,
  greyCoverageBand: GreyBand | null = null
): CoverageSplit {
  const derivedBand = greyPercent === null ? null : getGreyBand(greyPercent);
  if (greyCoverageBand !== null && derivedBand !== null && greyCoverageBand !== derivedBand) {
    throw new RangeError("greyCoverageBand conflicts with greyPercent");
  }
  const band = greyCoverageBand ?? derivedBand;
  if (band === null) throw new RangeError("greyCoverageBand or greyPercent is required");
  const split: Record<GreyBand, Omit<CoverageSplit, "band">> = {
    "0-40": { fashionPercent: 100, naturalPercent: 0 },
    "41-70": { fashionPercent: 75, naturalPercent: 25 },
    "71-100": { fashionPercent: 50, naturalPercent: 50 },
  };
  return { band, ...split[band] };
}

/** AWR-104: Moda dye developer combinations only. */
export function getModaDeveloper(vol: OxiVol, highLift = false): { ratio: 1 | 2; gramsForColor: (grams: number) => number } {
  if (highLift) {
    if (vol !== 40) throw new RangeError("INVALID_COMBINATION: Moda High-lift requires Oxi-Cream 40 Vol.");
    return { ratio: 2, gramsForColor: grams => grams * 2 };
  }
  if (vol === 40) throw new RangeError("INVALID_COMBINATION: Oxi-Cream 40 Vol is reserved for Moda High-lift.");
  return { ratio: 1, gramsForColor: grams => grams };
}

/** AWR-108: interval interpretation for the only supported permanent colour line. */
export function getKeratinInterval(input: Pick<DiagnosisInput, "keratinType" | "keratinDaysAgo" | "keratinSequence">): {
  requiredDays: number;
  waitingRequired: boolean;
  reason: string;
} {
  if (input.keratinType === "NONE") return { requiredDays: 0, waitingRequired: false, reason: "No keratin treatment recorded." };
  const requiredDays = input.keratinType === "FORMALDEHYDE"
    ? 30
    : input.keratinSequence === "DYE_THEN_KERATIN" ? 14 : 21;
  const elapsed = input.keratinDaysAgo ?? null;
  return {
    requiredDays,
    waitingRequired: elapsed === null || elapsed < requiredDays,
    reason: input.keratinType === "FORMALDEHYDE"
      ? "AWR-108: formaldehyde keratin interval is 30 days."
      : input.keratinSequence === "DYE_THEN_KERATIN"
        ? "AWR-108: dye then keratin interval is 14 days."
        : "AWR-108: keratin then permanent colour interval is 21 days.",
  };
}

export function getRoute(input: DiagnosisInput): RouteResult {
  const safetyReasons: string[] = [];
  if (!input.patchTestPassed48h) safetyReasons.push("48-hour patch test has not passed.");
  if (input.elasticity === "GUMMY" || input.elasticity === "BREAKS") safetyReasons.push("Hair elasticity failed the safety gate.");
  if (input.scalpCondition !== "HEALTHY") safetyReasons.push("Scalp is not healthy.");
  if (safetyReasons.length) return { route: "BLOCKED", secondaryRoutes: [], planSteps: [], safetyReasons };

  const remover = input.previousColored && input.previousColorLevel !== null && input.targetLevel > input.previousColorLevel;
  const liftNeeded = input.targetLevel - input.currentLevelRoots;
  const bleach = liftNeeded >= 4;
  const filler = input.currentLevelRoots >= 8 && input.currentLevelRoots - input.targetLevel >= 2;
  const fillerShade = input.targetLevel === 6 && input.currentLevelRoots >= 9 && input.currentLevelRoots <= 10
    ? "7/4"
    : input.targetLevel === 5 && input.currentLevelRoots >= 8 && input.currentLevelRoots <= 9
      ? "6/4"
      : input.targetLevel === 4 && input.currentLevelRoots >= 8
        ? "5/5"
        : null;
  const fillerInstruction = fillerShade
    ? `Apply filler ${fillerShade} for 10-15 minutes; rinse without shampoo.`
    : "Filler is required; no mapped shade is inferred for this level pair.";

  if (remover) {
    return {
      route: "COLOR_REMOVER_FIRST",
      secondaryRoutes: filler ? ["FILLER_THEN_COLOR"] : [],
      planSteps: [
        "1. Colour-removal route first; reassess hair before any subsequent service.",
        ...(filler ? [`2. ${fillerInstruction}`] : []),
        `${filler ? "3" : "2"}. Reassess, then plan final colour.`,
      ],
      safetyReasons,
    };
  }
  if (bleach) return { route: "BLEACH_CHECK", secondaryRoutes: [], planSteps: ["Select one listed powder, then calculate its separate educational preview."], safetyReasons };
  if (filler) return {
    route: "FILLER_THEN_COLOR", secondaryRoutes: [],
    planSteps: [`1. ${fillerInstruction}`, "2. Reassess, then final Moda colour."],
    safetyReasons,
  };
  return { route: "DIRECT", secondaryRoutes: [], planSteps: ["Moda educational colour preview."], safetyReasons };
}

function getCorrector(input: DiagnosisInput, fashionGrams: number): { shade: string; grams: number } | null {
  if (input.unwantedTone === "NONE" || input.unwantedTone === "YELLOW_ORANGE") return null;
  const shade = input.unwantedTone === "ORANGE" ? "BLUE" : input.unwantedTone === "YELLOW" ? "VIOLET" : "GREEN";
  const base = input.correctorStrength === "LIGHT" ? 2 : input.correctorStrength === "STRONG" ? 8 : 5;
  const levelCap = input.targetLevel >= 9 ? 3 : input.totalColorGrams * 0.15; // AWR-102: 15% maximum
  const porosityCap = input.porosity === "HIGH" ? 5 : 9;
  const grams = Math.min(fashionGrams, roundGram(input.totalColorGrams * base / 60), levelCap, porosityCap);
  return { shade, grams };
}

function buildModaTimeSpec(input: DiagnosisInput, vol: OxiVol): TimeSpec {
  const base = vol === 10 ? 20 : vol === 40 ? 45 : 35;
  const porosityAdjustment = input.porosity === "HIGH" ? -5 : input.porosity === "LOW" ? 5 : 0;
  const resistantGreyAdjustment = input.greyResistant && vol === 20 ? 10 : 0;
  const nominalMinutes = Math.max(5, base + porosityAdjustment + resistantGreyAdjustment);
  return { nominalMinutes, minMinutes: nominalMinutes, maxMinutes: nominalMinutes, phases: [{ label: "Moda processing", minutes: nominalMinutes }] };
}

/** Moda-only educational preview. Missing commercial data never causes BLOCKED. */
export function calculateFormula(input: DiagnosisInput): FormulaResult {
  const route = getRoute(input);
  const warnings = [PREVIEW_WARNING];
  const awrUsed = ["ELGON-GREY-BAND-COVERAGE", "AWR-104"];
  const trace: string[] = [];
  let coverage: CoverageSplit | null = null;
  try {
    coverage = getCoverageSplit(input.greyPercent, input.greyCoverageBand);
  } catch {
    coverage = null;
  }
  const targetIsDoubleNatural = /^\\d{1,2}(?:[.,]\\d+)?\\/00$/.test(input.targetShade);
  if (coverage && targetIsDoubleNatural) coverage = { ...coverage, fashionPercent: 100, naturalPercent: 0 };
  const naturalTargetMatch = /^(\d{1,2})(?:[.,](\d+))?$/.exec(input.targetShade) ?? /^(\d{1,2}(?:[.,]\d+)?)\/0$/.exec(input.targetShade);
  const naturalTarget = naturalTargetMatch !== null && !targetIsDoubleNatural;
  const naturalTargetLower = Math.floor(input.targetLevel);
  const naturalTargetFraction = input.targetLevel - naturalTargetLower;
  const naturalTargetLevels = naturalTarget && naturalTargetFraction > 0
    ? [naturalTargetLower, naturalTargetLower + 1]
    : naturalTarget ? [naturalTargetLower] : [];
  const doubleNaturalTargetLevels = targetIsDoubleNatural && naturalTargetFraction > 0
    ? [naturalTargetLower, naturalTargetLower + 1]
    : [];
  const naturalTargetPlans = coverage && naturalTarget
    ? naturalTargetLevels.map(level => resolveNaturalTargetBase(level, coverage!.band))
    : [];
  const naturalBase = coverage && coverage.naturalPercent > 0 && !naturalTarget
    ? resolveNaturalBaseShade(input.targetLevel, coverage.band)
    : null;
  const missingNaturalTargetCodes = naturalTargetPlans.flatMap(plan => plan.missingCodes ?? []);
  const coverageBlockReason = !coverage
    ? "Grey coverage requires a valid band or exact percentage; absent, invalid, or contradictory inputs block the preview."
    : naturalTarget && missingNaturalTargetCodes.length > 0
      ? `Required Natural target/base code(s) are unavailable: ${missingNaturalTargetCodes.join(", ")}; preview blocked.`
      : !naturalTarget && coverage.naturalPercent > 0 && !naturalBase
        ? `No same-level Elgon Natural /00 or /0 shade exists at target level ${input.targetLevel}; preview blocked.`
        : null;

  if (route.route === "BLOCKED" || !coverage || coverageBlockReason !== null) {
    return {
      status: "BLOCKED", provenance: "INFERRED_ELGON_UNVERIFIED", lineId: "MODA",
      approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
      colorParts: [], developer: { product: "OXI_CREAM", vol: 10, lengthsVol: 10, grams: 0 },
      totalColorGrams: input.totalColorGrams, totalMixGrams: 0, timeMinutes: 0,
      timeSpec: { nominalMinutes: 0, minMinutes: 0, maxMinutes: 0, phases: [] },
      route: "BLOCKED", secondaryRoutes: [], planSteps: [], steps: [],
      warnings: [...warnings, ...route.safetyReasons, ...(coverageBlockReason ? [coverageBlockReason] : [])], awrUsed: ["AWR-SAFETY"],
      trace: [coverageBlockReason ? `ELGON-GREY-BAND-COVERAGE [line_id=MODA]: ${coverageBlockReason}` : "AWR-SAFETY [line_id=MODA]: explicit safety gate failed; calculation stopped."],
    };
  }

  if (route.route === "COLOR_REMOVER_FIRST") {
    warnings.push("Remover-first route: direct Moda formula withheld pending reassessment; no unlisted remover product is selected.");
    const timeSpec = buildModaTimeSpec(input, 10);
    return {
      status: "DRAFT_EDUCATIONAL_PREVIEW", provenance: "INFERRED_ELGON_UNVERIFIED", lineId: "MODA",
      approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
      colorParts: [], developer: { product: "OXI_CREAM", vol: 10, lengthsVol: 10, grams: 0 },
      totalColorGrams: input.totalColorGrams, totalMixGrams: 0, timeMinutes: timeSpec.nominalMinutes,
      timeSpec,
      route: route.route, secondaryRoutes: route.secondaryRoutes, planSteps: route.planSteps, steps: route.planSteps,
      warnings, awrUsed: route.secondaryRoutes.length ? ["AWR-108", "AWR-111"] : ["AWR-108"],
      trace: ["AWR-ROUTE [line_id=MODA]: COLOR_REMOVER_FIRST has priority; direct formula withheld.", ...(route.secondaryRoutes.length ? ["AWR-111 [line_id=MODA]: filler retained as secondary step 2."] : [])],
    };
  }

  if (route.route === "BLEACH_CHECK") {
    warnings.push("AWR-104 [line_id=MODA]: lift request is outside the direct Moda colour route; choose a listed powder for a separate preview.");
    return {
      status: "DRAFT_EDUCATIONAL_PREVIEW", provenance: "INFERRED_ELGON_UNVERIFIED", lineId: "MODA",
      approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
      colorParts: [], developer: { product: "OXI_CREAM", vol: 20, lengthsVol: 20, grams: 0 },
      totalColorGrams: input.totalColorGrams, totalMixGrams: 0, timeMinutes: 0,
      timeSpec: { nominalMinutes: 0, minMinutes: 0, maxMinutes: 0, phases: [] },
      route: "BLEACH_CHECK", secondaryRoutes: [], planSteps: route.planSteps, steps: route.planSteps,
      warnings, awrUsed: ["AWR-104", "AWR-106"],
      trace: ["AWR-104 [line_id=MODA]: liftNeeded >= 4; direct dye formula withheld.", "AWR-106 [line_id=MODA]: powder selection is a separate catalogue-constrained calculation."],
    };
  }

  if (naturalBase?.downgradedFromDoubleNatural) {
    warnings.push(`ELGON-GREY-BAND-COVERAGE [line_id=MODA]: same-level /00 is unavailable; Natural base was reduced to /0 at target level ${input.targetLevel}.`);
  }
  if (naturalTarget) for (const plan of naturalTargetPlans) if (plan.fallbackWarning) warnings.push(plan.fallbackWarning);
  const total = input.totalColorGrams;
  const fashionInitial = roundGram(total * coverage.fashionPercent / 100);
  const naturalGrams = total - fashionInitial;
  let fashionGrams = fashionInitial;
  const colorParts: FormulaResult["colorParts"] = [];
  if (targetIsDoubleNatural && naturalTargetFraction > 0) {
    const weights = [1 - naturalTargetFraction, naturalTargetFraction];
    doubleNaturalTargetLevels.forEach((level, index) => {
      colorParts.push({ shade: `${level}/00`, grams: roundGram(total * weights[index]!), role: "FASHION" });
    });
  } else if (naturalTarget) {
    const parts = new Map<string, { grams: number; role: "FASHION" | "NATURAL" }>();
    const lowerWeight = naturalTargetFraction > 0 ? 1 - naturalTargetFraction : 1;
    const weights = naturalTargetFraction > 0 ? [lowerWeight, naturalTargetFraction] : [1];
    naturalTargetLevels.forEach((level, index) => {
      const targetCode = String(level);
      const targetGrams = total * coverage!.fashionPercent / 100 * weights[index]!;
      const existingTarget = parts.get(targetCode);
      parts.set(targetCode, { grams: (existingTarget?.grams ?? 0) + targetGrams, role: "FASHION" });
    });
    if (coverage.naturalPercent > 0) naturalTargetLevels.forEach((level, index) => {
      const baseCode = naturalTargetPlans[index]!.shade;
      const baseGrams = total * coverage!.naturalPercent / 100 * weights[index]!;
      const existingBase = parts.get(baseCode);
      parts.set(baseCode, { grams: (existingBase?.grams ?? 0) + baseGrams, role: existingBase?.role === "FASHION" ? "FASHION" : "NATURAL" });
    });
    for (const [shade, part] of parts) colorParts.push({ shade, grams: roundGram(part.grams), role: part.role });
  } else {
    if (fashionGrams > 0) colorParts.push({ shade: input.targetShade, grams: fashionGrams, role: "FASHION" });
    if (naturalGrams > 0 && naturalBase) colorParts.push({ shade: naturalBase.shade, grams: naturalGrams, role: "NATURAL" });
  }
  trace.push(`ELGON-GREY-BAND-COVERAGE [line_id=MODA]: grey=${input.greyPercent ?? "not-recorded"}; band=${coverage!.band}; target=${coverage!.fashionPercent}%; natural=${coverage!.naturalPercent}%.`);
  if (naturalTarget) trace.push("NATURAL-TARGET-GREY-POLICY [line_id=MODA]: target /0 identity is preserved; duplicate target/base codes are merged and fallback warnings are retained.");

  const corrector = getCorrector(input, fashionGrams);
  if (input.unwantedTone === "YELLOW_ORANGE") {
    warnings.push("AWR-102 [line_id=MODA]: no single corrector mapping was supplied for YELLOW_ORANGE; no corrector amount inferred.");
  } else if (corrector) {
    fashionGrams -= corrector.grams;
    const fashionPart = colorParts.find(part => part.role === "FASHION");
    if (fashionPart) fashionPart.grams -= corrector.grams;
    colorParts.push({ shade: corrector.shade, grams: corrector.grams, role: "CORRECTOR" });
    awrUsed.push("AWR-102");
    trace.push(`AWR-102 [line_id=MODA]: ${corrector.shade} ${corrector.grams}g deducted from fashion portion.`);
  }

  if (input.wantStrongerReflection) {
    const base = input.intensifierStrength === "STRONG" ? 10 : 5;
    const grams = Math.min(fashionGrams, roundGram(total * base / 60), roundGram(15 * total / 60), input.targetShade.match(/^\d+\/\d{3}$/) ? 5 : roundGram(15 * total / 60));
    const fashionPart = colorParts.find(part => part.role === "FASHION");
    if (fashionPart) fashionPart.grams -= grams;
    fashionGrams -= grams;
    colorParts.push({ shade: "INTENSIFIER", grams, role: "INTENSIFIER" });
    awrUsed.push("AWR-103");
    trace.push(`AWR-103 [line_id=MODA]: intensifier ${grams}g replaces fashion mass.`);
  }

  if (input.booster0_0Grams !== undefined) {
    const requestedBooster = Number.isFinite(input.booster0_0Grams) ? input.booster0_0Grams : 5;
    const boosterGrams = Math.min(
      fashionGrams,
      clamp(requestedBooster, 5 * total / 60, 15 * total / 60),
    );
    const fashionPart = colorParts.find(part => part.role === "FASHION");
    if (fashionPart) fashionPart.grams -= boosterGrams;
    fashionGrams -= boosterGrams;
    colorParts.push({ shade: "0/0", grams: boosterGrams, role: "BOOSTER_0_0" });
    awrUsed.push("AWR-103");
    trace.push(`AWR-103 [line_id=MODA]: 0/0 booster ${boosterGrams}g replaces part of fashion mass.`);
  }

  if (input.porosity === "HIGH") {
    warnings.push("AWR-112 [line_id=MODA]: high porosity; reduce developer strength by one step on lengths, reduce time by 5 minutes, corrector cap 5g.");
    awrUsed.push("AWR-112");
  } else if (input.porosity === "LOW") {
    trace.push("AWR-112 [line_id=MODA]: low porosity; add 5 minutes.");
    awrUsed.push("AWR-112");
  }
  if (input.greyResistant) {
    trace.push("AWR-100 [line_id=MODA]: resistant grey adds 10 minutes and fixes developer at 20 Vol.");
    awrUsed.push("AWR-100");
  }
  if (input.service === "RETOUCH") warnings.push("AWR-RETOUCH [line_id=MODA]: apply to roots only; refresh lengths only if faded during final minutes.");
  if (input.previousColored && input.previousColorLevel === null) warnings.push("AWR-ROUTE [line_id=MODA]: previous artificial-colour level was not supplied; remover-first eligibility could not be confirmed.");

  const lift = input.targetLevel - input.currentLevelRoots;
  let vol: OxiVol = lift <= 0 ? 10 : lift <= 2 ? 20 : 30;
  if (input.greyResistant) vol = 20;
  if (lift === 3 && (input.previousColored || input.porosity === "HIGH" || input.elasticity === "SLOW_RETURN")) {
    vol = 20;
    warnings.push("AWR-104 [line_id=MODA]: lift 3 reduced to 20 Vol due to hair history/condition.");
  }
  if (input.highLift && !input.greyResistant) vol = 40;
  if (input.highLift && input.greyResistant) warnings.push("AWR-100/104 [line_id=MODA]: resistant grey fixes developer at 20 Vol; High-lift ratio is not applied.");
  if (vol === 30 && (input.previousColored || input.porosity === "HIGH" || input.elasticity !== "GOOD")) {
    vol = 20;
    warnings.push("AWR-104 [line_id=MODA]: 30 Vol restricted to virgin, healthy hair; preview reduced to 20 Vol.");
  }
  if (vol === 40 && !input.highLift) {
    vol = 20;
    warnings.push("AWR-104 [line_id=MODA]: 40 Vol is reserved for High-lift.");
  }
  const ratio = getModaDeveloper(vol, input.highLift && !input.greyResistant).ratio;
  const developerGrams = total * ratio;
  const volSteps: OxiVol[] = [10, 20, 30, 40];
  // OxiVol is restricted to the complete volSteps set; HIGH porosity steps down one level, floored at 10 Vol.
  const lengthsVol: OxiVol = input.porosity === "HIGH"
    ? volSteps[Math.max(0, volSteps.indexOf(vol) - 1)]!
    : vol;
  if (lengthsVol !== vol) warnings.push("AWR-112 [line_id=MODA]: lengths use the reduced Vol; total Oxi-Cream grams are shown, but zone-specific mass split requires zone grams.");
  const timeSpec = buildModaTimeSpec(input, vol);
  trace.push(`AWR-104 [line_id=MODA]: Oxi-Cream ${vol} Vol; ratio 1:${ratio}; ${developerGrams}g.`);
  trace.push(`AWR-104/112 [line_id=MODA]: time ${timeSpec.nominalMinutes} minutes.`);

  const keratin = getKeratinInterval(input);
  if (keratin.waitingRequired) warnings.push(`${keratin.reason} Required interval: ${keratin.requiredDays} days.`);
  if (input.keratinType !== "NONE") {
    awrUsed.push("AWR-108");
    trace.push(`AWR-108 [line_id=MODA]: ${keratin.reason}`);
  }
  if (route.route === "FILLER_THEN_COLOR") {
    awrUsed.push("AWR-111");
    const fillerShade = input.targetLevel === 6 && input.currentLevelRoots >= 9 && input.currentLevelRoots <= 10
      ? "7/4"
      : input.targetLevel === 5 && input.currentLevelRoots >= 8 && input.currentLevelRoots <= 9
        ? "6/4"
        : input.targetLevel === 4 && input.currentLevelRoots >= 8
          ? "5/5"
          : null;
    if (fillerShade) {
      warnings.push(`AWR-111 [line_id=MODA]: filler preview ${fillerShade}, 10-15 minutes, rinse without shampoo, then reassess.`);
      trace.push(`AWR-111 [line_id=MODA]: filler ${fillerShade}; 10-15 minutes; rinse without shampoo before final colour.`);
    } else {
      warnings.push("AWR-111 [line_id=MODA]: filler route applies, but this target/current-level pair has no supplied filler mapping; no shade inferred.");
      trace.push("AWR-111 [line_id=MODA]: filler route selected; no mapped shade inferred.");
    }
  }

  const colorTotal = colorParts.reduce((sum, part) => sum + part.grams, 0);
  if (colorTotal !== total) warnings.push(`AWR-100/102/103 [line_id=MODA]: colour mass reconciliation needed (${colorTotal}g of ${total}g).`);
  return {
    status: "DRAFT_EDUCATIONAL_PREVIEW", provenance: "INFERRED_ELGON_UNVERIFIED", lineId: "MODA",
    approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
    colorParts, developer: { product: "OXI_CREAM", vol, lengthsVol, grams: developerGrams },
    totalColorGrams: total, totalMixGrams: total + developerGrams,
    timeMinutes: timeSpec.nominalMinutes, timeSpec,
    route: route.route, secondaryRoutes: route.secondaryRoutes, planSteps: route.planSteps,
    steps: [...route.planSteps, "Educational preview only; execution/export/print remain disabled."],
    warnings, awrUsed: [...new Set(awrUsed)], trace,
  };
}

/** AWR-106: closed powder set, fixed 1:2 ratio, ten-minute checks, 50-minute ceiling. */
export function calculateBleachPreview(input: BleachPreviewInput): BleachPreviewResult {
  const warnings = [PREVIEW_WARNING];
  const invalid = (message: string, status: BleachPreviewResult["status"] = "INVALID_COMBINATION"): BleachPreviewResult => ({
    status, provenance: "INFERRED_ELGON_UNVERIFIED", lineId: "MODA",
    bleachId: input.bleachId, powderGrams: input.powderGrams,
    developer: { product: "OXI_CREAM", vol: input.developerVol, grams: 0 }, ratio: "1:2",
    timeSpec: { nominalMinutes: 10, minMinutes: 10, maxMinutes: 50, phases: [{ label: "Mandatory check interval", minutes: 10 }] },
    checksEveryMinutes: 10, maximumMinutes: 50, warnings: [...warnings, message],
    awrUsed: ["AWR-106"], trace: [`AWR-106 [line_id=MODA]: ${message}`],
    approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
  });
  if (!["BLEACH_GREEN_STRONG", "BLEACH_PURPLE_ANTI_YELLOW", "BLEACH_GREEN_CLAY"].includes(input.bleachId)) {
    return invalid("NOT_IN_SALON", "NOT_IN_SALON");
  }
  const safetyReasons: string[] = [];
  if (input.patchTestPassed48h === false) safetyReasons.push("48-hour patch test has not passed.");
  if (input.elasticity === "GUMMY" || input.elasticity === "BREAKS") safetyReasons.push("Hair elasticity failed the safety gate.");
  if (input.scalpCondition !== undefined && input.scalpCondition !== "HEALTHY") safetyReasons.push("Scalp is not healthy.");
  if (safetyReasons.length) return invalid(`Safety gate: ${safetyReasons.join(" ")}`, "BLOCKED");
  if (!Number.isFinite(input.powderGrams) || input.powderGrams <= 0) return invalid("Powder grams must be a positive gram value.");
  if (input.bleachId === "BLEACH_GREEN_CLAY" && input.application !== "BALAYAGE_FREEHAND_NO_FOIL") {
    return invalid("Freehand Clay is restricted to freehand balayage without foil; it is not a full-head powder.");
  }
  if (input.bleachId === "BLEACH_PURPLE_ANTI_YELLOW" && input.deepLiftFromBlack) {
    return invalid("Ultra Violet is not for deep lift from black.");
  }
  if (input.bleachId === "BLEACH_GREEN_CLAY" && input.developerVol === 40) return invalid("Freehand Clay does not support 40 Vol.");
  if (input.startingLevel !== undefined && input.targetLevel !== undefined) {
    const lift = input.targetLevel - input.startingLevel;
    const allowed = input.bleachId === "BLEACH_GREEN_CLAY"
      ? (input.developerVol === 10 ? [1, 2] : input.developerVol === 20 ? [2, 3] : input.developerVol === 30 ? [3, 4] : [])
      : (input.developerVol === 10 ? [1, 2] : input.developerVol === 20 ? [2, 3, 4] : input.developerVol === 30 ? [4, 5, 6] : [6, 7]);
    if (!allowed.includes(lift)) return invalid(`AWR-106 lift range mismatch: requested ${lift} levels is not in the supplied range for this powder/Vol combination.`);
  }
  if (input.bleachId === "BLEACH_GREEN_CLAY" && input.developerVol === 30 && input.application !== "BALAYAGE_FREEHAND_NO_FOIL") return invalid("Freehand Clay 30 Vol remains freehand-only.");
  if (input.developerVol === 30 && input.application !== "OFF_SCALP" && input.bleachId !== "BLEACH_GREEN_CLAY") {
    return invalid("30 Vol powder use is off-scalp only.");
  }
  if (input.developerVol === 40 && input.application !== "OFF_SCALP") return invalid("40 Vol powder use is off-scalp professional-only.");
  const developerGrams = input.powderGrams * 2;
  const timeSpec: TimeSpec = {
    nominalMinutes: 10, minMinutes: 10, maxMinutes: 50,
    phases: [{ label: "Check progress", minutes: 10 }],
  };
  warnings.push("AWR-106: inspect every 10 minutes; never exceed 50 minutes.");
  if (input.strandTestPassed === false) warnings.push("AWR-106: strand test did not pass; do not proceed.");
  if (input.strandTestPassed === undefined) warnings.push("AWR-106: strand-test result not supplied; licensed professional assessment required.");
  if (input.developerVol === 40) warnings.push("AWR-106: 40 Vol is professional-only.");
  if (input.developerVol === 30) warnings.push("AWR-106: 30 Vol is off-scalp only.");
  if (input.bleachId === "BLEACH_PURPLE_ANTI_YELLOW") warnings.push("AWR-106: anti-yellow powder is for blonde work, not deep lift from black.");
  if (input.bleachId === "BLEACH_GREEN_CLAY") warnings.push("AWR-106: Freehand Clay is for freehand balayage without foil; no full-head application.");
  return {
    status: "DRAFT_EDUCATIONAL_PREVIEW", provenance: "INFERRED_ELGON_UNVERIFIED", lineId: "MODA",
    bleachId: input.bleachId, powderGrams: input.powderGrams,
    developer: { product: "OXI_CREAM", vol: input.developerVol, grams: developerGrams },
    ratio: "1:2", timeSpec, checksEveryMinutes: 10, maximumMinutes: 50,
    warnings, awrUsed: ["AWR-106"],
    trace: [`AWR-106 [line_id=MODA]: ${input.bleachId}; ${input.powderGrams}g powder + ${developerGrams}g Oxi-Cream ${input.developerVol} Vol; ratio 1:2.`],
    approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
  };
}
