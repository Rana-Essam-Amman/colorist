import { describe, expect, it } from "vitest";
import {
  createLearningInsightsReader,
  parseGlobalLearningInsightsResponse
} from "../../src/lib/api/learning-insights-client.js";

interface TestInsight {
  jurisdiction_code: string;
  service_key: string;
  catalog_version: string;
  starting_level_band: string;
  first_observed_month: string;
  last_observed_month: string;
  sample_size: number;
  target_result_distribution: Record<string, number> | null;
  target_result_suppressed: boolean;
  evenness_distribution: Record<string, number> | null;
  evenness_suppressed: boolean;
}

interface TestResponse {
  evidenceType: string;
  minimumCohortSize: number;
  qualityStatus: string;
  uncertainty: string;
  limitations: string[];
  insights: TestInsight[];
}

const response: TestResponse = {
  evidenceType: "descriptive_only",
  minimumCohortSize: 20,
  qualityStatus: "accepted_contributions_only",
  uncertainty: "not_estimated_in_v1",
  limitations: ["Descriptive only"],
  insights: [{
    jurisdiction_code: "JO",
    service_key: "fullColor",
    catalog_version: "elgon-v1",
    starting_level_band: "4-6",
    first_observed_month: "2026-01",
    last_observed_month: "2026-11",
    sample_size: 40,
    target_result_distribution: { metTarget: 20, partiallyMetTarget: 20 },
    target_result_suppressed: false,
    evenness_distribution: null,
    evenness_suppressed: true
  }]
};

describe("global learning insights client contract", () => {
  it("parses descriptive aggregate data and keeps suppressed distributions null", () => {
    const result = parseGlobalLearningInsightsResponse(response);
    expect(result.insights[0]?.sample_size).toBe(40);
    expect(result.insights[0]?.evenness_distribution).toBeNull();
    expect(result.insights[0]?.evenness_suppressed).toBe(true);
  });

  it("rejects a cohort below the minimum threshold", () => {
    const invalid = structuredClone(response);
    const cohort = invalid.insights.at(0);
    if (!cohort) throw new Error("Missing test cohort");
    cohort.sample_size = 19;
    expect(() => parseGlobalLearningInsightsResponse(invalid)).toThrow("Invalid learning insight");
  });

  it("rejects unsuppressed categories below 20 or incomplete distributions", () => {
    const invalid = structuredClone(response);
    const cohort = invalid.insights.at(0);
    if (!cohort) throw new Error("Missing test cohort");
    cohort.target_result_distribution = { metTarget: 19, partiallyMetTarget: 21 };
    expect(() => parseGlobalLearningInsightsResponse(invalid)).toThrow("Invalid learning distribution");

    const incomplete = structuredClone(response);
    const incompleteCohort = incomplete.insights.at(0);
    if (!incompleteCohort) throw new Error("Missing test cohort");
    incompleteCohort.target_result_distribution = { metTarget: 20 };
    expect(() => parseGlobalLearningInsightsResponse(incomplete)).toThrow("Invalid learning distribution");
  });

  it("rejects duplicate cohort identities and invalid limitation text", () => {
    const duplicate = structuredClone(response);
    const firstInsight = duplicate.insights[0];
    if (!firstInsight) throw new Error("Missing test cohort");
    duplicate.insights.push({ ...firstInsight });
    expect(() => parseGlobalLearningInsightsResponse(duplicate)).toThrow("Duplicate learning insight cohort");

    const invalidLimit = structuredClone(response);
    invalidLimit.limitations = [" "];
    expect(() => parseGlobalLearningInsightsResponse(invalidLimit)).toThrow("Invalid global learning insights response");
  });

  it("calls the fixed endpoint without adding client filters", async () => {
    const calls: string[] = [];
    const request = async <T>(path: string, parse: (value: unknown) => T): Promise<T> => {
      calls.push(path);
      return parse(response);
    };
    const read = createLearningInsightsReader(request);
    await read();
    expect(calls).toEqual(["/v1/learning/insights"]);
  });
});
