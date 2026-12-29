import { describe, expect, it } from "vitest";
import { solveDyeFormula, type DyeFormulaSolverInput } from "../../src/app/dye-formula-solver.js";
import type { DyeFormulaSolver } from "../../src/app/shadow-dye-lift-lowlight-service-decision.js";
import {
  deriveEmployeeMultiZoneInput,
  type EmployeeMultiZoneInput,
  type EmployeeMultiZoneResult,
} from "../../src/app/employee-input-multi-zone.js";

function zone(overrides: Partial<EmployeeMultiZoneInput> = {}): EmployeeMultiZoneInput {
  return {
    zoneId: "roots",
    serviceType: "DYE",
    serviceIntent: "DYE_LIFT_LOWLIGHT",
    hairHistory: "NATURAL",
    currentShadeCode: "5/3",
    targetLevel: "6.5",
    targetReflection: "/85",
    greyPercentage: 0,
    porosity: "NORMAL",
    weight: 30,
    ...overrides,
  };
}

function zoneAt(result: EmployeeMultiZoneResult, index: number) {
  const item = result.zones[index];
  if (!item) throw new Error(`Expected zone result at index ${index}.`);
  return item;
}

function inputAt(inputs: DyeFormulaSolverInput[], index: number) {
  const item = inputs[index];
  if (!item) throw new Error(`Expected solver input at index ${index}.`);
  return item;
}

function recordingSolver() {
  const inputs: DyeFormulaSolverInput[] = [];
  const solver: DyeFormulaSolver = (input) => {
    inputs.push(input);
    return solveDyeFormula(input);
  };
  return { inputs, solver };
}

describe("Employee independent multi-zone DYE routing", () => {
  it("routes natural roots once while previously coloured lighter lengths remain consultation-only", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "roots" }),
      zone({
        zoneId: "ends",
        hairHistory: "PREVIOUSLY_COLORED",
        currentShadeCode: "7/3",
        targetLevel: "8",
        targetReflection: "/3",
        weight: 45,
      }),
    ], solver);

    expect(result.zones.map((item) => [item.zoneId, item.status]))
      .toEqual([["roots", "solver_routed"], ["ends", "consultation_required"]]);
    expect(inputs).toHaveLength(1);
    expect(zoneAt(result, 0).components).not.toBeNull();
    expect(zoneAt(result, 1).components).toBeNull();
    expect(zoneAt(result, 1).developerVolume).toBeNull();
    expect(zoneAt(result, 1).developerGramsProvisional).toBeNull();
    expect(zoneAt(result, 1).timer).toBeNull();
    expect(zoneAt(result, 1).nextStep).toContain("استشيري");
    expect(result.totals.status).toBe("partial");
    expect(result.totals.dyeGrams).toBe(30);
    expect(result.totals.includedZoneIds).toEqual(["roots"]);
    expect(result.totals.excludedZoneIds).toEqual(["ends"]);
  });

  it("routes previously coloured mid-lengths when the target is equal or darker", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({
        zoneId: "mid-lengths",
        hairHistory: "PREVIOUSLY_COLORED",
        currentShadeCode: "7/3",
        targetLevel: "7",
        targetReflection: "/3",
        weight: 40,
      }),
    ], solver);

    expect(inputs).toHaveLength(1);
    expect(zoneAt(result, 0).status).toBe("assessment_required");
    expect(inputAt(inputs, 0).currentHairColor).toBe("7/3");
    expect(inputAt(inputs, 0).targetLevel).toBe(7);
  });

  it("returns assessment for an unknown history or absent target without calling the solver", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "face-frame", hairHistory: "", weight: null }),
      zone({ zoneId: "mid-lengths", targetLevel: null, targetReflection: null, weight: null }),
    ], solver);

    expect(result.zones.map((item) => item.status)).toEqual(["assessment_required", "assessment_required"]);
    expect(result.zones.every((item) => item.components === null && item.developerVolume === null && item.timer === null)).toBe(true);
    expect(inputs).toHaveLength(0);
  });

  it("assesses an unknown service intent only for its own zone", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "roots", serviceIntent: "UNRECOGNIZED_INTENT" }),
      zone({ zoneId: "ends" }),
    ], solver);

    expect(result.zones.map((item) => item.status)).toEqual(["assessment_required", "solver_routed"]);
    expect(inputs).toHaveLength(1);
    expect(zoneAt(result, 0).components).toBeNull();
    expect(zoneAt(result, 1).components).not.toBeNull();
  });

  it("blocks 8/85 as NOT IN CATALOG before previously-coloured lift consultation", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({
        zoneId: "ends",
        hairHistory: "PREVIOUSLY_COLORED",
        currentShadeCode: "7/3",
        targetLevel: "8",
        targetReflection: "/85",
      }),
    ], solver);

    expect(zoneAt(result, 0).employeeStatus).toBe("NOT IN CATALOG");
    expect(zoneAt(result, 0).status).toBe("blocked");
    expect(inputs).toHaveLength(0);
  });

  it("passes corrector and 0/0 choices together through one solver call for one zone", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({
        zoneId: "roots",
        unwantedReflection: "RED",
        correctorReinforcement: "STRONG",
        zeroZeroUse: "LIGHT_DILUTION",
      }),
    ], solver);

    expect(zoneAt(result, 0).status).toBe("assessment_required");
    expect(inputs).toHaveLength(1);
    expect(inputAt(inputs, 0).unwantedReflection).toBe("RED");
    expect(inputAt(inputs, 0).correctorReinforcement).toBe("STRONG");
    expect(inputAt(inputs, 0).zeroZeroUse).toBe("LIGHT_DILUTION");
  });

  it("keeps fractions for a routed zone without weight and marks totals partial beside a weighted zone", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "roots", weight: null }),
      zone({ zoneId: "ends", weight: 45 }),
    ], solver);

    expect(result.zones.map((item) => item.status)).toEqual(["solver_routed", "solver_routed"]);
    expect(inputs).toHaveLength(2);
    expect(zoneAt(result, 0).components).not.toBeNull();
    expect(zoneAt(result, 0).components?.every((part) => part.grams === null)).toBe(true);
    expect(zoneAt(result, 0).components?.every((part) =>
      part.fraction.numerator > 0 && part.fraction.denominator > 0 && part.explanation.trim().length > 0,
    )).toBe(true);
    expect(zoneAt(result, 0).developerGramsProvisional).toBeNull();
    expect(result.totals.status).toBe("partial");
    expect(result.totals.dyeGrams).toBe(45);
    expect(result.totals.includedZoneIds).toEqual(["ends"]);
    expect(result.totals.excludedZoneIds).toEqual(["roots"]);
  });

  it("keeps each zone diagnosis, target, and weight independent", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "roots", currentShadeCode: "5/3", targetLevel: "6.5", targetReflection: "/85", weight: 30 }),
      zone({ zoneId: "ends", currentShadeCode: "7/3", targetLevel: "6", targetReflection: "/3", weight: 45 }),
    ], solver);

    expect(inputs).toHaveLength(2);
    expect(inputs.map((input) => [input.currentHairColor, input.targetLevel, input.totalDyeGrams]))
      .toEqual([["5/3", 6.5, 30], ["7/3", 6, 45]]);
    expect(result.zones.map((item) => item.components?.reduce((sum, part) => sum + (part.grams ?? 0), 0)))
      .toEqual([30, 45]);
    expect(result.totals.status).toBe("complete");
    expect(result.totals.dyeGrams).toBe(75);
  });

  it("does not merge duplicate IDs, reports unknown IDs, omits absent zones, and preserves legal order", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "face-frame" }),
      zone({ zoneId: "roots" }),
      zone({ zoneId: "ends" }),
      zone({ zoneId: "roots", targetLevel: "6", targetReflection: "/3" }),
      zone({ zoneId: "side-panel" }),
    ], solver);

    expect(result.zones.map((item) => item.zoneId))
      .toEqual(["roots", "roots", "ends", "face-frame", "side-panel"]);
    expect(result.zones.filter((item) => item.zoneId === "roots").every((item) => item.status === "assessment_required")).toBe(true);
    expect(result.zones.find((item) => item.zoneId === "side-panel")?.status).toBe("assessment_required");
    expect(result.zones.some((item) => item.zoneId === "mid-lengths")).toBe(false);
    expect(inputs).toHaveLength(2);
  });

  it("keeps execution closed on every zone and the aggregate", () => {
    const result = deriveEmployeeMultiZoneInput([zone()]);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.formulaExecutionAllowed).toBe(false);
    expect(result.totals.approvedForFormulaExecution).toBe(false);
    expect(result.totals.developerGramsConfirmed).toBeNull();
    expect(result.zones.every((item) =>
      item.approvedForFormulaExecution === false && item.developerGramsConfirmed === null,
    )).toBe(true);
  });

  it("preserves the legacy Employee path when serviceIntent is absent", () => {
    const { inputs, solver } = recordingSolver();
    const legacyZone = zone({
      zoneId: "ends",
      hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "7/3",
      targetLevel: "8",
      targetReflection: "/3",
    });
    delete legacyZone.serviceIntent;
    const result = deriveEmployeeMultiZoneInput([legacyZone], solver);

    expect(zoneAt(result, 0).employeeStatus).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(zoneAt(result, 0).status).toBe("assessment_required");
    expect(inputs).toHaveLength(0);
  });

  it("routes all four zones independently in canonical order with one solver call per eligible zone", () => {
    const { inputs, solver } = recordingSolver();
    const result = deriveEmployeeMultiZoneInput([
      zone({ zoneId: "face-frame", hairHistory: "" }),
      zone({ zoneId: "ends", hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/3", targetLevel: "8", targetReflection: "/3" }),
      zone({ zoneId: "mid-lengths", hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/3", targetLevel: "7", targetReflection: "/3" }),
      zone({ zoneId: "roots" }),
    ], solver);

    expect(result.zones.map(({ zoneId, status }) => [zoneId, status])).toEqual([
      ["roots", "solver_routed"],
      ["mid-lengths", "assessment_required"],
      ["ends", "consultation_required"],
      ["face-frame", "assessment_required"],
    ]);
    expect(inputs).toHaveLength(2);
    expect(inputs.map(({ currentHairColor }) => currentHairColor)).toEqual(["5/3", "7/3"]);
    const ends = zoneAt(result, 2);
    const faceFrame = zoneAt(result, 3);
    expect(ends.components).toBeNull();
    expect(ends.developerVolume).toBeNull();
    expect(ends.timer).toBeNull();
    expect(faceFrame.components).toBeNull();
    expect(faceFrame.developerVolume).toBeNull();
    expect(faceFrame.timer).toBeNull();
  });

});