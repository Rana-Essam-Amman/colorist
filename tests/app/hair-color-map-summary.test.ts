import { describe, expect, it } from "vitest";
import { createEmptyDiagnosis } from "../../src/app/ConsultationFields.js";
import { getHairColorMapSummary } from "../../src/app/hair-color-map-summary.js";

describe("hair color map summary", () => {
  it("does not guess a color count when no zones have been assessed", () => {
    expect(getHairColorMapSummary(createEmptyDiagnosis().zones)).toEqual({
      distinctColors: null,
      assessedZones: 0
    });
  });

  it("counts matching shades as one color across different zones", () => {
    const zones = createEmptyDiagnosis().zones;
    zones.roots.shadeCode = "5/0";
    zones.midLengths.shadeCode = " 5/0 ";
    zones.ends.shadeCode = "5/0";
    expect(getHairColorMapSummary(zones)).toEqual({ distinctColors: 1, assessedZones: 3 });
  });

  it("counts different observed zone colors independently", () => {
    const zones = createEmptyDiagnosis().zones;
    zones.roots.shadeCode = "5/0";
    zones.midLengths.artificialLevel = 6;
    zones.ends.naturalLevel = 7;
    expect(getHairColorMapSummary(zones)).toEqual({ distinctColors: 3, assessedZones: 3 });
  });

  it("does not count missing zones as a separate color", () => {
    const zones = createEmptyDiagnosis().zones;
    zones.roots.artificialLevel = 5;
    zones.midLengths.artificialLevel = 5;
    expect(getHairColorMapSummary(zones)).toEqual({ distinctColors: 1, assessedZones: 2 });
  });
});
