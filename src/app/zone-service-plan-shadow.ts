import type { MultiZoneMixInput, MultiZoneMixPlan, MultiZoneZoneResult } from "./multi-zone-mix-planner-shadow.js";

export type ZoneServiceStatus = "ready" | "assessment" | "blocked";
export type ZoneServicePlanStatus = "all_ready" | "partial_ready" | "blocked";
export type ZoneServiceDeveloperVolume = 10 | 20 | 30 | 40;

export interface ZoneServicePlanInput {
  mixPlan: MultiZoneMixPlan;
  zones: readonly MultiZoneMixInput[];
}

export interface ZoneServiceRuleTrace {
  ruleId: string;
  sourceFile: string;
  evidence: "OFFICIAL_ELGON_CATALOG" | "CROSS_BRAND_CONSENSUS" | "ADOPTED_INTERNAL_RULE" | "INTERNAL_ENGINEERING_DECISION" | "UNCLASSIFIED_LEGACY_IMPLEMENTATION" | "GENERIC_INFRASTRUCTURE";
  applied: boolean;
  note: string;
}

export interface ZoneServiceZoneResult {
  zoneId: string;
  mixStatus: MultiZoneZoneResult["status"];
  serviceStatus: ZoneServiceStatus;
  candidateDyeGrams: number | null;
  developerVolume: ZoneServiceDeveloperVolume | null;
  developerGrams: number | null;
  processingMinutes: number | { min: number; max: number } | null;
  checkAtMinutes: number | null;
  bleachAssessmentRequired: boolean;
  reasons: string[];
  ruleTrace: ZoneServiceRuleTrace[];
  approvedForFormulaExecution: false;
}

export interface ZoneServicePlan {
  status: ZoneServicePlanStatus;
  zones: ZoneServiceZoneResult[];
  counts: { total: number; ready: number; assessment: number; blocked: number };
  blockers: Array<{ zoneId: string; status: "assessment" | "blocked"; reason: string }>;
  totalDeveloperGrams: number;
  totalDyeGrams: number;
  approvedForFormulaExecution: false;
}

/**
 * Read-only inventory. These entries are deliberately not promoted to executable
 * Moda & Styling DYE rules unless their evidence and scope explicitly permit it.
 */
export const ZONE_SERVICE_RULE_INVENTORY = [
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
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Cross-brand oxygen selection and 1:1 ratio",
    values: "1-2 levels: 10 or 20 Vol; 2-3: 30 Vol; 3-4: 40 Vol for virgin healthy hair; 1:1.",
    status: "NOT_APPLIED",
    gap: "CROSS_BRAND_CONSENSUS (Schwarzkopf IGORA ROYAL); not transferable as an Elgon Moda & Styling rule.",
  },
  {
    ruleId: "AWR-018",
    sourceFile: "ADOPTED_INTERNAL_RULES.md",
    evidence: "ADOPTED_INTERNAL_RULE",
    scope: "Cross-brand tie-breaker for 2-level lift + grey + ash",
    values: "20 Vol; 10 Vol for deposit/darken or one-level lift.",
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
    const trace: ZoneServiceRuleTrace[] = [{
      ruleId: "MULTI_ZONE_MIX_RESULT",
      sourceFile: "src/app/multi-zone-mix-planner-shadow.ts",
      evidence: "INTERNAL_ENGINEERING_DECISION",
      applied: true,
      note: "Reuses the supplied zone result and chosen candidate; no diagnosis or solver rerun.",
    }];

    if (mixZone.status !== "ready") {
      return {
        zoneId: mixZone.zoneId,
        mixStatus: mixZone.status,
        serviceStatus: mapMixStatus(mixZone.status),
        candidateDyeGrams: dyeGrams,
        developerVolume: null,
        developerGrams: null,
        processingMinutes: null,
        checkAtMinutes: null,
        bleachAssessmentRequired: bleachAssessmentRequired(mixZone),
        reasons: [mixZone.reasonCode ?? "MIX_ZONE_NOT_READY"],
        ruleTrace: trace,
        approvedForFormulaExecution: false,
      };
    }

    const serviceType = source.diagnosis.zone.serviceType ?? "DYE";
    if (serviceType !== "DYE") {
      return {
        zoneId: mixZone.zoneId, mixStatus: mixZone.status, serviceStatus: "assessment",
        candidateDyeGrams: dyeGrams, developerVolume: null, developerGrams: null,
        processingMinutes: null, checkAtMinutes: null, bleachAssessmentRequired: false,
        reasons: ["unsupported_service_type_for_zone_service_plan"],
        ruleTrace: trace, approvedForFormulaExecution: false,
      };
    }

    trace.push(NO_APPLICABLE_OXYGEN_RULE);
    trace.push(NO_APPLICABLE_TIME_RULE);
    return {
      zoneId: mixZone.zoneId,
      mixStatus: mixZone.status,
      serviceStatus: "assessment",
      candidateDyeGrams: dyeGrams,
      developerVolume: null,
      developerGrams: null,
      processingMinutes: null,
      checkAtMinutes: null,
      bleachAssessmentRequired: bleachAssessmentRequired(mixZone),
      reasons: ["oxygen_rule_missing", "processing_time_rule_missing"],
      ruleTrace: trace,
      approvedForFormulaExecution: false,
    };
  });

  const ready = zones.filter((zone) => zone.serviceStatus === "ready");
  const assessment = zones.filter((zone) => zone.serviceStatus === "assessment");
  const blocked = zones.filter((zone) => zone.serviceStatus === "blocked");
  const allReady = ready.length === zones.length;
  const status: ZoneServicePlanStatus = allReady ? "all_ready"
    : ready.length === 0 && blocked.length === zones.length ? "blocked" : "partial_ready";

  return {
    status,
    zones,
    counts: { total: zones.length, ready: ready.length, assessment: assessment.length, blocked: blocked.length },
    blockers: zones.flatMap((zone) => zone.serviceStatus === "ready" ? [] : [{
      zoneId: zone.zoneId,
      status: zone.serviceStatus,
      reason: zone.reasons.join("|"),
    }]),
    totalDeveloperGrams: ready.reduce((sum, zone) => sum + (zone.developerGrams ?? 0), 0),
    totalDyeGrams: ready.reduce((sum, zone) => sum + (zone.candidateDyeGrams ?? 0), 0),
    approvedForFormulaExecution: false,
  };
}

export function isZoneServicePlanExecutionApproved(): false {
  return false;
}
