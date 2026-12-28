import { describe, expect, it } from "vitest";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { buildEmployeeDyeSolverInput, deriveEmployeeDyeAdapter } from "../../src/app/employee-dye-adapter.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import { deriveEmployeeInput, type EmployeeInputValues } from "../../src/app/employee-input-model.js";

const base: EmployeeInputValues = {
  serviceType: "DYE",
  hairHistory: "NATURAL",
  currentShadeCode: "5/3",
  targetLevel: "5",
  targetReflection: "NATURAL",
  greyPercentage: 0,
  porosity: "NORMAL",
  greyCoverageStrategy: "GREY_BLENDING",
};

describe("employee DYE solver adapter contract", () => {
  it("preserves the Base catalog-before-lightening result for 8/85 on previously colored hair", () => {
    const result = deriveEmployeeInput({
      ...base,
      hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "6/3",
      targetLevel: "8",
      targetReflection: "/85",
    }, 60);
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.explanation).toEqual([
      "كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: 8/85.",
    ]);
  });

  it("keeps null and undefined weights equivalent without hiding the formula or source fractions", () => {
    const absent = deriveEmployeeInput(base, null);
    const undefinedWeight = deriveEmployeeInput(base, undefined);
    const weighted = deriveEmployeeInput(base, 120);
    expect(absent.status).toBe("DIRECT_MATCH");
    expect(undefinedWeight).toEqual(absent);
    expect(absent.formula).not.toBeNull();
    expect(absent.formula?.every((part) => part.grams === null)).toBe(true);
    expect(absent.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })))
      .toEqual(weighted.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })));
    expect(absent.mixingRatio).toBeNull();
    expect(absent.oxidantGrams).toBeNull();
    expect(absent.explanation).toEqual(weighted.explanation);
  });

  it("keeps the employee 1:1 developer amount at 120 grams", () => {
    const result = deriveEmployeeInput(base, 120);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(120);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(120);
    expect(result.oxidantVolume).toBe(10);
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(15);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.trace?.chemicalRules).toContainEqual({ rule: "DEVELOPER_GRAMS_CONFIRMED", detail: "null" });
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "preserves the Base invalid-weight block for %s",
    (weight) => {
      const result = deriveEmployeeInput(base, weight);
      expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
      expect(result.formula).toBeNull();
      expect(result.explanation).toEqual([
        "أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط.",
      ]);
      expect(result.mixingRatio).toBeNull();
      expect(result.oxidantGrams).toBeNull();
      expect(result.approvedForFormulaExecution).toBe(false);
    },
  );

  it("preserves the detailed Employee status mapping for formula, assessment and catalog block", () => {
    const selected = deriveEmployeeInput(base, 60);
    const repigmentation = deriveEmployeeInput({
      ...base,
      hairHistory: "PREVIOUSLY_LIGHTENED",
      currentShadeCode: "9/3",
      targetLevel: "6.5",
      targetReflection: "/85",
    }, 60);
    const catalog = deriveEmployeeInput({
      ...base,
      hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "6/3",
      targetLevel: "8",
      targetReflection: "/85",
    }, 60);
    expect(selected.status).toBe("DIRECT_MATCH");
    expect(repigmentation.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(repigmentation.formula).toBeNull();
    expect(catalog.status).toBe("NOT IN CATALOG");
    expect(catalog.formula).toBeNull();
  });

  it("retains fractions and component explanations for grey, corrector and 0/0 outcomes", () => {
    const cases: Array<[string, EmployeeInputValues]> = [
      ["grey Natural", {
        ...base, currentShadeCode: "6", targetLevel: "6", greyPercentage: 55,
        greyCoverageStrategy: "FULL_COVERAGE",
      }],
      ["corrector", {
        ...base, currentShadeCode: "7/44", targetLevel: "7", targetReflection: "NATURAL",
        unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
      }],
      ["0/0", { ...base, zeroZeroUse: "LIGHT_DILUTION" }],
    ];
    for (const [label, values] of cases) {
      const result = deriveEmployeeInput(values, 60);
      expect(result.status, label).toBe("DIRECT_MATCH");
      expect(result.formula?.length, label).toBeGreaterThan(0);
      expect(result.formula?.every((part) =>
        Number.isInteger(part.fraction.numerator) &&
        Number.isInteger(part.fraction.denominator) &&
        part.fraction.denominator > 0 &&
        part.explanation.length > 0
      ), label).toBe(true);
      expect(result.formula?.reduce((sum, part) =>
        sum + part.fraction.numerator / part.fraction.denominator, 0
      ), label).toBeCloseTo(1, 8);
    }
  });

  it("does not default an unspecified serviceType to DYE", () => {
    const result = deriveEmployeeInput({ ...base, serviceType: undefined }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
    expect(result.trace?.chemicalRules).toContainEqual({
      rule: "SERVICE_TYPE_REQUIRED",
      detail: expect.any(String),
    });
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });

  it("preserves absent optional metadata and keeps execution closed", () => {
    const result = deriveEmployeeInput({ ...base }, 60);
    expect(result.stubbornGrey).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(result, "chemicalTrace")).toBe(false);
    expect(Array.isArray(result.trace?.chemicalRules)).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });
});


describe("Employee DYE lift lowlight service routing", () => {
  const routed = (overrides: Partial<EmployeeInputValues> = {}): EmployeeInputValues => ({
    ...base, serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5/3",
    targetLevel: "6", targetReflection: "NATURAL", greyPercentage: 0,
    porosity: "NORMAL", serviceIntent: "DYE_LIFT_LOWLIGHT", ...overrides,
  });


  it("keeps explicit null developer confirmation and closed execution across Employee result branches", () => {
    const results = [
      deriveEmployeeInput({ ...base }, 60),
      deriveEmployeeInput(routed(), 60),
      deriveEmployeeInput(routed({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "7" }), 60),
      deriveEmployeeInput(routed({ hairHistory: "" }), 60),
      deriveEmployeeInput(routed({ targetLevel: "", targetReflection: "" }), 60),
      deriveEmployeeInput(routed({ targetLevel: "11", targetReflection: "NATURAL" }), 60),
      deriveEmployeeInput(routed({ hairHistory: "UNRECOGNIZED" as EmployeeInputValues["hairHistory"] }), 60),
      deriveEmployeeInput({ ...routed(), serviceIntent: "UNKNOWN_INTENT" }, 60),
      deriveEmployeeInput(routed({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "8", targetReflection: "/85" }), 60),
      deriveEmployeeInput(routed({ targetReflection: "/1", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" }), 60),
      deriveEmployeeInput(routed({ targetReflection: "/55" }), null),
      deriveEmployeeInput(routed({ targetReflection: "/55" }), 0),
      deriveEmployeeInput({ ...routed(), colourRemovalAssessmentPending: true }, 60),
      deriveEmployeeInput(routed({ hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3", targetLevel: "6.5", targetReflection: "/85" }), 60),
      deriveEmployeeInput({ ...base, targetLevel: "12", targetReflection: "/17" }, 60),
      deriveEmployeeInput(routed({ hairCondition: "ELASTIC_OR_BREAKING" }), 60),
      deriveEmployeeInput({ ...base, serviceType: "TONER", hairHistory: "NATURAL", currentShadeCode: "7/3", targetLevel: "10", targetReflection: "10/18" }, 60),
    ];
    for (const result of results) {
      expect(Object.prototype.hasOwnProperty.call(result, "developerGramsConfirmed")).toBe(true);
      expect(result.developerGramsConfirmed).toBeNull();
      expect(result.approvedForFormulaExecution).toBe(false);
    }
  });

  it("keeps post-removal reassessment ahead of the lift lowlight solver", () => {
    let calls = 0;
    const result = deriveEmployeeInput({ ...routed(), colourRemovalAssessmentPending: true }, 60,
      (input) => { calls += 1; return solveDyeFormula(input); });
    expect(calls).toBe(0);
    expect(result.status).toBe("NEEDS_POST_REMOVAL_ASSESSMENT");
    expect(Object.prototype.hasOwnProperty.call(result, "developerGramsConfirmed")).toBe(true);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps the legacy Employee result unchanged when serviceIntent is absent or null", () => {
    let legacySolverCalls = 0;
    const legacySpy = (input: Parameters<typeof solveDyeFormula>[0]) => { legacySolverCalls += 1; return solveDyeFormula(input); };
    const absent = deriveEmployeeInput({ ...base }, 60, legacySpy);
    const explicitNull = deriveEmployeeInput({ ...base, serviceIntent: null }, 60, legacySpy);
    expect(legacySolverCalls).toBe(0);
    expect(explicitNull).toEqual(absent);
    expect(absent.status).toBe("DIRECT_MATCH");
    expect(absent.formula?.map((part) => [part.code, part.fraction, part.grams])).toEqual([
      ["5", { numerator: 1, denominator: 1 }, 60],
    ]);
    expect(absent.serviceDecisionStatus).toBeUndefined();
  });

  it("routes natural lighter DYE through the canonical solver exactly once", () => {
    const values = routed();
    const codes = modaStylingCatalog.entries.map((entry) => entry.code);
    const direct = solveDyeFormula(buildEmployeeDyeSolverInput(values, 60, codes));
    let calls = 0;
    const spy = (input: Parameters<typeof solveDyeFormula>[0]) => { calls += 1; return solveDyeFormula(input); };
    const employee = deriveEmployeeInput(values, 60, spy);
    expect(calls).toBe(1);
    expect(employee.serviceDecisionStatus).toBe("solver_routed");
    expect(employee.serviceDecisionReasonCodes).toEqual(direct.reasonCodes);
    expect(employee.formula?.map(({ code, fraction, explanation, grams }) => ({ code, fraction, explanation, grams })))
      .toEqual(direct.components.map(({ code, fraction, explanation, gramsProvisional }) => ({
        code, fraction, explanation, grams: gramsProvisional,
      })));
    expect(employee.oxidantVolume).toBe(direct.oxidantVolume);
    expect(employee.oxidantGrams).toBe(direct.oxidantGramsProvisional);
    expect(employee.processingTimeMin).toBe(direct.processingTimeMin);
    expect(employee.processingTimeMax).toBe(direct.processingTimeMax);
    expect(employee.processingCheckpointMinutes).toBe(direct.processingCheckpointMinutes);
    expect(employee.developerGramsConfirmed).toBeNull();
    expect(employee.approvedForFormulaExecution).toBe(false);
  });

  it("consults on previously-coloured lift without invoking the solver or exposing formula chemistry", () => {
    let calls = 0;
    const employee = deriveEmployeeInput(routed({
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "7",
    }), 60, (input) => { calls += 1; return solveDyeFormula(input); });
    expect(calls).toBe(0);
    expect(employee.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(employee.explanation.join(" ")).toContain("الصبغة لا");
    expect(employee.serviceDecisionStatus).toBe("consultation_required");
    expect(employee.serviceDecisionReasonCodes).toContain("DYE_CANNOT_LIFT_PREVIOUS_ARTIFICIAL_COLOR");
    expect(employee.serviceDecisionNextStep).toContain("تقييم مسار تفتيح");
    expect(employee.formula).toBeNull();
    expect([employee.oxidantVolume, employee.oxidantGrams, employee.processingTimeMin,
      employee.processingTimeMax, employee.processingCheckpointMinutes]).toEqual([null, null, null, null, null]);
    expect(employee.developerGramsConfirmed).toBeNull();
    expect(employee.approvedForFormulaExecution).toBe(false);
  });

  it("routes previously-coloured equal and darker targets to the solver", () => {
    for (const targetLevel of ["6", "5"]) {
      let calls = 0;
      const employee = deriveEmployeeInput(routed({
        hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel,
      }), 60, (input) => { calls += 1; return solveDyeFormula(input); });
      expect(calls).toBe(1);
      expect(employee.serviceDecisionStatus).not.toBe("consultation_required");
      expect(employee.serviceDecisionReasonCodes).not.toContain("DYE_CANNOT_LIFT_PREVIOUS_ARTIFICIAL_COLOR");
    }
  });

  it("requires assessment for absent history, absent target and invalid target without invoking solver", () => {
    const cases: EmployeeInputValues[] = [
      routed({ hairHistory: "" }),
      routed({ targetLevel: "", targetReflection: "" }),
      routed({ targetLevel: "11", targetReflection: "NATURAL" }),
    ];
    for (const values of cases) {
      let calls = 0;
      const employee = deriveEmployeeInput(values, 60, (input) => { calls += 1; return solveDyeFormula(input); });
      expect(calls).toBe(0);
      expect(employee.serviceDecisionStatus).toBe("assessment_required");
      expect(employee.formula).toBeNull();
      expect(employee.oxidantVolume).toBeNull();
      expect(employee.processingTimeMin).toBeNull();
      expect(employee.approvedForFormulaExecution).toBe(false);
    }
  });

  it("assesses an unrecognized hair history without invoking the solver", () => {
    let calls = 0;
    const employee = deriveEmployeeInput(routed({ hairHistory: "UNRECOGNIZED" as EmployeeInputValues["hairHistory"] }), 60,
      (input) => { calls += 1; return solveDyeFormula(input); });
    expect(calls).toBe(0);
    expect(employee.serviceDecisionStatus).toBe("assessment_required");
    expect(employee.serviceDecisionReasonCodes).toContain("HAIR_HISTORY_UNKNOWN");
    expect(employee.formula).toBeNull();
    expect(employee.approvedForFormulaExecution).toBe(false);
  });

  it("keeps 8/85 NOT IN CATALOG ahead of the previous-colour consultation", () => {
    let calls = 0;
    const employee = deriveEmployeeInput(routed({
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3",
      targetLevel: "8", targetReflection: "/85",
    }), 60, (input) => { calls += 1; return solveDyeFormula(input); });
    expect(calls).toBe(0);
    expect(employee.status).toBe("NOT IN CATALOG");
    expect(employee.serviceDecisionStatus).toBe("blocked");
    expect(employee.serviceDecisionReasonCodes).toContain("NOT_IN_CATALOG");
    expect(employee.explanation.join(" ")).toContain("كتالوج");
  });

  it("keeps Corrector plus 0/0 assessment owned by the solver", () => {
    let calls = 0;
    const employee = deriveEmployeeInput(routed({
      targetReflection: "/1", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION",
    }), 60, (input) => { calls += 1; return solveDyeFormula(input); });
    expect(calls).toBe(1);
    expect(employee.serviceDecisionStatus).toBe("assessment_required");
    expect(employee.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(employee.serviceDecisionReasonCodes).toContain("ZERO_ZERO_ASSESSMENT_REQUIRED");
    expect(employee.formula).toBeNull();
    expect(employee.processingTimeMin).toBeNull();
    expect(employee.processingTimeMax).toBeNull();
  });

  it("preserves fractions and explanations without weight and blocks an invalid weight", () => {
    let absentWeightCalls = 0;
    const withoutWeight = deriveEmployeeInput(routed({ targetReflection: "/55" }), null,
      (input) => { absentWeightCalls += 1; return solveDyeFormula(input); });
    expect(absentWeightCalls).toBe(1);
    expect(withoutWeight.formula).not.toBeNull();
    expect(withoutWeight.formula?.every((part) => part.grams === null)).toBe(true);
    expect(withoutWeight.formula?.every((part) => part.explanation.length > 0)).toBe(true);
    let invalidWeightCalls = 0;
    const invalidWeight = deriveEmployeeInput(routed({ targetReflection: "/55" }), 0,
      (input) => { invalidWeightCalls += 1; return solveDyeFormula(input); });
    expect(invalidWeightCalls).toBe(1);
    expect(invalidWeight.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(invalidWeight.serviceDecisionStatus).toBe("blocked");
    expect(invalidWeight.serviceDecisionReasonCodes).toContain("INVALID_DYE_GRAMS");
    expect(invalidWeight.formula).toBeNull();
  });

  it("assesses an explicit unknown service intent instead of falling back to legacy DYE", () => {
    let calls = 0;
    const employee = deriveEmployeeInput({ ...routed(), serviceIntent: "UNKNOWN_INTENT" }, 60,
      (input) => { calls += 1; return solveDyeFormula(input); });
    expect(calls).toBe(0);
    expect(employee.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(employee.serviceDecisionStatus).toBe("assessment_required");
    expect(employee.serviceDecisionReasonCodes).toContain("UNKNOWN_SERVICE_INTENT");
    expect(employee.formula).toBeNull();
    expect(employee.developerGramsConfirmed).toBeNull();
    expect(employee.approvedForFormulaExecution).toBe(false);
  });
});

describe("canonical employee DYE solver input builder", () => {
  const catalogCodes = modaStylingCatalog.entries
    .filter((entry) => entry.entryType === "shade")
    .map((entry) => entry.code);

  it("extracts the existing employee input mapping without changing defaults or conversions", () => {
    const values: EmployeeInputValues = {
      ...base,
      serviceType: "DYE",
      correctorReinforcement: "STRONG",
      zeroZeroUse: "LIGHT_DILUTION",
      unwantedReflection: "ORANGE",
      unwantedReflectionSeverity: "MEDIUM",
      stubbornGrey: true,
      hairCondition: "DRY_OR_SLIGHTLY_DAMAGED",
      colourRemovalAssessmentPending: false,
    };
    expect(buildEmployeeDyeSolverInput(values, 60, catalogCodes)).toEqual({
      serviceType: "DYE",
      hairHistory: "NATURAL",
      currentHairColor: "5/3",
      targetLevel: 5,
      targetReflection: "NATURAL",
      greyPercentage: 0,
      stubbornGrey: true,
      greyCoverageStrategy: "GREY_BLENDING",
      porosity: "NORMAL",
      hairCondition: "DRY_OR_SLIGHTLY_DAMAGED",
      correctorReinforcement: "STRONG",
      unwantedReflection: "ORANGE",
      unwantedReflectionSeverity: "MEDIUM",
      zeroZeroUse: "LIGHT_DILUTION",
      colourRemovalAssessmentPending: false,
      availableCatalogCodes: catalogCodes,
      totalDyeGrams: 60,
    });
  });

  it("preserves the existing no-weight rule that suppresses INTENSIFY selection", () => {
    const values: EmployeeInputValues = {
      ...base,
      targetLevel: "6",
      targetReflection: "/55",
      correctorReinforcement: "STRONG",
    };
    expect(buildEmployeeDyeSolverInput(values, undefined, catalogCodes).correctorReinforcement).toBe("NONE");
  });

  it.each(["LIGHT", "STRONG"] as const)("keeps direct INTENSIFY components identical for %s", (strength) => {
    const values: EmployeeInputValues = {
      ...base,
      targetLevel: "6",
      targetReflection: "/55",
      correctorReinforcement: strength,
    };
    const solverInput = buildEmployeeDyeSolverInput(values, 60, catalogCodes);
    const solver = solveDyeFormula(solverInput);
    const employee = deriveEmployeeDyeAdapter(values, 60, catalogCodes);
    expect(solver.status).toBe("selected");
    expect(employee.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })))
      .toEqual(solver.components.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })));
    expect(solver.components.some((part) => part.code === "RED")).toBe(true);
  });

  it("preserves component fractions and explanations without weight while leaving grams absent", () => {
    const values: EmployeeInputValues = {
      ...base,
      targetLevel: "6",
      targetReflection: "/55",
      correctorReinforcement: "STRONG",
    };
    const solverInput = buildEmployeeDyeSolverInput(values, undefined, catalogCodes);
    const solver = solveDyeFormula(solverInput);
    const employee = deriveEmployeeDyeAdapter(values, undefined, catalogCodes);
    expect(solver.status).toBe("selected");
    expect(solver.components.every((part) => part.gramsProvisional === null)).toBe(true);
    expect(employee.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })))
      .toEqual(solver.components.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })));
    expect(solver.components.some((part) => part.code === "RED")).toBe(false);
  });
});
