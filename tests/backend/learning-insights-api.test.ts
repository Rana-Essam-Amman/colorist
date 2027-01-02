import { describe, expect, it, vi } from "vitest";
import { createApi } from "../../backend/api/src/app.js";

const member = { tenantId: "11111111-1111-4111-8111-111111111111", tenantName: "Salon", role: "owner" as const };
const insight = {
  jurisdiction_code: "JO", service_key: "fullColor", catalog_version: "elgon-catalog-v1",
  starting_level_band: "4-6", first_observed_month: "2026-01",
  last_observed_month: "2026-11", sample_size: 40,
  target_result_distribution: { metTarget: 20, partiallyMetTarget: 20 },
  target_result_suppressed: false, evenness_distribution: null, evenness_suppressed: true
};

function api(enabled: boolean, members = [member]) {
  const readGlobalLearningInsights = vi.fn(async () => [insight]);
  const app = createApi({
    identityIssuer: "https://identity.example",
    recordArtifactTranscriptionEvent: async () => ({ kind: "invalid" }),
    verifyAccessToken: async (token) => token === "valid" ? { subject: "subject-1" } : Promise.reject(new Error("invalid")),
    resolveMemberships: async () => members,
    resolveTenantMembership: async () => null,
    resolveTenantCatalogContext: async () => null,
    createServiceCase: async () => ({ kind: "conflict", record: null }),
    getServiceCase: async () => null,
    listServiceCases: async () => ({ cases: [], nextCursor: null }),
    listTenantClients: async () => ({ clients: [], nextCursor: null }),
    listClientServiceCases: async () => ({ cases: [], nextCursor: null }),
    appendConsentEvent: async () => "conflict",
    deleteServiceCaseForRetention: async () => "not_found",
    readTenantLearningGovernance: async () => null,
    recordTenantLearningParticipation: async () => "not_found",
    recordTenantLearningJurisdiction: async () => "not_found",
    recordCaseLearningQualityReview: async () => "not_found",
    ingestServiceCase: async () => "not_found",
    createConsultationCase: async () => ({ kind: "conflict", consultation: null }),
    getConsultationCase: async () => null,
    createShadowCase: async () => ({kind:"invalid" as const,caseId:null,eventId:null,sequence:null}),
    appendShadowCaseEvent: async () => ({kind:"invalid" as const,caseId:null,eventId:null,sequence:null}),
    readShadowCase: async () => null,
    listShadowCases: async () => [],
    readShadowCaseMetrics: async () => ({cohort:"REAL_SALON" as const,caseCount:0,outcomeCount:0,n:0,meanLevelError:null,meanPrimaryReflectionError:null,pilotCompletedCount:0,blindAgreementN:0,serviceAgreementPercent:null,developerVolumeAgreementPercent:null,exactFormulaMatchPercent:null,averageFormulaDistance:null}),
    consultationsEnabled: false,
    consultationConsentPolicyVersion: null,
    createFormulaRequest: async () => ({ kind: "conflict", request: null }),
    getPendingFormulaRequest: async () => null,
    recordFormulaRequestOutcome: async () => "not_found",
    formulaRequestsEnabled: false,
    formulaCatalogVersion: null,
    formulaRuleSetVersion: null,
    readGlobalLearningInsights,
    learningInsightsEnabled: enabled,
    learningIngestionEnabled: false,
    learningIngestionPolicyVersion: null,
    serviceCatalogVersions: {},
    learningQualityReviewEnabled: false,
    learningQualityReviewVersion: null,
    learningGovernanceEnabled: false,
    learningParticipationAgreementVersion: null,
    casesEnabled: false,
    retentionDeletionEnabled: false,
    consentPolicyVersion: null,
    checkDatabase: async () => undefined,
    allowedOrigins: []
  });
  return { app, readGlobalLearningInsights };
}

describe("aggregate-only learning insights API", () => {
  it("keeps the endpoint disabled by default", async () => {
    const { app, readGlobalLearningInsights } = api(false);
    const response = await app.request("/v1/learning/insights", { headers: { Authorization: "Bearer valid" } });
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(readGlobalLearningInsights).not.toHaveBeenCalled();
  });

  it("requires authentication and an active salon membership", async () => {
    const { app, readGlobalLearningInsights } = api(true, []);
    expect((await app.request("/v1/learning/insights")).status).toBe(401);
    expect((await app.request("/v1/learning/insights", { headers: { Authorization: "Bearer valid" } })).status).toBe(403);
    expect(readGlobalLearningInsights).not.toHaveBeenCalled();
  });

  it("returns descriptive aggregates to an authenticated salon member", async () => {
    const { app, readGlobalLearningInsights } = api(true);
    const response = await app.request("/v1/learning/insights", { headers: { Authorization: "Bearer valid" } });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      evidenceType: "descriptive_only", minimumCohortSize: 20,
      qualityStatus: "accepted_contributions_only", uncertainty: "not_estimated_in_v1",
      insights: [insight]
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(readGlobalLearningInsights).toHaveBeenCalledOnce();
  });
});
