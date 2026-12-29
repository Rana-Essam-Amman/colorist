import { describe, expect, it } from "vitest";
import { assessZoneColorTheory, COMPLEMENTARY_FAMILY, type ZoneColorAssessment } from "../../src/domain/color-theory/color-theory.js";

const base = (): ZoneColorAssessment => ({
  zone: "ends",
  naturalDepth: 7,
  artificialDepth: 5,
  targetDepth: 8,
  existingArtificialColor: true,
  pigmentObservation: { dominantFamily: "orange", intensity: "moderate" },
  porosity: "high",
  condition: "porous"
});

describe("color theory assessment", () => {
  it("uses the six-family complementary reference wheel", () => {
    expect(COMPLEMENTARY_FAMILY).toEqual({
      red: "green", orange: "blue", yellow: "violet",
      green: "red", blue: "orange", violet: "yellow"
    });
  });

  it("identifies the complement as educational reference only", () => {
    const result = assessZoneColorTheory(base());
    expect(result.findings).toContainEqual(expect.objectContaining({
      code: "complementary_family_reference",
      complementaryFamily: "blue"
    }));
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("blocks an assumed lift through existing artificial pigment", () => {
    const zone = base();
    zone.targetDepth = 7;
    const result = assessZoneColorTheory(zone);
    expect(result.findings.some((finding) => finding.code === "target_lighter_than_artificial_color" && finding.severity === "blocking")).toBe(true);
  });

  it("blocks unclear pigment, porosity and unsafe condition assumptions", () => {
    const zone = base();
    zone.pigmentObservation = { dominantFamily: "unclear", intensity: "unclear" };
    zone.porosity = "unknown";
    zone.condition = "damaged";
    const result = assessZoneColorTheory(zone);
    expect(result.findings.map((finding) => finding.code)).toEqual(expect.arrayContaining([
      "pigment_unclear", "porosity_unknown", "condition_not_safe_to_assume"
    ]));
  });

  it("does not equate equal depth with equal color result", () => {
    const zone = base();
    zone.naturalDepth = 6;
    zone.targetDepth = 6;
    const result = assessZoneColorTheory(zone);
    expect(result.findings.some((finding) => finding.code === "same_depth_not_same_result")).toBe(true);
  });

  it("requires depth inputs", () => {
    const zone = base();
    zone.naturalDepth = null;
    const result = assessZoneColorTheory(zone);
    expect(result.findings.some((finding) => finding.code === "missing_depth" && finding.severity === "blocking")).toBe(true);
  });
});
