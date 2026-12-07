/**
 * Elgon Clarification Layer.
 *
 * Calculation is an educational draft preview only. Chemical execution remains disabled.
 * Rule values are consumed as owner-provided working rules AWR-100..AWR-112;
 * this module does not certify them as manufacturer instructions.
 */

export type LineId = "MODA" | "GET_THE_COLOR" | "TEN_MIN" | "TONALIGHT" | "I_BLONDE";
export type TargetDyeType = "PERMANENT" | "DEMI" | "BLEACH";
export type GreyBand = "[0,30)" | "[30,50)" | "[50,70)" | "[70,100]";
export type TimeSpec = {
  nominalMinutes: number;
  minMinutes: number;
  maxMinutes: number;
  phases: { label: string; minutes: number }[];
};

export type DiagnosisInput = {
  line: LineId;
  currentLevelRoots: number;
  currentLevelLengths: number;
  targetLevel: number;
  targetShade: string;
  greyPercent: number;
  greyResistant: boolean;
  porosity: "LOW" | "MEDIUM" | "HIGH";
  elasticity: "GOOD" | "SLOW_RETURN" | "GUMMY" | "BREAKS";
  patchTestPassed48h: boolean;
  previousColored: boolean;
  previousColorLevel: number | null;
  keratinType: "NONE" | "NORMAL" | "FORMALDEHYDE";
  keratinDaysAgo: number | null;
  scalpCondition: "HEALTHY" | "WOUNDED" | "INFLAMED";
  unwantedTone: "NONE" | "ORANGE" | "YELLOW" | "RED" | "YELLOW_ORANGE";
  wantStrongerReflection: boolean;
  service: "FULL" | "RETOUCH";
  totalColorGrams: number;
  targetDyeType?: TargetDyeType;
  productMode?: "STANDARD" | "HIGH_LIFT";
  strandTestPassed?: boolean;
  keratinSequence?: "KERATIN_THEN_DYE" | "DYE_THEN_KERATIN";
};

export type DiagnosisDefaults = Partial<Omit<DiagnosisInput,
  "line" | "currentLevelRoots" | "currentLevelLengths" | "targetLevel" | "targetShade" | "patchTestPassed48h"
>> & Pick<DiagnosisInput,
  "line" | "currentLevelRoots" | "currentLevelLengths" | "targetLevel" | "targetShade" | "patchTestPassed48h"
>;

export type CoverageSplit = {
  band: GreyBand;
  targetLevelForCoverage: number;
  fashionPercent: number;
  naturalPercent: number;
};

export type DeveloperSelection = {
  product: "STANDARD" | "HIGH_LIFT" | "OXI_CREAM" | "TONACTIVATOR";
  vol?: 5 | 7 | 10 | 13 | 20 | 30 | 40;
};

export type DeveloperMatrixResult =
  | { status: "VALID"; ratio: number; developerType: "OXI_CREAM" | "TONACTIVATOR"; allowedVols: readonly number[] }
  | { status: "INVALID_COMBINATION"; reason: string };

export type RouteResult = {
  route: "DIRECT" | "COLOR_REMOVER_FIRST" | "FILLER_THEN_COLOR" | "BLEACH_CHECK" | "BLOCKED";
  secondaryRoutes: string[];
  planSteps: string[];
  safetyReasons: string[];
};

export type KeratinIntervalResult = {
  targetDyeType: TargetDyeType;
  requiredDays: number | null;
  elapsedDays: number | null;
  waitingRequired: boolean;
  reason: string;
};

export type FormulaResult = {
  status: "DRAFT_EDUCATIONAL_PREVIEW" | "BLOCKED";
  provenance: "INFERRED_PENDING_ELGON";
  lineId: LineId;
  ruleApplications: { awrId: string; lineId: LineId }[];
  approved_for_formula_execution: false;
  executionAllowed: false;
  canExport: false;
  canPrint: false;
  colorParts: { shade: string; grams: number; role: "FASHION" | "NATURAL" | "CORRECTOR" | "INTENSIFIER" | "BOOSTER_0_0" }[];
  developer: { type: "OXI_CREAM" | "TONACTIVATOR"; vol: number; grams: number };
  totalColorGrams: number;
  totalMixGrams: number;
  timeMinutes: number;
  timeSpec: TimeSpec;
  route: RouteResult["route"];
  secondaryRoutes: string[];
  planSteps: string[];
  steps: string[];
  warnings: string[];
  awrUsed: string[];
  trace: string[];
};

const PREVIEW_WARNING = "Not Elgon official, requires licensed professional + patch test 48h + strand test.";
const roundGram = (value: number): number => Math.round(value);
const roundRatio = (value: number): number => Number(value.toFixed(2));

export function getGreyBand(greyPercent: number): GreyBand {
  if (!Number.isFinite(greyPercent) || greyPercent < 0 || greyPercent > 100) {
    throw new RangeError("greyPercent must be between 0 and 100");
  }
  if (greyPercent < 30) return "[0,30)";
  if (greyPercent < 50) return "[30,50)";
  if (greyPercent < 70) return "[50,70)";
  return "[70,100]";
}

/** AWR-100/101: exact left-inclusive, right-exclusive grey bands. */
export function getCoverageSplit(line: LineId, greyPercent: number, targetLevel: number): CoverageSplit {
  const band = getGreyBand(greyPercent);
  const targetLevelForCoverage = line === "TEN_MIN" && greyPercent > 70 ? targetLevel - 1 : targetLevel;
  const splits: Record<GreyBand, { fashionPercent: number; naturalPercent: number }> = {
    "[0,30)": { fashionPercent: 100, naturalPercent: 0 },
    "[30,50)": { fashionPercent: 75, naturalPercent: 25 },
    "[50,70)": { fashionPercent: 50, naturalPercent: 50 },
    "[70,100]": { fashionPercent: 25, naturalPercent: 75 },
  };
  return { band, targetLevelForCoverage, ...splits[band] };
}

/** AWR-104/105/106: supported line/product matrix only; no cross-line substitution. */
export function getDeveloperMatrix(line: LineId, selection: DeveloperSelection): DeveloperMatrixResult {
  const invalid = (): DeveloperMatrixResult => ({
    status: "INVALID_COMBINATION",
    reason: `Unsupported developer/product combination for ${line}: ${selection.product}`,
  });
  if (line === "MODA") {
    if (selection.product === "STANDARD") return { status: "VALID", ratio: 1, developerType: "OXI_CREAM", allowedVols: [5, 10, 20, 30] };
    if (selection.product === "HIGH_LIFT") return { status: "VALID", ratio: 2, developerType: "OXI_CREAM", allowedVols: [40] };
    return invalid();
  }
  if (line === "GET_THE_COLOR") {
    if (selection.product === "STANDARD") return { status: "VALID", ratio: 1.5, developerType: "OXI_CREAM", allowedVols: [5, 10, 20, 30] };
    if (selection.product === "HIGH_LIFT") return { status: "VALID", ratio: 2, developerType: "OXI_CREAM", allowedVols: [40] };
    return invalid();
  }
  if (line === "TEN_MIN") {
    if (selection.product !== "STANDARD") return invalid();
    return { status: "VALID", ratio: 1, developerType: "OXI_CREAM", allowedVols: [10, 20] };
  }
  if (line === "TONALIGHT") {
    if (selection.product !== "TONACTIVATOR") return invalid();
    return { status: "VALID", ratio: 1.5, developerType: "TONACTIVATOR", allowedVols: [7, 13] };
  }
  if (line === "I_BLONDE") {
    if (selection.product !== "OXI_CREAM") return invalid();
    return { status: "VALID", ratio: 2, developerType: "OXI_CREAM", allowedVols: [10, 20, 30, 40] };
  }
  return invalid();
}

/** AWR-108: derive line default, while an explicit targetDyeType takes precedence. */
export function getKeratinInterval(input: DiagnosisInput): KeratinIntervalResult {
  const targetDyeType = input.targetDyeType ??
    (input.line === "TONALIGHT" ? "DEMI" : input.line === "I_BLONDE" ? "BLEACH" : "PERMANENT");
  const elapsedDays = input.keratinDaysAgo;
  if (input.keratinType === "NONE") {
    return { targetDyeType, requiredDays: 0, elapsedDays, waitingRequired: false, reason: "No keratin treatment recorded." };
  }
  if (input.keratinType === "FORMALDEHYDE") {
    return { targetDyeType, requiredDays: 30, elapsedDays, waitingRequired: elapsedDays === null || elapsedDays < 30, reason: "AWR-108 formaldehyde interval: 30 days." };
  }
  if (input.keratinSequence === "DYE_THEN_KERATIN") {
    return { targetDyeType, requiredDays: 14, elapsedDays, waitingRequired: elapsedDays === null || elapsedDays < 14, reason: "AWR-108 dye then keratin interval: 14 days." };
  }
  if (targetDyeType === "DEMI") {
    return { targetDyeType, requiredDays: 14, elapsedDays, waitingRequired: elapsedDays === null || elapsedDays < 14, reason: "AWR-108 keratin then Demi interval: 14 days." };
  }
  if (targetDyeType === "PERMANENT") {
    return { targetDyeType, requiredDays: 21, elapsedDays, waitingRequired: elapsedDays === null || elapsedDays < 21, reason: "AWR-108 keratin then Permanent interval: 21 days." };
  }
  return { targetDyeType, requiredDays: null, elapsedDays, waitingRequired: false, reason: "AWR-108 does not specify a bleach interval; no interval is inferred." };
}

/** Defaults are applied only to optional fields; patchTestPassed48h is intentionally mandatory. */
export function applyDefaults(input: DiagnosisDefaults): DiagnosisInput {
  return {
    ...input,
    totalColorGrams: input.totalColorGrams ?? 60,
    greyPercent: input.greyPercent ?? 0,
    greyResistant: input.greyResistant ?? false,
    porosity: input.porosity ?? "MEDIUM",
    elasticity: input.elasticity ?? "GOOD",
    previousColored: input.previousColored ?? false,
    previousColorLevel: input.previousColorLevel ?? null,
    keratinType: input.keratinType ?? "NONE",
    keratinDaysAgo: input.keratinDaysAgo ?? null,
    scalpCondition: input.scalpCondition ?? "HEALTHY",
    unwantedTone: input.unwantedTone ?? "NONE",
    wantStrongerReflection: input.wantStrongerReflection ?? false,
    service: input.service ?? "FULL",
    productMode: input.productMode ?? "STANDARD",
  };
}

/** AWR safety gates have highest route priority. */
export function getRoute(input: DiagnosisInput): RouteResult {
  const safetyReasons: string[] = [];
  if (!input.patchTestPassed48h) safetyReasons.push("48-hour patch test has not passed.");
  if (input.elasticity === "GUMMY" || input.elasticity === "BREAKS") safetyReasons.push(`Elasticity safety failure: ${input.elasticity}.`);
  if (input.scalpCondition !== "HEALTHY") safetyReasons.push(`Scalp condition is ${input.scalpCondition}.`);
  if (safetyReasons.length) {
    return { route: "BLOCKED", secondaryRoutes: [], planSteps: [], safetyReasons };
  }

  const remover = input.previousColored && input.previousColorLevel !== null && input.targetLevel > input.previousColorLevel;
  const bleach = input.targetLevel - input.currentLevelRoots >= 4;
  const filler = input.targetLevel <= input.currentLevelRoots - 2 && input.currentLevelRoots >= 8;
  if (remover) {
    const secondaryRoutes = filler ? ["FILLER_THEN_COLOR"] : [];
    const planSteps = ["1. Elgon colour remover first; follow verified product directions.", ...(filler ? ["2. Filler before final colour, according to AWR-111."] : []), `${filler ? "3" : "2"}. Final colour only after reassessment.`];
    return { route: "COLOR_REMOVER_FIRST", secondaryRoutes, planSteps, safetyReasons };
  }
  if (bleach) return { route: "BLEACH_CHECK", secondaryRoutes: [], planSteps: ["Assess a separate lightening service and strand-test result before any colour plan."], safetyReasons };
  if (filler) return { route: "FILLER_THEN_COLOR", secondaryRoutes: [], planSteps: ["1. Apply the AWR-111 filler route.", "2. Rinse without shampoo as specified by AWR-111.", "3. Reassess, then final colour."], safetyReasons };
  return { route: "DIRECT", secondaryRoutes: [], planSteps: ["Proceed to educational colour calculation, subject to professional assessment."], safetyReasons };
}

function getDeveloperVol(input: DiagnosisInput, selection: DeveloperSelection): number {
  if (input.line === "TONALIGHT") return selection.vol ?? 7;
  if (input.line === "TEN_MIN") return selection.vol ?? (input.targetLevel <= input.currentLevelRoots ? 10 : 20);
  if (input.line === "I_BLONDE") {
    const lift = input.targetLevel - input.currentLevelRoots;
    return selection.vol ?? (lift <= 2 ? 10 : lift <= 4 ? 20 : lift <= 6 ? 30 : 40);
  }
  const lift = input.targetLevel - input.currentLevelRoots;
  if (input.productMode === "HIGH_LIFT") return 40;
  if (lift <= 0) return 10;
  if (lift <= 2) return 20;
  if (lift === 3) {
    if (input.previousColored || input.porosity === "HIGH" || input.elasticity === "SLOW_RETURN") return 20;
    return 30;
  }
  return 20;
}

function buildTimeSpec(input: DiagnosisInput, vol: number): TimeSpec {
  if (input.line === "TONALIGHT") return { nominalMinutes: 20, minMinutes: 5, maxMinutes: 20, phases: [{ label: "Toning", minutes: 20 }] };
  if (input.line === "TEN_MIN") {
    const nominalMinutes = 10 + (input.greyResistant ? 10 : 0);
    return { nominalMinutes, minMinutes: nominalMinutes, maxMinutes: nominalMinutes, phases: [{ label: "TEN_MIN processing", minutes: nominalMinutes }] };
  }
  const base = vol === 5 ? 10 : vol === 10 ? 20 : vol === 40 ? 45 : 35;
  const adjustment = input.porosity === "HIGH" ? -5 : input.porosity === "LOW" ? 5 : 0;
  const nominalMinutes = Math.max(5, base + adjustment);
  return { nominalMinutes, minMinutes: nominalMinutes, maxMinutes: nominalMinutes, phases: [{ label: "Colour processing", minutes: nominalMinutes }] };
}

/** Produces an educational preview; never authorizes chemical execution. */
export function calculateFormula(rawInput: DiagnosisDefaults): FormulaResult {
  const input = applyDefaults(rawInput);
  const route = getRoute(input);
  const warnings = [PREVIEW_WARNING];
  const awrUsed = ["AWR-100", "AWR-101"];
  if (input.unwantedTone !== "NONE") awrUsed.push("AWR-102");
  if (input.line === "MODA" || input.line === "GET_THE_COLOR" || input.line === "TEN_MIN") awrUsed.push("AWR-104");
  if (input.line === "TONALIGHT") awrUsed.push("AWR-105");
  if (input.line === "I_BLONDE") awrUsed.push("AWR-106");
  if (input.keratinType !== "NONE") awrUsed.push("AWR-108");
  if (route.route === "FILLER_THEN_COLOR" || route.secondaryRoutes.includes("FILLER_THEN_COLOR")) awrUsed.push("AWR-111");
  if (input.porosity !== "MEDIUM") awrUsed.push("AWR-112");
  const trace: string[] = [];
  if (route.route === "BLOCKED") {
    return {
      status: "BLOCKED", provenance: "INFERRED_PENDING_ELGON", lineId: input.line, ruleApplications: [{ awrId: "AWR-110", lineId: input.line }, { awrId: "AWR-112", lineId: input.line }], approved_for_formula_execution: false,
      executionAllowed: false, canExport: false, canPrint: false, colorParts: [],
      developer: { type: input.line === "TONALIGHT" ? "TONACTIVATOR" : "OXI_CREAM", vol: 0, grams: 0 },
      totalColorGrams: input.totalColorGrams, totalMixGrams: 0, timeMinutes: 0,
      timeSpec: { nominalMinutes: 0, minMinutes: 0, maxMinutes: 0, phases: [] },
      route: "BLOCKED", secondaryRoutes: [], planSteps: [], steps: [],
      warnings: [...warnings, ...route.safetyReasons], awrUsed: ["AWR-110", "AWR-112"], trace: ["AWR-110: 48-hour patch test gate; safety block applied.", "AWR-112: elasticity/scalp safety assessment; safety block applied."],
    };
  }

  if (input.strandTestPassed === false) warnings.push("Strand test has not passed; preview only, reassess before any service.");
  if (input.strandTestPassed === undefined) warnings.push("Strand test result was not supplied; professional strand test is required.");
  if (route.route === "COLOR_REMOVER_FIRST") {
    const timeSpec: TimeSpec = { nominalMinutes: 0, minMinutes: 0, maxMinutes: 0, phases: [] };
    warnings.push("Remover-first route: direct colour formula intentionally omitted until hair is reassessed after removal.");
    return {
      status: "DRAFT_EDUCATIONAL_PREVIEW", provenance: "INFERRED_PENDING_ELGON", lineId: input.line,
      ruleApplications: (route.secondaryRoutes.includes("FILLER_THEN_COLOR") ? ["AWR-111"] : []).map(awrId => ({ awrId, lineId: input.line })),
      approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
      colorParts: [], developer: { type: input.line === "TONALIGHT" ? "TONACTIVATOR" : "OXI_CREAM", vol: 0, grams: 0 },
      totalColorGrams: input.totalColorGrams, totalMixGrams: 0, timeMinutes: 0, timeSpec,
      route: route.route, secondaryRoutes: route.secondaryRoutes, planSteps: route.planSteps,
      steps: route.planSteps, warnings, awrUsed: route.secondaryRoutes.includes("FILLER_THEN_COLOR") ? ["AWR-111"] : [],
      trace: route.secondaryRoutes.includes("FILLER_THEN_COLOR") ? ["AWR-111: filler retained as a secondary route; remover-first route has priority.", "CLARIFICATION-ROUTE: direct colour formula withheld pending post-removal reassessment."] : ["CLARIFICATION-ROUTE: remover-first route has priority; direct colour formula withheld pending post-removal reassessment."],
    };
  }

  const coverage = getCoverageSplit(input.line, input.greyPercent, input.targetLevel);
  trace.push(`AWR-100/101: grey band ${coverage.band}; fashion ${coverage.fashionPercent}%; natural ${coverage.naturalPercent}%; coverage level ${coverage.targetLevelForCoverage}.`);
  const total = input.totalColorGrams;
  let fashionGrams = roundGram(total * coverage.fashionPercent / 100);
  const naturalGrams = total - fashionGrams;
  const colorParts: FormulaResult["colorParts"] = [];
  const naturalShade = input.line === "MODA" ? `${coverage.targetLevelForCoverage}/00` : `${coverage.targetLevelForCoverage}.00`;
  const coverageFashionShade = input.line === "TEN_MIN" && input.greyPercent > 70
    ? input.targetShade.replace(/^\\d+/, String(coverage.targetLevelForCoverage))
    : input.targetShade;
  if (fashionGrams > 0) colorParts.push({ shade: coverageFashionShade, grams: fashionGrams, role: "FASHION" });
  if (naturalGrams > 0) colorParts.push({ shade: naturalShade, grams: naturalGrams, role: "NATURAL" });

  if (input.unwantedTone !== "NONE") {
    const correctorShade = input.unwantedTone === "ORANGE" ? "BLUE" :
      input.unwantedTone === "YELLOW" ? "VIOLET" :
      input.unwantedTone === "RED" ? "GREEN" : "BLUE-VIOLET";
    const correctorGrams = Math.min(fashionGrams, roundGram(total * 5 / 60));
    fashionGrams -= correctorGrams;
    const fashionPart = colorParts.find(part => part.role === "FASHION");
    if (fashionPart) fashionPart.grams = Math.max(0, fashionPart.grams - correctorGrams);
    colorParts.push({ shade: correctorShade, grams: correctorGrams, role: "CORRECTOR" });
    trace.push(`AWR-102: ${correctorShade} corrector ${correctorGrams}g deducted from fashion portion.`);
  }
  if (input.wantStrongerReflection) warnings.push("AWR-103 intensifier quantity is not specified by DiagnosisInput; no amount inferred.");
  if (input.porosity === "HIGH") warnings.push("AWR-112: high porosity preview adjustment applies to timing and corrector cap; reduce developer strength on lengths for professional review.");
  if (input.porosity === "LOW") trace.push("AWR-112: low porosity timing adjustment +5 minutes; begin with resistant areas.");
  if (input.service === "RETOUCH") warnings.push("AWR-RETCH: apply to regrowth only; refresh lengths only if faded and only during the final minutes.");

  const product: DeveloperSelection = input.line === "TONALIGHT"
    ? { product: "TONACTIVATOR", vol: 7 }
    : input.line === "I_BLONDE"
      ? { product: "OXI_CREAM" }
      : { product: input.productMode === "HIGH_LIFT" ? "HIGH_LIFT" : "STANDARD" };
  const matrix = getDeveloperMatrix(input.line, product);
  if (matrix.status === "INVALID_COMBINATION") warnings.push(matrix.reason);
  const vol = getDeveloperVol(input, product);
  const validVol = matrix.status === "VALID" && matrix.allowedVols.includes(vol);
  if (!validVol) warnings.push(`AWR-104/105/106: selected ${vol} Vol is outside the line/product matrix; preview developer mass set to 0.`);
  if (input.line === "TONALIGHT" && input.greyPercent > 50) warnings.push("AWR-105: grey above 50% may have incomplete coverage.");
  if (input.line === "I_BLONDE" && input.targetLevel - input.currentLevelRoots >= 6) warnings.push("AWR-106: off-scalp professional-only range; check every 10 minutes, maximum 50 minutes.");
  const developerGrams = validVol && matrix.status === "VALID" ? roundRatio(total * matrix.ratio) : 0;
  const timeSpec = buildTimeSpec(input, vol);
  trace.push(`AWR-104/105/106: ${input.line} ${product.product}; ${matrix.status}; ${vol} Vol; developer ${developerGrams}g.`);
  trace.push(`AWR-112: porosity ${input.porosity}; nominal processing ${timeSpec.nominalMinutes} minutes.`);

  const keratin = getKeratinInterval(input);
  if (keratin.waitingRequired) warnings.push(`AWR-108: wait interval not satisfied or unknown; required ${keratin.requiredDays} days (${keratin.reason}).`);
  if (input.keratinType !== "NONE") trace.push(`AWR-108: target dye type ${keratin.targetDyeType}; required interval ${keratin.requiredDays ?? "unspecified"} days.`);
  if (route.route === "COLOR_REMOVER_FIRST") warnings.push("Colour does not lift previously applied artificial colour; remover-first route. No direct lift formula is supplied.");
  if (route.route === "BLEACH_CHECK") warnings.push("AWR-106: four or more levels of lift requires a separate lightening assessment; no direct permanent-colour formula.");
  const colorTotal = colorParts.reduce((sum, part) => sum + part.grams, 0);
  if (colorTotal !== total) warnings.push(`AWR-100/102: rounding reconciliation required; colour parts total ${colorTotal}g, requested ${total}g.`);
  return {
    status: "DRAFT_EDUCATIONAL_PREVIEW", provenance: "INFERRED_PENDING_ELGON", lineId: input.line,
    ruleApplications: awrUsed.map(awrId => ({ awrId, lineId: input.line })),
    approved_for_formula_execution: false, executionAllowed: false, canExport: false, canPrint: false,
    colorParts, developer: { type: matrix.status === "VALID" ? matrix.developerType : (input.line === "TONALIGHT" ? "TONACTIVATOR" : "OXI_CREAM"), vol, grams: developerGrams },
    totalColorGrams: total, totalMixGrams: total + developerGrams,
    timeMinutes: timeSpec.nominalMinutes, timeSpec, route: route.route,
    secondaryRoutes: route.secondaryRoutes, planSteps: route.planSteps,
    steps: [...route.planSteps, "Educational preview only; execution remains disabled."],
    warnings, awrUsed, trace,
  };
}
