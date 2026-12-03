import { describe, expect, it } from "vitest";
import { evaluateTechniqueSafety, validateTechniqueTargetShadeCodes } from "./technique-safety-guards";

describe("general educational technique safety rules", () => {
  it("blocks silver, pearl, or lilac finishing on yellow level 8+ until Base Builder is recorded", () => {
    const blocked = evaluateTechniqueSafety({
      currentHairLevel: 8, currentHairHue: "YELLOW", targetFinish: "SILVER",
      baseBuilderCompleted: false,
    }, "7");
    expect(blocked.decisions[0]).toMatchObject({ rule: "AWR-140", status: "BLOCKED" });
    const completed = evaluateTechniqueSafety({
      currentHairLevel: 9, currentHairHue: "YELLOW", targetFinish: "LILAC",
      baseBuilderCompleted: true,
    }, "7");
    expect(completed.decisions[0]?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(evaluateTechniqueSafety({ currentHairLevel: 7, currentHairHue: "YELLOW", targetFinish: "PEARL" }, "7")
      .decisions[0]?.status).toBe("NOT_APPLICABLE");
  });

  it("limits the dark corrector to one finger joint and uses only AWR-023 hue cancellation", () => {
    const accepted = evaluateTechniqueSafety({
      unwantedHue: "RED", selectedCorrectorHue: "GREEN", darkCorrectorAmount: "FINGER_JOINT_OR_LESS",
    }, "7");
    expect(accepted.decisions[1]?.status).toBe("ALLOWED_SCREEN_ONLY");
    const wrong = evaluateTechniqueSafety({
      unwantedHue: "ORANGE", selectedCorrectorHue: "GREEN", darkCorrectorAmount: "FINGER_JOINT_OR_LESS",
    }, "7");
    expect(wrong.decisions[1]).toMatchObject({ status: "REJECTED", suggestedCorrectorHue: "BLUE" });
    const excess = evaluateTechniqueSafety({
      unwantedHue: "RED", selectedCorrectorHue: "GREEN", darkCorrectorAmount: "ABOVE_FINGER_JOINT",
    }, "7");
    expect(excess.decisions[1]?.status).toBe("REJECTED");
    const excessWithoutHue = evaluateTechniqueSafety({
      unwantedHue: "ORANGE", darkCorrectorAmount: "ABOVE_FINGER_JOINT",
    }, "7");
    expect(excessWithoutHue.decisions[1]).toMatchObject({ status: "REJECTED", suggestedCorrectorHue: "BLUE" });
    const missingAmount = evaluateTechniqueSafety({ unwantedHue: "RED", selectedCorrectorHue: "GREEN" }, "7");
    expect(missingAmount.decisions[1]).toMatchObject({ status: "BLOCKED_UNKNOWN", suggestedCorrectorHue: "GREEN" });
  });

  it("uses the Elgon numeric current code and records Base Builder without widening AWR-140", () => {
    const result = evaluateTechniqueSafety({
      currentHairCode: "5.0",
      currentHairCondition: "NORMAL",
      moisture: "NORMAL",
      targetShadeCodes: ["8.3"],
      targetMode: "SINGLE",
      baseBuilderCompleted: true,
    }, "8");
    expect(result.decisions[0]).toMatchObject({ rule: "AWR-140", status: "NOT_APPLICABLE" });
    expect(result.decisions[0]?.detail).toContain("5.0");
    expect(result.decisions[0]?.detail).toContain("Base Builder مكتمل كمعلومة فقط");
    expect(result.targetShadeValidation).toEqual([{ code: "8.3", status: "VERIFIED" }]);
    expect(evaluateTechniqueSafety({ currentHairCode: "2.0", baseBuilderCompleted: true }, "8")
      .decisions[0]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("validates every Elgon Moda&Styling target component independently", () => {
    expect(validateTechniqueTargetShadeCodes(["8.3"])).toEqual([
      { code: "8.3", status: "VERIFIED" },
    ]);
    expect(validateTechniqueTargetShadeCodes(["9.1", "8.3"], "MIXING")).toEqual([
      { code: "9.1", status: "VERIFIED" },
      { code: "8.3", status: "VERIFIED" },
    ]);
    expect(validateTechniqueTargetShadeCodes(["9.1", "9.21"], "MIXING")).toEqual([
      { code: "9.1", status: "VERIFIED" },
      { code: "9.21", status: "UNKNOWN" },
    ]);
  });

  it("accepts 3g for numeric reflection .3 through AWR-023 and rejects 5g above the 4g ceiling", () => {
    const accepted = evaluateTechniqueSafety({
      unwantedReflectionCode: ".3",
      selectedCorrectorHue: "VIOLET",
      correctorAmountGrams: 3,
    }, "8");
    expect(accepted.decisions[1]).toMatchObject({ rule: "AWR-141", status: "ALLOWED_SCREEN_ONLY" });
    expect(accepted.decisions[1]?.detail).toContain("3غ");
    expect(accepted.decisions[1]?.detail).toContain("4غ");

    const boundary = evaluateTechniqueSafety({
      unwantedReflectionCode: ".3",
      selectedCorrectorHue: "VIOLET",
      correctorAmountGrams: 4,
    }, "8");
    expect(boundary.decisions[1]?.status).toBe("ALLOWED_SCREEN_ONLY");

    const rejected = evaluateTechniqueSafety({
      unwantedReflectionCode: ".3",
      selectedCorrectorHue: "VIOLET",
      correctorAmountGrams: 5,
    }, "8");
    expect(rejected.decisions[1]).toMatchObject({
      rule: "AWR-141", status: "REJECTED", suggestedCorrectorHue: "VIOLET",
    });
    expect(rejected.decisions[1]?.detail).toContain("5غ");
  });

  it("retains the complete four-rule screen for the supplied case without authorizing execution", () => {
    const result = evaluateTechniqueSafety({
      currentHairCode: "5.0",
      currentHairCondition: "NORMAL",
      moisture: "NORMAL",
      targetShadeCodes: ["9.1", "8.3"],
      targetMode: "MIXING",
      baseBuilderCompleted: true,
      unwantedReflectionCode: ".3",
      selectedCorrectorHue: "VIOLET",
      correctorAmountGrams: 3,
      rinseHairState: "WET",
      rinseOxidantPercent: 2,
      rinseDurationMinutes: 15,
    }, "9");
    expect(result.targetShadeValidation).toEqual([
      { code: "9.1", status: "VERIFIED" },
      { code: "8.3", status: "VERIFIED" },
    ]);
    expect(result.decisions.map(({ rule, status }) => ({ rule, status }))).toEqual([
      { rule: "AWR-140", status: "NOT_APPLICABLE" },
      { rule: "AWR-141", status: "ALLOWED_SCREEN_ONLY" },
      { rule: "AWR-142", status: "BLOCKED" },
      { rule: "AWR-143", status: "ALLOWED_SCREEN_ONLY" },
    ]);
    expect(result.trace.map(({ rule }) => rule)).toEqual(["AWR-140", "AWR-141", "AWR-142", "AWR-143"]);
    expect(result.executionAuthorized).toBe(false);
  });

  it("routes documented numeric red and copper reflections through AWR-023", () => {
    const copper = evaluateTechniqueSafety({
      unwantedReflectionCode: ".4",
      selectedCorrectorHue: "BLUE",
      correctorAmountGrams: 3,
    }, "8");
    expect(copper.decisions[1]?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(copper.decisions[1]?.detail).toContain("3غ");
  });

  it("fails closed for numeric reflections without a documented AWR-023 bridge", () => {
    const result = evaluateTechniqueSafety({
      unwantedReflectionCode: ".7",
      selectedCorrectorHue: "VIOLET",
      correctorAmountGrams: 3,
    }, "8");
    expect(result.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("requires a separate lift stage followed by toner for target levels 9–10", () => {
    const valid = evaluateTechniqueSafety({ liftAndToneOrder: ["LIFT", "TONER"] }, "9");
    expect(valid.decisions[2]?.status).toBe("ALLOWED_SCREEN_ONLY");
    const wrongOrder = evaluateTechniqueSafety({ liftAndToneOrder: ["TONER", "LIFT"] }, "10");
    expect(wrongOrder.decisions[2]?.status).toBe("BLOCKED");
    const missing = evaluateTechniqueSafety({}, "9");
    expect(missing.decisions[2]?.status).toBe("BLOCKED");
    expect(evaluateTechniqueSafety({}, "8").decisions[2]?.status).toBe("NOT_APPLICABLE");
    expect(evaluateTechniqueSafety({}, "9invalid").decisions[2]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("warns for dry hair or a rinse longer than 20 minutes and validates the stated range", () => {
    const valid = evaluateTechniqueSafety({
      rinseHairState: "WET", rinseOxidantPercent: 2, rinseDurationMinutes: 15,
    }, "7");
    expect(valid.decisions[3]?.status).toBe("ALLOWED_SCREEN_ONLY");
    const dry = evaluateTechniqueSafety({
      rinseHairState: "DRY", rinseOxidantPercent: 2, rinseDurationMinutes: 15,
    }, "7");
    expect(dry.decisions[3]?.status).toBe("WARNING");
    const dryWithMissingRinseData = evaluateTechniqueSafety({ rinseHairState: "DRY" }, "7");
    expect(dryWithMissingRinseData.decisions[3]?.status).toBe("WARNING");
    const long = evaluateTechniqueSafety({
      rinseHairState: "WET", rinseOxidantPercent: 3, rinseDurationMinutes: 21,
    }, "7");
    expect(long.decisions[3]?.status).toBe("WARNING");
    const unsupported = evaluateTechniqueSafety({
      rinseHairState: "WET", rinseOxidantPercent: 4, rinseDurationMinutes: 15,
    }, "7");
    expect(unsupported.decisions[3]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("emits four ordered, non-executable AWR trace decisions", () => {
    const result = evaluateTechniqueSafety({}, "9");
    expect(result.trace.map(({ rule }) => rule)).toEqual(["AWR-140", "AWR-141", "AWR-142", "AWR-143"]);
    expect(result.trace.every((step) => Object.keys(step).sort().join(",") === "detail,rule")).toBe(true);
    expect(result.executionAuthorized).toBe(false);
  });
});
