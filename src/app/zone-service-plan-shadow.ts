import type { MultiZoneMixInput, MultiZoneMixPlan, MultiZoneZoneResult } from "./multi-zone-mix-planner-shadow.js";
import { decideShadowDyeDeveloper, type ShadowDyeDeveloperDecision } from "./shadow-dye-developer-decision.js";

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
};

export interface ZoneServicePlanInput {
  mixPlan: MultiZoneMixPlan;
  zones: readonly ZoneServicePlanZoneInput[];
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
    evidence: "UNCLASSIFIED_LEGACY_IMPLEMENTATION",
    scope: "DYE only; requires formula, 1:1 mix ratio and known current level",
    values: { previouslyLightened: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, previouslyColoredNoGrey: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, previouslyColoredWithGrey: { volume: 20, minutes: [35, 40], checkpoint: "processingTimeMin (35)" }, naturalLift1to2: { volume: 20, minutes: [35, 40], checkpoint: "processingTimeMin (35)" }, naturalLiftAbove2To3: { volume: 30, minutes: [40, 45], checkpoint: "processingTimeMin (40)" }, naturalLiftAbove3To4VirginHealthyOnly: { volume: null, minutes: null, checkpoint: null, note: "No legacy branch; AWR-017 only" }, naturalDepositLessThan1NoGrey: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, partialLiftBelow1OrAnyGrey: { volume: 20, minutes: [35, 40], checkpoint: "processingTimeMin (35)" }, otherOrDepositDefault: { volume: 10, minutes: [20, 20], checkpoint: "processingTimeMin (20)" }, stubbornGreyOverride: { when: "stubbornGrey && greyPercentage > 0 && volume < 20", volume: 20, minutes: [35, 40], checkpoint: "processingTimeMax (40)" }, nonHealthyCheckpointAdjustment: "when hairCondition !== HEALTHY and original checkpoint equals max, use min" },
    status: "LEGACY_INTERNAL_PROVISIONAL_ONLY",
    gap: "Legacy branch is not source-linked to Elgon manufacturer instructions or a formal AWR; never treated as confirmed."
  },

  {
    ruleId: "LEGACY-DYE-OXIDANT-SELECTION",
    sourceFile: "src/app/employee-input-model.ts",
    evidence: "UNCLASSIFIED_LEGACY_IMPLEMENTATION",
    scope: "DYE",
    values: "PREVIOUSLY_LIGHTENED: 10 Vol / 20 min; PREVIOUSLY_COLORED: 10 Vol / 20 min without grey, 20 Vol / 35-40 min with grey; natural lift 1-2: 20 Vol / 35-40 min; natural lift >2-3: 30 Vol / 40-45 min; deposit/other: 10 Vol / 20 min; stubborn grey can raise below-20 to 20 Vol / 35-40 min.",
    status: "NOT_APPLIED",
    gap: "No attached Elgon manufacturer source, AWR rule ID, documented evidence class, or priority/tie-breaker is attached to this selection function. Existing code alone is not proof of an approved Elgon rule.",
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
    evidence: "UNCLASSIFIED_LEGACY_IMPLEMENTATION",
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

const NO_APPLICABLE_OXYGEN_RULE: ZoneServiceRuleTrace = {
  ruleId: "OXYGEN_RULE_MISSING",
  sourceFile: "ZONE_SERVICE_RULE_INVENTORY",
  evidence: "INTERNAL_ENGINEERING_DECISION",
  applied: false,
  note: "No confirmed Elgon Moda & Styling DYE oxygen-volume rule applies; cross-brand and unclassified legacy values are intentionally not used.",
};

const NO_APPLICABLE_TIME_RULE: ZoneServiceRuleTrace = {
  ruleId: "PROCESSING_TIME_RULE_MISSING",
  sourceFile: "ZONE_SERVICE_RULE_INVENTORY",
  evidence: "INTERNAL_ENGINEERING_DECISION",
  applied: false,
  note: "No confirmed Elgon Moda & Styling DYE processing duration or service checkpoint applies.",
};

interface ProvisionalSelection {
  volume: ZoneServiceDeveloperVolume | null;
  minutes: number | { min: number; max: number } | null;
  checkpoint: number | null;
  status: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "BLOCKED" | "CONFLICT" | "MISSING";
  developerRuleStatus: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "BLOCKED" | "CONFLICT" | "MISSING";
  selectionStatus: ZoneServiceDeveloperSelectionStatus;
  blockerReason: string | null;
  alternativeService: string | null;
  processingRuleStatus: "LEGACY_INTERNAL" | "MISSING" | "BLOCKED";
  checkRuleStatus: "LEGACY_INTERNAL" | "MISSING" | "BLOCKED";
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
}

export function decideZoneOxygen(input: ZoneOxygenDecisionInput): ProvisionalSelection & {
  dyeDeveloperDecision: ShadowDyeDeveloperDecision | null;
} {
  const { zone, source, includeTrace = true, dyeGrams } = input;
  const diagnosis = source.diagnosis;
  const serviceType = diagnosis.zone.serviceType ?? "DYE";

  if (serviceType !== "DYE") {
    const reason = "UNSUPPORTED_SERVICE";
    return {
      volume: null, minutes: null, checkpoint: null,
      status: "BLOCKED", developerRuleStatus: "BLOCKED",
      selectionStatus: "blocked", blockerReason: reason,
      alternativeService: null, processingRuleStatus: "BLOCKED",
      checkRuleStatus: "BLOCKED", trace: includeTrace ? [{
        ruleId: "DYE-DEVELOPER-DECISION",
        sourceFile: "src/app/shadow-dye-developer-decision.ts",
        evidence: "INTERNAL_ENGINEERING_DECISION",
        applied: false, value: reason,
        note: "Non-DYE service bypasses the DYE decision adapter; TONER, CHROMA and other service decisions remain outside this path.",
      }] : [],
      reasons: [reason], dyeDeveloperDecision: null,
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
export function decideZoneServiceDecision(input: {
  mixZone: MultiZoneZoneResult;
  source: Pick<ZoneServicePlanZoneInput, "diagnosis">;
  includeTrace?: boolean;
}): ZoneServiceDecision {
  const { mixZone, source, includeTrace = true } = input;
  const decision = decideZoneOxygen({
    zone: { planner: mixZone.planner },
    source,
    includeTrace,
    dyeGrams: candidateGrams(mixZone),
  });
  const liftDelta = mixZone.planner.liftDelta;
  const history = source.diagnosis.zone.hairHistory;
  const hairTexture = source.diagnosis.zone.hairTexture ?? "unknown";
  const hairResistance = source.diagnosis.zone.hairResistance ?? "unknown";
  const hasAlternativeBoundary =
    (liftDelta === 1 && decision.volume === 10 &&
      (hairTexture === "unknown" || hairResistance === "unknown")) ||
    (liftDelta === 2 && decision.volume === 20 &&
      (hairTexture === "unknown" || hairResistance === "unknown"));
  const alternativeVolume: ZoneServiceDeveloperVolume | null = hasAlternativeBoundary
    ? liftDelta === 1 ? 20 : 30
    : null;

  if (mixZone.status === "ready") {
    return { ...decision, alternativeVolume, dyeDeveloperDecision: decision.dyeDeveloperDecision };
  }
  if (decision.selectionStatus === "blocked") {
    return { ...decision, alternativeVolume: null, dyeDeveloperDecision: decision.dyeDeveloperDecision };
  }

  const blockerReason = mixZone.planner.reasonCode ??
    (liftDelta !== null && liftDelta > 0 && history !== "NATURAL"
      ? "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"
      : "MIX_ZONE_NOT_READY");
  const blockedTrace: ZoneServiceRuleTrace[] = includeTrace ? [{
    ruleId: "SERVICE-PLAN-ELIGIBILITY-GATE",
    sourceFile: "src/app/zone-service-plan-shadow.ts",
    evidence: "INTERNAL_ENGINEERING_DECISION",
    applied: true,
    value: blockerReason,
    note: "The aggregated Service Plan decision follows the actual Multi-Zone planner status; no oxygen or processing time is retained for a blocked/assessment zone.",
  }] : [];
  return {
    ...decision,
    volume: null,
    minutes: null,
    checkpoint: null,
    status: "BLOCKED",
    developerRuleStatus: "BLOCKED",
    selectionStatus: "blocked",
    blockerReason,
    alternativeService: liftDelta !== null && liftDelta > 3 && history === "NATURAL"
      ? "SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION"
      : decision.alternativeService,
    alternativeVolume: null,
    dyeDeveloperDecision: decision.dyeDeveloperDecision,
    processingRuleStatus: "BLOCKED",
    checkRuleStatus: "BLOCKED",
    trace: [...decision.trace.map((item) => ({ ...item, applied: false })), ...blockedTrace],
    reasons: [...new Set([...decision.reasons, blockerReason])],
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
 * It never invokes Diagnosis Planner, Multi-Zone Planner, or the numeric solver.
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
      note: "Reuses supplied zone result and chosen candidate; no diagnosis or solver rerun.",
    };
    const provisional = decideZoneServiceDecision({ mixZone, source });
    const serviceType = source.diagnosis.zone.serviceType ?? "DYE";
    const dyeDecision = provisional.dyeDeveloperDecision;
    if (mixZone.status !== "ready" || serviceType !== "DYE" || dyeDecision?.status !== "selected") {
      const reason = provisional.blockerReason ??
        (mixZone.status !== "ready" ? (mixZone.reasonCode ?? "MIX_ZONE_NOT_READY") : "UNSUPPORTED_SERVICE");
      const serviceStatus: ZoneServiceStatus = dyeDecision?.status === "blocked" || mixZone.status === "blocked"
        ? "blocked" : "assessment";
      return {
        zoneId: mixZone.zoneId, mixStatus: mixZone.status,
        serviceStatus,
        candidateDyeGrams: dyeGrams, alternativeDeveloperVolume: null, developerVolume: null, developerGrams: null,
        processingMinutes: null, checkAtMinutes: null,
        provisionalDeveloperVolume: null, provisionalDeveloperGrams: null,
        provisionalDeveloperRatio: null, developerGramsConfirmed: null,
        provisionalDyeDeveloperDecision: dyeDecision,
        developerSelectionStatus: provisional.selectionStatus,
        blockerReason: provisional.blockerReason ?? reason,
        alternativeService: provisional.alternativeService,
        provisionalProcessingMinutes: null, provisionalCheckAtMinutes: null,
        provisionalRuleStatus: provisional.status, provisionalDeveloperRuleStatus: provisional.developerRuleStatus, provisionalProcessingRuleStatus: provisional.processingRuleStatus, provisionalCheckRuleStatus: provisional.checkRuleStatus, provisionalRuleTrace: provisional.trace,
        assessmentReasons: [...provisional.reasons, ...(provisional.reasons.includes(reason) ? [] : [reason])],
        bleachAssessmentRequired: bleachAssessmentRequired(mixZone),
        reasons: [...provisional.reasons, ...(provisional.reasons.includes(reason) ? [] : [reason])],
        ruleTrace: [baseTrace, ...provisional.trace],
        approvedForFormulaExecution: false,
      };
    }

    const provisionalGrams = dyeDecision.developerGramsProvisional;
    const assessmentReasons = [...provisional.reasons];
    return {
      zoneId: mixZone.zoneId, mixStatus: mixZone.status, serviceStatus: "assessment",
      candidateDyeGrams: dyeGrams, alternativeDeveloperVolume: provisional.alternativeVolume, developerVolume: null, developerGrams: null,
      processingMinutes: null, checkAtMinutes: null,
      provisionalDeveloperVolume: provisional.volume,
      provisionalDeveloperGrams: provisionalGrams,
      provisionalDeveloperRatio: dyeDecision.developerRatio,
      developerGramsConfirmed: null,
      provisionalDyeDeveloperDecision: dyeDecision,
      developerSelectionStatus: provisional.selectionStatus,
      blockerReason: provisional.blockerReason,
      alternativeService: provisional.alternativeService,
      provisionalProcessingMinutes: dyeDecision.processingWindowMinutes,
      provisionalCheckAtMinutes: dyeDecision.checkAtMinutes,
      provisionalRuleStatus: provisional.status,
      provisionalDeveloperRuleStatus: provisional.developerRuleStatus,
      provisionalProcessingRuleStatus: provisional.processingRuleStatus,
      provisionalCheckRuleStatus: provisional.checkRuleStatus,
      provisionalRuleTrace: provisional.trace,
      assessmentReasons,
      bleachAssessmentRequired: bleachAssessmentRequired(mixZone),
      reasons: [...assessmentReasons, ...dyeDecision.warningCodes],
      ruleTrace: [baseTrace, ...provisional.trace],
      approvedForFormulaExecution: false,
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
    approvedForFormulaExecution: false,
  };
}

export function isZoneServicePlanExecutionApproved(): false {
  return false;
}
