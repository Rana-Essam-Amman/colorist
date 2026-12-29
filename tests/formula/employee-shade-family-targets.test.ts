import { describe, expect, it } from "vitest";
import {
  employeeConsultationTargetAlternatives,
  employeeShadeFamilyOptions,
  employeeTargetCatalogStatus,
} from "../../src/app/employee-input-catalog.js";

describe("Employee shade-family target mapping", () => {
  it("maps displayed families to explicit reflection codes from the catalog", () => {
    expect(employeeShadeFamilyOptions.find((option) => option.value === "/85")?.label).toContain("85");
    expect(employeeShadeFamilyOptions.find((option) => option.value === "/1")?.label).toContain("1");
    expect(employeeShadeFamilyOptions.some((option) => option.value === "/999")).toBe(false);
  });

  it("distinguishes an exact catalog shade from a fractional target composed from catalog shades", () => {
    expect(employeeTargetCatalogStatus("6", "/3")).toEqual({ status: "catalog_match", codes: ["6/3"] });
    expect(employeeTargetCatalogStatus("6.5", "/3")).toEqual({ status: "derived_from_catalog", codes: ["6/3", "7/3"] });
    expect(employeeTargetCatalogStatus("8", "/85")).toEqual({ status: "not_in_catalog", codes: ["8/85"] });
  });

  it("offers only same-reflection equal and one-level-darker consultation targets", () => {
    expect(employeeConsultationTargetAlternatives("7/3", "/3")).toEqual([
      { targetLevel: "7", label: "هدف مساوٍ للمستوى الحالي", code: "7/3" },
      { targetLevel: "6", label: "هدف أغمق بدرجة", code: "6/3" },
    ]);
  });

  it("does not invent alternatives when the current level is unresolved", () => {
    expect(employeeConsultationTargetAlternatives("unlisted", "/3")).toEqual([]);
  });
});
