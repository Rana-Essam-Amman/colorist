import { describe, expect, it } from "vitest";
import { previewSafety } from "./safety.js";

const base = {
  hasHenna: true,
  hennaType: "NATURAL" as const,
  hennaLastAppliedAt: "2024-01-01",
  hennaApplications: 2,
  hasMetallicOrCheapBoxDye: false,
  fashionColor: null,
  wantsFashionColor: false,
  liftedLevel: null,
  underlyingIsOrange: false,
  tonerCompleted: false,
  hairCondition: "HEALTHY" as const,
  strandTest: "NOT_DONE" as const,
  serviceIncludesLightening: true
};

describe("henna, metallic dye and fashion safety adopted rules", () => {
  it("places natural henna with lightening on temporary hold and requires strand test", () => {
    const result = previewSafety(base);
    expect(result.status).toBe("HOLD_TEMPORARY");
    expect(result.stopReason).toBe("NATURAL_HENNA_LIGHTENING");
    expect(result.strandTestRequired).toBe(true);
    expect(result.mixtureAllowedInPreview).toBe(false);
    expect(result.redWarning).toContain("وقفي");
    expect(result.warnings.join(" ")).toContain("النتيجة غير مضمونة");
  });

  it("fully stops lightening after black henna", () => {
    const result = previewSafety({ ...base, hennaType: "BLACK" });
    expect(result.status).toBe("STOP");
    expect(result.stopReason).toBe("BLACK_HENNA");
    expect(result.mixtureAllowedInPreview).toBe(false);
  });

  it("holds metallic dye history until a strand test result is available", () => {
    const result = previewSafety({
      ...base, hasHenna: false, hennaType: "NONE", hasMetallicOrCheapBoxDye: true
    });
    expect(result.status).toBe("HOLD_TEMPORARY");
    expect(result.strandTestRequired).toBe(true);
    expect(result.mixtureAllowedInPreview).toBe(false);
  });

  it("allows fashion color at level 9 after toning, using Moda only", () => {
    const result = previewSafety({
      ...base, hasHenna: false, hennaType: "NONE", serviceIncludesLightening: false,
      wantsFashionColor: true, fashionColor: "PINK", liftedLevel: 9, tonerCompleted: true
    });
    expect(result.fashionStatus).toBe("TONER_REQUIRED");
    expect(result.fashionMethod).toBe("MODA_ONLY");
    expect(result.fashionStatus).toBe("READY_FOR_PROFESSIONAL_REVIEW");
    expect(result.mixtureAllowedInPreview).toBe(true);
    expect(result.fashionMaintenanceWarning).toContain("يبهت بسرعة");
  });

  it("blocks fashion color on orange even when the lift level is 9", () => {
    const result = previewSafety({
      ...base, hasHenna: false, hennaType: "NONE", serviceIncludesLightening: false,
      wantsFashionColor: true, fashionColor: "BLUE", liftedLevel: 9, underlyingIsOrange: true, tonerCompleted: true
    });
    expect(result.fashionStatus).toBe("BLOCKED_ORANGE");
    expect(result.mixtureAllowedInPreview).toBe(false);
  });
});
