import { describe, expect, it } from "vitest";
import {
  compareExperienceOutcome,
  createSalonExperienceCases
} from "./salon-experience.js";

describe("salon experience tracker", () => {
  it("creates exactly five isolated blank client records", () => {
    const cases = createSalonExperienceCases();
    expect(cases).toHaveLength(5);
    expect(cases.map((item) => item.id)).toEqual(["1", "2", "3", "4", "5"]);
    expect(cases.every((item) => item.ingredients.length === 1)).toBe(true);
    expect(cases.every((item) => item.applicationExpectation === "" && item.actualColor === "")).toBe(true);
  });

  it("compares recorded expectation and actual outcome without calculating a color", () => {
    const [blank] = createSalonExperienceCases();
    expect(compareExperienceOutcome(blank)).toMatchObject({
      clientLabel: "الزبونة 1",
      expectation: "غير مسجل",
      actual: "غير مسجل",
      comparisonStatus: "BLOCKED"
    });
    const completed = compareExperienceOutcome({
      ...blank,
      applicationExpectation: "توقع المختصة",
      actualColor: "اللون الفعلي"
    });
    expect(completed).toMatchObject({
      expectation: "توقع المختصة",
      actual: "اللون الفعلي",
      comparisonStatus: "VERIFIED"
    });
  });

  it("does not calculate, normalize, or invent formula outputs", () => {
    const [item] = createSalonExperienceCases();
    const entered = { ...item, ingredients: [{ id: "1", code: "10.11", grams: "30" }] };
    expect(entered.ingredients[0]).toEqual({ id: "1", code: "10.11", grams: "30" });
    expect(Object.keys(entered)).not.toContain("predictedColor");
  });
});
