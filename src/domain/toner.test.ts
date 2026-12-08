import { describe, expect, it } from "vitest";
import { previewToner } from "./toner.js";

describe("toner and rinse adopted working-rule preview", () => {
  it("applies the salon-standard 30g bowl and 10–20 minute rinse window while keeping shade mapping gated", () => {
    const result = previewToner({
      liftedLevel: 8, underlyingYellow: "LIGHT_YELLOW", target: "GREY", porosity: "OTHER"
    });
    expect(result.status).toBe("DRAFT_ADOPTED_WORKING_RULE");
    expect(result.directToningAllowed).toBe(true);
    expect(result.modaShade).toBe("UNKNOWN_PENDING_ELGON_MAPPING");
    expect(result.modaGrams).toBe(30);
    expect(result.oxidantGrams).toBe(30);
    expect(result.ratio).toBe("1:1");
    expect(result.oxidantVol).toBe(10);
    expect(result.processingTimeMinutes).toEqual([10, 20]);
    expect(result.checkEveryMinutes).toBe(5);
    expect(result.stopWhenTargetReached).toBe(true);
    expect(result.oxidantMaximumVol).toBe(10);
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("blocks direct grey toner on yellow-orange and requires background cleanup first", () => {
    const result = previewToner({
      liftedLevel: 7, underlyingYellow: "YELLOW_ORANGE", target: "BEIGE", porosity: "OTHER"
    });
    // The beige route remains available; the explicit safety block is only orange-yellow to grey.
    expect(result.directToningAllowed).toBe(true);
    const grey = previewToner({
      liftedLevel: 7, underlyingYellow: "YELLOW_ORANGE", target: "GREY", porosity: "OTHER"
    });
    expect(grey.status).toBe("BLOCKED");
    expect(grey.directToningAllowed).toBe(false);
    expect(grey.warnings.join(" ")).toContain("ممنوع الرينساج الرمادي مباشرة");
  });

  it("applies the salon-standard timing range while retaining the official Elgon shade-map gate", () => {
    const result = previewToner({
      liftedLevel: 10, underlyingYellow: "PALE_YELLOW", target: "PLATINUM", porosity: "OTHER"
    });
    expect(result.status).toBe("DRAFT_ADOPTED_WORKING_RULE");
    expect(result.modaShade).toBe("UNKNOWN_PENDING_ELGON_MAPPING");
    expect(result.processingTimeMinutes).toEqual([10, 20]);
    expect(result.checkEveryMinutes).toBe(5);
    expect(result.fillerDecision).toBe("UNKNOWN_PENDING_ELGON_PROTOCOL");
    expect(result.secondLighteningSession).toBe("UNKNOWN_PENDING_LIFTING_ASSESSMENT");
  });

  it("shortens high-porosity toner checks to every three minutes and never raises oxidant above 10 Vol", () => {
    const result = previewToner({
      liftedLevel: 9, underlyingYellow: "LIGHT_YELLOW", target: "BEIGE", porosity: "HIGH", hairLength: "long", hairDensity: "dense"
    });
    expect(result.checkEveryMinutes).toBe(3);
    expect(result.modaGrams).toBe(60);
    expect(result.oxidantGrams).toBe(60);
    expect(result.processingTimeMinutes).toEqual([10, 20]);
    expect(result.oxidantMaximumVol).toBe(10);
    expect(result.prohibitedOxidantVolumes).toEqual([20, 30, 40]);
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });
});
