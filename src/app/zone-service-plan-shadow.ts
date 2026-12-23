import type { MultiZoneMixInput, MultiZoneMixPlan, MultiZoneZoneResult } from "./multi-zone-mix-planner-shadow.js";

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
  developerSelectionStatus: ZoneServiceDeveloperSelectionStatus;
  blockerReason: string | null;
  alternativeService: string | null;
  provisionalProcessingMinutes: number | { min: number; max: number } | null;
  provisionalCheckAtMinutes: number | null;
  provisionalRuleStatus: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "BLOCKED" | "CONFLICT" | "MISSING";
  provisionalDeveloperRuleStatus: "CROSS_BRAND_CONSENSUS" | "LEGACY_INTERNAL" | "ADOPTED_INTERNAL_RULE" | "BLOCKED" | "CONFLICT" | "MISSING";
  provisionalProcessingRuleStatus: "LEGACY_INTERNAL" | "MISSING" | "BLOCKED";
  provisionalCheckRuleStatus: "LEGACY_INTERNAL" | "MISSING" | "BLOCKED";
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
}

export interface ZoneServiceDecision extends ProvisionalSelection {
  alternativeVolume: ZoneServiceDeveloperVolume | null;
}

export function decideZoneOxygen(input: ZoneOxygenDecisionInput): ProvisionalSelection {
  const { zone, source, includeTrace = true } = input;
  const history = source.diagnosis.zone.hairHistory;
  const delta = zone.planner.liftDelta;
  const grey = source.diagnosis.zone.greyPercentage ?? 0;
  const ash = source.diagnosis.target.reflection.ash ?? 0;
  const condition = source.diagnosis.zone.hairCondition;
  const serviceType = source.diagnosis.zone.serviceType ?? "DYE";
  const fullCoverageGrey = grey > 0 &&
    source.diagnosis.zone.greyCoverageStrategy === "FULL_COVERAGE";
  const trace: ZoneServiceRuleTrace[] = includeTrace ? [
    {
      ruleId: "AWR-017",
      sourceFile: "ADOPTED_WORKING_RULES.md:138-142",
      evidence: "CROSS_BRAND_CONSENSUS",
      applied: false,
      value: delta === 2 ? "10 or 20 Vol (1-2 levels) / 30 Vol (2-3 levels): exact 2-level overlap"
        : delta === 3 && history === "NATURAL" && condition === "HEALTHY"
          ? "30 Vol (2-3 levels) / 40 Vol (3-4 virgin healthy): exact 3-level overlap"
          : delta !== null && delta >= 1 && delta < 2 ? "10 or 20 Vol"
            : delta !== null && delta > 2 && delta <= 3 ? "30 Vol"
              : delta !== null && delta > 3 && delta <= 4 && history === "NATURAL" && condition === "HEALTHY"
                ? "40 Vol (virgin healthy hair only)" : null,
      note: "Schwarzkopf IGORA ROYAL cross-brand rule: 1-2 lift 10 or 20 Vol; 2-3 lift 30 Vol; 3-4 lift 40 Vol only on virgin healthy hair; 1:1. No processing time or checkpoint.",
    },
    {
      ruleId: "AWR-018",
      sourceFile: "ADOPTED_WORKING_RULES.md:146-150",
      evidence: "CROSS_BRAND_CONSENSUS",
      applied: false,
      value: delta === 2 && grey > 0 && ash > 0 ? "20 Vol (6%) — exact 2-level + grey + ash priority"
        : fullCoverageGrey && delta !== null && delta > 0 && delta < 2
          ? "20 Vol — supports 1–2 level lift and grey coverage; generic 10 Vol clause excluded"
          : fullCoverageGrey && delta !== null && delta <= 0
            ? "10 Vol — deposit/darken; 20 Vol supports grey coverage but does not explicitly authorize FULL_COVERAGE"
            : delta === 1 || (delta !== null && delta <= 0) ||
              (delta === null && zone.planner.movement === "deposit")
              ? "10 Vol — deposit/darken or one-level lift" :
              (grey > 0 && delta !== null && delta > 0 && delta <= 2)
                ? "20 Vol — supports 1–2 level lift and grey coverage" : null,
      note: "Wella + Schwarzkopf + Keune: exact 2-level lift with grey and ash requires 20 Vol, not 10; 10 Vol is for deposit/darken or one-level lift; 20 Vol supports 1-2 lift, grey coverage and ash reflection. Only the exact 2-level + grey + ash case is an explicit tie-break priority in this plan.",
    },
    {
      ruleId: "LEGACY-DYE-OXIDANT-SELECTION",
      sourceFile: "src/app/employee-input-model.ts:53-119",
      evidence: "UNCLASSIFIED_LEGACY_IMPLEMENTATION",
      applied: false,
      value: null,
      note: "Legacy DYE selector value, retained for comparison; it is lower priority than an applicable AWR-017/AWR-018 value and is not Elgon manufacturer evidence.",
    },
  ] : [];

  const missing = (): ProvisionalSelection => {
    const blockedReason = zone.planner.reasonCode === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" ||
      zone.planner.reasonCode === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
      zone.planner.reasonCode === "UNSUPPORTED_SERVICE" ||
      zone.planner.reasonCode === "HAIR_CONDITION_REQUIRES_ASSESSMENT"
      ? zone.planner.reasonCode
      : zone.planner.liftDelta !== null && zone.planner.liftDelta > 3 && history === "NATURAL"
        ? "ordinary_dye_lift_above_three_levels_blocked_high_lift_service_required"
        : zone.planner.liftDelta !== null && zone.planner.liftDelta > 0 && history !== "NATURAL"
          ? "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"
          : condition === "CLEARLY_DAMAGED" || condition === "ELASTIC_OR_BREAKING"
            ? "HAIR_CONDITION_REQUIRES_ASSESSMENT"
            : null;
    const highLiftBlocked = zone.planner.liftDelta !== null && zone.planner.liftDelta > 3 && history === "NATURAL";
    const blockedLiftTrace: ZoneServiceRuleTrace | null =
      includeTrace && blockedReason !== null
        ? {
          ruleId: "DEVELOPER-LIFT-BOUNDARY-POLICY",
          sourceFile: "src/app/zone-service-plan-shadow.ts",
          evidence: "ADOPTED_INTERNAL_RULE",
          applied: false,
          value: JSON.stringify({
            policy: "ADOPTED_" + "WORKING_RULE PENDING SALON CONFIRMATION",
            liftDelta: zone.planner.liftDelta,
            baseLevel: zone.planner.currentLevel,
            targetLevel: source.diagnosis.target.targetLevel,
            greyCoverage: grey,
            greyStrategy: source.diagnosis.zone.greyCoverageStrategy ?? null,
            porosity: source.diagnosis.zone.porosity,
            hairCondition: condition ?? "HEALTHY",
            targetReflectionFamily: ash > 0 ? "ASH_PRESENT" : "OTHER_OR_UNSPECIFIED",
            hairTexture: source.diagnosis.zone.hairTexture ?? "unknown",
            hairResistance: source.diagnosis.zone.hairResistance ?? "unknown",
            stubbornGrey: source.diagnosis.zone.stubbornGrey === true,
            selectedDeveloperVol: null,
            decisionStatus: "blocked",
            blockerReason: blockedReason,
            alternativeService: highLiftBlocked ? "SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION" : null,
            alternativeDeveloperVol: null,
            boundaryDecision: false,
            ruleSource: "ADOPTED_" + "WORKING_RULE PENDING SALON CONFIRMATION",
            outcomeLabelStatus: "pending",
          }),
          note: highLiftBlocked
            ? "Ordinary DYE lift above +3 is blocked; separate lightening or High-lift requires an explicit salon decision. No 40 Vol is selected in this 1:1 service path."
            : blockedReason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"
              ? "Previously-coloured or lightened pigment cannot be lifted through the ordinary DYE path; no developer or processing time is selected."
              : "This service type is not eligible for the DYE oxygen selector; no developer or processing time is selected.",
        }
        : null;
    return {
      volume: null, minutes: null, checkpoint: null, status: blockedReason === null ? "MISSING" : "BLOCKED",
      developerRuleStatus: blockedReason === null ? "MISSING" : "BLOCKED",
      selectionStatus: blockedReason === null ? "missing" : "blocked",
      blockerReason: blockedReason,
      alternativeService: highLiftBlocked ? "SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION" : null,
      processingRuleStatus: blockedReason === null ? "MISSING" : "BLOCKED",
      checkRuleStatus: blockedReason === null ? "MISSING" : "BLOCKED",
      trace: includeTrace ? [
        ...trace.map((item) => ({ ...item, applied: false, note: "Not applied because the mix zone is not ready or the service is not eligible; provisional values cannot bypass diagnosis or bleach assessment." })),
        ...(blockedLiftTrace === null ? [] : [blockedLiftTrace]),
      ] : [],
      reasons: blockedReason !== null
        ? [blockedReason === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS"
          ? "ordinary_dye_lift_above_three_levels_blocked_high_lift_service_required"
          : blockedReason]
        : ["provisional_oxygen_not_applied_due_to_mix_assessment"],
    };
  };
  const rawServiceGateApplies =
    (delta !== null && delta > 3 && history === "NATURAL") ||
    (delta !== null && delta > 0 && history !== "NATURAL") ||
    condition === "CLEARLY_DAMAGED" ||
    condition === "ELASTIC_OR_BREAKING" ||
    zone.planner.reasonCode === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" ||
    zone.planner.reasonCode === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
    zone.planner.reasonCode === "HAIR_CONDITION_REQUIRES_ASSESSMENT" ||
    zone.planner.reasonCode === "TARGET_LEVEL_12_REQUIRES_ASSESSMENT" ||
    zone.planner.reasonCode === "UNSUPPORTED_SERVICE";
  if (rawServiceGateApplies) return missing();

  if (serviceType !== "DYE") {
    return {
      ...missing(),
      status: "BLOCKED",
      developerRuleStatus: "BLOCKED",
      selectionStatus: "blocked",
      processingRuleStatus: "BLOCKED",
      checkRuleStatus: "BLOCKED",
      blockerReason: "provisional_rule_not_applicable_to_service_type",
      reasons: ["provisional_rule_not_applicable_to_service_type"],
      trace: includeTrace ? [
        ...trace.map((item) => ({ ...item, applied: false, value: null, note: "Not applicable: source zone is not a DYE service; DYE source values are not transferred." })),
        {
          ruleId: "DEVELOPER-LIFT-BOUNDARY-POLICY",
          sourceFile: "src/app/zone-service-plan-shadow.ts",
          evidence: "INTERNAL_ENGINEERING_DECISION",
          applied: false,
          value: JSON.stringify({
            decisionStatus: "blocked",
            blockerReason: "provisional_rule_not_applicable_to_service_type",
            alternativeService: null,
            selectedDeveloperVol: null,
          }),
          note: "The current Zone Service Plan handles DYE only; no DYE developer is selected for another service type.",
        },
      ] : [],
    };
  }

  let legacyVolume: ZoneServiceDeveloperVolume;
  let legacyMin: number;
  let legacyMax: number;
  if (history === "PREVIOUSLY_LIGHTENED") {
    legacyVolume = 10; legacyMin = 20; legacyMax = 20;
  } else if (history === "PREVIOUSLY_COLORED") {
    if (grey > 0) { legacyVolume = 20; legacyMin = 35; legacyMax = 40; }
    else { legacyVolume = 10; legacyMin = 20; legacyMax = 20; }
  } else if (delta !== null && delta > 2 && delta <= 3) {
    legacyVolume = 30; legacyMin = 40; legacyMax = 45;
  } else if (delta !== null && delta > 0 && delta < 1 && grey === 0) {
    legacyVolume = 10; legacyMin = 20; legacyMax = 20;
  } else if (delta !== null && delta > 0 && delta <= 2) {
    legacyVolume = 20; legacyMin = 35; legacyMax = 40;
  } else if ((delta !== null && delta > 0 && delta < 1) || grey > 0) {
    legacyVolume = 20; legacyMin = 35; legacyMax = 40;
  } else {
    legacyVolume = 10; legacyMin = 20; legacyMax = 20;
  }
  const stubbornGrey = source.diagnosis.zone.stubbornGrey === true;
  if (stubbornGrey && grey > 0 && legacyVolume < 20) {
    legacyVolume = 20; legacyMin = 35; legacyMax = 40;
  }
  const legacyCheckpoint = delta !== null && delta > 2 && delta <= 3
    ? 40
    : stubbornGrey && grey > 0 ? legacyMax : legacyMin;
  const checkpoint = condition !== "HEALTHY" && legacyCheckpoint === legacyMax
    ? legacyMin : legacyCheckpoint;

  const awr17 = trace[0];
  const awr18 = trace[1];
  const legacy = trace[2];
  const currentLevel = zone.planner.currentLevel;
  const targetLevel = source.diagnosis.target.targetLevel;
  const darkBaseCoolBlonde = currentLevel !== null && currentLevel <= 5 &&
    targetLevel >= 7 && ash > (source.diagnosis.target.reflection.beige ?? 0);
  const hairTexture = source.diagnosis.zone.hairTexture ?? "unknown";
  const hairResistance = source.diagnosis.zone.hairResistance ?? "unknown";
  const escalateExactOne = fullCoverageGrey || hairTexture === "coarse" || hairResistance === "resistant";
  const escalateExactTwo = darkBaseCoolBlonde || hairTexture === "coarse" || hairResistance === "resistant";
  const exactAwr18Priority = delta === 2 && grey > 0 && ash > 0 && !escalateExactTwo;
  const oneLevelLift = delta === 1 && !fullCoverageGrey;
  const awr17BoundaryConflict = false;
  let awrVolume: ZoneServiceDeveloperVolume | null = null;
  let awrRange: readonly ZoneServiceDeveloperVolume[] = [];
  const reasons: string[] = [];
  if (fullCoverageGrey) reasons.push("deposit_rule_excluded_due_to_full_coverage_grey");
  if (exactAwr18Priority) {
    awrVolume = 20;
    if (awr18 !== undefined) {
      awr18.applied = true;
      awr18.note += " Explicit AWR-018 tie-break: exact +2 lift with grey and ash requires 20 Vol.";
    }
  } else if (fullCoverageGrey && delta !== null && delta > 0 && delta < 2) {
    awrVolume = 20;
    if (awr18 !== undefined) {
      awr18.applied = true;
      awr18.note += " Applied the explicit AWR-018 20 Vol grey-coverage clause for an actual 1–2 level lift with grey; the generic deposit/darken 10 Vol clause is excluded and is not treated as FULL_COVERAGE authorization.";
    }
  } else if (fullCoverageGrey) {
    if (awr18 !== undefined) {
      awr18.applied = false;
      awr18.note += " Excluded: AWR-018's generic 10 Vol deposit/darken clause is not explicit authorization for FULL_COVERAGE grey; its general 20 Vol grey-coverage wording does not expressly specify FULL_COVERAGE. Legacy may be shown provisionally.";
    }
  } else if (delta === 2) {
    awrVolume = escalateExactTwo ? 30 : 20;
    if (awr17 !== undefined) {
      awr17.applied = true;
      awr17.note += escalateExactTwo
        ? " Exact +2 overlap resolved by the adopted salon boundary policy: explicit dark-base/cool-blonde condition or coarse/resistant hair selects 30 Vol; stubbornGrey alone is not an escalation signal."
        : " Exact +2 overlap resolved by the adopted salon boundary policy: default 20 Vol; alternative 30 Vol retained in boundary trace.";
    }
  } else if (delta !== null && delta > 2 && delta <= 3) {
    awrVolume = 30;
    if (awr17 !== undefined) awr17.applied = true;
  } else if (oneLevelLift) {
    awrVolume = escalateExactOne ? 20 : 10;
    if (awr18 !== undefined) {
      awr18.applied = true;
      awr18.note += escalateExactOne
        ? " Exact +1 boundary escalated to 20 Vol by Full Coverage grey or explicit coarse/resistant diagnosis."
        : " Applied specifically as the AWR-018 one-level lift clause: 10 Vol, not as deposit/darken.";
    }
  } else if ((delta !== null && delta <= 0) || (delta === null && zone.planner.movement === "deposit")) {
    awrVolume = 10;
    if (awr18 !== undefined) {
      awr18.applied = true;
      awr18.note += " Applied specifically as deposit/darken; positive lift deltas are excluded from this branch.";
    }
  } else if (delta !== null && delta > 1 && delta < 2) {
    awrVolume = 20;
    if (awr17 !== undefined) awr17.applied = true;
  } else if (delta !== null && delta > 3) {
    reasons.push("ordinary_dye_lift_above_three_levels_blocked_high_lift_service_required");
  }

  let selected: ZoneServiceDeveloperVolume | null = null;
  let developerRuleStatus: ProvisionalSelection["developerRuleStatus"] = "MISSING";
  if (delta === 2) {
    selected = escalateExactTwo ? 30 : 20;
    developerRuleStatus = "ADOPTED_INTERNAL_RULE";
    reasons.push("oxygen_rule_unconfirmed");
  } else if (delta !== null && delta > 2 && delta <= 3) {
    selected = 30;
    developerRuleStatus = "CROSS_BRAND_CONSENSUS";
    reasons.push("oxygen_rule_unconfirmed");
  } else if (delta !== null && delta > 3) {
    selected = null;
    developerRuleStatus = "MISSING";
    reasons.push("ordinary_dye_lift_above_three_levels_blocked_high_lift_service_required");
  } else if (delta === 1) {
    selected = escalateExactOne ? 20 : 10;
    developerRuleStatus = escalateExactOne && !fullCoverageGrey
      ? "ADOPTED_INTERNAL_RULE" : "CROSS_BRAND_CONSENSUS";
    reasons.push("oxygen_rule_unconfirmed");
  } else if (exactAwr18Priority) {
    selected = 20;
    developerRuleStatus = "CROSS_BRAND_CONSENSUS";
  } else if (awr17BoundaryConflict) {
    developerRuleStatus = "CONFLICT";
    reasons.push("oxygen_rule_conflict");
  } else if (awrRange.length > 0) {
    if (awrRange.includes(legacyVolume)) {
      selected = legacyVolume;
      developerRuleStatus = "CROSS_BRAND_CONSENSUS";
      if (awr17 !== undefined) awr17.note += ` Legacy ${legacyVolume} Vol falls within the AWR-017 permitted range and is recorded as agreement, not as the governing source.`;
    } else {
      developerRuleStatus = "CONFLICT";
      reasons.push("oxygen_rule_conflict");
      if (awr17 !== undefined) awr17.note += ` Legacy ${legacyVolume} Vol is outside the AWR-017 permitted range; no lower-priority value is selected.`;
    }
  } else if (awrVolume !== null) {
    selected = awrVolume;
    developerRuleStatus = "CROSS_BRAND_CONSENSUS";
  } else {
    selected = legacyVolume;
    developerRuleStatus = "LEGACY_INTERNAL";
    reasons.push("oxygen_rule_unconfirmed");
  }

  if (legacy !== undefined) {
    legacy.value = String(legacyVolume);
    if (developerRuleStatus === "CROSS_BRAND_CONSENSUS") {
      legacy.applied = false;
      legacy.note = legacyVolume === selected
        ? `Legacy DYE selector agrees with AWR-selected ${selected} Vol; retained as corroborating comparison only, not Elgon evidence.`
        : `Legacy DYE selector proposed ${legacyVolume} Vol but was overridden by applicable AWR value ${selected} Vol (legacy_conflict_overridden_by_awr); not Elgon evidence.`;
      if (legacyVolume !== selected) reasons.push("legacy_conflict_overridden_by_awr");
    } else {
      legacy.applied = developerRuleStatus === "LEGACY_INTERNAL";
      legacy.note = developerRuleStatus === "MISSING"
        ? `Legacy DYE selection proposed ${legacyVolume} Vol but was not used because ordinary DYE lift above +3 is blocked; separate High-lift/lightening requires a salon decision. Not Elgon evidence.`
        : developerRuleStatus === "ADOPTED_INTERNAL_RULE"
          ? `Legacy DYE selector proposed ${legacyVolume} Vol but was overridden by applicable AWR value ${selected} Vol; the one-level lift clause is an adopted provisional salon working rule pending salon confirmation. Not Elgon evidence.`
          : `Legacy DYE selection: ${legacyVolume} Vol; used only because no single applicable AWR volume resolves this case. Not Elgon evidence.`;
    }
  }
  if (awr17BoundaryConflict && awr17 !== undefined) {
    awr17.note += " Internal AWR-017 boundary overlap has no documented tie-break; legacy cannot resolve it.";
  }
  if (awrRange.length > 0 && awr17 !== undefined) {
    awr17.note += " AWR-017 supplies a range, not a single volume; legacy cannot select one of its alternatives.";
  }
  if (selected !== null && developerRuleStatus === "CROSS_BRAND_CONSENSUS") {
    reasons.push("oxygen_rule_unconfirmed");
  }

  const boundaryDecision = (delta === 1 && !escalateExactOne &&
    (hairTexture === "unknown" || hairResistance === "unknown")) ||
    (delta === 2 && !escalateExactTwo &&
      (hairTexture === "unknown" || hairResistance === "unknown"));
  const alternativeDeveloperVol = boundaryDecision
    ? delta === 1 ? 20 : 30
    : null;
  const boundaryTrace: ZoneServiceRuleTrace | null = includeTrace ? {
    ruleId: "DEVELOPER-LIFT-BOUNDARY-POLICY",
    sourceFile: "src/app/zone-service-plan-shadow.ts",
    evidence: "ADOPTED_INTERNAL_RULE",
    applied: delta === 1 || delta === 2 || (delta !== null && delta > 2 && delta <= 3),
    value: JSON.stringify({
      policy: "ADOPTED_" + "WORKING_RULE PENDING SALON CONFIRMATION",
      liftDelta: delta,
      baseLevel: currentLevel,
      targetLevel,
      greyCoverage: grey,
      greyStrategy: source.diagnosis.zone.greyCoverageStrategy ?? null,
      porosity: source.diagnosis.zone.porosity,
      hairCondition: condition ?? "HEALTHY",
      stubbornGrey,
      hairTexture,
      hairResistance,
      targetReflectionFamily: ash > 0 ? "ASH_PRESENT" : "OTHER_OR_UNSPECIFIED",
      decisionStatus: selected === null ? developerRuleStatus === "CONFLICT" ? "conflict" : "missing" : "selected",
      blockerReason: null,
      alternativeService: null,
      selectedDeveloperVol: selected,
      alternativeDeveloperVol,
      boundaryDecision,
      ruleSource: "ADOPTED_" + "WORKING_RULE PENDING SALON CONFIRMATION",
      outcomeLabelStatus: "pending",
    }),
    note: delta === 1
      ? (boundaryDecision
        ? "Exact +1 boundary: 10 Vol selected with 20 Vol retained as alternative because hair texture/resistance is unknown; salon confirmation pending."
        : "Exact +1 boundary: 10 Vol selected unless Full Coverage grey or explicit coarse/resistant diagnosis requires 20 Vol.")
      : delta === 2
        ? (escalateExactTwo
          ? "Exact +2 boundary: explicit coarse/resistant diagnosis or dark-base cool-blonde condition selected 30 Vol; salon confirmation pending."
          : "Exact +2 boundary: default 20 Vol; 30 Vol retained as alternative when hair texture/resistance is unknown; stubbornGrey alone does not escalate.")
        : delta !== null && delta > 3
        ? "Ordinary DYE lift above +3 is blocked; alternative is separate lightening or High-lift service requiring explicit salon decision because the 1:2 ratio is outside this 1:1 path."
        : "Provisional lift band selection; salon confirmation pending.",
  } : null;
  if (delta !== null && delta > 2 && delta <= 3 && condition !== "HEALTHY") {
    reasons.push("strand_test_required_for_weak_or_damaged_hair");
  }
  const timeTrace: ZoneServiceRuleTrace | null = includeTrace ? {
    ruleId: "LEGACY-DYE-PROCESSING-TIME",
    sourceFile: "src/app/employee-input-model.ts:71-119",
    evidence: "UNCLASSIFIED_LEGACY_IMPLEMENTATION",
    applied: true,
    value: legacyMin === legacyMax ? String(legacyMin) : `${legacyMin}-${legacyMax}`,
    note: "Legacy DYE processing duration used only because AWR-017/AWR-018 specify no processing duration; not Elgon evidence.",
  } : null;
  const checkTrace: ZoneServiceRuleTrace | null = includeTrace ? {
    ruleId: "LEGACY-DYE-CHECKPOINT",
    sourceFile: "src/app/employee-input-model.ts:71-119",
    evidence: "UNCLASSIFIED_LEGACY_IMPLEMENTATION",
    applied: true,
    value: String(checkpoint),
    note: "Legacy DYE checkpoint used only because AWR-017/AWR-018 specify no checkpoint; no interval is inferred from duration.",
  } : null;
  reasons.push("processing_time_rule_unconfirmed");
  return {
    volume: selected,
    selectionStatus: developerRuleStatus === "CONFLICT" ? "conflict" : selected !== null ? "selected" : "missing",
    blockerReason: null,
    alternativeService: null,
    minutes: legacyMin === legacyMax ? legacyMin : { min: legacyMin, max: legacyMax },
    checkpoint,
    status: developerRuleStatus === "CONFLICT" ? "CONFLICT" : developerRuleStatus === "MISSING" ? "MISSING" : developerRuleStatus === "ADOPTED_INTERNAL_RULE" ? "ADOPTED_INTERNAL_RULE" : "LEGACY_INTERNAL",
    developerRuleStatus,
    processingRuleStatus: "LEGACY_INTERNAL",
    checkRuleStatus: "LEGACY_INTERNAL",
    trace: includeTrace
      ? [
        ...trace,
        ...(boundaryTrace === null ? [] : [boundaryTrace]),
        ...(timeTrace === null ? [] : [timeTrace]),
        ...(checkTrace === null ? [] : [checkTrace]),
      ]
      : [],
    reasons: [...new Set(reasons)],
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
    return { ...decision, alternativeVolume };
  }
  if (decision.selectionStatus === "blocked") {
    return { ...decision, alternativeVolume: null };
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
    if (mixZone.status !== "ready" || serviceType !== "DYE") {
      const reason = mixZone.status !== "ready"
        ? (mixZone.reasonCode ?? "MIX_ZONE_NOT_READY")
        : "unsupported_service_type_for_zone_service_plan";
      return {
        zoneId: mixZone.zoneId, mixStatus: mixZone.status,
        serviceStatus: mixZone.status === "blocked" ? "blocked" : "assessment",
        candidateDyeGrams: dyeGrams, alternativeDeveloperVolume: null, developerVolume: null, developerGrams: null,
        processingMinutes: null, checkAtMinutes: null,
        provisionalDeveloperVolume: null, provisionalDeveloperGrams: null,
        developerSelectionStatus: provisional.selectionStatus,
        blockerReason: provisional.blockerReason,
        alternativeService: provisional.alternativeService,
        provisionalProcessingMinutes: null, provisionalCheckAtMinutes: null,
        provisionalRuleStatus: provisional.status, provisionalDeveloperRuleStatus: provisional.developerRuleStatus, provisionalProcessingRuleStatus: provisional.processingRuleStatus, provisionalCheckRuleStatus: provisional.checkRuleStatus, provisionalRuleTrace: provisional.trace,
        assessmentReasons: [...provisional.reasons, reason],
        bleachAssessmentRequired: bleachAssessmentRequired(mixZone),
        reasons: [reason], ruleTrace: [baseTrace, ...provisional.trace],
        approvedForFormulaExecution: false,
      };
    }

    const provisionalGrams = provisional.volume === null || dyeGrams === null ? null : dyeGrams;
    const assessmentReasons = [...provisional.reasons];
    if (provisional.volume === null && !assessmentReasons.includes("oxygen_rule_unconfirmed")) {
      assessmentReasons.push("oxygen_rule_unconfirmed");
    }
    return {
      zoneId: mixZone.zoneId, mixStatus: mixZone.status, serviceStatus: "assessment",
      candidateDyeGrams: dyeGrams, alternativeDeveloperVolume: provisional.alternativeVolume, developerVolume: null, developerGrams: null,
      processingMinutes: null, checkAtMinutes: null,
      provisionalDeveloperVolume: provisional.volume,
      provisionalDeveloperGrams: provisionalGrams,
      developerSelectionStatus: provisional.selectionStatus,
      blockerReason: provisional.blockerReason,
      alternativeService: provisional.alternativeService,
      provisionalProcessingMinutes: provisional.minutes,
      provisionalCheckAtMinutes: provisional.checkpoint,
      provisionalRuleStatus: provisional.status,
      provisionalDeveloperRuleStatus: provisional.developerRuleStatus,
      provisionalProcessingRuleStatus: provisional.processingRuleStatus,
      provisionalCheckRuleStatus: provisional.checkRuleStatus,
      provisionalRuleTrace: provisional.trace,
      assessmentReasons,
      bleachAssessmentRequired: bleachAssessmentRequired(mixZone),
      reasons: assessmentReasons,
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
