import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };
import { generateFormulaCandidatesShadow } from "../../src/app/formula-candidate-generator-shadow.js";
import { planServiceShadow, type ServicePlannerZoneDecision } from "../../src/app/service-planner-shadow.js";
import type { HairDiagnosisSnapshot } from "../../src/app/inference-evidence-contracts.js";
import type { TargetProfile } from "../../src/app/target-candidate-ranking-core.js";
const target: TargetProfile = { zoneId: "roots", targetLevel: 7, primaryReflection: 4, secondaryReflection: 3, saturation: "medium-low", source: "EMPLOYEE_CONFIRMED" };
const evidence = [{ sourceKind: "CATALOG" as const, status: "VERIFIED" as const, version: "catalog-101", confidence: 1 }];
function diagnosis(overrides: Partial<HairDiagnosisSnapshot> = {}): HairDiagnosisSnapshot {
  return { zoneId: "roots", currentLevel: 8, greyPercentage: 0, dyeHistory: "NATURAL", previousLightening: false,
    porosity: "NORMAL", damage: "HEALTHY", confidence: 0.9, unprovidedFields: [], evidence, ...overrides };
}
function withoutSecondary(profile: TargetProfile): TargetProfile {
  const copy = { ...profile };
  delete copy.secondaryReflection;
  return copy;
}
function makeDecision(action: ServicePlannerZoneDecision["action"], overrides: Partial<ServicePlannerZoneDecision> = {}): ServicePlannerZoneDecision {
  return { zoneId: "roots", action, role: "GLOBAL", serviceKind: action,
    steps: [{ stepId: "test", action, role: "GLOBAL", zoneId: "roots", description: "test" }],
    reasons: [], blockers: [], requiredConsultation: false, saferAlternative: null,
    confidence: 0.9, evidence, developerVol: null, ...overrides };
}
function fromPlanner(rows: HairDiagnosisSnapshot[], profile: TargetProfile): ServicePlannerZoneDecision {
  const zone = planServiceShadow(profile, rows, "GLOBAL").zones[0];
  if (!zone) throw new Error("Expected service decision.");
  return zone;
}
function generate(hair: HairDiagnosisSnapshot, profile: TargetProfile = target) {
  return generateFormulaCandidatesShadow({ targetProfile: profile, diagnosis: hair, serviceDecision: fromPlanner([hair], profile) });
}
describe("V0.4.8 Formula Candidate Generator Shadow", () => {
  it("generates warm copper-reflection candidates only from real catalog codes", () => {
    const result = generate(diagnosis());
    expect(result.status).toBe("GENERATED");
    expect(result.candidates.length).toBeGreaterThan(0);
    expect(result.candidates.some((candidate) => candidate.components.some((part) =>
      ["7/43", "8/34", "7/44", "6/41"].includes(part.code)))).toBe(true);
    expect(result.candidates.every((candidate) => candidate.components.every((part) =>
      catalog.entries.some((entry) => entry.code === part.code)))).toBe(true);
    expect(result.candidates.every((candidate) => candidate.components.reduce((sum, part) => sum + part.ratio, 0) === 100)).toBe(true);
  });
  it("blocks elevated-grey deposit without an explicit coverage strategy", () => {
    const result = generateFormulaCandidatesShadow({
      targetProfile: { ...target, primaryReflection: 8, secondaryReflection: 5 },
      diagnosis: diagnosis({ greyPercentage: 80 }),
      serviceDecision: makeDecision("DEPOSIT_ONLY", { blockers: ["GREY_STRATEGY_REQUIRED"] }),
    });
    expect(result.status).toBe("BLOCKED");
    expect(result.candidates).toHaveLength(0);
    expect(result.blockReasons).toContain("GREY_STRATEGY_REQUIRED");
  });
  it.each(["DEPOSIT_ONLY", "LIFT_AND_DEPOSIT", "DEEPEN_ROOT", "LOWLIGHT"] as const)(
    "marks %s grey candidates as incomplete conditional color families",
    (action) => {
      const result = generateFormulaCandidatesShadow({
        targetProfile: { ...target, primaryReflection: 8, secondaryReflection: 5 },
        diagnosis: diagnosis({ greyPercentage: 80 }),
        serviceDecision: makeDecision(action, { blockers: ["GREY_STRATEGY_REQUIRED"] }),
        greyStrategy: "FULL_COVERAGE",
      });
      expect(result.status).toBe("GENERATED_INCOMPLETE_FAMILY");
      expect(result.naturalRatioStatus).toBe("DISPUTED");
      expect(result.candidates.length).toBeGreaterThan(0);
      expect(result.candidates.every((candidate) => candidate.conditionalOnGreyStrategy)).toBe(true);
      expect(result.candidates.every((candidate) => candidate.completionStatus === "INCOMPLETE_CONDITIONAL_FAMILY")).toBe(true);
      expect(result.candidates.every((candidate) =>
        candidate.unresolvedComponents.length === 1 &&
        candidate.unresolvedComponents[0]?.role === "NATURAL" &&
        candidate.unresolvedComponents[0]?.ratio === null &&
        candidate.unresolvedComponents[0]?.reason === "NATURAL_RATIO_DISPUTED",
      )).toBe(true);
      expect(result.candidates.every((candidate) => candidate.components.every((part) => part.shadowRole !== "NATURAL"))).toBe(true);
      expect(result.candidates.every((candidate) => {
        const reasons = [...candidate.acceptanceReasons, ...candidate.lossReasons];
        return reasons.some((reason) => typeof reason === "string" &&
          reason.includes("Natural component and its ratio are unresolved") &&
          reason.includes("full grey coverage is not confirmed") &&
          reason.includes("incomplete conditional color family"));
      })).toBe(true);
      expect(result.candidates.every((candidate) => candidate.completionStatus !== "COMPLETE")).toBe(true);
      expect(result.evidence.some((item) => item.status === "DISPUTED" && item.assumptions?.includes("NATURAL_GREY_COVERAGE_RATIO"))).toBe(true);
    },
  );
  it("supports Balayage root DEEPEN_ROOT while ends await achieved lightening", () => {
    const root = diagnosis({ zoneId: "roots", currentLevel: 10 });
    const ends = diagnosis({ zoneId: "ends", currentLevel: 5 });
    const profile = { ...withoutSecondary(target), targetLevel: 8, primaryReflection: 1 };
    const plan = planServiceShadow(profile, [root, ends], "BALAYAGE");
    const endsZone = plan.zones.find((zone) => zone.zoneId === "ends");
    if (!endsZone) throw new Error("Expected ends decision.");
    const rootDecision = makeDecision("DEEPEN_ROOT", { role: "ROOT_DEPTH", steps: [
      { stepId: "root", action: "DEEPEN_ROOT", role: "ROOT_DEPTH", zoneId: "roots", description: "Root depth role" },
    ] });
    const rootResult = generateFormulaCandidatesShadow({ targetProfile: profile, diagnosis: root, serviceDecision: rootDecision });
    const endsResult = generateFormulaCandidatesShadow({ targetProfile: { ...profile, zoneId: "ends" }, diagnosis: ends, serviceDecision: endsZone });
    expect(rootResult.action).toBe("DEEPEN_ROOT");
    expect(rootResult.status).toBe("GENERATED");
    expect(endsResult.action).toBe("LIGHTEN_AND_TONE");
    expect(endsResult.status).toBe("LIGHTENING_RESULT_REQUIRED");
    expect(endsResult.candidates).toHaveLength(0);
    expect(endsResult.conditionalTonerCodes.length).toBeGreaterThan(0);
  });
  it("creates 0/0 dilution for low-saturation TONE_ONLY and leaves Developer null", () => {
    const hair = diagnosis({ currentLevel: 7, dyeHistory: "PREVIOUSLY_LIGHTENED", previousLightening: true });
    const service = makeDecision("TONE_ONLY", { evidence: [...evidence,
      { sourceKind: "INTERNAL_CALIBRATION", status: "DISPUTED", version: "V0.4.7", confidence: 0.6,
        assumptions: ["10_VOL_MULTI_STEP_SERVICE_POLICY"] }] });
    const result = generateFormulaCandidatesShadow({
      targetProfile: { ...withoutSecondary(target), primaryReflection: 1, saturation: "low" },
      diagnosis: hair, serviceDecision: service,
    });
    expect(result.status).toBe("GENERATED");
    expect(result.candidates.every((candidate) => candidate.unresolvedComponents.length === 0)).toBe(true);
    expect(result.candidates.every((candidate) => candidate.completionStatus === "COMPLETE")).toBe(true);
    expect(result.candidates.some((candidate) => candidate.components.some((part) => part.code === "0/0"))).toBe(true);
    const diluted = result.candidates.find((candidate) => candidate.components.some((part) => part.code === "0/0"));
    expect(diluted?.components.map((part) => part.ratio)).toEqual([80, 20]);
    expect(result.candidates.every((candidate) => candidate.developerVol === null && candidate.developerGrams === null)).toBe(true);
    expect(result.evidence.some((item) => item.status === "DISPUTED" && item.assumptions?.includes("10_VOL_MULTI_STEP_SERVICE_POLICY"))).toBe(true);
  });
  it.each(["CORRECTIVE_CONSULTATION", "STRAND_TEST_FIRST"] as const)("returns zero candidates for %s", (action) => {
    const result = generateFormulaCandidatesShadow({ targetProfile: target, diagnosis: diagnosis(),
      serviceDecision: makeDecision(action, { saferAlternative: "إعادة التشخيص واختبار خصلة." }) });
    expect(result.candidates).toHaveLength(0);
    expect(result.status).toBe("CONSULTATION_REQUIRED");
    expect(result.assumptions).toContain("إعادة التشخيص واختبار خصلة.");
  });
  it("matches compound reflection codes by numeric digits", () => {
    const result = generate(diagnosis());
    expect(result.candidates.some((candidate) => candidate.components.some((part) =>
      part.code === "7/43" || part.code === "8/34"))).toBe(true);
  });
  it("keeps all percentages at 100, grams null, and execution gates closed", () => {
    const result = generate(diagnosis());
    expect(result.candidates.length).toBeGreaterThan(0);
    for (const candidate of result.candidates) {
      expect(candidate.components.reduce((sum, part) => sum + part.ratio, 0)).toBe(100);
      expect(candidate.components.every((part) => part.grams === null)).toBe(true);
      expect(candidate.developerVol).toBeNull();
      expect(candidate.developerGrams).toBeNull();
    }
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
  });
  it("limits variants per main code and is deterministic", () => {
    const first = generate(diagnosis());
    const second = generate(diagnosis());
    expect(first.candidates).toEqual(second.candidates);
    const counts = new Map<string, number>();
    for (const candidate of first.candidates) counts.set(candidate.mainCode, (counts.get(candidate.mainCode) ?? 0) + 1);
    expect([...counts.values()].every((count) => count <= 2)).toBe(true);
    expect(first.candidates.length).toBeLessThanOrEqual(6);
  });
});
