import type { MultiZoneMixInput, MultiZoneMixPlan, MultiZoneZoneResult } from "./multi-zone-mix-planner-shadow.js";
import { catalogShadeLevel } from "./employee-input-catalog.js";
import { decideShadowDyeDeveloper, type ShadowDyeDeveloperDecision } from "./shadow-dye-developer-decision.js";
import { decideShadowDyeLiftLowlightService, type DyeFormulaSolver, type ShadowServiceDecisionInput } from "./shadow-dye-lift-lowlight-service-decision.js";
import type { DyeFormulaSolverResult } from "./dye-formula-solver.js";

export type ZoneServiceStatus = "ready" | "assessment" | "blocked";
export type ZoneServicePlanStatus = "all_ready" | "partial_ready" | "assessment_required" | "blocked";
export type ZoneServiceDeveloperVolume = 10 | 20 | 30 | 40;
export type ZoneServiceDeveloperSelectionStatus = "selected" | "blocked" | "missing" | "conflict";

export type ZoneServiceHairTexture = "fine" | "normal" | "coarse" | "unknown";
export type ZoneServiceHairResistance = "normal" | "resistant" | "unknown";

export type ZoneServiceDiagnosisZone = MultiZoneMixInput["diagnosis"]["zone"] & {
  hairTexture?: ZoneServiceHairTexture;
  hairResistance?: ZoneServiceHairResistance;
};

export type ZoneServicePlanZoneInput = Omit<MultiZoneMixInput, "diagnosis"> & {
  diagnosis: Omit<MultiZoneMixInput["diagnosis"], "zone"> & {
    zone: ZoneServiceDiagnosisZone;
  };
  /** Explicit salon intent; lift/lowlight requires a canonical solver input and never infers it. */
  serviceIntent?: string | null;
  serviceSolverInput?: ShadowServiceDecisionInput["solverInput"];
};

export interface ZoneServicePlanInput {
  mixPlan: MultiZoneMixPlan;
  zones: readonly ZoneServicePlanZoneInput[];
  /** Optional internal seam for deterministic plan-level solver invocation tests. */
  serviceSolver?: DyeFormulaSolver;
}

export interface ZoneServiceRuleTrace {
  ruleId: string;
  sourceFile: string;
  evidence: "OFFICIAL_ELGON_CATALOG" | "CROSS_BRAND_CONSENSUS" | "ADOPTED_INTERNAL_RULE" | "INTERNAL_ENGINEERING_DECISION" | "UNCLASSIFIED_LEGACY_IMPLEMENTATION" | "GENERIC_INFRASTRUCTURE";
  applied: boolean;
  note: string;
  value?: string | null;
}

export interface ZoneServiceZoneResult {
  zoneId: string;
  mixStatus: MultiZoneZoneResult["status"];
  serviceStatus: ZoneServiceStatus;
  candidateDyeGrams: number | null;
  alternativeDeveloperVolume: ZoneServiceDeveloperVolume | null;
  developerVolume: ZoneServiceDeveloperVolume | null;
  developerGrams: number | null;
  processingMinutes: number | { min: number; max: number } | null;
  checkAtMinutes: number | null;
  bleachAssessmentRequired: boolean;
  reasons: string[];
  ruleTrace: ZoneServiceRuleTrace[];
  provisionalDeveloperVolume: ZoneServiceDeveloperVolume | null;
  provisionalDeveloperGrams: number | null;
  provisionalDeveloperRatio: 1 | null;
  developerGramsConfirmed: null;
  provisionalDyeDeveloperDecision: ShadowDyeDeveloperDecision | null;
  serviceDecisionStatus: "not_applicable" | "assessment_required" | "blocked" | "consultation_required" | "solver_routed";
  serviceDecisionReasonCodes: string[];
  serviceDecisionNextStep: string | null;
  serviceFormulaComponents: DyeFormulaSolverResult["components"] | null;
  serviceSolverResult: DyeFormulaSolverResult | null;
  developerSelectionStatus: ZoneServiceDeveloperSelectionStatus;
  blockerReason: string | null;
  alternativeService: string | null;
  provisionalProcessingMinutes: number | { min: number; max: number } | null;
  provisionalCheckAtMinutes: number | null;
  provisionalRuleStatus: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "DYE_DECISION" | "BLOCKED" | "CONFLICT" | "MISSING";
  provisionalDeveloperRuleStatus: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "DYE_DECISION" | "BLOCKED" | "CONFLICT" | "MISSING";
  provisionalProcessingRuleStatus: "LEGACY_INTERNAL" | "DYE_DECISION" | "MISSING" | "BLOCKED";
  provisionalCheckRuleStatus: "LEGACY_INTERNAL" | "DYE_DECISION" | "MISSING" | "BLOCKED";
  provisionalRuleTrace: ZoneServiceRuleTrace[];
  assessmentReasons: string[];
  approvedForFormulaExecution: false;
}

export interface ZoneServicePlan {
  status: ZoneServicePlanStatus;
  zones: ZoneServiceZoneResult[];
  counts: { total: number; ready: number; assessment: number; blocked: number };
  developerSelectionCounts: Record<ZoneServiceDeveloperSelectionStatus, number>;
  blockers: Array<{ zoneId: string; status: "assessment" | "blocked"; reason: string }>;
  totalDeveloperGrams: number;
  totalDyeGrams: number;
  provisionalReadyZoneCount: number;
  provisionalDeveloperGramsTotal: number;
  provisionalDyeGramsTotal: number;
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}

/**
 * Read-only inventory. These entries are deliberately not promoted to executable
 * Moda & Styling DYE rules unless their evidence and scope explicitly permit it.
 */
export const ZONE_SERVICE_RULE_INVENTORY = [
  {
    ruleId: "AWR-017",
    sourceFile: "ADOPTED_WORKING_RULES.md:138-142",
    evidence: "CROSS_BRAND_CONSENSUS",
    scope: "Cross-brand oxygen selection",
    values: { lift1to2: [10, 20], lift2to3: [30], exactTwoLevelOverlap: "exactly 2 levels is included in both 1-2 and 2-3 bands; AWR-017 gives no tie-break", exactThreeLevelOverlap: "exactly 3 levels is included in both 2-3 and 3-4 bands for virgin healthy hair; AWR-017 gives no tie-break", lift3to4VirginHealthyOnly: [40], condition: "3-4 level lift applies only to virgin healthy hair", mixRatio: "1:1", example: "60g dye + 60g developer = 120g mixture", processingMinutes: null, checkAtMinutes: null, source: "Schwarzkopf IGORA ROYAL" },
    status: "PROVISIONAL_ONLY",
    gap: "No Elgon Moda & Styling DYE authority; 1-2 level range is ambiguous between 10 and 20 Vol."
  },
  {
    ruleId: "AWR-018",
    sourceFile: "ADOPTED_WORKING_RULES.md:146-150",
    evidence: "CROSS_BRAND_CONSENSUS",
    scope: "Tie-breaker",
    values: { exactTwoLevelLiftWithGreyAndAsh: 20, forbiddenAlternative: 10, depositOrDarken: 10, oneLevelLift: 10, supportsTwoLevelLift: 20, coversGrey: true, permitsAshReflection: true, sources: ["Wella", "Schwarzkopf", "Keune"], processingMinutes: null, checkAtMinutes: null },
    status: "PROVISIONAL_PRIORITY_ONLY",
    gap: "Priority is documented only for exact two-level lift + grey + ash; it does not define a universal priority for other overlaps and is not Elgon authority."
  },
  {
    ruleId: "LEGACY-DYE-OXIDANT-SELECTION",
    sourceFile: "src/app/employee-input-model.ts:53-119",
    evidence: "DEPRECATED_HISTORICAL_NOT_EXECUTABLE",
    scope: "Historical DYE selector retained for audit only; no executable runtime path.",
    values: { previouslyLightened: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, previouslyColoredNoGrey: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, previouslyColoredWithGrey: { volume: 20, minutes: [35, 40], checkpoint: "processingTimeMin (35)" }, naturalLift1to2: { volume: 20, minutes: [35, 40], checkpoint: "processingTimeMin (35)" }, naturalLiftAbove2To3: { volume: 30, minutes: [40, 45], checkpoint: "processingTimeMin (40)" }, naturalLiftAbove3To4VirginHealthyOnly: { volume: null, minutes: null, checkpoint: null, note: "No legacy branch; AWR-017 only" }, naturalDepositLessThan1NoGrey: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, partialLiftBelow1OrAnyGrey: { volume: 20, minutes: [35, 40], checkpoint: "processingTimeMin (35)" }, otherOrDepositDefault: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, stubbornGreyOverride: { when: "stubbornGrey && greyPercentage > 0 && volume < 20", volume: 20, minutes: [35, 40], checkpoint: "processingTimeMax (40)" }, nonHealthyCheckpointAdjustment: "when hairCondition !== HEALTHY and original checkpoint equals max, use min" },
    status: "DEPRECATED_HISTORICAL_NOT_EXECUTABLE",
    gap: "Deprecated historical inventory only. The employee DYE runtime no longer contains this selector and calls the pure dye-developer-decision adapter; this entry is not executable."
  },

  {
    ruleId: "LEGACY-DYE-OXIDANT-SELECTION",
    sourceFile: "src/app/employee-input-model.ts",
    evidence: "DEPRECATED_HISTORICAL_NOT_EXECUTABLE",
    scope: "Historical DYE selector retained for audit only; no executable runtime path.",
    values: "PREVIOUSLY_LIGHTENED: 10 Vol / 20 min; PREVIOUSLY_COLORED: 10 Vol / 20 min without grey, 20 Vol / 35-40 min with grey; natural lift 1-2: 20 Vol / 35-40 min; natural lift >2-3: 30 Vol / 40-45 min; deposit/other: 10 Vol / 20 min; stubborn grey can raise below-20 to 20 Vol / 35-40 min.",
    status: "DEPRECATED_HISTORICAL_NOT_EXECUTABLE",
    gap: "Deprecated historical inventory only. This former selector is retained for audit history, not runtime execution; the active DYE decision is delegated to dye-developer-decision.ts through the employee adapter.",
  },
  {
    ruleId: "AWR-017",
    sourceFile: "ADOPTED_WORKING_RULES.md:138-142",
    evidence: "CROSS_BRAND_CONSENSUS",
    scope: "Cross-brand oxygen selection and 1:1 ratio",
    values: "1-2 levels: 10 or 20 Vol; 2-3: 30 Vol; 3-4: 40 Vol for virgin healthy hair; 1:1 (60g + 60g = 120g).",
    status: "NOT_APPLIED",
    gap: "CROSS_BRAND_CONSENSUS (Schwarzkopf IGORA ROYAL); not transferable as an Elgon Moda & Styling rule.",
  },
  {
    ruleId: "AWR-018",
    sourceFile: "ADOPTED_WORKING_RULES.md:146-150",
    evidence: "CROSS_BRAND_CONSENSUS",
    scope: "Cross-brand tie-breaker for exact 2-level lift + grey + ash",
    values: "20 Vol only; 10 Vol forbidden for this exact overlap. 10 Vol for deposit/darken or one-level lift; 20 Vol supports 1-2 level lift, grey coverage and ash reflection.",
    status: "NOT_APPLIED",
    gap: "CROSS_BRAND_CONSENSUS (Wella/Schwarzkopf/Keune); no Elgon authority. Does not resolve every AWR-017 overlap.",
  },
  {
    ruleId: "AWR-154",
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Grey blending only",
    values: "41-70% grey Retouch Blending references Oxi-Cream 10 Vol; separate Full Coverage references ratios/grams by grey band.",
    status: "NOT_APPLIED",
    gap: "Internal cross-brand decision; strategy-specific, no processing time or developer grams/ratio for this DYE service. Grey strategy must be explicit; no automatic inference.",
  },
  {
    ruleId: "AWR-155",
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "INTERNAL_ENGINEERING_DECISION",
    scope: "Educational Root Melt after lightening",
    values: "10 Vol, 1:1, 5-10 min, check every 3-5 min.",
    status: "PROHIBITED_FROM_PLAN",
    gap: "Explicitly execution-prohibited and isolated from developer logic, formula trace, work orders, export, and print; Chroma compatibility is unproven.",
  },
  {
    ruleId: "AWR-156",
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Band correction / double toning",
    values: "30 seconds-5 minutes (unconfirmed).",
    status: "PROHIBITED_FROM_PLAN",
    gap: "Explicitly forbidden as timing, timer, or application instruction.",
  },
  {
    ruleId: "AWR-011",
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Dry strand-test safety procedure",
    values: "Check test strand every 10 minutes.",
    status: "NOT_A_SERVICE_TIMER",
    gap: "A strand-test observation interval, not a DYE processing duration or service check timer.",
  },
  {
    ruleId: "AWR-157",
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "INTERNAL_ENGINEERING_DECISION",
    scope: "Educational ordering / maintenance",
    values: "Toner refresh every 6 weeks and other maintenance intervals.",
    status: "PROHIBITED_FROM_PLAN",
    gap: "Explicitly excluded from service plans and timers; not a chemical processing duration.",
  },
  {
    ruleId: "TONER-PREVIEW-INTERNAL",
    sourceFile: "src/domain/toner.ts",
    evidence: "INTERNAL_ENGINEERING_DECISION",
    scope: "Toner preview only",
    values: "10 Vol, 1:1, 10-20 min, checks every 3 or 5 min.",
    status: "NOT_APPLIED",
    gap: "Toner-only preview, CROSS_BRAND_CONSENSUS; not a general DYE protocol.",
  },
  {
    ruleId: "CHROMA-SERVICE",
    sourceFile: "src/app/employee-input-model.ts",
    evidence: "OFFICIAL_ELGON_CATALOG",
    scope: "Chroma service on previously lightened hair",
    values: "10 Vol, 1:1, 5-20 min; internal checkpoint varies by condition.",
    status: "NOT_APPLIED",
    gap: "Service-specific Chroma rule; eligibility/checkpoint is ADOPTED_INTERNAL_RULE / CROSS_BRAND_CONSENSUS. Not applicable to DYE.",
  },
  {
    ruleId: "ELGON-10MIN",
    sourceFile: ".agents/skills/developer-oxidant-logic/SKILL.md",
    evidence: "OFFICIAL_ELGON_CATALOG",
    scope: "10MIN product line",
    values: "20 Vol / 10 min (and product-specific lengths instruction).",
    status: "NOT_APPLIED",
    gap: "10MIN is excluded from this repository's Moda & Styling closed catalog; no cross-line transfer.",
  },
  {
    ruleId: "PROCESSING-TIMER-API",
    sourceFile: "src/domain/timer/processing-timer.ts",
    evidence: "GENERIC_INFRASTRUCTURE",
    scope: "Timer mechanics",
    values: "Accepts caller-supplied duration and check interval; defines no chemical defaults.",
    status: "NO_RULE",
    gap: "Infrastructure only; no default service duration or checkpoint.",
  },
  {
    ruleId: "GOLDEN-SYNTHETIC-OBSERVATIONS",
    sourceFile: "src/app/golden-salon-case-registry-shadow.ts",
    evidence: "INTERNAL_ENGINEERING_DECISION",
    scope: "Synthetic fixture actual-zone observations",
    values: "Fixture fields include 20 Vol, developer grams equal dye grams, and 35 min.",
    status: "NOT_A_RULE",
    gap: "Explicitly synthetic test data; not salon evidence or approved protocol.",
  },
  {
    ruleId: "ZERO-ZERO-REMOVAL-LEGACY",
    sourceFile: "src/app/employee-input-model.ts",
    evidence: "DEPRECATED_HISTORICAL_NOT_EXECUTABLE",
    scope: "ZERO_ZERO_COLOUR_REMOVAL only",
    values: "LIGHT: 20 Vol, 1:2, check 15 min, max 25 min; STRONG: 30 Vol, 1:2, check 10 min, max 20 min.",
    status: "NOT_APPLIED",
    gap: "Separate removal workflow, not a DYE rule; no source-linked manufacturer/AWR evidence is carried by this implementation.",
  },
  {
    ruleId: "GREY-STRATEGY-DESCRIPTION",
    sourceFile: "src/domain/grey-service-strategy.ts",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Grey strategy description",
    values: "Requires explicit FULL_COVERAGE or GREY_BLENDING choice and grey percentage; descriptions only, no executable quantities.",
    status: "NO_OXYGEN_OR_TIME_RULE",
    gap: "Strategy selector is descriptive; it does not supply developer grams, ratio, processing duration, or checkpoint.",
  },
  {
    ruleId: "AWR-190_TO_AWR-194",
    sourceFile: "src/domain/formula/reel4-ultra-blonde.ts",
    evidence: "OFFICIAL_ELGON_CATALOG",
    scope: "Ultra Blondes / level 12 product family",
    values: "Shade code presence and optional user-entered 6% (20 Vol) or 9% (30 Vol); mix ratio remains BLOCKED_UNKNOWN, oxidant grams null, claimed result blocked.",
    status: "NOT_APPLIED",
    gap: "Not the ordinary Moda & Styling DYE service; ratio/time are explicitly unknown and no automatic oxidant selection is permitted.",
  },
  {
    ruleId: "AWR-220_TO_AWR-223",
    sourceFile: "src/domain/formula/reel7-materials-ambre-balayage.ts",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Ambre / Balayage educational materials",
    values: "6% = 20 Vol and 9% = 30 Vol are recorded as reel inputs only; no selected oxidant, grams, formula, or processing time.",
    status: "NOT_APPLIED",
    gap: "Compatibility is BLOCKED_UNKNOWN; explicit Elgon/C.D.C brand boundary prevents transfer of other-brand rules.",
  },
  {
    ruleId: "APPLICATION-PLAN-ASSESSMENT",
    sourceFile: "src/domain/application/application-plan-assessment.ts",
    evidence: "GENERIC_INFRASTRUCTURE",
    scope: "Application map validation",
    values: "Validates sections, zones, review metadata, and source rule IDs; defines no chemical volume, ratio, time, or timer.",
    status: "NO_CHEMICAL_RULE",
    gap: "Application-plan structure is not an oxidant or processing protocol.",
  },
] as const;

interface ProvisionalSelection {
  volume: ZoneServiceDeveloperVolume | null;
  developerRatio: 1 | null;
  minutes: number | { min: number; max: number } | null;
  checkpoint: number | null;
  status: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "DYE_DECISION" | "BLOCKED" | "CONFLICT" | "MISSING";
  developerRuleStatus: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "DYE_DECISION" | "BLOCKED" | "CONFLICT" | "MISSING";
  selectionStatus: ZoneServiceDeveloperSelectionStatus;
  blockerReason: string | null;
  alternativeService: string | null;
  processingRuleStatus: "LEGACY_INTERNAL" | "DYE_DECISION" | "MISSING" | "BLOCKED";
  checkRuleStatus: "LEGACY_INTERNAL" | "DYE_DECISION" | "MISSING" | "BLOCKED";
  trace: ZoneServiceRuleTrace[];
  reasons: string[];
}

export interface ZoneOxygenDecisionInput {
  zone: {
    planner: Pick<MultiZoneZoneResult["planner"], "liftDelta" | "reasonCode" | "movement" | "currentLevel">;
  };
  source: Pick<ZoneServicePlanZoneInput, "diagnosis">;
  includeTrace?: boolean;
  dyeGrams: number | null;
}

export interface ZoneServiceDecision extends ProvisionalSelection {
  alternativeVolume: ZoneServiceDeveloperVolume | null;
  dyeDeveloperDecision: ShadowDyeDeveloperDecision | null;
  serviceDecisionStatus: "not_applicable" | "assessment_required" | "blocked" | "consultation_required" | "solver_routed";
  serviceDecisionReasonCodes: string[];
  serviceDecisionNextStep: string | null;
  serviceFormulaComponents: DyeFormulaSolverResult["components"] | null;
  serviceSolverResult: DyeFormulaSolverResult | null;
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}

export function decideZoneOxygen(input: ZoneOxygenDecisionInput): ProvisionalSelection & {
  dyeDeveloperDecision: ShadowDyeDeveloperDecision | null;
} {
  const { zone, source, includeTrace = true, dyeGrams } = input;
  const diagnosis = source.diagnosis;
  const serviceType = diagnosis.zone.serviceType;

  if (serviceType !== "DYE") {
    const missingServiceType = serviceType == null;
    const reason = missingServiceType ? "SERVICE_TYPE_REQUIRED" : "UNSUPPORTED_SERVICE";
    const missingServiceDecision = missingServiceType ? decideShadowDyeDeveloper({
      serviceType,
      hairHistory: diagnosis.zone.hairHistory,
      currentLevel: zone.planner.currentLevel,
      targetLevel: diagnosis.target.targetLevel,
      ash: diagnosis.target.reflection.ash ?? 0,
      beige: diagnosis.target.reflection.beige ?? 0,
      greyPercentage: diagnosis.zone.greyPercentage,
      greyStrategy: diagnosis.zone.greyCoverageStrategy,
      stubbornGrey: diagnosis.zone.stubbornGrey,
      hairTexture: diagnosis.zone.hairTexture,
      hairResistance: diagnosis.zone.hairResistance,
      porosity: diagnosis.zone.porosity,
      hairCondition: diagnosis.zone.hairCondition,
      dyeGrams,
    }) : null;
    return {
      volume: null, developerRatio: null, minutes: null, checkpoint: null,
      status: "BLOCKED", developerRuleStatus: "BLOCKED",
      selectionStatus: "blocked", blockerReason: reason,
      alternativeService: null, processingRuleStatus: "BLOCKED",
      checkRuleStatus: "BLOCKED", trace: includeTrace ? [{
        ruleId: "DYE-DEVELOPER-DECISION",
        sourceFile: "src/app/shadow-dye-developer-decision.ts",
        evidence: "INTERNAL_ENGINEERING_DECISION",
        applied: false, value: reason,
        note: missingServiceType
          ? "Missing serviceType blocks Shadow; no DYE fallback is permitted."
          : "Non-DYE service bypasses the DYE decision adapter; TONER, CHROMA and other service decisions remain outside this path.",
      }] : [],
      reasons: [reason], dyeDeveloperDecision: missingServiceDecision,
    };
  }

  const decision = decideShadowDyeDeveloper({
    serviceType,
    hairHistory: diagnosis.zone.hairHistory,
    currentLevel: zone.planner.currentLevel,
    targetLevel: diagnosis.target.targetLevel,
    ash: diagnosis.target.reflection.ash ?? 0,
    beige: diagnosis.target.reflection.beige ?? 0,
    greyPercentage: diagnosis.zone.greyPercentage,
    greyStrategy: diagnosis.zone.greyCoverageStrategy,
    stubbornGrey: diagnosis.zone.stubbornGrey,
    hairTexture: diagnosis.zone.hairTexture,
    hairResistance: diagnosis.zone.hairResistance,
    porosity: diagnosis.zone.porosity,
    hairCondition: diagnosis.zone.hairCondition,
    dyeGrams,
  });
  const selected = decision.status === "selected";
  const reason = decision.reasonCodes[0] ?? null;
  const trace: ZoneServiceRuleTrace[] = includeTrace ? [{
    ruleId: "DYE-DEVELOPER-DECISION",
    sourceFile: "src/app/dye-developer-decision.ts",
    evidence: "INTERNAL_ENGINEERING_DECISION",
    applied: selected,
    value: JSON.stringify({
      status: decision.status,
      developerVolume: decision.developerVolume,
      developerRatio: decision.developerRatio,
      developerGramsProvisional: decision.developerGramsProvisional,
      developerGramsConfirmed: null,
      processingWindowMinutes: decision.processingWindowMinutes,
      checkAtMinutes: decision.checkAtMinutes,
      reasonCodes: decision.reasonCodes,
      warningCodes: decision.warningCodes,
      provisional: true,
      approvedForFormulaExecution: false,
    }),
    note: decision.trace.join(" | "),
  }] : [];

  return {
    volume: decision.developerVolume,
    developerRatio: decision.developerRatio,
    minutes: decision.processingWindowMinutes,
    checkpoint: decision.checkAtMinutes,
    status: selected ? "DYE_DECISION" : "BLOCKED",
    developerRuleStatus: selected ? "DYE_DECISION" : "BLOCKED",
    selectionStatus: selected ? "selected" : "blocked",
    blockerReason: selected ? null : reason,
    alternativeService: reason === "LIFT_ABOVE_THREE_REQUIRES_SEPARATE_SERVICE"
      ? "SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION" : null,
    processingRuleStatus: selected ? "DYE_DECISION" : "BLOCKED",
    checkRuleStatus: selected ? "DYE_DECISION" : "BLOCKED",
    trace,
    reasons: decision.reasonCodes,
    dyeDeveloperDecision: decision,
  };
}

/**
 * One service-level decision entry point. It combines raw diagnosis inputs
 * with the actual Multi-Zone planner result; callers must not synthesize status
 * or blocker reasons from liftDelta.
 */
const reflectionAxisByDigit: Readonly<Record<string, string>> = {
  "0": "natural", "1": "ash", "2": "beige", "3": "gold", "4": "copper",
  "5": "red", "6": "mahogany", "7": "violet", "8": "brown", "9": "olive",
};
function validateServiceSolverInput(input: NonNullable<ShadowServiceDecisionInput["solverInput"]>, source: Pick<ZoneServicePlanZoneInput, "diagnosis">, mixZone: MultiZoneZoneResult): string | null {
  if (input.targetLevel == null || input.targetReflection == null) return "SERVICE_SOLVER_INPUT_MISMATCH";
  const diagnosis = source.diagnosis;
  if (input.hairHistory !== diagnosis.zone.hairHistory ||
      input.currentHairColor !== diagnosis.zone.currentShadeCode ||
      input.targetLevel !== diagnosis.target.targetLevel ||
      catalogShadeLevel(input.currentHairColor) !== mixZone.planner.currentLevel) return "SERVICE_SOLVER_INPUT_MISMATCH";
  const legacyReflection = diagnosis.target.legacyTargetReflection;
  if (legacyReflection !== undefined && (legacyReflection || "NATURAL") !== input.targetReflection) return "SERVICE_SOLVER_INPUT_MISMATCH";
  const suffix = input.targetReflection === "NATURAL" ? "" : input.targetReflection.slice(1);
  const expectedAxes = [...new Set(suffix.split("").map((digit) => reflectionAxisByDigit[digit]))]
    .filter((axis): axis is string => axis !== undefined && axis !== "natural").sort();
  if (suffix.split("").some((digit) => reflectionAxisByDigit[digit] === undefined)) return "SERVICE_SOLVER_INPUT_MISMATCH";
  const actualAxes = Object.entries(diagnosis.target.reflection)
    .filter(([axis, value]) => axis !== "natural" && typeof value === "number" && value > 0)
    .map(([axis]) => axis).sort();
  return expectedAxes.length === actualAxes.length && expectedAxes.every((axis, index) => axis === actualAxes[index])
    ? null : "SERVICE_SOLVER_INPUT_MISMATCH";
}
function isZoneServiceDeveloperVolume(value: number | null): value is ZoneServiceDeveloperVolume {
  return value === 10 || value === 20 || value === 30 || value === 40;
}
function selectionFromSolver(result: DyeFormulaSolverResult): ProvisionalSelection {
  const selected = result.status === "selected";
  const volume = isZoneServiceDeveloperVolume(result.oxidantVolume) ? result.oxidantVolume : null;
  const minutes = typeof result.processingTimeMin === "number" && typeof result.processingTimeMax === "number"
    ? { min: result.processingTimeMin, max: result.processingTimeMax } : null;
  const reason = result.reasonCodes[0] ?? "DYE_SOLVER_REQUIRES_ASSESSMENT";
  return {
    volume, developerRatio: result.developerRatio === 1 ? 1 : null, minutes,
    checkpoint: result.processingCheckpointMinutes,
    status: selected ? "DYE_DECISION" : "BLOCKED",
    developerRuleStatus: selected ? "DYE_DECISION" : "BLOCKED",
    selectionStatus: selected ? "selected" : "blocked",
    blockerReason: selected ? null : reason, alternativeService: null,
    processingRuleStatus: selected ? "DYE_DECISION" : "BLOCKED",
    checkRuleStatus: selected ? "DYE_DECISION" : "BLOCKED",
    trace: [{
      ruleId: "DYE-FORMULA-SOLVER", sourceFile: "src/app/dye-formula-solver.ts",
      evidence: "INTERNAL_ENGINEERING_DECISION", applied: selected,
      value: JSON.stringify({
        status: result.status, developerVolume: result.oxidantVolume, developerRatio: result.developerRatio,
        developerGramsProvisional: result.oxidantGramsProvisional,
        processingTimeMin: result.processingTimeMin, processingTimeMax: result.processingTimeMax,
        processingCheckpointMinutes: result.processingCheckpointMinutes, reasonCodes: result.reasonCodes,
        warningCodes: result.warningCodes, developerGramsConfirmed: null, approvedForFormulaExecution: false,
      }),
      note: result.explanation.join(" | ") || "Canonical DYE solver result retained as provisional service evidence.",
    }],
    reasons: [...result.reasonCodes, ...result.warningCodes],
  };
}
/** Only explicit DYE_LIFT_LOWLIGHT intent enters the new gate; all other intents retain legacy routing. */
/**
 * Only explicit DYE_LIFT_LOWLIGHT intent enters the new gate; all other intents
 * retain the existing Shadow service adapter and trace.
 */
export function decideZoneServiceDecision(input: {
  mixZone: MultiZoneZoneResult;
  source: Pick<ZoneServicePlanZoneInput, "diagnosis" | "serviceIntent" | "serviceSolverInput">;
  includeTrace?: boolean;
  solver?: DyeFormulaSolver;
}): ZoneServiceDecision {
  const { mixZone, source, includeTrace = true, solver } = input;
  const safety = {
    serviceSolverResult: null as DyeFormulaSolverResult | null,
    developerGramsConfirmed: null as null,
    approvedForFormulaExecution: false as const,
  };

  // Preserve the established TONER/CHROMA/unsupported-service guard and trace.
  if (source.diagnosis.zone.serviceType !== "DYE") {
    const decision = decideZoneOxygen({
      zone: { planner: mixZone.planner }, source, includeTrace, dyeGrams: candidateGrams(mixZone),
    });
    return {
      ...decision, alternativeVolume: null, dyeDeveloperDecision: decision.dyeDeveloperDecision,
      serviceDecisionStatus: "not_applicable", serviceDecisionReasonCodes: [],
      serviceDecisionNextStep: null, serviceFormulaComponents: null, ...safety,
    };
  }

  const explicitLiftLowlight = source.serviceIntent === "DYE_LIFT_LOWLIGHT";
  const serviceDecision = decideShadowDyeLiftLowlightService({
    intent: explicitLiftLowlight ? "DYE_LIFT_LOWLIGHT" : "NOT_DYE",
    ...(source.serviceSolverInput === undefined ? {} : { solverInput: source.serviceSolverInput }),
    zoneId: mixZone.zoneId,
    validateSolverInput: (solverInput) => validateServiceSolverInput(solverInput, source, mixZone),
  }, solver);

  if (serviceDecision.status === "solver_routed") {
    const solverResult = serviceDecision.solverResult;
    const selection = selectionFromSolver(solverResult);
    const routedStatus = solverResult.status === "selected" ? "solver_routed"
      : solverResult.status === "blocked" ? "blocked" : "assessment_required";
    const mixReason = mixZone.status === "ready" ? null : mixZone.planner.reasonCode ?? "MIX_ZONE_NOT_READY";
    return {
      ...selection,
      ...(mixReason === null ? {} : {
        blockerReason: selection.blockerReason ?? mixReason,
        reasons: [...new Set([...selection.reasons, mixReason])],
      }),
      alternativeVolume: null, dyeDeveloperDecision: null, serviceDecisionStatus: routedStatus,
      serviceDecisionReasonCodes: [...solverResult.reasonCodes],
      serviceDecisionNextStep: solverResult.status === "selected" ? null : solverResult.explanation.join(" "),
      serviceFormulaComponents: solverResult.status === "selected" ? solverResult.components : null,
      serviceSolverResult: solverResult,
      developerGramsConfirmed: null,
      approvedForFormulaExecution: false,
    };
  }

  if (serviceDecision.status !== "not_applicable") {
    const gateReason = serviceDecision.reasonCodes[0] ?? "SERVICE_DECISION_REQUIRES_ASSESSMENT";
    const gateTrace: ZoneServiceRuleTrace[] = includeTrace ? [{
      ruleId: "DYE-LIFT-LOWLIGHT-SERVICE-GATE",
      sourceFile: "src/app/shadow-dye-lift-lowlight-service-decision.ts",
      evidence: "INTERNAL_ENGINEERING_DECISION",
      applied: true,
      value: JSON.stringify({ status: serviceDecision.status, reasonCodes: serviceDecision.reasonCodes }),
      note: serviceDecision.nextStep,
    }] : [];
    return {
      volume: null, developerRatio: null, minutes: null, checkpoint: null,
      status: "BLOCKED", developerRuleStatus: "BLOCKED", selectionStatus: "blocked",
      blockerReason: gateReason, alternativeService: null, processingRuleStatus: "BLOCKED",
      checkRuleStatus: "BLOCKED", trace: gateTrace, reasons: [...serviceDecision.reasonCodes],
      alternativeVolume: null, dyeDeveloperDecision: null, serviceDecisionStatus: serviceDecision.status,
      serviceDecisionReasonCodes: [...serviceDecision.reasonCodes], serviceDecisionNextStep: serviceDecision.nextStep,
      serviceFormulaComponents: null, ...safety,
    };
  }

  // Absent intent, DYE_STANDARD and generic DYE remain on the old DYE decision path.
  const decision = decideZoneOxygen({
    zone: { planner: mixZone.planner }, source, includeTrace, dyeGrams: candidateGrams(mixZone),
  });
  return {
    ...decision, alternativeVolume: null, dyeDeveloperDecision: decision.dyeDeveloperDecision,
    serviceDecisionStatus: "not_applicable", serviceDecisionReasonCodes: [],
    serviceDecisionNextStep: null, serviceFormulaComponents: null, ...safety,
  };
}

function candidateGrams(zone: MultiZoneZoneResult): number | null {
  if (zone.zoneCandidate === null) return null;
  return zone.zoneCandidate.components.reduce((sum, component) => sum + component.grams, 0);
}

function bleachAssessmentRequired(zone: MultiZoneZoneResult): boolean {
  const reason = zone.planner.reasonCode;
  return reason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
    reason === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" ||
    (zone.planner.movement === "lift" &&
      (reason === "TARGET_LEVEL_12_REQUIRES_ASSESSMENT" ||
        reason === "HAIR_CONDITION_REQUIRES_ASSESSMENT"));
}

function mapMixStatus(status: MultiZoneZoneResult["status"]): ZoneServiceStatus {
  return status;
}

/**
 * Adds service-level evidence gates to an already-computed Multi-Zone plan.
 * It never invokes Diagnosis Planner, Multi-Zone Planner, or the numeric mix solver.
 * The explicit DYE lift/lowlight intent may invoke its canonical DYE formula solver once.
 */
export function planZoneServicesShadow(input: ZoneServicePlanInput): ZoneServicePlan {
  if (input.mixPlan.approvedForFormulaExecution !== false) {
    throw new RangeError("The supplied mix plan must remain execution-closed.");
  }
  if (input.zones.length !== input.mixPlan.zones.length || input.zones.some((zone, index) =>
    zone.zoneId !== input.mixPlan.zones[index]?.zoneId)) {
    throw new RangeError("Zone inputs must match the existing Multi-Zone result in identical order.");
  }

  const zones = input.mixPlan.zones.map((mixZone, index): ZoneServiceZoneResult => {
    const source = input.zones[index];
    if (source === undefined) throw new RangeError("Missing source zone for planned result.");
    const dyeGrams = candidateGrams(mixZone);
    const baseTrace: ZoneServiceRuleTrace = {
      ruleId: "MULTI_ZONE_MIX_RESULT",
      sourceFile: "src/app/multi-zone-mix-planner-shadow.ts",
      evidence: "INTERNAL_ENGINEERING_DECISION",
      applied: true,
      note: "Reuses supplied zone result and chosen candidate; no diagnosis or numeric mix-planner rerun.",
    };
    const provisional = decideZoneServiceDecision({
      mixZone, source,
      ...(input.serviceSolver === undefined ? {} : { solver: input.serviceSolver }),
    });
    const serviceType = source.diagnosis.zone.serviceType;
    const dyeDecision = provisional.dyeDeveloperDecision;
    const solverSelected = provisional.serviceSolverResult?.status === "selected";
    const mixReady = mixZone.status === "ready";
    const legacySelected = mixReady && dyeDecision?.status === "selected";
    const hasSelectedService = solverSelected || legacySelected;
    const gateClosed = provisional.serviceDecisionStatus === "blocked" ||
      provisional.serviceDecisionStatus === "assessment_required" ||
      provisional.serviceDecisionStatus === "consultation_required";
    const serviceStatus: ZoneServiceStatus = serviceType !== "DYE" || gateClosed ||
      provisional.selectionStatus === "blocked" || mixZone.status === "blocked" ? "blocked" : "assessment";
    const provisionalDeveloperVolume = solverSelected ? provisional.volume
      : mixReady ? dyeDecision?.developerVolume ?? null : null;
    const provisionalDeveloperGrams = solverSelected ? provisional.serviceSolverResult?.oxidantGramsProvisional ?? null
      : mixReady ? dyeDecision?.developerGramsProvisional ?? null : null;
    const provisionalDeveloperRatio = solverSelected ? provisional.developerRatio
      : mixReady ? dyeDecision?.developerRatio ?? null : null;
    const provisionalProcessingMinutes = solverSelected ? provisional.minutes
      : mixReady ? dyeDecision?.processingWindowMinutes ?? null : null;
    const provisionalCheckAtMinutes = solverSelected ? provisional.checkpoint
      : mixReady ? dyeDecision?.checkAtMinutes ?? null : null;
    const blockerReason = provisional.blockerReason ?? (mixReady ? null : mixZone.planner.reasonCode ?? "MIX_ZONE_NOT_READY");
    const assessmentReasons = [...provisional.reasons];
    if (!mixReady && blockerReason !== null && !assessmentReasons.includes(blockerReason)) assessmentReasons.push(blockerReason);
    const legacySuppressed = !mixReady && !solverSelected;
    const provisionalRuleTrace = legacySuppressed
      ? provisional.trace.map((trace) => ({ ...trace, applied: false }))
      : provisional.trace;
    if (legacySuppressed && !assessmentReasons.includes("MIX_ZONE_NOT_READY") && mixZone.planner.reasonCode === null) {
      assessmentReasons.push("MIX_ZONE_NOT_READY");
    }
    return {
      zoneId: mixZone.zoneId, mixStatus: mixZone.status, serviceStatus,
      candidateDyeGrams: dyeGrams, alternativeDeveloperVolume: null, developerVolume: null, developerGrams: null,
      processingMinutes: null, checkAtMinutes: null,
      provisionalDeveloperVolume, provisionalDeveloperGrams, provisionalDeveloperRatio,
      developerGramsConfirmed: null, provisionalDyeDeveloperDecision: dyeDecision,
      serviceDecisionStatus: provisional.serviceDecisionStatus,
      serviceDecisionReasonCodes: provisional.serviceDecisionReasonCodes,
      serviceDecisionNextStep: provisional.serviceDecisionNextStep,
      serviceFormulaComponents: provisional.serviceFormulaComponents,
      serviceSolverResult: provisional.serviceSolverResult,
      developerSelectionStatus: hasSelectedService ? "selected" : legacySuppressed ? "blocked" : provisional.selectionStatus,
      blockerReason, alternativeService: provisional.alternativeService,
      provisionalProcessingMinutes, provisionalCheckAtMinutes,
      provisionalRuleStatus: legacySuppressed ? "BLOCKED" : provisional.status,
      provisionalDeveloperRuleStatus: legacySuppressed ? "BLOCKED" : provisional.developerRuleStatus,
      provisionalProcessingRuleStatus: legacySuppressed ? "BLOCKED" : provisional.processingRuleStatus,
      provisionalCheckRuleStatus: legacySuppressed ? "BLOCKED" : provisional.checkRuleStatus,
      provisionalRuleTrace, assessmentReasons,
      bleachAssessmentRequired: bleachAssessmentRequired(mixZone), reasons: assessmentReasons,
      ruleTrace: [baseTrace, ...provisionalRuleTrace], approvedForFormulaExecution: false,
    };
  });
  const ready = zones.filter((zone) => zone.serviceStatus === "ready");
  const assessment = zones.filter((zone) => zone.serviceStatus === "assessment");
  const blocked = zones.filter((zone) => zone.serviceStatus === "blocked");
  const allReady = ready.length === zones.length;
  const allBlocked = zones.length > 0 && blocked.length === zones.length;
  const requiresAssessment = ready.length === 0 && assessment.length > 0;
  const status: ZoneServicePlanStatus = allReady ? "all_ready"
    : allBlocked ? "blocked"
      : requiresAssessment ? "assessment_required" : "partial_ready";

  return {
    status,
    zones,
    counts: { total: zones.length, ready: ready.length, assessment: assessment.length, blocked: blocked.length },
    developerSelectionCounts: {
      selected: zones.filter((zone) => zone.developerSelectionStatus === "selected").length,
      blocked: zones.filter((zone) => zone.developerSelectionStatus === "blocked").length,
      missing: zones.filter((zone) => zone.developerSelectionStatus === "missing").length,
      conflict: zones.filter((zone) => zone.developerSelectionStatus === "conflict").length,
    },
    blockers: zones.flatMap((zone) => zone.serviceStatus === "ready" ? [] : [{
      zoneId: zone.zoneId,
      status: zone.serviceStatus,
      reason: zone.reasons.join("|"),
    }]),
    totalDeveloperGrams: ready.reduce((sum, zone) => sum + (zone.developerGrams ?? 0), 0),
    totalDyeGrams: ready.reduce((sum, zone) => sum + (zone.candidateDyeGrams ?? 0), 0),
    provisionalReadyZoneCount: zones.filter((zone) => zone.provisionalDeveloperVolume !== null && zone.provisionalDeveloperGrams !== null).length,
    provisionalDeveloperGramsTotal: zones.reduce((sum, zone) => sum + (zone.provisionalDeveloperGrams ?? 0), 0),
    provisionalDyeGramsTotal: zones.reduce((sum, zone) => sum + (zone.provisionalDeveloperVolume !== null ? zone.candidateDyeGrams ?? 0 : 0), 0),
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}

export function isZoneServicePlanExecutionApproved(): false {
  return false;
}
