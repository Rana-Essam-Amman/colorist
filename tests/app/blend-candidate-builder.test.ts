import { describe, expect, it } from "vitest";
import { buildBlendCandidates, type ModaCatalogShade } from "../../src/app/blend-candidate-builder.js";
import type { ExpertDecisionContext } from "../../src/app/expert-decision-context.js";
import type { ExpertShadowServiceDecision } from "../../src/app/expert-shadow-service-decision.js";
import type { TargetAppearance } from "../../src/app/target-appearance.js";
import type { CurrentHairDiagnosis } from "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type { ReferenceLookMatch, ReferenceMatchResult } from "../../src/app/reference-look-matching.js";
import { MODA_STYLING_REFLECTION_REFERENCE } from "../../src/domain/formula/moda-styling-reflection-reference.js";
import { interpretElgonShadeCode } from "../../src/domain/formula/elgon-shade-code.js";

function context(): ExpertDecisionContext {
  const zone: CurrentHairDiagnosis["zones"]["root"] = {
    currentLevel: 5, naturalLevel: 5, greyPercent: 0, resistantGrey: "NO",
    existingColor: "NATURAL", porosity: "LOW", elasticity: "GOOD",
    damage: "NONE", banding: "NONE", confidence: 0.9,
  };
  const diagnosis: CurrentHairDiagnosis = {
    schemaVersion: 1, diagnosisId: "builder-diagnosis", createdAt: "2027-01-01T10:00:00Z",
    provenanceKind: "HUMAN_EMPLOYEE", adapterId: null, adapterVersion: null,
    employeeConfirmed: true, confirmedAt: "2027-01-01T10:01:00Z",
    zones: { root: { ...zone }, mid: { ...zone }, ends: { ...zone }, faceFrame: { ...zone } },
    global: { hairLength: "LONG", strandThickness: "MEDIUM", density: "MEDIUM",
      scalpSensitivity: "NONE", previousChemicalServices: ["NONE"],
      lastChemicalServiceWeeksAgo: null, allergyTestStatus: "PASSED" },
  };
  const targetSummary: TargetSummary = {
    source: "EMPLOYEE_DESCRIPTION", targetReferenceId: null, level: 5,
    targetDepthRange: { min: 4.8, max: 5.2 }, reflections: [4],
    warmth: "WARM", saturation: "MEDIUM", contrast: "MEDIUM", employeeConfirmed: true,
  };
  const match: ReferenceLookMatch = {
    lookId: "builder-look", score: 90, levelDelta: 0, reflectionOverlap: [4],
    reflectionMissing: [], reflectionExtra: [], warmthRelation: "SAME",
    saturationDelta: 0, contrastDelta: 0, reasons: ["LEVEL_EXACT"],
  };
  const referenceMatch: ReferenceMatchResult = {
    status: "OK", matches: [match], totalLabels: 1, eligibleLabels: 1,
    excludedHoldout: 0, excludedNotConfirmed: 0, excludedDuplicate: 0,
  };
  return {
    schemaVersion: 1, contextId: "builder-context", createdAt: "2027-01-01T10:02:00Z",
    targetSummary, diagnosis, referenceMatch, greyStrategy: "NO_COVERAGE",
    constraints: { allowBleach: "YES", allowPermanentColor: "YES",
      strandTestStatus: "PASSED", maxProcessingMinutes: null },
  };
}
const serviceDecision: ExpertShadowServiceDecision = {
  serviceRoute: "DIRECT_COLOR", zoneStrategy: "FULL_HEAD", strandRequirement: "RECOMMENDED",
  sessionPlan: "SINGLE_SESSION", reasonCodes: [], blockerCodes: [], missingInputs: [],
  hypothesisFlags: [], shadowOnly: true, approvedForFormulaExecution: false,
  developerGramsConfirmed: null,
};
const appearance: TargetAppearance = {
  primaryReflectionFamily: "COPPER", primaryIntensityPercent: { min: 35, max: 40 },
  secondaryReflectionFamily: "BEIGE", secondaryIntensityPercent: null, shine: "HIGH",
};
const catalog: ModaCatalogShade[] = [
  { entryType: "shade", code: "5/4", displayName: "5/4", family: "Copper", depth: 5, reflection: null },
  { entryType: "shade", code: "5/82", displayName: "5/82 Beige Brown", family: "Beige Brown", depth: 5, reflection: null },
  { entryType: "shade", code: "5/38", displayName: "5/38", family: "Golden", depth: 5, reflection: null },
  { entryType: "shade", code: "5/81", displayName: "5/81", family: "Ash Brown", depth: 5, reflection: null },
  { entryType: "shade", code: "5/9", displayName: "5/9", family: "Olives", depth: 5, reflection: null },
  { entryType: "shade", code: "5/0", displayName: "5", family: "Naturals", depth: 5, reflection: null },
  { entryType: "shade", code: "4/00", displayName: "4/00", family: "Intense Naturals", depth: 4, reflection: null },
  { entryType: "shade", code: "5/555", displayName: "5/555", family: "Chroma", depth: 5, reflection: null },
  { entryType: "shade", code: "0/0", displayName: "0/0", family: "Correctors", depth: null, reflection: null },
  { entryType: "shade", code: "12/1", displayName: "12/1", family: "Ultra Blondes", depth: 12, reflection: null },
  { entryType: "shade", code: "10/18", displayName: "10/18", family: "Toners", depth: 10, reflection: null },
  { entryType: "shade", code: "10/71", displayName: "10/71", family: "Toners", depth: 10, reflection: null },
  { entryType: "shade", code: "10/105", displayName: "10/105", family: "Ultra Blondes", depth: 10, reflection: null },
  { entryType: "auxiliary", code: "BLUE", displayName: "Blue", family: "Correctors", depth: null, reflection: null },
];
function run(targetAppearance = appearance, availableShadeCodes = catalog.filter(item => item.entryType === "shade").map(item => item.code)) {
  return buildBlendCandidates({ context: context(), targetAppearance, serviceDecision,
    catalog, availableShadeCodes });
}
describe("V0.8.0 blend candidate builder", () => {
  it("builds deterministic candidates with one to four components and five-percent shares", () => {
    const first = run();
    const second = run();
    expect(first).toEqual(second);
    expect(first.candidates.length).toBeGreaterThan(0);
    expect(first.candidates.length).toBeLessThanOrEqual(24);
    expect(new Set(first.candidates.map(candidate => candidate.candidateId)).size).toBe(first.candidates.length);
    const anchors = first.candidates.flatMap(candidate => candidate.components.filter(item => item.role === "DEPTH_ANCHOR"));
    expect(anchors.length).toBeGreaterThan(0);
    expect(anchors.every(item => item.shadeCode === "4/00" && item.percentage <= 20)).toBe(true);
    for (const candidate of first.candidates) {
      expect(candidate.components.length).toBeGreaterThanOrEqual(1);
      expect(candidate.components.length).toBeLessThanOrEqual(4);
      expect(candidate.components.reduce((sum, item) => sum + item.percentage, 0)).toBe(100);
      expect(candidate.components.every(item => item.percentage % 5 === 0)).toBe(true);
      expect(candidate.components.some(item => item.role === "PRIMARY")).toBe(true);
      expect(candidate.nominalLevel).toBeGreaterThanOrEqual(1);
      expect(candidate.nominalLevel).toBeLessThanOrEqual(10);
    }
  });
  it("gates candidate generation when the target depth range is absent", () => {
    const value = context();
    delete value.targetSummary.targetDepthRange;
    const result = buildBlendCandidates({ context: value, targetAppearance: appearance,
      serviceDecision, catalog, availableShadeCodes: catalog.map(item => item.code) });
    expect(result.status).toBe("GATED");
    expect(result.candidates).toEqual([]);
    expect(result.warnings).toContain("TARGET_DEPTH_RANGE_ABSENT");
  });
  it("treats an explicit null target depth range as absent", () => {
    const value = context();
    value.targetSummary.targetDepthRange = null;
    const result = buildBlendCandidates({ context: value, targetAppearance: appearance,
      serviceDecision, catalog, availableShadeCodes: catalog.map(item => item.code) });
    expect(result.status).toBe("GATED");
    expect(result.candidates).toEqual([]);
    expect(result.warnings).toEqual(["TARGET_DEPTH_RANGE_ABSENT"]);
  });
  it("gates reversed and out-of-bounds target depth ranges without normalizing them", () => {
    const reversed = context();
    reversed.targetSummary.targetDepthRange = { min: 7, max: 6 };
    const reversedResult = buildBlendCandidates({ context: reversed, targetAppearance: appearance,
      serviceDecision, catalog, availableShadeCodes: catalog.map(item => item.code) });
    expect(reversedResult.status).toBe("GATED");
    expect(reversedResult.candidates).toEqual([]);
    expect(reversedResult.warnings).toContain("TARGET_DEPTH_RANGE_INVALID");
    const outOfBounds = context();
    outOfBounds.targetSummary.targetDepthRange = { min: 6, max: 10.1 };
    const outOfBoundsResult = buildBlendCandidates({ context: outOfBounds, targetAppearance: appearance,
      serviceDecision, catalog, availableShadeCodes: catalog.map(item => item.code) });
    expect(outOfBoundsResult.status).toBe("GATED");
    expect(outOfBoundsResult.candidates).toEqual([]);
    expect(outOfBoundsResult.warnings).toContain("TARGET_DEPTH_RANGE_INVALID");
  });
  it("classifies available 5/9 as incompatible with the current copper/beige target", () => {
    const result = run(appearance, ["5/4", "5/82", "5/38", "5/81", "5/0", "4/00", "5/9"]);
    expect(result.excludedIncompatible).toContain("5/9");
    expect(result.candidates.every(candidate =>
      candidate.components.every(component => component.shadeCode !== "5/9"))).toBe(true);
  });
  it("excludes unavailable and special shades and keeps execution closed", () => {
    const result = run(appearance, ["5/4", "5/82", "5/38", "5/81", "4/00", "5/555", "0/0", "12/1"]);
    expect(result.excludedUnavailable).toContain("5/0");
    expect(result.excludedSpecial).toEqual(expect.arrayContaining(["5/555", "0/0", "12/1", "10/105", "10/18", "10/71", "BLUE"]));
    expect(result.excludedSpecial).toEqual(expect.arrayContaining(["10/18", "10/71"]));
    expect(result.candidates.every(candidate => candidate.components.every(component =>
      component.shadeCode !== "10/18" && component.shadeCode !== "10/71"))).toBe(true);
    expect(result.excludedIncompatible).not.toContain("5/82");
    expect(result.shadowOnly).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
  });
  it("changes the primary family when the target changes to ash", () => {
    const ashCatalog = [...catalog, { entryType: "shade", code: "5/1", displayName: "5/1", family: "Ash", depth: 5, reflection: null }];
    const result = buildBlendCandidates({ context: context(),
      targetAppearance: { ...appearance, primaryReflectionFamily: "ASH", secondaryReflectionFamily: null },
      serviceDecision, catalog: ashCatalog,
      availableShadeCodes: ashCatalog.map(item => item.code) });
    expect(result.candidates.length).toBeGreaterThan(0);
    expect(result.candidates.every(candidate => candidate.components.some(item => item.shadeCode === "5/1"))).toBe(true);
  });
  it("does not penalize a target that has no secondary reflection", () => {
    const minimalCatalog: ModaCatalogShade[] = [
      { entryType: "shade", code: "5/1", displayName: "5/1", family: "Ash", depth: 5, reflection: null },
      { entryType: "shade", code: "5/0", displayName: "5", family: "Naturals", depth: 5, reflection: null },
    ];
    const base = { context: context(), serviceDecision, catalog: minimalCatalog,
      availableShadeCodes: minimalCatalog.map(item => item.code) };
    const withoutSecondary = buildBlendCandidates({ ...base,
      targetAppearance: { ...appearance, primaryReflectionFamily: "ASH", secondaryReflectionFamily: null } });
    const withSecondaryTarget = buildBlendCandidates({ ...base,
      targetAppearance: { ...appearance, primaryReflectionFamily: "ASH", secondaryReflectionFamily: "BEIGE" } });
    const candidateId = withoutSecondary.candidates[0]?.candidateId;
    expect(candidateId).toBeDefined();
    const noSecondaryScore = withoutSecondary.candidates.find(item => item.candidateId === candidateId)?.blendScore;
    const secondaryScore = withSecondaryTarget.candidates.find(item => item.candidateId === candidateId)?.blendScore;
    expect(noSecondaryScore).toBe((secondaryScore ?? 0) + 2);
    expect(withSecondaryTarget.candidates.every(item => item.blendScore >= 0 && item.blendScore <= 100)).toBe(true);
    expect(withoutSecondary.candidates.every(item => item.blendScore >= 0 && item.blendScore <= 100)).toBe(true);
  });
  it("labels the absent-secondary-support penalty only when a secondary family is requested", () => {
    const noSecondary = run({ ...appearance, secondaryReflectionFamily: null, secondaryIntensityPercent: null });
    const requestedSecondary = run({ ...appearance, secondaryReflectionFamily: "BEIGE", secondaryIntensityPercent: null });
    const withoutSupport = noSecondary.candidates.find(candidate => !candidate.proxyReflections.some(item => item.digit === 2));
    const penalized = requestedSecondary.candidates.find(candidate => candidate.candidateId === withoutSupport?.candidateId);
    expect(withoutSupport).toBeDefined();
    expect(penalized?.blendScore).toBe((withoutSupport?.blendScore ?? 0) - 2);
    expect(penalized?.assumptions).toContain("SECONDARY_REFLECTION_ABSENT_PENALTY");
    expect(withoutSupport?.assumptions).not.toContain("SECONDARY_REFLECTION_ABSENT_PENALTY");
  });
  it("uses Pearl-Beige as one Shadow family and isolates the legacy Beige-only parser", () => {
    expect(MODA_STYLING_REFLECTION_REFERENCE.entries.find(item => item.digit === 2)?.family).toBe("PEARL_BEIGE");
    expect(MODA_STYLING_REFLECTION_REFERENCE.status).toBe("DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION");
    expect(interpretElgonShadeCode("5/82", "MODA_STYLING")).toMatchObject({
      status: "KNOWN", primaryReflection: "BROWN", secondaryReflection: "BEIGE",
    });
  });
  it("returns gated candidates without authorizing formula execution", () => {
    const gated: ExpertShadowServiceDecision = { ...serviceDecision, blockerCodes: ["STRAND_TEST_FAILED"] };
    const result = buildBlendCandidates({ context: context(), targetAppearance: appearance,
      serviceDecision: gated, catalog, availableShadeCodes: catalog.map(item => item.code) });
    expect(result.status).toBe("GATED");
    expect(result.approvedForFormulaExecution).toBe(false);
  });
});
