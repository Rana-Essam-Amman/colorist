import { describe, expect, it } from "vitest";
import {
  evaluateSafetyBoundaries,
  type SafetyBoundaryInput,
} from "../../src/domain/formula/safety-boundary-guards";

const completeInput: SafetyBoundaryInput = {
  hairCondition: "HEALTHY",
  lastColorDate: "2026-11-30",
  assessmentDate: "2026-12-03",
  moisture: "NORMAL",
  unwantedHue: "ORANGE",
  selectedCorrector: "BLUE",
};

describe("AWR-061 Elgon re-colour interval", () => {
  it("blocks when the last-colour date is missing", () => {
    const input: SafetyBoundaryInput = {
      hairCondition: "HEALTHY",
      assessmentDate: "2026-12-03",
      moisture: "NORMAL",
      unwantedHue: "ORANGE",
      selectedCorrector: "BLUE",
    };
    const result = evaluateSafetyBoundaries(input);
    expect(result.decisions[1]).toMatchObject({
      rule: "AWR-061",
      status: "BLOCKED_UNKNOWN",
    });
    expect(result.decisions[1]?.detail).toContain("تاريخ آخر صبغة مفقود");
  });

  it("blocks when the assessment date is missing, invalid, or earlier than the last-colour date", () => {
    const inputs: SafetyBoundaryInput[] = [
      {
        hairCondition: "HEALTHY",
        lastColorDate: "2026-11-30",
        moisture: "NORMAL",
        unwantedHue: "ORANGE",
        selectedCorrector: "BLUE",
      },
      { ...completeInput, assessmentDate: "2026-02-30" },
      { ...completeInput, assessmentDate: "2026-11-29" },
    ];
    for (const input of inputs) {
      const result = evaluateSafetyBoundaries(input);
      expect(result.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
    }
  });

  it("requires the user hair-condition assessment independently for AWR-061", () => {
    const missingCondition: SafetyBoundaryInput = {
      lastColorDate: "2026-11-30",
      assessmentDate: "2026-12-03",
      moisture: "NORMAL",
      unwantedHue: "ORANGE",
      selectedCorrector: "BLUE",
    };
    const unknownCondition = { ...completeInput, hairCondition: "UNKNOWN" as const };
    for (const input of [missingCondition, unknownCondition]) {
      const result = evaluateSafetyBoundaries(input);
      expect(result.decisions[1]).toMatchObject({
        rule: "AWR-061",
        status: "BLOCKED_UNKNOWN",
      });
      expect(result.decisions[1]?.detail).toContain("سؤال المستخدم عن حالة الشعر");
    }
  });

  it("keeps the rule BLOCKED even with valid dates and a known hair condition when no official Elgon interval exists", () => {
    const result = evaluateSafetyBoundaries(completeInput);
    expect(result.decisions[1]).toMatchObject({
      rule: "AWR-061",
      status: "BLOCKED_UNKNOWN",
    });
    expect(result.decisions[1]?.detail).toContain("لا يوجد بروتوكول Elgon رسمي");
    expect(result.decisions[1]?.detail).toContain("معلومة زمنية فقط");
    expect(result.executionAuthorized).toBe(false);
  });

  it("does not turn elapsed days into a minimum interval or an allow decision", () => {
    const earlier = evaluateSafetyBoundaries({
      ...completeInput,
      assessmentDate: "2026-12-01",
    });
    const later = evaluateSafetyBoundaries({
      ...completeInput,
      assessmentDate: "2027-12-01",
    });
    expect(earlier.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
    expect(later.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
  });
});
