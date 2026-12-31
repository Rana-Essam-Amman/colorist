import { describe, expect, it } from "vitest";
import { decideExpertShadowService } from
  "../../src/app/expert-shadow-service-decision.js";
import type { ExpertDecisionContext } from
  "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from
  "../../src/app/current-hair-diagnosis.js";
import type { TargetObservation } from
  "../../src/app/target-observation.js";

function context(
  diagnosisOverrides: Partial<CurrentHairDiagnosis> = {},
  targetLevel = 6,
): ExpertDecisionContext {
  const zone = {
    currentLevel: 6,
    naturalLevel: 6,
    greyPercent: 0,
    resistantGrey: "NO" as const,
    existingColor: "NATURAL" as const,
    porosity: "LOW" as const,
    elasticity: "GOOD" as const,
    damage: "NONE" as const,
    banding: "NONE" as const,
    confidence: 0.9,
  };
  const diagnosis: CurrentHairDiagnosis = {
    schemaVersion: 1,
    diagnosisId: "diag_v077",
    createdAt: "2026-12-31T10:00:00Z",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    employeeConfirmed: true,
    confirmedAt: "2026-12-31T10:05:00Z",
    zones: {
      root: { ...zone },
      mid: { ...zone },
      ends: { ...zone },
      faceFrame: { ...zone },
    },
    global: {
      hairLength: "LONG",
      strandThickness: "MEDIUM",
      density: "MEDIUM",
      scalpSensitivity: "NONE",
      previousChemicalServices: ["NONE"],
      lastChemicalServiceWeeksAgo: null,
      allergyTestStatus: "PASSED",
    },
    ...diagnosisOverrides,
  };
  const targetSummary = {
    source: "EMPLOYEE_DESCRIPTION" as const,
    targetReferenceId: null,
    level: targetLevel,
    reflections: [1],
    warmth: "NEUTRAL" as const,
    saturation: "MEDIUM" as const,
    contrast: "MEDIUM" as const,
    employeeConfirmed: true,
  };
  return {
    schemaVersion: 1,
    contextId: "context_v077",
    createdAt: "2026-12-31T10:10:00Z",
    targetSummary,
    diagnosis,
    referenceMatch: {
      status: "OK",
      matches: [{
        lookId: "look_v077",
        score: 90,
        levelDelta: 0,
        reflectionOverlap: [1],
        reflectionMissing: [],
        reflectionExtra: [],
        warmthRelation: "SAME",
        saturationDelta: 0,
        contrastDelta: 0,
        reasons: ["LEVEL_EXACT"],
      }],
      totalLabels: 1,
      eligibleLabels: 1,
      excludedHoldout: 0,
      excludedNotConfirmed: 0,
      excludedDuplicate: 0,
    },
    greyStrategy: "NO_COVERAGE",
    constraints: {
      allowBleach: "YES",
      allowPermanentColor: "YES",
      strandTestStatus: "PASSED",
      maxProcessingMinutes: null,
    },
  };
}

function observation(
  level = 6,
  placement: TargetObservation["pattern"]["placement"] = "ALL_OVER",
): TargetObservation {
  const zone = {
    level,
    reflections: [1],
    warmth: "NEUTRAL" as const,
    saturation: "MEDIUM" as const,
    contrast: "MEDIUM" as const,
    confidence: 0.9,
    measuredLab: null,
    clusterSharePercent: null,
  };
  return {
    schemaVersion: 1,
    observationId: "obs_v077",
    createdAt: "2026-12-31T10:00:00Z",
    targetSource: "EMPLOYEE_DESCRIPTION",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    targetReferenceId: null,
    imageQuality: {
      lighting: "GOOD",
      whiteBalance: "RELIABLE",
      sharpness: "GOOD",
      hairCoveragePercent: 90,
      occlusionPercent: 5,
      segmentationConfidence: 0.9,
    },
    pattern: {
      technique: "SOLID",
      placement,
      transition: "SEAMLESS",
      patternConfidence: 0.9,
    },
    zones: {
      root: { ...zone },
      mid: { ...zone },
      ends: { ...zone },
    },
    confirmation: {
      status: "CONFIRMED",
      confirmedAt: "2026-12-31T10:05:00Z",
      correctedLevels: { root: null, mid: null, ends: null },
      reasonCode: "NONE",
    },
  };
}

function decide(
  contextValue: ExpertDecisionContext,
  targetValue = observation(),
  status: "READY_FOR_EMPLOYEE_REVIEW" | "NEEDS_EMPLOYEE_INPUT" |
    "NEEDS_SAFETY_REVIEW" = "READY_FOR_EMPLOYEE_REVIEW",
) {
  return decideExpertShadowService({
    context: contextValue,
    targetObservation: targetValue,
    recommendation: { status, aggregatedWarnings: [] },
  });
}

describe("V0.7.7 expert shadow service decision", () => {
  it("gives severe damage and incompatible history safety priority", () => {
    const value = context({
      zones: {
        ...context().diagnosis.zones,
        ends: {
          ...context().diagnosis.zones.ends,
          damage: "SEVERE",
        },
      },
    }, 9);
    const result = decide(value, observation(9));
    expect(result.serviceRoute).toBe("DEFER_SERVICE");
    expect(result.blockerCodes).toContain("SAFETY_REVIEW_REQUIRED");
    expect(result.strandRequirement).toBe("MANDATORY");
  });

  it("routes dark artificial color lift to a multi-session correction path", () => {
    const base = context();
    const value = context({
      zones: {
        ...base.diagnosis.zones,
        root: { ...base.diagnosis.zones.root, currentLevel: 4, existingColor: "ARTIFICIAL_PERMANENT" },
        mid: { ...base.diagnosis.zones.mid, currentLevel: 4, existingColor: "ARTIFICIAL_PERMANENT" },
        ends: { ...base.diagnosis.zones.ends, currentLevel: 4, existingColor: "ARTIFICIAL_PERMANENT" },
        faceFrame: { ...base.diagnosis.zones.faceFrame, currentLevel: 4, existingColor: "ARTIFICIAL_PERMANENT" },
      },
    }, 9);
    const result = decide(value, observation(9));
    expect(result.serviceRoute).toBe("PRE_LIGHTEN_AND_TONE");
    expect(result.sessionPlan).toBe("MULTI_SESSION");
    expect(result.strandRequirement).toBe("MANDATORY");
  });

  it("uses filler before a much darker target on a porous base", () => {
    const base = context();
    const value = context({
      zones: {
        ...base.diagnosis.zones,
        root: { ...base.diagnosis.zones.root, currentLevel: 9, porosity: "HIGH" },
        mid: { ...base.diagnosis.zones.mid, currentLevel: 9, porosity: "HIGH" },
        ends: { ...base.diagnosis.zones.ends, currentLevel: 9, porosity: "HIGH" },
        faceFrame: { ...base.diagnosis.zones.faceFrame, currentLevel: 9, porosity: "HIGH" },
      },
    }, 6);
    expect(decide(value, observation(6)).serviceRoute).toBe("FILLER_AND_COLOR");
  });

  it("uses toner gloss for same-level reflection refresh with low grey", () => {
    const result = decide(context(), observation());
    expect(result.serviceRoute).toBe("TONER_GLOSS_ONLY");
  });

  it("routes impactful grey to direct coverage and flags unknown resistance", () => {
    const base = context();
    const value = context({
      zones: {
        ...base.diagnosis.zones,
        root: {
          ...base.diagnosis.zones.root,
          greyPercent: 55,
          resistantGrey: "UNKNOWN",
        },
      },
    });
    const result = decide(value);
    expect(result.serviceRoute).toBe("DIRECT_GREY_COVERAGE");
    expect(result.strandRequirement).toBe("MANDATORY");
    expect(result.blockerCodes).toContain("GREY_RESISTANCE_UNKNOWN");
  });

  it("limits a root regrowth change to roots when lengths match the target", () => {
    const base = context();
    const value = context({
      zones: {
        ...base.diagnosis.zones,
        root: { ...base.diagnosis.zones.root, currentLevel: 4 },
      },
    });
    const result = decide(value, observation(6, "ROOT_FOCUSED"));
    expect(result.zoneStrategy).toBe("ROOTS_ONLY");
  });

  it("returns missing inputs and undecided instead of inventing absent levels", () => {
    const base = context();
    const value = context({
      zones: {
        root: { ...base.diagnosis.zones.root, currentLevel: null },
        mid: { ...base.diagnosis.zones.mid, currentLevel: null },
        ends: { ...base.diagnosis.zones.ends, currentLevel: null },
        faceFrame: { ...base.diagnosis.zones.faceFrame, currentLevel: null },
      },
    });
    const result = decide(value);
    expect(result.serviceRoute).toBe("UNDECIDED");
    expect(result.missingInputs).toContain("CURRENT_LEVEL");
  });

  it("routes banded hair through correction before ordinary color", () => {
    const base = context();
    const value = context({
      zones: {
        ...base.diagnosis.zones,
        mid: { ...base.diagnosis.zones.mid, banding: "MILD" },
      },
    }, 9);
    const result = decide(value, observation(9));
    expect(result.serviceRoute).toBe("CORRECTION");
    expect(result.sessionPlan).toBe("MULTI_SESSION");
    expect(result.strandRequirement).toBe("MANDATORY");
  });

  it("refreshes only roots and near-matching ends when the root has regrowth", () => {
    const base = context();
    const value = context({
      zones: {
        ...base.diagnosis.zones,
        root: { ...base.diagnosis.zones.root, currentLevel: 3 },
        ends: { ...base.diagnosis.zones.ends, currentLevel: 6.8 },
      },
    }, 6);
    const result = decide(value, observation(6, "ROOT_FOCUSED"));
    expect(result.zoneStrategy).toBe("ROOTS_AND_REFRESH_ENDS");
  });

  it("defers a chemically incompatible henna history", () => {
    const base = context();
    const value = context({
      global: {
        ...base.diagnosis.global,
        previousChemicalServices: ["HENNA"],
      },
    }, 9);
    const result = decide(value, observation(9));
    expect(result.serviceRoute).toBe("DEFER_SERVICE");
    expect(result.blockerCodes).toContain("SAFETY_REVIEW_REQUIRED");
  });

  it("preserves recommendation risk flags in the shadow decision", () => {
    const result = decideExpertShadowService({
      context: context(),
      targetObservation: observation(),
      recommendation: {
        status: "READY_FOR_EMPLOYEE_REVIEW",
        aggregatedWarnings: ["SERVICE_REVIEW_RECOMMENDED"],
      },
    });
    expect(result.hypothesisFlags).toContain(
      "RECOMMENDATION_RISK_SERVICE_REVIEW_RECOMMENDED",
    );
  });

  it("does not mutate inputs and always keeps formula execution closed", () => {
    const value = context();
    const target = observation();
    const beforeContext = JSON.stringify(value);
    const beforeTarget = JSON.stringify(target);
    const result = decide(value, target);
    expect(JSON.stringify(value)).toBe(beforeContext);
    expect(JSON.stringify(target)).toBe(beforeTarget);
    expect(result.shadowOnly).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
  });
});
