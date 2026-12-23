import type {
  MultiZoneMixInput,
  MultiZoneMixPlan,
  MultiZoneZoneResult,
} from "./multi-zone-mix-planner-shadow.js";
import type {
  ZoneServicePlan,
  ZoneServiceZoneResult,
  ZoneServiceDeveloperSelectionStatus,
} from "./zone-service-plan-shadow.js";

export type ZoneFormulaSheetStatus =
  | "all_ready"
  | "assessment_required"
  | "partial_ready"
  | "blocked";

export type ZoneFormulaTimerSource = "CONFIRMED" | "PROVISIONAL" | "BLOCKED" | "MISSING";

export interface ZoneFormulaSheetInput {
  mixPlan: MultiZoneMixPlan;
  servicePlan: ZoneServicePlan;
  zones: readonly MultiZoneMixInput[];
}

export interface ZoneFormulaSheetComponent {
  code: string;
  grams: number;
  share: number;
}

export interface ZoneFormulaSheetTimerPlan {
  startTrigger: "dye_applied";
  durationMinutes: number | { min: number; max: number } | null;
  durationSource: ZoneFormulaTimerSource;
  checkAtMinutes: number | null;
  checkAtSource: ZoneFormulaTimerSource;
  armed: false;
}

export interface ZoneFormulaSheetZone {
  zoneId: string;
  mixStatus: MultiZoneZoneResult["status"];
  serviceStatus: ZoneServiceZoneResult["serviceStatus"];
  diagnosis: {
    currentShadeCode: string | null;
    currentLevel: number | null;
    targetLevel: number;
    liftDelta: number | null;
    movement: MultiZoneZoneResult["planner"]["movement"];
    stubbornGrey: boolean;
    porosity: MultiZoneMixInput["diagnosis"]["zone"]["porosity"];
    hairCondition: NonNullable<MultiZoneMixInput["diagnosis"]["zone"]["hairCondition"]>;
    targetReflection: MultiZoneMixInput["diagnosis"]["target"]["reflection"];
    reflectionIntensity: number;
    greyPercentage: number | null;
    greyCoverageStrategy: MultiZoneMixInput["diagnosis"]["zone"]["greyCoverageStrategy"] | null;
    hairHistory: MultiZoneMixInput["diagnosis"]["zone"]["hairHistory"];
    serviceType: MultiZoneMixInput["diagnosis"]["zone"]["serviceType"] | "DYE";
  };
  components: ZoneFormulaSheetComponent[];
  totalDyeGrams: number | null;
  developerVolume: ZoneServiceZoneResult["developerVolume"];
  developerGrams: number | null;
  provisionalDeveloperVolume: ZoneServiceZoneResult["provisionalDeveloperVolume"];
  provisionalDeveloperGrams: number | null;
  developerSelectionStatus: ZoneServiceDeveloperSelectionStatus;
  blockerReason: string | null;
  alternativeService: string | null;
  processingMinutes: ZoneServiceZoneResult["processingMinutes"];
  checkAtMinutes: number | null;
  provisionalProcessingMinutes: ZoneServiceZoneResult["provisionalProcessingMinutes"];
  provisionalCheckAtMinutes: number | null;
  provisionalRuleStatus: ZoneServiceZoneResult["provisionalRuleStatus"];
  provisionalDeveloperRuleStatus: ZoneServiceZoneResult["provisionalDeveloperRuleStatus"];
  provisionalProcessingRuleStatus: ZoneServiceZoneResult["provisionalProcessingRuleStatus"];
  provisionalCheckRuleStatus: ZoneServiceZoneResult["provisionalCheckRuleStatus"];
  ruleTrace: ZoneServiceZoneResult["ruleTrace"];
  provisionalRuleTrace: ZoneServiceZoneResult["provisionalRuleTrace"];
  bleachAssessmentRequired: boolean;
  assessmentReasons: string[];
  blockers: string[];
  warnings: string[];
  timerPlan: ZoneFormulaSheetTimerPlan;
  approvedForFormulaExecution: false;
}

export interface ZoneFormulaSheetBlocker {
  zoneId: string;
  reason: string;
}

export interface ZoneFormulaSheet {
  sheetStatus: ZoneFormulaSheetStatus;
  zones: ZoneFormulaSheetZone[];
  counts: {
    total: number;
    mix: { ready: number; assessment: number; blocked: number };
    service: { ready: number; assessment: number; blocked: number };
    provisionalOxygenZones: number;
    developerSelection: Record<ZoneServiceDeveloperSelectionStatus, number>;
  };
  totals: {
    totalDyeGrams: number | null;
    confirmedReadyDyeGrams: number | null;
    provisionalDyeGramsTotal: number | null;
    confirmedDeveloperGramsTotal: number | null;
    provisionalDeveloperGramsTotal: number | null;
  };
  blockers: ZoneFormulaSheetBlocker[];
  warnings: ZoneFormulaSheetBlocker[];
  zoneIdentityValid: boolean;
  approvedForFormulaExecution: false;
}

function duplicateZoneIds(zones: readonly { zoneId: string }[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const zone of zones) {
    if (seen.has(zone.zoneId)) duplicates.add(zone.zoneId);
    seen.add(zone.zoneId);
  }
  return [...duplicates];
}

function identityProblems(input: ZoneFormulaSheetInput): string[] {
  const mixIds = input.mixPlan.zones.map((zone) => zone.zoneId);
  const serviceIds = input.servicePlan.zones.map((zone) => zone.zoneId);
  const sourceIds = input.zones.map((zone) => zone.zoneId);
  const problems: string[] = [];

  if (duplicateZoneIds(input.mixPlan.zones).length > 0) problems.push("duplicate_zone_id_in_mix_plan");
  if (duplicateZoneIds(input.servicePlan.zones).length > 0) problems.push("duplicate_zone_id_in_service_plan");
  if (duplicateZoneIds(input.zones).length > 0) problems.push("duplicate_zone_id_in_source_inputs");

  if (mixIds.length !== serviceIds.length || mixIds.length !== sourceIds.length) {
    problems.push("zone_count_mismatch_or_missing_zone");
    return problems;
  }

  const sameSet = (left: readonly string[], right: readonly string[]): boolean =>
    left.length === right.length && left.every((id) => right.includes(id));
  if (!sameSet(mixIds, serviceIds) || !sameSet(mixIds, sourceIds)) {
    problems.push("zone_id_mismatch");
  } else if (mixIds.some((id, index) => id !== serviceIds[index]) ||
      mixIds.some((id, index) => id !== sourceIds[index])) {
    problems.push("zone_order_mismatch");
  }
  return problems;
}

function sourceFor(
  service: ZoneServiceZoneResult,
  mix: MultiZoneZoneResult,
  source: MultiZoneMixInput,
): ZoneFormulaSheetZone {
  const candidate = mix.zoneCandidate;
  const totalDyeGrams = candidate === null
    ? null
    : candidate.components.reduce((sum, component) => sum + component.grams, 0);
  const components: ZoneFormulaSheetComponent[] = candidate?.components.flatMap((component) =>
    totalDyeGrams !== null && totalDyeGrams > 0
      ? [{
        code: component.shadeCode,
        grams: component.grams,
        share: component.grams / totalDyeGrams,
      }]
      : [],
  ) ?? [];

  const developerBlocked = service.developerSelectionStatus === "blocked";
  const durationMinutes = developerBlocked ? null : service.processingMinutes ?? service.provisionalProcessingMinutes;
  const durationSource: ZoneFormulaTimerSource = developerBlocked
    ? "BLOCKED"
    : service.processingMinutes !== null
      ? "CONFIRMED"
      : service.provisionalProcessingMinutes !== null ? "PROVISIONAL" : "MISSING";
  const checkAtMinutes = developerBlocked ? null : service.checkAtMinutes ?? service.provisionalCheckAtMinutes;
  const checkAtSource: ZoneFormulaTimerSource = developerBlocked
    ? "BLOCKED"
    : service.checkAtMinutes !== null
      ? "CONFIRMED"
      : service.provisionalCheckAtMinutes !== null ? "PROVISIONAL" : "MISSING";

  const assessmentReasons = [...service.assessmentReasons];
  const blockers = [
    ...(mix.status !== "ready" && mix.reasonCode !== null ? [mix.reasonCode] : []),
    ...(service.serviceStatus !== "ready" ? service.reasons : []),
    ...(service.bleachAssessmentRequired && !service.reasons.includes("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED")
      ? ["bleach_assessment_required"] : []),
  ];
  const warnings = [
    ...assessmentReasons,
    ...service.provisionalRuleTrace.map((rule) => rule.note),
  ];
  const unique = (values: readonly string[]): string[] => [...new Set(values)];

  return {
    zoneId: mix.zoneId,
    mixStatus: mix.status,
    serviceStatus: service.serviceStatus,
    diagnosis: {
      currentShadeCode: source.diagnosis.zone.currentShadeCode,
      currentLevel: mix.planner.currentLevel,
      targetLevel: source.diagnosis.target.targetLevel,
      liftDelta: mix.planner.liftDelta,
      movement: mix.planner.movement,
      stubbornGrey: source.diagnosis.zone.stubbornGrey ?? false,
      porosity: source.diagnosis.zone.porosity,
      hairCondition: source.diagnosis.zone.hairCondition ?? "HEALTHY",
      targetReflection: source.diagnosis.target.reflection,
      reflectionIntensity: source.diagnosis.target.reflectionIntensity,
      greyPercentage: source.diagnosis.zone.greyPercentage ?? null,
      greyCoverageStrategy: source.diagnosis.zone.greyCoverageStrategy ?? null,
      hairHistory: source.diagnosis.zone.hairHistory,
      serviceType: source.diagnosis.zone.serviceType ?? "DYE",
    },
    components,
    totalDyeGrams,
    developerVolume: service.developerVolume,
    developerGrams: service.developerGrams,
    provisionalDeveloperVolume: service.provisionalDeveloperVolume,
    provisionalDeveloperGrams: service.provisionalDeveloperGrams,
    developerSelectionStatus: service.developerSelectionStatus,
    blockerReason: service.blockerReason,
    alternativeService: service.alternativeService,
    processingMinutes: service.processingMinutes,
    checkAtMinutes: service.checkAtMinutes,
    provisionalProcessingMinutes: service.provisionalProcessingMinutes,
    provisionalCheckAtMinutes: service.provisionalCheckAtMinutes,
    provisionalRuleStatus: service.provisionalRuleStatus,
    provisionalDeveloperRuleStatus: service.provisionalDeveloperRuleStatus,
    provisionalProcessingRuleStatus: service.provisionalProcessingRuleStatus,
    provisionalCheckRuleStatus: service.provisionalCheckRuleStatus,
    ruleTrace: service.ruleTrace,
    provisionalRuleTrace: service.provisionalRuleTrace,
    bleachAssessmentRequired: service.bleachAssessmentRequired,
    assessmentReasons: unique(assessmentReasons),
    blockers: unique(blockers),
    warnings: unique(warnings),
    timerPlan: {
      startTrigger: "dye_applied",
      durationMinutes,
      durationSource,
      checkAtMinutes,
      checkAtSource,
      armed: false,
    },
    approvedForFormulaExecution: false,
  };
}

function statusFor(zones: readonly ZoneFormulaSheetZone[]): ZoneFormulaSheetStatus {
  const ready = zones.filter((zone) =>
    zone.mixStatus === "ready" && zone.serviceStatus === "ready").length;
  const assessment = zones.filter((zone) => zone.serviceStatus === "assessment").length;
  const blocked = zones.filter((zone) => zone.serviceStatus === "blocked" || zone.mixStatus === "blocked").length;
  if (ready === zones.length) return "all_ready";
  if (ready > 0) return "partial_ready";
  if (assessment === zones.length) return "assessment_required";
  return blocked > 0 ? "blocked" : "assessment_required";
}

/**
 * Builds a read-only formula sheet from the existing ordered mix and service
 * results plus their original ordered zone inputs. It never invokes a planner
 * or solver and never turns a provisional value into a confirmed value.
 */
export function buildZoneFormulaSheetShadow(input: ZoneFormulaSheetInput): ZoneFormulaSheet {
  if (input.mixPlan.approvedForFormulaExecution !== false ||
      input.servicePlan.approvedForFormulaExecution !== false) {
    throw new RangeError("Both supplied plans must remain execution-closed.");
  }

  const problems = identityProblems(input);
  if (problems.length > 0) {
    return {
      sheetStatus: "blocked",
      zones: [],
      counts: {
        total: input.mixPlan.zones.length,
        mix: {
          ready: input.mixPlan.counts.ready,
          assessment: input.mixPlan.counts.assessment,
          blocked: input.mixPlan.counts.blocked,
        },
        service: {
          ready: input.servicePlan.counts.ready,
          assessment: input.servicePlan.counts.assessment,
          blocked: input.servicePlan.counts.blocked,
        },
        provisionalOxygenZones: 0,
        developerSelection: { selected: 0, blocked: 0, missing: 0, conflict: 0 },
      },
      totals: {
        totalDyeGrams: null,
        confirmedReadyDyeGrams: null,
        provisionalDyeGramsTotal: null,
        confirmedDeveloperGramsTotal: null,
        provisionalDeveloperGramsTotal: null,
      },
      blockers: problems.map((reason) => ({ zoneId: "*", reason })),
      warnings: [],
      zoneIdentityValid: false,
      approvedForFormulaExecution: false,
    };
  }

  const zones = input.mixPlan.zones.map((mix, index) => {
    const service = input.servicePlan.zones[index];
    const source = input.zones[index];
    if (service === undefined || source === undefined) {
      throw new RangeError("Zone identity validation passed but an aligned zone is missing.");
    }
    return sourceFor(service, mix, source);
  });

  const mixReady = zones.filter((zone) => zone.mixStatus === "ready").length;
  const mixAssessment = zones.filter((zone) => zone.mixStatus === "assessment").length;
  const mixBlocked = zones.filter((zone) => zone.mixStatus === "blocked").length;
  const serviceReady = zones.filter((zone) => zone.serviceStatus === "ready").length;
  const serviceAssessment = zones.filter((zone) => zone.serviceStatus === "assessment").length;
  const serviceBlocked = zones.filter((zone) => zone.serviceStatus === "blocked").length;
  const totalDyeGrams = zones.reduce((sum, zone) => sum + (zone.totalDyeGrams ?? 0), 0);
  const confirmedReadyDyeGrams = zones.reduce((sum, zone) =>
    sum + (zone.serviceStatus === "ready" ? zone.totalDyeGrams ?? 0 : 0), 0);
  const provisionalDyeGramsTotal = zones.reduce((sum, zone) =>
    sum + (zone.provisionalDeveloperVolume !== null ? zone.totalDyeGrams ?? 0 : 0), 0);
  const confirmedDeveloperGramsTotal = zones.reduce((sum, zone) =>
    sum + (zone.serviceStatus === "ready" ? zone.developerGrams ?? 0 : 0), 0);
  const provisionalDeveloperGramsTotal = zones.reduce((sum, zone) =>
    sum + (zone.provisionalDeveloperGrams ?? 0), 0);

  const blockers: ZoneFormulaSheetBlocker[] = [];
  const warnings: ZoneFormulaSheetBlocker[] = [];
  for (const zone of zones) {
    for (const reason of zone.blockers) {
      blockers.push({ zoneId: zone.zoneId, reason });
    }
    for (const warning of zone.warnings) {
      warnings.push({ zoneId: zone.zoneId, reason: warning });
    }
  }

  return {
    sheetStatus: statusFor(zones),
    zones,
    counts: {
      total: zones.length,
      mix: { ready: mixReady, assessment: mixAssessment, blocked: mixBlocked },
      service: { ready: serviceReady, assessment: serviceAssessment, blocked: serviceBlocked },
      provisionalOxygenZones: zones.filter((zone) =>
        zone.provisionalDeveloperVolume !== null && zone.provisionalDeveloperGrams !== null).length,
      developerSelection: {
        selected: zones.filter((zone) => zone.developerSelectionStatus === "selected").length,
        blocked: zones.filter((zone) => zone.developerSelectionStatus === "blocked").length,
        missing: zones.filter((zone) => zone.developerSelectionStatus === "missing").length,
        conflict: zones.filter((zone) => zone.developerSelectionStatus === "conflict").length,
      },
    },
    totals: {
      totalDyeGrams,
      confirmedReadyDyeGrams,
      provisionalDyeGramsTotal,
      confirmedDeveloperGramsTotal,
      provisionalDeveloperGramsTotal,
    },
    blockers,
    warnings,
    zoneIdentityValid: true,
    approvedForFormulaExecution: false,
  };
}

export function isZoneFormulaSheetExecutionApproved(): false {
  return false;
}
