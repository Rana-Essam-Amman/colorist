import { describe, expect, it } from "vitest";
import type { BlendCandidate } from "../../src/app/blend-candidate-builder.js";
import { adaptBlendCandidatesForJointRanking } from "../../src/app/blend-candidate-joint-adapter.js";

function candidate(
  components: BlendCandidate["components"],
  nominalLevel = 7,
  blendScore = 93.8,
): BlendCandidate {
  return {
    candidateId: "candidate-fixture",
    components,
    nominalLevel,
    proxyReflections: [],
    proxyPrimaryIntensityPercent: 40,
    blendScore,
    reasons: [],
    assumptions: [],
  };
}

describe("Builder to Joint Ranking adapter", () => {
  it("converts a 45% NATURAL component to the ratio required by Joint Ranking", () => {
    const result = adaptBlendCandidatesForJointRanking([candidate([
      { shadeCode: "7", percentage: 45, role: "NATURAL" },
      { shadeCode: "7/43", percentage: 55, role: "PRIMARY" },
    ])])[0];
    expect(result?.naturalShare).toBe(0.45);
  });

  it("excludes a natural-depth DEPTH_ANCHOR from naturalShare", () => {
    const result = adaptBlendCandidatesForJointRanking([candidate([
      { shadeCode: "6", percentage: 10, role: "DEPTH_ANCHOR" },
      { shadeCode: "7/43", percentage: 45, role: "PRIMARY" },
      { shadeCode: "7/82", percentage: 45, role: "SECONDARY" },
    ])])[0];
    expect(result?.naturalShare).toBe(0);
  });

  it("returns explicit zero when no NATURAL role is present", () => {
    const result = adaptBlendCandidatesForJointRanking([candidate([
      { shadeCode: "7/43", percentage: 50, role: "PRIMARY" },
      { shadeCode: "7/82", percentage: 50, role: "SECONDARY" },
    ])])[0];
    expect(result?.naturalShare).toBe(0);
  });

  it("rejects a NATURAL role total above 100 percentage points", () => {
    expect(() => adaptBlendCandidatesForJointRanking([candidate([
      { shadeCode: "7", percentage: 60, role: "NATURAL" },
      { shadeCode: "6/0", percentage: 45, role: "NATURAL" },
    ])])).toThrow("NATURAL_SHARE_EXCEEDS_ONE:105");
  });

  it("sums multiple NATURAL components and preserves nominal proxy and candidate fields", () => {
    const source = candidate([
      { shadeCode: "7", percentage: 25, role: "NATURAL" },
      { shadeCode: "6/0", percentage: 15, role: "NATURAL" },
      { shadeCode: "7/43", percentage: 60, role: "PRIMARY" },
    ], 6.9, 91.4);
    const result = adaptBlendCandidatesForJointRanking([source])[0];
    expect(result).toEqual({
      candidateId: source.candidateId,
      components: source.components.map(({ shadeCode, percentage }) => ({ shadeCode, percentage })),
      componentRoles: source.components.map(({ shadeCode, percentage, role }) => ({ shadeCode, percentage, role })),
      predictedLevel: 6.9,
      naturalShare: 0.4,
      blendScore: 91.4,
    });
  });
});
