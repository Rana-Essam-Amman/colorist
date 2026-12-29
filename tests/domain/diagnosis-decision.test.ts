import { describe, expect, it } from "vitest";
import type { ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis-types.js";
import { evaluateDiagnosisDecision, goldenRuleGate } from "../../src/domain/diagnosis/diagnosis-decision.js";

const completeDiagnosis = (): ClientDiagnosis => ({
  schemaVersion: 2,
  service: "fullColor",
  currentSwatchId: "elgon-5",
  targetSwatchId: "elgon-7.1",
  length: "medium",
  density: "medium",
  zones: {
    roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5", greyPercent: 20, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    midLengths: { naturalLevel: null, artificialLevel: 5, shadeCode: "5", greyPercent: 10, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    ends: { naturalLevel: null, artificialLevel: 6, shadeCode: "6", greyPercent: 0, porosity: "low", condition: "healthy", pigmentObservation: { dominantFamily: "yellow", intensity: "subtle" }, resistantOrCoarse: false }
  },
  chemicalHistory: { entries: [{ treatment: "permanentColor", occurredAt: "2026-06-01", details: "Previous color" }], completeness: "complete" },
  strandTest: "passed",
  allergyAlertTest: { status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04", testedProductRef: "product-ref", instructionSourceRef: "instruction-ref", instructionsFollowed: true },
  scalpAssessment: "normal",
  assessmentLighting: "standardized",
  notes: ""
});

const context = {
  asOfDate: "2026-06-10",
  evidenceStatus: "verified" as const
};

describe("unified diagnosis decision", () => {
  it("stops a service when the diagnosis assessment identifies a safety hold", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.scalpAssessment = "irritated";
    const result = evaluateDiagnosisDecision(diagnosis, context);
    expect(result.status).toBe("DO_NOT_PROCEED");
    expect(result.nextAction).toBe("stop_service");
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("requires more information when diagnosis fields are incomplete", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.zones.ends.greyPercent = null;
    const result = evaluateDiagnosisDecision(diagnosis, context);
    expect(result.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(result.nextAction).toBe("complete_diagnosis");
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("requires evidence resolution before professional review", () => {
    const result = evaluateDiagnosisDecision(completeDiagnosis(), {
      ...context,
      evidenceStatus: "not_resolved"
    });
    expect(result.status).toBe("MORE_INFORMATION_REQUIRED");
  });

  it.each(["manufacturer_confirmation_required", "conflict"] as const)(
    "requires manufacturer confirmation for evidence state %s",
    (evidenceStatus) => {
      const result = evaluateDiagnosisDecision(completeDiagnosis(), {
        ...context,
        evidenceStatus
      });
      expect(result.status).toBe("MANUFACTURER_CONFIRMATION_REQUIRED");
      expect(result.nextAction).toBe("obtain_manufacturer_confirmation");
      expect(result.chemicalExecutionAllowed).toBe(false);
    }
  );

  it("requires professional review even when diagnosis and evidence are complete", () => {
    const result = evaluateDiagnosisDecision(completeDiagnosis(), context);
    expect(result.status).toBe("PROFESSIONAL_REVIEW_REQUIRED");
    expect(result.nextAction).toBe("submit_for_professional_review");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects invalid assessment dates and future chemical-history entries", () => {
    const invalidAssessmentDate = evaluateDiagnosisDecision(completeDiagnosis(), {
      ...context,
      asOfDate: "2026-02-31"
    });
    expect(invalidAssessmentDate.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(invalidAssessmentDate.diagnosisAssessment.issues.some(
      (issue) => issue.code === "assessment_date_invalid"
    )).toBe(true);

    const diagnosis = completeDiagnosis();
    diagnosis.chemicalHistory.entries[0]!.occurredAt = "2026-06-11";
    const futureTreatment = evaluateDiagnosisDecision(diagnosis, context);
    expect(futureTreatment.diagnosisAssessment.issues.some(
      (issue) => issue.code === "chemical_history_date_in_future"
    )).toBe(true);

    const missingDateDiagnosis = completeDiagnosis();
    missingDateDiagnosis.chemicalHistory.entries[0]!.occurredAt = null;
    const missingDate = evaluateDiagnosisDecision(missingDateDiagnosis, context);
    expect(missingDate.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(missingDate.diagnosisAssessment.issues.some(
      (issue) => issue.code === "chemical_history_date_missing"
    )).toBe(true);
  });

  it("uses the supplied assessment date instead of the host clock", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.allergyAlertTest = {
      ...diagnosis.allergyAlertTest,
      performedAt: "2026-06-11",
      observationCompletedAt: "2026-06-12"
    };
    const result = evaluateDiagnosisDecision(diagnosis, context);
    expect(result.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(result.diagnosisAssessment.issues.some(
      (issue) => issue.code === "allergy_alert_test_evidence_missing"
    )).toBe(true);
  });
});

describe("golden rule decision gate", () => {
  const colorNeed = {
    requiredLift: 2,
    artificialColorMustBeLifted: false,
    correctorPercent: 4,
    strandTest: "notRequired" as const
  };
  const verifiedRule = {
    evidenceStatus: "verified" as const,
    maxLift: 2,
    canLiftArtificialColor: false,
    maxCorrectorPercent: 10,
    productRef: "fixture-product-ref",
    instructionRef: "fixture-instruction-ref"
  };

  it("allows the compatibility gate when color needs fit a verified product rule", () => {
    const result = goldenRuleGate(colorNeed, verifiedRule);
    expect(result.decision).toBe("PROCEED");
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("blocks lift beyond the verified product limit and provides an alternative", () => {
    const result = goldenRuleGate({ ...colorNeed, requiredLift: 4 }, verifiedRule);
    expect(result.decision).toBe("DO_NOT_PROCEED");
    expect(result.alternative).toContain("تفتيح منفصل");
  });

  it("matches the worked root-versus-artificial-lengths example", () => {
    const roots = goldenRuleGate({
      ...colorNeed,
      requiredLift: 2,
      artificialColorMustBeLifted: false
    }, verifiedRule);
    const lengths = goldenRuleGate({
      ...colorNeed,
      requiredLift: 2,
      artificialColorMustBeLifted: true
    }, verifiedRule);

    expect(roots.decision).toBe("PROCEED");
    expect(lengths.decision).toBe("DO_NOT_PROCEED");
    expect(lengths.alternative).toContain("سحب اللون");
  });

  it("blocks attempting to lift previously deposited artificial color", () => {
    const result = goldenRuleGate({ ...colorNeed, artificialColorMustBeLifted: true }, verifiedRule);
    expect(result.decision).toBe("DO_NOT_PROCEED");
    expect(result.reason).toContain("لون صناعي سابق");
  });

  it("blocks a corrector percentage above the product's verified limit", () => {
    const result = goldenRuleGate({ ...colorNeed, correctorPercent: 11 }, verifiedRule);
    expect(result.decision).toBe("DO_NOT_PROCEED");
  });

  it("requires a strand test when the plan marks it pending", () => {
    const result = goldenRuleGate({ ...colorNeed, strandTest: "pending" }, verifiedRule);
    expect(result.decision).toBe("STRAND_TEST_REQUIRED");
  });

  it("does not proceed on unresolved or conflicting product evidence", () => {
    expect(goldenRuleGate(colorNeed, { ...verifiedRule, evidenceStatus: "unresolved" }).decision)
      .toBe("MORE_DIAGNOSIS_REQUIRED");
    expect(goldenRuleGate(colorNeed, { ...verifiedRule, evidenceStatus: "conflict" }).decision)
      .toBe("DO_NOT_PROCEED");
  });

  it("routes a blocked gate through the existing diagnosis decision", () => {
    const result = evaluateDiagnosisDecision(completeDiagnosis(), {
      ...context,
      goldenRule: {
        colorNeed: { ...colorNeed, artificialColorMustBeLifted: true },
        elgonRule: verifiedRule
      }
    });
    expect(result.status).toBe("DO_NOT_PROCEED");
    expect(result.goldenRuleGate?.decision).toBe("DO_NOT_PROCEED");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("keeps a passing gate behind the existing professional review boundary", () => {
    const result = evaluateDiagnosisDecision(completeDiagnosis(), {
      ...context,
      goldenRule: { colorNeed, elgonRule: verifiedRule }
    });
    expect(result.status).toBe("PROFESSIONAL_REVIEW_REQUIRED");
    expect(result.goldenRuleGate?.decision).toBe("PROCEED");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });
});
