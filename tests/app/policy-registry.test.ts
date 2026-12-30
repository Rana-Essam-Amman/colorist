import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { ClientDiagnosis, DiagnosisAssessment, ZoneDiagnosis } from "../../src/domain/diagnosis/client-diagnosis-types.js";
import {
  POLICY_REGISTRY,
  evaluateDiagnosisGates,
  validatePolicyRegistry,
  type Policy,
  type PolicyGateContext,
} from "../../src/app/policy-registry.js";

const zone = (greyPercent: number | null = 0): ZoneDiagnosis => ({
  naturalLevel: 5, artificialLevel: null, shadeCode: "5/0", greyPercent,
  greyCoverageBand: greyPercent !== null && greyPercent > 0 ? "0-40" : null,
  porosity: "medium", condition: "healthy", resistantOrCoarse: false,
});
const diagnosis = (greyPercent: number | null = 0): ClientDiagnosis => ({
  schemaVersion: 2, service: "fullColor", currentSwatchId: "current", targetSwatchId: "target",
  length: "medium", density: "medium",
  zones: { roots: zone(greyPercent), midLengths: zone(0), ends: zone(0) },
  chemicalHistory: { entries: [], completeness: "complete" }, strandTest: "passed",
  allergyAlertTest: { status: "noReaction", performedAt: "2026-01-01", observationCompletedAt: "2026-01-03",
    testedProductRef: "product-ref", instructionSourceRef: "manufacturer-instructions", instructionsFollowed: true },
  scalpAssessment: "normal", assessmentLighting: "standardized", notes: "",
});
const readyAssessment: DiagnosisAssessment = { status: "ready_for_professional_review", issues: [], formulaExecutionAllowed: false };
const getPolicy = (id: string): Policy => {
  const found = POLICY_REGISTRY.find((item) => item.id === id);
  if (!found) throw new Error(`Policy fixture not found: ${id}`);
  return found;
};
const validContext = (overrides: Partial<PolicyGateContext> = {}): PolicyGateContext => ({
  diagnosis: diagnosis(), diagnosisAssessment: readyAssessment, proposedService: "DYE",
  target: { confirmed: true, level: 7 }, stockConfirmation: "CONFIRMED_AVAILABLE",
  candidateShadeCodes: [], ...overrides,
});

describe("V0.6.2 policy registry", () => {
  it("has unique stable policy IDs and source references for every seed", () => {
    const ids = POLICY_REGISTRY.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(POLICY_REGISTRY).toHaveLength(10);
    expect(POLICY_REGISTRY.every((item) => item.sourceReferences.length > 0)).toBe(true);
    expect(validatePolicyRegistry(POLICY_REGISTRY).valid).toBe(true);
  });

  it("rejects a policy without an internal source", () => {
    const noSource: Policy = { ...getPolicy("EXECUTION-CLOSED-SHADOW-ONLY"), id: "NO-SOURCE", sourceReferences: [] };
    const result = validatePolicyRegistry([...POLICY_REGISTRY, noSource]);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("POLICY_SOURCE_REQUIRED:NO-SOURCE");
  });

  it("rejects malformed untrusted registry data with explicit runtime validation", () => {
    const result = validatePolicyRegistry([{ id: "MALFORMED", conflictsWith: null, supersedes: "not-an-array" }]);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("INVALID_POLICY_RECORD:0");
  });

  it("validates policy relation and replacement links and rejects unknown references", () => {
    const linked: Policy = { ...getPolicy("DIAGNOSIS-COMPLETE-BEFORE-SERVICE"), id: "LINK-CHECK", conflictsWith: [getPolicy("EXECUTION-CLOSED-SHADOW-ONLY").id], supersedes: [getPolicy("EXECUTION-CLOSED-SHADOW-ONLY").id] };
    expect(validatePolicyRegistry([...POLICY_REGISTRY, linked]).valid).toBe(true);
    const dangling: Policy = { ...linked, id: "DANGLING", conflictsWith: ["GHOST-POLICY"], supersedes: ["ALSO-GHOST"] };
    const result = validatePolicyRegistry([...POLICY_REGISTRY, dangling]);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("UNKNOWN_POLICY_RELATION:DANGLING:GHOST-POLICY");
    expect(result.errors).toContain("UNKNOWN_POLICY_RELATION:DANGLING:ALSO-GHOST");
  });

  it("does not mutate the registry or caller inputs", () => {
    const input = validContext({ candidateShadeCodes: ["7/2", "ANTI-RED"] });
    const inputBefore = JSON.stringify(input);
    const registryBefore = JSON.stringify(POLICY_REGISTRY);
    evaluateDiagnosisGates(input);
    expect(JSON.stringify(input)).toBe(inputBefore);
    expect(JSON.stringify(POLICY_REGISTRY)).toBe(registryBefore);
    expect(Object.isFrozen(POLICY_REGISTRY)).toBe(true);
    expect(Object.isFrozen(POLICY_REGISTRY[0]?.sourceReferences)).toBe(true);
  });

  it("requires input when diagnosis and its existing assessment are incomplete", () => {
    const result = evaluateDiagnosisGates({ proposedService: "DYE" });
    expect(result.shadow.findings.some((item) => item.reasonCode === "DIAGNOSIS_INCOMPLETE")).toBe(true);
    const incomplete: DiagnosisAssessment = { status: "needs_input", issues: [
      { code: "scalp_assessment_required", field: "zones.roots", severity: "blocking", message: "required" },
    ], formulaExecutionAllowed: false };
    const withIssue = evaluateDiagnosisGates(validContext({ diagnosisAssessment: incomplete }));
    expect(withIssue.shadow.findings.find((item) => item.reasonCode === "DIAGNOSIS_INCOMPLETE")?.missingInputs).toContain("zones.roots");
  });

  it("requires an explicit grey strategy for a grey-positive zone", () => {
    const result = evaluateDiagnosisGates(validContext({ diagnosis: diagnosis(60) }));
    const finding = result.shadow.findings.find((item) => item.policyId === "GREY-STRATEGY-EXPLICIT");
    expect(finding?.outcome).toBe("REQUIRE_INPUT");
    expect(finding?.missingInputs).toContain("zones.roots.greyCoverageStrategy");
  });

  it("warns on disputed axis 2 without blocking Shadow analysis", () => {
    const result = evaluateDiagnosisGates(validContext({ candidateShadeCodes: ["7/2"] }));
    expect(result.shadow.findings.some((item) => item.reasonCode === "SHADE_AXIS_2_DISPUTED")).toBe(true);
    expect(result.shadow.status).not.toBe("BLOCKED");
  });

  it("handles all eight special codes as special rather than ordinary shades", () => {
    const codes = ["901", "977", "0/0", "BLUE", "ANTI-RED", "ORANGE", "RED", "VIOLET"];
    const result = evaluateDiagnosisGates(validContext({ candidateShadeCodes: codes }));
    const finding = result.shadow.findings.find((item) => item.policyId === "SPECIAL-CODES-NOT-ORDINARY-SHADES");
    expect(finding?.outcome).toBe("REQUIRE_CONFIRMATION");
    expect(finding?.missingInputs).toEqual([...codes].sort());
  });

  it("does not convert ANTI-RED into GREEN", () => {
    const result = evaluateDiagnosisGates(validContext({ candidateShadeCodes: ["ANTI-RED"] }));
    expect(result.shadow.findings.some((item) => item.reasonCode === "ANTI_RED_IDENTITY_NOT_GREEN_ALIAS")).toBe(true);
    expect(result.shadow.findings.some((item) => item.missingInputs.includes("GREEN"))).toBe(false);
  });

  it("requires stock confirmation when salon inventory status is unknown", () => {
    const result = evaluateDiagnosisGates(validContext({ stockConfirmation: "UNKNOWN" }));
    expect(result.shadow.findings.some((item) => item.reasonCode === "STOCK_CONFIRMATION_REQUIRED")).toBe(true);
  });

  it("places a safety blocker before warnings and blocks Shadow", () => {
    const result = evaluateDiagnosisGates(validContext({
      candidateShadeCodes: ["7/2"],
      safetyBlockers: [{ id: "scalp-hold", reasonCode: "SCALP_IRRITATION", severity: "BLOCKER" }],
    }));
    expect(result.shadow.status).toBe("BLOCKED");
    expect(result.shadow.findings[0]?.policyId).toBe("SAFETY-BLOCKER-PRECEDENCE");
    expect(result.shadow.findings[0]?.outcome).toBe("BLOCK_SHADOW");
  });

  it("is deterministic regardless of candidate and blocker input order", () => {
    const first = evaluateDiagnosisGates(validContext({
      candidateShadeCodes: ["VIOLET", "7/2", "ANTI-RED"],
      safetyBlockers: [
        { id: "b", reasonCode: "B_REASON", severity: "BLOCKER" },
        { id: "a", reasonCode: "A_REASON", severity: "BLOCKER" },
      ],
    }));
    const second = evaluateDiagnosisGates(validContext({
      candidateShadeCodes: ["ANTI-RED", "7/2", "VIOLET"],
      safetyBlockers: [
        { id: "a", reasonCode: "A_REASON", severity: "BLOCKER" },
        { id: "b", reasonCode: "B_REASON", severity: "BLOCKER" },
      ],
    }));
    expect(first).toEqual(second);
  });

  it("keeps a diagnosis hard safety hold blocking even when diagnosis data is absent", () => {
    const hold: DiagnosisAssessment = { status: "hold_for_professional_assessment", issues: [
      { code: "scalp_condition_hold", field: "scalpAssessment", severity: "blocking", message: "hold" },
    ], formulaExecutionAllowed: false };
    const result = evaluateDiagnosisGates({ diagnosisAssessment: hold });
    expect(result.shadow.status).toBe("BLOCKED");
    expect(result.shadow.findings.some((item) => item.reasonCode === "DIAGNOSIS_HARD_SAFETY_HOLD")).toBe(true);
    expect(result.shadow.findings.some((item) => item.reasonCode === "DIAGNOSIS_INCOMPLETE")).toBe(true);
  });

  it("requires explicit confirmation of a numeric target before a proposed service", () => {
    const result = evaluateDiagnosisGates(validContext({ target: { confirmed: false, level: null } }));
    expect(result.shadow.findings.some((item) => item.reasonCode === "NUMERIC_TARGET_CONFIRMATION_REQUIRED")).toBe(true);
  });

  it("keeps execution blocked with literal false/null outputs for every context", () => {
    const result = evaluateDiagnosisGates(validContext());
    expect(result.execution).toEqual({
      status: "BLOCKED", approvedForFormulaExecution: false, developerGramsConfirmed: null,
    });
  });

  it("keeps policy source and documentation free of Unicode escapes", () => {
    const policySource = readFileSync(new URL("../../src/app/policy-registry.ts", import.meta.url), "utf8");
    const policyDocs = readFileSync(new URL("../../docs/policy-registry-v062.md", import.meta.url), "utf8");
    expect(policySource).not.toMatch(/\\u[0-9a-fA-F]{4}/);
    expect(policyDocs).not.toMatch(/\\u[0-9a-fA-F]{4}/);
    expect(policySource).toContain("conflictsWith");
    expect(policySource).toContain("missingInputs");
    expect(policySource).toContain("ADOPTED_WORKING_RULES.md");
  });
});
