import {
  planDiagnosisMixShadow,
  type DiagnosisMixPlan,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "./diagnosis-mix-planner-shadow.js";

export const MULTI_ZONE_MAX_ZONES = 12;
export const MULTI_ZONE_MAX_TOTAL_GRAMS = 200;
export const MULTI_ZONE_GRAM_STEP = 0.5;

export interface MultiZoneDiagnosis {
  zone: Omit<DiagnosisMixZoneInput, "zoneId">;
  target: Omit<DiagnosisMixTarget, "totalGrams">;
}

export interface MultiZoneMixInput {
  zoneId: string;
  diagnosis: MultiZoneDiagnosis;
  totalGrams: number;
}

export type MultiZoneStatus = "all_ready" | "partial_ready" | "blocked";
export type MultiZoneZoneStatus = "ready" | "assessment" | "blocked";
export type MultiZoneCandidate = DiagnosisMixPlan["candidates"][number];

export interface MultiZoneZoneResult {
  zoneId: string;
  totalGrams: number;
  status: MultiZoneZoneStatus;
  planner: DiagnosisMixPlan;
  originalCandidate: MultiZoneCandidate | null;
  zoneCandidate: MultiZoneCandidate | null;
  reasonCode: string | null;
}

export interface MultiZoneBlocker {
  zoneId: string;
  status: "assessment" | "blocked";
  reasonCode: string;
}

export interface MultiZoneMixPlan {
  status: MultiZoneStatus;
  zones: MultiZoneZoneResult[];
  counts: {
    total: number;
    ready: number;
    assessment: number;
    blocked: number;
  };
  totalRequestedGrams: number;
  totalReadyGrams: number;
  adoptedThreeComponentZones: number;
  blockers: MultiZoneBlocker[];
  approvedForFormulaExecution: false;
}

function validateZones(zones: readonly MultiZoneMixInput[]): void {
  if (!Array.isArray(zones) || zones.length === 0) {
    throw new RangeError("zones must contain at least one zone.");
  }
  if (zones.length > MULTI_ZONE_MAX_ZONES) {
    throw new RangeError(`zones must contain no more than ${MULTI_ZONE_MAX_ZONES} zones.`);
  }

  const seen = new Set<string>();
  for (const zone of zones) {
    if (typeof zone.zoneId !== "string" || zone.zoneId.trim().length === 0) {
      throw new RangeError("Each zoneId must be a non-empty string.");
    }
    if (seen.has(zone.zoneId)) {
      throw new RangeError(`Duplicate zoneId: ${zone.zoneId}.`);
    }
    seen.add(zone.zoneId);

    if (typeof zone.totalGrams !== "number" || !Number.isFinite(zone.totalGrams) ||
        zone.totalGrams <= 0 || zone.totalGrams > MULTI_ZONE_MAX_TOTAL_GRAMS ||
        Math.abs(zone.totalGrams / MULTI_ZONE_GRAM_STEP -
          Math.round(zone.totalGrams / MULTI_ZONE_GRAM_STEP)) > 1e-9) {
      throw new RangeError(
        `totalGrams for zone ${zone.zoneId} must be a finite positive multiple of ${MULTI_ZONE_GRAM_STEP}g and no more than ${MULTI_ZONE_MAX_TOTAL_GRAMS}g.`,
      );
    }
  }
}

function candidateMatchesRequestedGrams(candidate: MultiZoneCandidate, totalGrams: number): boolean {
  const componentTotal = candidate.components.reduce((sum, component) => sum + component.grams, 0);
  return Math.abs(componentTotal - totalGrams) <= 1e-9 &&
    candidate.components.every((component) =>
      component.grams > 0 &&
      Math.abs(component.grams / MULTI_ZONE_GRAM_STEP -
        Math.round(component.grams / MULTI_ZONE_GRAM_STEP)) <= 1e-9);
}

/**
 * Plans each zone independently. Diagnosis Mix Planner already accepts totalGrams
 * and solves directly in 0.5g increments, so this module deliberately performs
 * no post-solver scaling or largest-remainder allocation.
 */
export function planMultiZoneMixShadow(zones: readonly MultiZoneMixInput[]): MultiZoneMixPlan {
  validateZones(zones);

  const internalZoneIds = ["roots", "midLengths", "ends"] as const;
  const results: MultiZoneZoneResult[] = zones.map((input, index) => {
    // The existing planner's zone identifier is a HairZone enum. Multi-Zone owns
    // arbitrary unique zone IDs, so use a neutral valid internal ID and preserve
    // the caller's ID at this aggregation boundary.
    const requestedZoneId = input.zoneId === "roots" || input.zoneId === "midLengths" || input.zoneId === "ends"
      ? input.zoneId
      : internalZoneIds[index % internalZoneIds.length] ?? "roots";
    const plannerZone: DiagnosisMixZoneInput = {
      ...input.diagnosis.zone,
      zoneId: requestedZoneId,
    };
    const plannerTarget: DiagnosisMixTarget = {
      ...input.diagnosis.target,
      totalGrams: input.totalGrams,
    };
    const planner = planDiagnosisMixShadow(plannerZone, plannerTarget);
    const originalCandidate = planner.candidates[0] ?? null;

    if (planner.status === "assessment") {
      return {
        zoneId: input.zoneId, totalGrams: input.totalGrams, status: "assessment",
        planner, originalCandidate: null, zoneCandidate: null,
        reasonCode: planner.reasonCode ?? "PLANNER_ASSESSMENT",
      };
    }
    if (planner.status === "blocked") {
      return {
        zoneId: input.zoneId, totalGrams: input.totalGrams, status: "blocked",
        planner, originalCandidate, zoneCandidate: null,
        reasonCode: planner.reasonCode ?? "PLANNER_BLOCKED",
      };
    }
    if (originalCandidate === null) {
      return {
        zoneId: input.zoneId, totalGrams: input.totalGrams, status: "blocked",
        planner, originalCandidate: null, zoneCandidate: null,
        reasonCode: "NO_NUMERIC_CANDIDATE",
      };
    }

    const totalUnits = input.totalGrams / MULTI_ZONE_GRAM_STEP;
    if (totalUnits < originalCandidate.components.length) {
      return {
        zoneId: input.zoneId, totalGrams: input.totalGrams, status: "blocked",
        planner, originalCandidate, zoneCandidate: null,
        reasonCode: "zone_total_too_small_for_components",
      };
    }
    if (!candidateMatchesRequestedGrams(originalCandidate, input.totalGrams)) {
      return {
        zoneId: input.zoneId, totalGrams: input.totalGrams, status: "blocked",
        planner, originalCandidate, zoneCandidate: null,
        reasonCode: "zone_candidate_total_mismatch",
      };
    }

    return {
      zoneId: input.zoneId, totalGrams: input.totalGrams, status: "ready",
      planner, originalCandidate, zoneCandidate: originalCandidate, reasonCode: null,
    };
  });

  const ready = results.filter((zone) => zone.status === "ready").length;
  const assessment = results.filter((zone) => zone.status === "assessment").length;
  const blocked = results.filter((zone) => zone.status === "blocked").length;
  const total = results.length;
  const status: MultiZoneStatus = ready === total
    ? "all_ready"
    : ready > 0 ? "partial_ready" : "blocked";

  return {
    status,
    zones: results,
    counts: { total, ready, assessment, blocked },
    totalRequestedGrams: zones.reduce((sum, zone) => sum + zone.totalGrams, 0),
    totalReadyGrams: results.reduce((sum, zone) =>
      sum + (zone.status === "ready" ? zone.totalGrams : 0), 0),
    adoptedThreeComponentZones: results.filter((zone) =>
      zone.planner.threeComponentGate?.decisionReason === "adopted_three_component").length,
    blockers: results.flatMap((zone) => zone.status === "ready" ? [] : [{
      zoneId: zone.zoneId,
      status: zone.status,
      reasonCode: zone.reasonCode ?? "UNKNOWN_BLOCKER",
    }]),
    approvedForFormulaExecution: false,
  };
}

export function isMultiZoneMixExecutionApproved(): false {
  return false;
}
