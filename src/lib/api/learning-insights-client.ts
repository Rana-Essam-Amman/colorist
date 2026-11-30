export interface GlobalLearningInsight {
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

export interface GlobalLearningInsightsResponse {
  evidenceType: "descriptive_only";
  minimumCohortSize: 20;
  qualityStatus: "accepted_contributions_only";
  uncertainty: "not_estimated_in_v1";
  limitations: string[];
  insights: GlobalLearningInsight[];
}

type ApiRequest = <T>(path: string, parse: (value: unknown) => T, init?: RequestInit) => Promise<T>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDistribution(value: unknown, sampleSize: number, suppressed: boolean): Record<string, number> | null {
  if (suppressed) {
    if (value !== null) throw new Error("Invalid suppressed learning distribution");
    return null;
  }
  if (!isRecord(value)) throw new Error("Invalid learning distribution");
  const entries = Object.entries(value);
  if (entries.length === 0 || entries.some(([key, count]) =>
    key.length === 0 || typeof count !== "number" || !Number.isInteger(count) || count < 20
  ) || entries.reduce((sum, [, count]) => sum + Number(count), 0) !== sampleSize) {
    throw new Error("Invalid learning distribution");
  }
  return Object.fromEntries(entries) as Record<string, number>;
}

function parseInsight(value: unknown): GlobalLearningInsight {
  if (!isRecord(value) ||
      typeof value.jurisdiction_code !== "string" || !/^[A-Z]{2}$/.test(value.jurisdiction_code) ||
      typeof value.service_key !== "string" || value.service_key.length === 0 ||
      typeof value.catalog_version !== "string" || value.catalog_version.length === 0 ||
      typeof value.starting_level_band !== "string" || value.starting_level_band.length === 0 ||
      typeof value.first_observed_month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value.first_observed_month) ||
      typeof value.last_observed_month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value.last_observed_month) ||
      value.first_observed_month > value.last_observed_month ||
      typeof value.sample_size !== "number" || !Number.isInteger(value.sample_size) || value.sample_size < 20 ||
      typeof value.target_result_suppressed !== "boolean" ||
      typeof value.evenness_suppressed !== "boolean") {
    throw new Error("Invalid learning insight");
  }
  return {
    jurisdiction_code: value.jurisdiction_code,
    service_key: value.service_key,
    catalog_version: value.catalog_version,
    starting_level_band: value.starting_level_band,
    first_observed_month: value.first_observed_month,
    last_observed_month: value.last_observed_month,
    sample_size: value.sample_size,
    target_result_distribution: parseDistribution(value.target_result_distribution, value.sample_size, value.target_result_suppressed),
    target_result_suppressed: value.target_result_suppressed,
    evenness_distribution: parseDistribution(value.evenness_distribution, value.sample_size, value.evenness_suppressed),
    evenness_suppressed: value.evenness_suppressed
  };
}

export function parseGlobalLearningInsightsResponse(value: unknown): GlobalLearningInsightsResponse {
  if (!isRecord(value) ||
      value.evidenceType !== "descriptive_only" ||
      value.minimumCohortSize !== 20 ||
      value.qualityStatus !== "accepted_contributions_only" ||
      value.uncertainty !== "not_estimated_in_v1" ||
      !Array.isArray(value.limitations) || value.limitations.length > 10 ||
      !value.limitations.every((item): item is string =>
        typeof item === "string" && item.trim().length > 0 && item.length <= 500
      ) ||
      !Array.isArray(value.insights)) {
    throw new Error("Invalid global learning insights response");
  }
  const insights = value.insights.map(parseInsight);
  const cohortKeys = insights.map((insight) =>
    [insight.jurisdiction_code, insight.service_key, insight.catalog_version, insight.starting_level_band].join(":")
  );
  if (new Set(cohortKeys).size !== cohortKeys.length) {
    throw new Error("Duplicate learning insight cohort");
  }
  return {
    evidenceType: "descriptive_only",
    minimumCohortSize: 20,
    qualityStatus: "accepted_contributions_only",
    uncertainty: "not_estimated_in_v1",
    limitations: value.limitations,
    insights
  };
}

export function createLearningInsightsReader(request: ApiRequest) {
  return () => request("/v1/learning/insights", parseGlobalLearningInsightsResponse);
}
