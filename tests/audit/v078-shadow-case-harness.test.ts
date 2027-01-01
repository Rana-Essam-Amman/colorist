import { describe, expect, it } from "vitest";
import {
  assessExpertDecisionContext,
  summarizeExpertDecisionContext,
} from "../../src/app/expert-decision-context.js";
import type { ExpertDecisionContext } from "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from "../../src/app/current-hair-diagnosis.js";
import {
  createTargetObservation,
  assessTargetObservationQuality,
  summarizeTargetObservation,
} from "../../src/app/target-observation.js";
import type { TargetObservation } from "../../src/app/target-observation.js";
import { decideExpertShadowService } from "../../src/app/expert-shadow-service-decision.js";
import {
  buildEmployeeDyeSolverInput,
  deriveEmployeeDyeAdapter,
} from "../../src/app/employee-dye-adapter.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import { currentShadeOptions } from "../../src/app/employee-input-catalog.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";
import { buildCanonicalCaseInput } from "../../src/app/canonical-case-input-adapter.js";
import { buildBlendCandidates } from "../../src/app/blend-candidate-builder.js";
import { createJointBlendDeveloperRankingRequest } from "../../src/app/joint-blend-developer-ranking.js";
import { createExpertShadowRecommendationRequest, assembleExpertShadowRecommendation } from "../../src/app/expert-shadow-recommendation.js";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };

const TARGET_LEVEL_EXPERT = 6.9;
const TARGET_LEVEL_EMPLOYEE = "7";
const TARGET_REFLECTION_EMPLOYEE = "/44";

function diagnosis(greyPercent = 0, porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "UNKNOWN"): CurrentHairDiagnosis {
  const zone = {
    currentLevel: 5,
    naturalLevel: 5,
    greyPercent,
    resistantGrey: "NO" as const,
    existingColor: "NATURAL" as const,
    porosity,
    elasticity: "GOOD" as const,
    damage: "NONE" as const,
    banding: "NONE" as const,
    confidence: 0.9,
  };
  return {
    schemaVersion: 1,
    diagnosisId: "v079-natural-level-five",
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
  };
}

function targetObservation(): Readonly<TargetObservation> {
  const zone = {
    level: TARGET_LEVEL_EXPERT,
    // Reflection codes are opaque numeric IDs in this contract. Do not guess
    // an Elgon shade/reflection mapping from the verbal colour description.
    reflections: [],
    warmth: "WARM" as const,
    saturation: "MEDIUM" as const,
    contrast: "LOW" as const,
    confidence: 0.9,
    measuredLab: null,
    clusterSharePercent: null,
  };
  return createTargetObservation({
    schemaVersion: 1,
    observationId: "v079-copper-beige-target",
    createdAt: "2026-12-31T10:10:00Z",
    targetSource: "EMPLOYEE_DESCRIPTION",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    targetReferenceId: null,
    targetAppearance: {
      primaryReflectionFamily: "COPPER",
      primaryIntensityPercent: { min: 35, max: 40 },
      secondaryReflectionFamily: "BEIGE",
      secondaryIntensityPercent: null,
      shine: "HIGH",
    },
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
      placement: "ALL_OVER",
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
      confirmedAt: "2026-12-31T10:15:00Z",
      correctedLevels: { root: null, mid: null, ends: null },
      reasonCode: "NONE",
    },
  });
}

function expertContext(greyPercent = 0, porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "MEDIUM"): ExpertDecisionContext {
  const observation = targetObservation();
  const employeePorosity = porosity === "UNKNOWN" ? "UNKNOWN" : porosity === "MEDIUM" ? "NORMAL" : porosity;
  return buildCanonicalCaseInput({
    employeeInput: { ...employeeValues, porosity: employeePorosity },
    diagnosisReadings: diagnosis(greyPercent, porosity),
    targetSummary: {
      ...summarizeTargetObservation(observation),
      targetDepthRange: { min: 6.8, max: 7.0 },
    },
    targetAppearance: {
      primaryReflectionFamily: "COPPER",
      primaryIntensityPercent: { min: 35, max: 40 },
      secondaryReflectionFamily: "BEIGE",
      secondaryIntensityPercent: null,
      shine: "HIGH",
    },
    referenceMatch: {
      status: "NO_ELIGIBLE_LABELS",
      matches: [],
      totalLabels: 0,
      eligibleLabels: 0,
      excludedHoldout: 0,
      excludedNotConfirmed: 0,
      excludedDuplicate: 0,
    },
    greyStrategy: greyPercent === 0 ? "NO_COVERAGE" : "FULL_COVERAGE",
    constraints: {
      allowBleach: "UNDECIDED",
      allowPermanentColor: "YES",
      strandTestStatus: "UNKNOWN",
      maxProcessingMinutes: null,
    },
    contextId: "v079-natural-five-to-copper-beige",
    createdAt: "2027-01-01T10:20:00Z",
  }).context;
}

const employeeValues: EmployeeInputValues = {
  serviceType: "DYE",
  hairHistory: "NATURAL",
  currentShadeCode: "5",
  targetLevel: TARGET_LEVEL_EMPLOYEE,
  targetReflection: TARGET_REFLECTION_EMPLOYEE,
  greyPercentage: 0,
  porosity: "NORMAL",
  hairCondition: "HEALTHY",
  stubbornGrey: false,
  greyCoverageStrategy: undefined,
  correctorReinforcement: "NONE",
  zeroZeroUse: "NONE",
};

describe("V0.7.9 canonical case input harness", () => {
  it("runs Expert Shadow and the current Employee DYE solver as separate paths", () => {
    const observation = targetObservation();
    const context = expertContext();
    const expertAssessment = assessExpertDecisionContext(context);
    const initialExpertDecision = decideExpertShadowService({
      context,
      targetObservation: observation,
      recommendation: {
        status: "READY_FOR_EMPLOYEE_REVIEW",
        aggregatedWarnings: [],
      },
    });

    const availableCatalogCodes = currentShadeOptions.map((option) => option.code);
    const employeeSolverInput = buildEmployeeDyeSolverInput(
      employeeValues,
      60,
      availableCatalogCodes,
    );
    const employeeSolver = solveDyeFormula(employeeSolverInput);
    const employeeAdapter = deriveEmployeeDyeAdapter(
      employeeValues,
      60,
      availableCatalogCodes,
    );

    const targetAppearance = context.targetSummary.targetAppearance;
    if (targetAppearance === undefined) throw new Error("TARGET_APPEARANCE_REQUIRED_FOR_V080_HARNESS");
    const catalogEntries = modaStylingCatalog.entries.map(entry => ({
      entryType: entry.entryType,
      code: entry.code,
      displayName: entry.displayName,
      family: entry.family,
      depth: entry.depth,
      reflection: entry.reflection,
    }));
    const blendBuild = buildBlendCandidates({
      context,
      targetAppearance,
      serviceDecision: initialExpertDecision,
      catalog: catalogEntries,
      availableShadeCodes: availableCatalogCodes,
    });
    const jointRequest = createJointBlendDeveloperRankingRequest({
      schemaVersion: 1,
      rankingId: "v080-hair-five-copper-beige",
      createdAt: "2027-01-01T10:30:00Z",
      context,
      blends: blendBuild.candidates.map(candidate => ({
        candidateId: candidate.candidateId,
        components: candidate.components.map(component => ({
          shadeCode: component.shadeCode,
          percentage: component.percentage,
        })),
        predictedLevel: candidate.nominalLevel,
        naturalShare: candidate.components.filter(component => component.role === "NATURAL")
          .reduce((sum, component) => sum + component.percentage / 100, 0),
        blendScore: candidate.blendScore,
      })),
      availableVolumes: [10, 20, 30, 40],
      maxCandidates: 24,
    });
    const recommendationRequest = createExpertShadowRecommendationRequest({
      schemaVersion: 1,
      recommendationId: "v080-hair-five-copper-beige",
      createdAt: "2027-01-01T10:31:00Z",
      jointRequest,
    });
    const packet = assembleExpertShadowRecommendation(recommendationRequest);
    const expertDecision = decideExpertShadowService({
      context,
      targetObservation: observation,
      recommendation: packet,
    });
    const v080Json = {
      path: "EXPERT_SHADOW_V080_BLEND_CANDIDATE_BUILDER",
      availableShadeCodesAreHarnessAssumptions: true,
      availableShadeCodeCount: availableCatalogCodes.length,
      targetCopperRange: targetAppearance.primaryIntensityPercent,
      secondaryIntensityPercent: targetAppearance.secondaryIntensityPercent,
      modellingTolerance: { applied: false, valuePercentagePoints: 0, reason: "No tolerance is applied; candidate scoring uses the observed 35-40% target range directly." },
      candidateCount: blendBuild.candidates.length,
      bestThree: blendBuild.candidates.slice(0, 3),
      oxygenRanking: packet.topCandidate === null ? [] : [
        { volume: packet.topCandidate.volume, score: packet.topCandidate.developerScore },
        ...packet.alternatives.map(item => ({ volume: item.volume, score: item.developerScore })),
      ],
      packet: { status: packet.status, blendCount: packet.blendCount,
        candidateCount: packet.candidateCount, evaluatedPairCount: packet.evaluatedPairCount,
        topCandidate: packet.topCandidate, alternatives: packet.alternatives,
        warnings: packet.aggregatedWarnings },
      serviceDecision: expertDecision,
      strandTest: context.constraints.strandTestStatus,
      blockers: expertDecision.blockerCodes,
      assumptions: blendBuild.candidates[0]?.assumptions ?? [],
      referenceStatus: blendBuild.referenceStatus,
      excluded: { unavailable: blendBuild.excludedUnavailable,
        special: blendBuild.excludedSpecial, incompatible: blendBuild.excludedIncompatible },
      safety: { shadowOnly: blendBuild.shadowOnly,
        approvedForFormulaExecution: blendBuild.approvedForFormulaExecution,
        developerGramsConfirmed: blendBuild.developerGramsConfirmed },
    };
    console.info("V080_BLEND_BUILDER_JSON=" + JSON.stringify(v080Json));

    const expertJson = {
      path: "EXPERT_SHADOW",
      contextAssessment: expertAssessment,
      contextSummary: summarizeExpertDecisionContext(context),
      targetQuality: assessTargetObservationQuality(observation),
      targetSummary: context.targetSummary,
      decision: expertDecision,
      targetIntent: {
        targetDepthRange: context.targetSummary.targetDepthRange,
        centralLevel: context.targetSummary.level,
        colourDescription: "muted cinnamon copper brown with beige nuance",
        copperIntensityPercent: "35-40",
        shine: "high",
        preservedInTargetAppearance: context.targetSummary.targetAppearance,
        remainingUnrepresented: [],
      },
    };
    const employeeJson = {
      path: "EMPLOYEE_DYE_ADAPTER_THEN_DYE_FORMULA_SOLVER",
      adapterFunction: "deriveEmployeeDyeAdapter",
      inputBuilder: "buildEmployeeDyeSolverInput",
      solverFunction: "solveDyeFormula",
      adapterInput: {
        ...employeeSolverInput,
        availableCatalogCodesCount: availableCatalogCodes.length,
        availableCatalogContainsTarget: availableCatalogCodes.includes("7/44"),
        availableCatalogCodes: undefined,
      },
      solver: employeeSolver,
      adapter: employeeAdapter,
      targetMapping: {
        expertDepth: TARGET_LEVEL_EXPERT,
        employeeDepth: TARGET_LEVEL_EMPLOYEE,
        employeeTargetCode: "7/44",
        catalogFamily: "Copper",
        reason: "The employee contract requires one catalog-valid target code; 7/44 is present in the Moda & Styling catalogue.",
        employeeSolverUnrepresented: [
          "6.8 intermediate depth (employee target level uses a catalog-valid whole level here)",
          "beige contribution/blend proportion",
          "copper intensity percentage 35-40",
          "high shine",
        ],
      },
    };

    console.info("V079_EXPERT_SHADOW_JSON=" + JSON.stringify(expertJson));
    console.info("V079_EMPLOYEE_DYE_JSON=" + JSON.stringify(employeeJson));

    expect(expertDecision.shadowOnly).toBe(true);
    expect(expertDecision.approvedForFormulaExecution).toBe(false);
    expect(expertDecision.developerGramsConfirmed).toBeNull();
    expect(expertDecision.serviceRoute).toBe("DIRECT_COLOR");
    expect(blendBuild.candidates.length).toBeGreaterThan(0);
    expect(blendBuild.candidates.length).toBeLessThanOrEqual(24);
    expect(packet.blendCount).toBe(blendBuild.candidates.length);
    expect(blendBuild.candidates.every(candidate => candidate.blendScore >= 0 && candidate.blendScore <= 100)).toBe(true);
    expect(packet.topCandidate?.blendScore).toBeGreaterThanOrEqual(0);
    expect(packet.topCandidate?.blendScore).toBeLessThanOrEqual(100);
    expect(packet.topCandidate?.jointScore).toBeGreaterThanOrEqual(0);
    expect(packet.topCandidate?.jointScore).toBeLessThanOrEqual(100);
    expect(packet.topCandidate?.components.some(component => component.shadeCode === "7/82" || component.shadeCode === "7/38" || component.shadeCode === "7/81")).toBe(true);
    expect(packet.availableVolumes).toEqual([10, 20, 30, 40]);
    expect(packet.approvedForFormulaExecution).toBe(false);
    expect(expertDecision.approvedForFormulaExecution).toBe(false);
    expect(expertDecision.developerGramsConfirmed).toBeNull();
    expect(expertDecision.blockerCodes).not.toContain("HAIR_POROSITY");
    expect(context.targetSummary.targetAppearance).toEqual({
      primaryReflectionFamily: "COPPER",
      primaryIntensityPercent: { min: 35, max: 40 },
      secondaryReflectionFamily: "BEIGE",
      secondaryIntensityPercent: null,
      shine: "HIGH",
    });
    expect(expertJson.targetIntent.targetDepthRange).toEqual({ min: 6.8, max: 7.0 });
    expect(expertJson.targetIntent.centralLevel).toBe(6.9);
    expect(context.targetSummary.targetDepthRange).toEqual({ min: 6.8, max: 7.0 });
    expect(expertJson.targetIntent.remainingUnrepresented).toHaveLength(0);
    expect(expertJson.targetIntent.preservedInTargetAppearance).toEqual(context.targetSummary.targetAppearance);
     expect(employeeAdapter.approvedForFormulaExecution).toBe(false);
    expect(employeeAdapter.developerGramsConfirmed).toBeNull();
    expect(employeeSolver.approvedForFormulaExecution).toBe(false);
    expect(employeeSolver.developerGramsConfirmed).toBeNull();
  });

  it("defers service when the recommendation explicitly needs safety review", () => {
    const result = decideExpertShadowService({
      context: expertContext(),
      targetObservation: targetObservation(),
      recommendation: {
        status: "NEEDS_SAFETY_REVIEW",
        aggregatedWarnings: [],
      },
    });
    expect(result.serviceRoute).toBe("DEFER_SERVICE");
    expect(result.blockerCodes).toContain("SAFETY_REVIEW_REQUIRED");
    expect(result.shadowOnly).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("characterizes the existing 30 percent grey boundary without changing production logic", () => {
    const below = decideExpertShadowService({
      context: expertContext(29.99, "LOW"),
      targetObservation: targetObservation(),
      recommendation: {
        status: "READY_FOR_EMPLOYEE_REVIEW",
        aggregatedWarnings: [],
      },
    });
    const at = decideExpertShadowService({
      context: expertContext(30, "LOW"),
      targetObservation: targetObservation(),
      recommendation: {
        status: "READY_FOR_EMPLOYEE_REVIEW",
        aggregatedWarnings: [],
      },
    });
    console.info("V079_GREY_30_BOUNDARY_JSON=" + JSON.stringify({
      below30: { greyPercent: 29.99, decision: below },
      at30: { greyPercent: 30, decision: at },
    }));
    expect(below.serviceRoute).not.toBe("DIRECT_GREY_COVERAGE");
    expect(at.serviceRoute).toBe("DIRECT_GREY_COVERAGE");
    expect(at.hypothesisFlags).toContain("IMPACTFUL_GREY_THRESHOLD_IS_SHADOW_HYPOTHESIS");
  });
});
