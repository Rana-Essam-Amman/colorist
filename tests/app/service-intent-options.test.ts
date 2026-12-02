import { describe, expect, it } from "vitest";
import { SERVICE_TYPES } from "../../src/domain/diagnosis/client-diagnosis.js";
import { SERVICE_INTENT_GROUPS } from "../../src/app/service-intent-options.js";

describe("salon-first service intent choices", () => {
  it("covers every existing diagnosis service exactly once", () => {
    const grouped = SERVICE_INTENT_GROUPS.flatMap((group) => group.services);
    expect([...grouped].sort()).toEqual([...SERVICE_TYPES].sort());
    expect(new Set(grouped).size).toBe(SERVICE_TYPES.length);
  });

  it("starts with the three common client requests", () => {
    expect(SERVICE_INTENT_GROUPS.slice(0, 3).map((group) => group.label)).toEqual([
      "صبغة لون واحد",
      "صبغة مع خصل",
      "خصل وتقنيات التفتيح"
    ]);
  });

  it("keeps all requested service choices explicit", () => {
    const grouped = SERVICE_INTENT_GROUPS.flatMap((group) => group.services);
    expect(grouped).toContain("colorWithHighlights");
    expect(grouped).toContain("highlightsOnly");
    expect(grouped).toContain("balayage");
    expect(grouped).toContain("ombre");
    expect(grouped).toContain("foilyage");
    expect(grouped).toContain("colorCorrection");
  });
});
