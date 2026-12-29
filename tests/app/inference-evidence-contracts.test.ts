import { describe, expect, it } from "vitest";
import {
  createInferenceCase, INFERENCE_EVIDENCE_REGISTRY, validateActualOutcome,
  validateEstimatedOutcome, validateInferenceCase, validateReferenceLookProfile,
  type EstimatedOutcome, type EvidenceProvenance, type InferenceCase, type ReferenceLookProfile,
} from "../../src/app/inference-evidence-contracts.js";
import { simulateTargetCandidates } from "../../src/app/target-profile-candidate-ranking.js";
import type { TargetProfile, TargetSimulationDiagnosis } from "../../src/app/target-profile-candidate-ranking.js";

const evidence: EvidenceProvenance = { sourceKind: "REFERENCE_LOOK_OBSERVATION", status: "PROVISIONAL", version: "1", confidence: 0.8, assumptions: ["Visual descriptor only"] };
const salonEvidence: EvidenceProvenance = { sourceKind: "SALON_OUTCOME", status: "VERIFIED", version: "1", confidence: 0.9 };
const look: ReferenceLookProfile = {
  lookId: "LOOK-001", pattern: "DIMENSIONAL",
  zones: [{ zoneId: "ends", levelRange: { min: 7, max: 8 }, primaryReflect: "copper", secondaryReflect: "gold",
    temperature: "WARM", saturation: "MEDIUM", contrast: "MEDIUM", lightingBias: "NEUTRAL_LIGHT",
    labelConfidence: 0.8, evidence: [evidence] }],
  evidence: [evidence],
};
const estimated: EstimatedOutcome = {
  estimateKind: "DIRECTIONAL_ESTIMATE", level: { direction: "UP", range: { min: 6, max: 7 } },
  reflectDirection: "STABLE", temperatureDirection: "UP", saturationDirection: "VARIABLE",
  greyCoverageRisk: "UNKNOWN", confidence: 0.65, assumptions: ["Natural hair", "Porosity not confirmed"],
  blockers: ["Strand assessment required"], estimatorVersion: "v0.1", evidence: [evidence],
};
const target: TargetProfile = { zoneId: "global", targetLevel: 6.8, primaryReflection: 4, secondaryReflection: 3, mutingReflection: 8, saturation: "medium-low", source: "EMPLOYEE_CONFIRMED" };
const diagnosis: TargetSimulationDiagnosis = { currentLevel: 5, hairHistory: "NATURAL", greyPercentage: 0, porosity: "UNKNOWN" };
function makeCase(): InferenceCase {
  return createInferenceCase({
    caseId: "CASE-001", referenceLookProfile: look, targetProfile: target,
    hairDiagnosis: [{ zoneId: "roots", currentLevel: 5, greyPercentage: 0, dyeHistory: "NATURAL", previousLightening: false, porosity: "UNKNOWN", damage: "HEALTHY", confidence: 0.8, unprovidedFields: [], evidence: [evidence] }],
    servicePlan: { serviceKind: "DYE", steps: [], reasons: [], blockers: [], requiredConsultation: false, evidence: [evidence] },
    formulaCandidates: [{ zoneId: "roots", components: [{ code: "7/43", role: "MAIN", ratio: 1, grams: null }], developerVol: null, developerGrams: null, policyRef: "internal", acceptanceReasons: [], lossReasons: [], evidence: [evidence] }],
    estimatedOutcome: estimated,
  });
}
describe("V0.4.6 inference evidence contracts", () => {
  it("accepts a neutral Reference Look and rejects identity or media fields", () => {
    expect(validateReferenceLookProfile(look).valid).toBe(true);
    expect(validateReferenceLookProfile({ ...look, sourceName: "identity" }).valid).toBe(false);
    expect(validateReferenceLookProfile({ ...look, sourceUrl: "https://invalid.example" }).valid).toBe(false);
    expect(validateReferenceLookProfile({ ...look, image: "media" }).valid).toBe(false);
  });
  it("rejects Estimated Outcome without assumptions, confidence, or evidence", () => {
    expect(validateEstimatedOutcome({ ...estimated, assumptions: [] }).valid).toBe(false);
    expect(validateEstimatedOutcome({ ...estimated, confidence: undefined }).valid).toBe(false);
    expect(validateEstimatedOutcome({ ...estimated, evidence: [] }).valid).toBe(false);
    expect(validateEstimatedOutcome({ ...estimated, deltaE: 1.2 }).valid).toBe(false);
  });
  it("locks InferenceCase execution closed and developer grams unconfirmed", () => {
    const safe = makeCase();
    expect(safe.approvedForFormulaExecution).toBe(false);
    expect(safe.developerGramsConfirmed).toBeNull();
    expect(validateInferenceCase(safe).valid).toBe(true);
    expect(validateInferenceCase({ ...safe, approvedForFormulaExecution: true }).valid).toBe(false);
    expect(validateInferenceCase({ ...safe, developerGramsConfirmed: 12 }).valid).toBe(false);
  });
  it("requires SALON_OUTCOME evidence and never auto-promotes policy", () => {
    const actual = { observed: { level: 7, reflect: "copper", temperature: "WARM", saturation: "MEDIUM" }, stylistRating: 4, observedDeviation: "slightly warmer", executedFormulaReference: "case-local-ref", evidence: [salonEvidence], calibrationPromotion: false };
    expect(validateActualOutcome(actual).valid).toBe(true);
    expect(validateActualOutcome({ ...actual, evidence: [evidence] }).valid).toBe(false);
    expect(validateActualOutcome({ ...actual, calibrationPromotion: true }).valid).toBe(false);
  });
  it("preserves the six V0.4.5 candidate scores exactly", () => {
    const result = simulateTargetCandidates(target, diagnosis);
    const scores = new Map(result.rankedCandidates.map((candidate) => [candidate.code, candidate.score]));
    expect(Object.fromEntries(["7/43", "8/34", "7/44", "6/41", "9/42", "6/4"].map((code) => [code, scores.get(code)]))).toEqual({ "7/43": 93, "8/34": 83, "7/44": 78, "6/41": 72, "9/42": 60, "6/4": 50 });
  });
  it("classifies copper as hypothesis, Balayage as educational-only, and disagreements explicitly", () => {
    expect(INFERENCE_EVIDENCE_REGISTRY.find((item) => item.id === "COPPER_7_43_6_38_0_0_EXAMPLE")).toMatchObject({ sourceKind: "EXPERT_HYPOTHESIS", status: "HYPOTHESIS" });
    expect(INFERENCE_EVIDENCE_REGISTRY.find((item) => item.id === "BALAYAGE_ROOT_MELT_TONER_10_VOL_TEACHING_EXAMPLE")).toMatchObject({ sourceKind: "EDUCATIONAL_EXAMPLE", status: "EDUCATIONAL_ONLY", executionDisposition: "BLOCKED_FOR_EXECUTION" });
    expect(INFERENCE_EVIDENCE_REGISTRY.find((item) => item.id === "AWR_018_AND_DARK_BASE_COOL_BLONDE_EXCEPTION")?.status).toBe("DISPUTED");
    expect(INFERENCE_EVIDENCE_REGISTRY.find((item) => item.id === "NATURAL_MINIMUM_SHARE_ENGINE_DIVERGENCE")?.status).toBe("DISPUTED");
    expect(INFERENCE_EVIDENCE_REGISTRY.find((item) => item.id === "V045_CANDIDATE_RANKING")?.status).toBe("PROVISIONAL");
  });
});
