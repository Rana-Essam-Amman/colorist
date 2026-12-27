import { describe, expect, it } from "vitest";
import { deriveEmployeeInput, type EmployeeInputValues } from "../../src/app/employee-input-model.js";
import { buildEmployeeDyeSolverInput, deriveEmployeeDyeAdapter } from "../../src/app/employee-dye-adapter.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";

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
  it("builds the complete solver input through the one canonical builder used by the adapter", () => {
    const codes = modaStylingCatalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => entry.code);
    const values = { ...base, correctorReinforcement: undefined, unwantedReflection: undefined, unwantedReflectionSeverity: undefined, zeroZeroUse: undefined };
    const built = buildEmployeeDyeSolverInput(values, null, codes);
    expect(built).toEqual({
      serviceType: "DYE", hairHistory: "NATURAL", currentHairColor: "5/3", targetLevel: 5,
      targetReflection: "NATURAL", greyPercentage: 0, stubbornGrey: undefined,
      greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", hairCondition: undefined,
      correctorReinforcement: "NONE", unwantedReflection: undefined,
      unwantedReflectionSeverity: undefined, zeroZeroUse: "NONE",
      colourRemovalAssessmentPending: undefined, availableCatalogCodes: codes, totalDyeGrams: null,
    });
    const adapter = deriveEmployeeDyeAdapter(values, null, codes);
    expect(adapter).toEqual(deriveEmployeeInput(values, null));
    expect(solveDyeFormula(built).components.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })))
      .toEqual(adapter.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })));
  });

  it.each(["LIGHT", "STRONG"] as const)(
    "compares every INTENSIFY component fraction and explanation for %s with and without weight",
    (reinforcement) => {
      const codes = modaStylingCatalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => entry.code);
      const values = { ...base, correctorReinforcement: reinforcement };
      for (const weight of [60, undefined]) {
        const built = buildEmployeeDyeSolverInput(values, weight, codes);
        const solver = solveDyeFormula(built);
        const employee = deriveEmployeeDyeAdapter(values, weight, codes);
        expect(solver.status).toBe("selected");
        expect(solver.components.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })))
          .toEqual(employee.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })));
      }
    },
  );

});
