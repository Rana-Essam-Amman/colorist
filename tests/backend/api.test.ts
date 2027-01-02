import { describe, expect, it, vi } from "vitest";
import { createApi } from "../../backend/api/src/app.js";
import type { EvidenceScopeReadiness } from "../../backend/api/src/evidence-scope-readiness-contracts.js";
import type { TenantCatalogContext } from "../../backend/api/src/tenant-catalog-context-read.js";
import type { CreateServiceCaseInput, ServiceCaseSummary, StoredServiceCase } from "../../backend/api/src/case-contracts.js";
import type { GovernanceWriteResult, TenantLearningGovernance } from "../../backend/api/src/learning-governance-contracts.js";
import type { LearningQualityReviewResult } from "../../backend/api/src/learning-quality-review-contracts.js";
import type { LearningIngestionResult } from "../../backend/api/src/learning-ingestion-contracts.js";
import type { FormulaRequestCreateResult, FormulaRequestOutcomeStatus } from "../../backend/api/src/formula-request-contracts.js";
import type { ConsultationCaseRecord, ConsultationCreateResult, CreateConsultationCaseInput } from "../../backend/api/src/consultation-contracts.js";
import type { ArtifactTranscriptionInput, ArtifactTranscriptionResult } from "../../backend/api/src/evidence-artifact-transcription-write.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const caseId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const idempotencyKey = "request-key-00000001";

const caseInput: CreateServiceCaseInput = {
  clientRef: "client-ref-000001",
  serviceKey: "hair-color",
  schemaVersion: 1,
  diagnosis: { currentLevel: 6, zones: ["roots", "midLengths"] },
  plannedSnapshot: { planId: "plan-1", planVersion: "1", sourceRuleIds: ["rule-1"] },
  actualWork: { zones: [{ zone: "roots", products: [{ code: "ELGON-1", grams: 30 }] }] },
  observedResult: { zones: [{ zone: "roots", level: 7, evenness: "even" }] },
  consents: [
    { scope: "salon_record", decision: "granted" },
    { scope: "secondary_learning", decision: "denied" },
    { scope: "photography", decision: "denied" }
  ]
};

const storedCase: StoredServiceCase = {
  id: caseId,
  tenantId,
  clientRef: caseInput.clientRef,
  serviceKey: caseInput.serviceKey,
  schemaVersion: 1,
  caseVersion: 1,
  diagnosis: caseInput.diagnosis,
  plannedSnapshot: caseInput.plannedSnapshot,
  actualWork: caseInput.actualWork,
  observedResult: caseInput.observedResult,
  createdAt: "2026-11-29T12:00:00.000Z",
  consents: [
    { scope: "salon_record", decision: "granted", policyVersion: "test-v1", decidedAt: "2026-11-29T12:00:00.000Z" },
    { scope: "secondary_learning", decision: "denied", policyVersion: "test-v1", decidedAt: "2026-11-29T12:00:00.000Z" },
    { scope: "photography", decision: "denied", policyVersion: "test-v1", decidedAt: "2026-11-29T12:00:00.000Z" }
  ]
};

const storedConsultation: ConsultationCaseRecord = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  tenantId,
  clientRef: "client-consult-0001",
  diagnosisId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  serviceKey: "fullColor",
  schemaVersion: 2,
  market: "JO",
  diagnosisSnapshot: { schemaVersion: 2, service: "fullColor" },
  consultationVersion: 1,
  status: "active",
  salonRecordConsent: "granted",
  secondaryLearningConsent: "denied",
  consentPolicyVersion: "consultation-test-v1",
  consentedAt: "2026-12-02T12:00:00.000Z",
  createdAt: "2026-12-02T12:00:00.000Z",
  updatedAt: "2026-12-02T12:00:00.000Z"
};

function createTestApi(options: {
  casesEnabled?: boolean;
  retentionDeletionEnabled?: boolean;
  learningGovernanceEnabled?: boolean;
  learningParticipationAgreementVersion?: string | null;
  serviceCatalogVersions?: Readonly<Record<string, string>> | null;
  learningQualityReviewEnabled?: boolean;
  learningQualityReviewVersion?: string | null;
  learningIngestionEnabled?: boolean;
  learningIngestionPolicyVersion?: string | null;
  consultationsEnabled?: boolean;
  consultationConsentPolicyVersion?: string | null;
  catalogMappingBasis?: "project_owner_attestation" | "manufacturer_confirmation" | "regulatory_confirmation";
  catalogMarketCode?: string;
} = {}) {
  const resolveMemberships = vi.fn(async () => [
    { tenantId, tenantName: "Salon One", role: "owner" as const }
  ]);
  const resolveTenantMembership = vi.fn(async (subject: string, requestedTenantId: string) => {
    if (subject !== "principal-1" || requestedTenantId !== tenantId) return null;
    return { tenantId, tenantName: "Salon One", role: "owner" as const };
  });
  const tenantCatalogContext = {
    tenantId,
    marketCode: options.catalogMarketCode ?? "JO",
    brandId: "elgon",
    productLineId: "moda-styling-125ml",
    sourceMarketCode: "IT",
    applicabilityId: "jordan-moda-styling",
    catalogDatasetId: "elgon-moda-styling-italy-technical-chart",
    catalogVersion: "elgon-moda-styling-italy-v1",
    mappingBasis: options.catalogMappingBasis ?? "project_owner_attestation" as const,
    mappingReference: "data/elgon/market-applicability/jordan-moda-styling.json",
    effectiveFrom: "2026-11-28T00:00:00.000Z",
    effectiveUntil: null
  };
  const resolveTenantCatalogContext = vi.fn(async (
    _subject: string, requestedTenantId: string
  ) => requestedTenantId === tenantId ? tenantCatalogContext : null);
  const resolveEvidenceScopeReadiness = vi.fn(async (
    catalogContext: TenantCatalogContext | null,
    _asOfDateTime: string
  ): Promise<EvidenceScopeReadiness> => ({
    status: catalogContext?.mappingBasis === "project_owner_attestation"
      ? "mapping_confirmation_required" as const
      : "unavailable" as const,
    market: catalogContext?.marketCode ?? null,
    productLine: catalogContext ? "Moda&Styling" : null,
    mappingBasis: catalogContext?.mappingBasis ?? null,
    evaluatedClaimCount: 0,
    verifiedClaimCount: 0,
    blockedClaimCount: 0,
    reviewerIdentityUnverifiedCount: 0,
    unestablishedMarketClaimCount: 0,
    diagnosisClaimMapping: "not_configured" as const,
    formulaGenerationAllowed: false as const,
    chemicalExecutionAllowed: false as const
  }));
  const createServiceCase = vi.fn(async (
    _subject: string,
    _tenantId: string,
    _input: CreateServiceCaseInput,
    _catalogVersion: string,
    _idempotencyKey: string,
    _fingerprint: string,
    _policyVersion: string
  ): Promise<{
    kind: "created" | "replayed" | "conflict" | "retired";
    record: StoredServiceCase | null;
  }> => ({
    kind: "created",
    record: storedCase
  }));
  const getServiceCase = vi.fn(async (_subject: string, requestedTenantId: string, requestedCaseId: string) =>
    requestedTenantId === tenantId && requestedCaseId === caseId ? storedCase : null
  );
  const appendConsentEvent = vi.fn(async () => "created" as const);
  const deleteServiceCaseForRetention = vi.fn(async (): Promise<"deleted" | "replayed" | "already_deleted" | "conflict" | "not_found"> => "deleted");
  const listedCase: ServiceCaseSummary = {
    id: storedCase.id, tenantId: storedCase.tenantId, clientRef: storedCase.clientRef,
    serviceKey: storedCase.serviceKey, caseVersion: storedCase.caseVersion,
    createdAt: storedCase.createdAt, consents: storedCase.consents
  };
  const listServiceCases = vi.fn(async () => ({ cases: [listedCase], nextCursor: null as string | null }));
  const listClientServiceCases = vi.fn(async () => ({ cases: [listedCase], nextCursor: null as string | null }));
  const listTenantClients = vi.fn(async () => ({
    clients: [{
      clientRef: "client-ref-000001",
      serviceCount: 3,
      firstRecordedAt: "2026-11-20T12:00:00.000000Z",
      lastRecordedAt: "2026-11-29T12:00:00.000000Z"
    }],
    nextCursor: null as string | null
  }));
  const governance: TenantLearningGovernance = {
    participation: {
      decision: "granted",
      agreementVersion: "agreement-test-v1",
      decidedAt: "2026-11-29T12:00:00.000Z"
    },
    jurisdiction: {
      code: "JO",
      declaredAt: "2026-11-29T12:05:00.000Z",
      approval: null
    }
  };
  const readTenantLearningGovernance = vi.fn(async (
    _subject: string, requestedTenantId: string
  ): Promise<TenantLearningGovernance | null> =>
    requestedTenantId === tenantId ? governance : null
  );
  const recordTenantLearningParticipation = vi.fn(async (): Promise<GovernanceWriteResult> => "created");
  const recordTenantLearningJurisdiction = vi.fn(async (): Promise<GovernanceWriteResult> => "created");
  const recordCaseLearningQualityReview = vi.fn(async (): Promise<LearningQualityReviewResult> => "created");
  const ingestServiceCase = vi.fn(async (): Promise<LearningIngestionResult> => "accepted");
  const createFormulaRequest = vi.fn(async (): Promise<FormulaRequestCreateResult> => ({ kind: "conflict", request: null }));
  const getPendingFormulaRequest = vi.fn(async () => null);
  const recordFormulaRequestOutcome = vi.fn(async (): Promise<FormulaRequestOutcomeStatus> => "not_found");
  const createConsultationCase = vi.fn(async (
    _subject: string,
    _requestedTenantId: string,
    _input: CreateConsultationCaseInput,
    _idempotencyKey: string,
    _requestFingerprint: string,
    _policyVersion: string
  ): Promise<ConsultationCreateResult> => ({
    kind: "created",
    consultation: storedConsultation
  }));
  const getConsultationCase = vi.fn(async (
    _subject: string,
    requestedTenantId: string,
    requestedConsultationId: string
  ) => requestedTenantId === tenantId && requestedConsultationId === storedConsultation.id
    ? storedConsultation : null);

  const recordArtifactTranscriptionEvent = vi.fn(async (
    _input: ArtifactTranscriptionInput
  ): Promise<ArtifactTranscriptionResult> => ({
    kind: "created",
    eventId: "11111111-2222-4333-8444-555555555555"
  }));

  const app = createApi({
    identityIssuer: "https://identity.example",
    recordArtifactTranscriptionEvent,
    verifyAccessToken: async (token) => {
      if (token !== "valid-token") throw new Error("invalid_token");
      return { subject: "principal-1" };
    },
    resolveMemberships,
    resolveTenantMembership,
    resolveTenantCatalogContext,
    resolveEvidenceScopeReadiness,
    createServiceCase,
    getServiceCase,
    listServiceCases,
    listTenantClients,
    listClientServiceCases,
    appendConsentEvent,
    deleteServiceCaseForRetention,
    readTenantLearningGovernance,
    recordTenantLearningParticipation,
    recordTenantLearningJurisdiction,
    recordCaseLearningQualityReview,
    ingestServiceCase,
    createFormulaRequest,
    getPendingFormulaRequest,
    recordFormulaRequestOutcome,
    createConsultationCase,
    getConsultationCase,
    createShadowCase: async () => ({kind:"invalid" as const,caseId:null,eventId:null,sequence:null}),
    appendShadowCaseEvent: async () => ({kind:"invalid" as const,caseId:null,eventId:null,sequence:null}),
    readShadowCase: async () => null,
    listShadowCases: async () => [],
    readShadowCaseMetrics: async () => ({cohort:"REAL_SALON" as const,caseCount:0,outcomeCount:0,n:0,meanLevelError:null,meanPrimaryReflectionError:null,pilotCompletedCount:0,blindAgreementN:0,serviceAgreementPercent:null,developerVolumeAgreementPercent:null,exactFormulaMatchPercent:null,averageFormulaDistance:null}),
    consultationsEnabled: options.consultationsEnabled ?? false,
    consultationConsentPolicyVersion: options.consultationConsentPolicyVersion === undefined
      ? "consultation-test-v1" : options.consultationConsentPolicyVersion,
    formulaRequestsEnabled: false,
    formulaCatalogVersion: null,
    formulaRuleSetVersion: null,
    learningIngestionEnabled: options.learningIngestionEnabled ?? false,
    learningIngestionPolicyVersion: options.learningIngestionPolicyVersion ?? null,
    serviceCatalogVersions: options.serviceCatalogVersions === undefined
      ? { "hair-color": "elgon-catalog-v1" } : options.serviceCatalogVersions,
    learningQualityReviewEnabled: options.learningQualityReviewEnabled ?? false,
    learningQualityReviewVersion: options.learningQualityReviewVersion ?? null,
    learningGovernanceEnabled: options.learningGovernanceEnabled ?? false,
    learningParticipationAgreementVersion:
      options.learningParticipationAgreementVersion === undefined
        ? "agreement-test-v1"
        : options.learningParticipationAgreementVersion,
    casesEnabled: options.casesEnabled ?? false,
    retentionDeletionEnabled: options.retentionDeletionEnabled ?? false,
    consentPolicyVersion: "test-v1",
    checkDatabase: async () => undefined,
    allowedOrigins: ["http://localhost:5173"]
  });

  return {
    app, resolveMemberships, resolveTenantMembership, resolveTenantCatalogContext,
    resolveEvidenceScopeReadiness, createServiceCase, getServiceCase, listServiceCases, listTenantClients, listClientServiceCases, appendConsentEvent,
    deleteServiceCaseForRetention, createConsultationCase, getConsultationCase, readTenantLearningGovernance,
    recordTenantLearningParticipation, recordTenantLearningJurisdiction,
    recordCaseLearningQualityReview, ingestServiceCase, recordArtifactTranscriptionEvent
  };
}

function caseRequest(body: unknown = caseInput, headers: Record<string, string> = {}) {
  return new Request(`http://localhost/v1/tenants/${tenantId}/cases`, {
    method: "POST",
    headers: {
      Authorization: "Bearer valid-token",
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
      ...headers
    },
    body: JSON.stringify(body)
  });
}

describe("Colorist API boundary", () => {
  it("keeps liveness public and independent of the database", async () => {
    const { app } = createTestApi();
    const response = await app.request("/health/live");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("returns readiness without exposing database details", async () => {
    const app = createApi({
      identityIssuer: "https://identity.example",
      recordArtifactTranscriptionEvent: async () => ({ kind: "created", eventId: "11111111-2222-4333-8444-555555555555" }),
      verifyAccessToken: async () => ({ subject: "principal-1" }),
      resolveMemberships: async () => [],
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
      createFormulaRequest: async () => ({ kind: "conflict", request: null }),
      getPendingFormulaRequest: async () => null,
      recordFormulaRequestOutcome: async () => "not_found",
      consultationsEnabled: false,
      consultationConsentPolicyVersion: null,
      formulaRequestsEnabled: false,
      formulaCatalogVersion: null,
      formulaRuleSetVersion: null,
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
      checkDatabase: async () => { throw new Error("private connection detail"); },
      allowedOrigins: []
    });
    const response = await app.request("/health/ready");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_ready" });
  });

  it("rejects missing and malformed bearer tokens", async () => {
    const { app, resolveMemberships, resolveTenantMembership } = createTestApi();
    for (const authorization of [undefined, "Basic token", "Bearer", "Bearer one two"]) {
      const response = await app.request("/v1/me", {
        headers: authorization ? { Authorization: authorization } : {}
      });
      expect(response.status).toBe(401);
    }
    expect(resolveMemberships).not.toHaveBeenCalled();
    expect(resolveTenantMembership).not.toHaveBeenCalled();
  });

  it("rejects invalid tokens before membership lookup", async () => {
    const { app, resolveMemberships } = createTestApi();
    const response = await app.request("/v1/me", {
      headers: { Authorization: "Bearer invalid-token" }
    });
    expect(response.status).toBe(401);
    expect(resolveMemberships).not.toHaveBeenCalled();
  });

  it("returns only memberships resolved for the verified subject", async () => {
    const { app, resolveMemberships } = createTestApi();
    const response = await app.request("/v1/me", {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      subject: "principal-1",
      memberships: [{ tenantId, tenantName: "Salon One", role: "owner" }]
    });
    expect(resolveMemberships).toHaveBeenCalledWith("principal-1");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("resolves selected tenant access from the verified subject's active membership", async () => {
    const { app, resolveTenantMembership } = createTestApi();
    const response = await app.request(`/v1/tenants/${tenantId}/access`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      tenant: { id: tenantId, name: "Salon One" },
      membership: { role: "owner" }
    });
    expect(resolveTenantMembership).toHaveBeenCalledWith("principal-1", tenantId);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns only the operator-provisioned catalog context for an active tenant member", async () => {
    const { app, resolveTenantCatalogContext } = createTestApi();
    const response = await app.request(`/v1/tenants/${tenantId}/catalog-context`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      context: {
        tenantId,
        marketCode: "JO",
        brandId: "elgon",
        productLineId: "moda-styling-125ml",
        sourceMarketCode: "IT",
        applicabilityId: "jordan-moda-styling",
        catalogDatasetId: "elgon-moda-styling-italy-technical-chart",
        catalogVersion: "elgon-moda-styling-italy-v1",
        mappingBasis: "project_owner_attestation",
        mappingReference: "data/elgon/market-applicability/jordan-moda-styling.json",
        effectiveFrom: "2026-11-28T00:00:00.000Z",
        effectiveUntil: null
      },
      applicability: {
        mappingBasis: "project_owner_attestation"
      },
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    expect(resolveTenantCatalogContext).toHaveBeenCalledWith("principal-1", tenantId);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("fails closed when the tenant has no current catalog context", async () => {
    const { app, resolveTenantCatalogContext } = createTestApi();
    resolveTenantCatalogContext.mockResolvedValueOnce(null);
    const response = await app.request(`/v1/tenants/${tenantId}/catalog-context`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "tenant_catalog_context_unavailable",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
  });

  it("does not query catalog context for an inaccessible tenant", async () => {
    const { app, resolveTenantMembership, resolveTenantCatalogContext } = createTestApi();
    resolveTenantMembership.mockResolvedValueOnce(null);
    const response = await app.request(`/v1/tenants/${tenantId}/catalog-context`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(404);
    expect(resolveTenantCatalogContext).not.toHaveBeenCalled();
  });

  it("does not disclose inaccessible or revoked tenants", async () => {
    const { app, resolveTenantMembership } = createTestApi();
    resolveTenantMembership.mockResolvedValueOnce(null);
    const response = await app.request(`/v1/tenants/${tenantId}/access`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "tenant_not_found" });
  });

  it("rejects malformed tenant IDs before database lookup", async () => {
    const { app, resolveTenantMembership } = createTestApi();
    const response = await app.request("/v1/tenants/not-a-uuid/access", {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(400);
    expect(resolveTenantMembership).not.toHaveBeenCalled();
  });

  it("rejects tenant access without a valid bearer token", async () => {
    const { app, resolveTenantMembership } = createTestApi();
    const response = await app.request(`/v1/tenants/${tenantId}/access`);
    expect(response.status).toBe(401);
    expect(resolveTenantMembership).not.toHaveBeenCalled();
  });

  it("returns 503 without leaking database errors", async () => {
    const { app, resolveTenantMembership } = createTestApi();
    resolveTenantMembership.mockRejectedValueOnce(new Error("private database detail"));
    const response = await app.request(`/v1/tenants/${tenantId}/access`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "temporarily_unavailable" });
  });

  it("keeps case storage disabled unless the server-side release gate is enabled", async () => {
    const { app, createServiceCase } = createTestApi();
    const response = await app.request(caseRequest());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "case_storage_disabled" });
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("creates a case and its consent snapshot through one authenticated request", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const response = await app.request(caseRequest());
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ case: storedCase });
    expect(createServiceCase).toHaveBeenCalledWith(
      "principal-1", tenantId, caseInput, "elgon-catalog-v1", idempotencyKey,
      expect.stringMatching(/^[0-9a-f]{64}$/), "test-v1"
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects case writes without the explicit salon-record consent grant", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const body = {
      ...caseInput,
      consents: [
        { scope: "salon_record", decision: "denied" },
        { scope: "secondary_learning", decision: "denied" },
        { scope: "photography", decision: "denied" }
      ]
    };
    const response = await app.request(caseRequest(body));
    expect(response.status).toBe(400);
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("fails closed when a service has no server-owned catalog version", async () => {
    const { app, createServiceCase } = createTestApi({
      casesEnabled: true,
      serviceCatalogVersions: {}
    });
    const response = await app.request(caseRequest());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "service_catalog_unconfigured" });
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("binds the case idempotency fingerprint to the server-selected catalog version", async () => {
    const first = createTestApi({
      casesEnabled: true,
      serviceCatalogVersions: { "hair-color": "elgon-catalog-v1" }
    });
    const second = createTestApi({
      casesEnabled: true,
      serviceCatalogVersions: { "hair-color": "elgon-catalog-v2" }
    });
    await first.app.request(caseRequest());
    await second.app.request(caseRequest());
    const firstFingerprint = first.createServiceCase.mock.calls[0]?.[5];
    const secondFingerprint = second.createServiceCase.mock.calls[0]?.[5];
    expect(firstFingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(secondFingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(firstFingerprint).not.toBe(secondFingerprint);
  });

  it("does not treat inherited object properties as catalog configuration", async () => {
    const { app, createServiceCase } = createTestApi({
      casesEnabled: true,
      serviceCatalogVersions: {}
    });
    const response = await app.request(caseRequest({
      ...caseInput,
      serviceKey: "toString"
    }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "service_catalog_unconfigured" });
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("rejects a client-supplied catalog version instead of trusting it", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const response = await app.request(caseRequest({
      ...caseInput,
      catalogVersion: "forged-catalog-v99"
    }));
    expect(response.status).toBe(400);
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("keeps quality review disabled unless the server gate and version are configured", async () => {
    const { app, recordCaseLearningQualityReview } = createTestApi();
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0001"
        },
        body: JSON.stringify({ decision: "approved" })
      }
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "learning_quality_review_disabled" });
    expect(recordCaseLearningQualityReview).not.toHaveBeenCalled();
  });

  it("does not allow quality review while case storage is disabled", async () => {
    const { app, recordCaseLearningQualityReview } = createTestApi({
      casesEnabled: false,
      learningQualityReviewEnabled: true,
      learningQualityReviewVersion: "quality-review-v4"
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0008"
        },
        body: JSON.stringify({ decision: "approved" })
      }
    );
    expect(response.status).toBe(503);
    expect(recordCaseLearningQualityReview).not.toHaveBeenCalled();
  });

  it("records quality review with server-owned version and idempotency fingerprint", async () => {
    const { app, recordCaseLearningQualityReview } = createTestApi({
      casesEnabled: true,
      learningQualityReviewEnabled: true,
      learningQualityReviewVersion: "quality-review-v4"
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0002"
        },
        body: JSON.stringify({ decision: "approved" })
      }
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: "recorded" });
    expect(recordCaseLearningQualityReview).toHaveBeenCalledWith(
      "principal-1", tenantId, caseId, "approved", "quality-review-v4",
      "quality-review-key-0002", expect.stringMatching(/^[0-9a-f]{64}$/)
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects client review-version metadata and invalid decisions", async () => {
    const { app, recordCaseLearningQualityReview } = createTestApi({
      casesEnabled: true,
      learningQualityReviewEnabled: true,
      learningQualityReviewVersion: "quality-review-v4"
    });
    const forged = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0003"
        },
        body: JSON.stringify({ decision: "approved", reviewVersion: "client-v99" })
      }
    );
    const invalid = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0004"
        },
        body: JSON.stringify({ decision: "pending" })
      }
    );
    expect(forged.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(recordCaseLearningQualityReview).not.toHaveBeenCalled();
  });

  it("maps quality-review replay, conflict, and inaccessible cases", async () => {
    const { app, recordCaseLearningQualityReview } = createTestApi({
      casesEnabled: true,
      learningQualityReviewEnabled: true,
      learningQualityReviewVersion: "quality-review-v4"
    });
    recordCaseLearningQualityReview.mockResolvedValueOnce("replayed");
    const replayed = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0005"
        },
        body: JSON.stringify({ decision: "blocked" })
      }
    );
    recordCaseLearningQualityReview.mockResolvedValueOnce("conflict");
    const conflict = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0006"
        },
        body: JSON.stringify({ decision: "blocked" })
      }
    );
    recordCaseLearningQualityReview.mockResolvedValueOnce("not_found");
    const missing = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-quality-review`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "quality-review-key-0007"
        },
        body: JSON.stringify({ decision: "blocked" })
      }
    );
    expect(replayed.status).toBe(200);
    expect(conflict.status).toBe(409);
    expect(missing.status).toBe(404);
  });

  it("keeps trusted learning ingestion disabled by default", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: true
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "learning-ingestion-key-01"
        }
      }
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "learning_ingestion_disabled" });
    expect(ingestServiceCase).not.toHaveBeenCalled();
  });

  it("requires governance, quality review, and case-storage gates before ingestion", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: false,
      learningIngestionEnabled: true,
      learningIngestionPolicyVersion: "learning-ingestion-v1"
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "learning-ingestion-key-02"
        }
      }
    );
    expect(response.status).toBe(503);
    expect(ingestServiceCase).not.toHaveBeenCalled();
  });

  it("rejects browser-supplied ingestion authorization or candidate data", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: true,
      learningIngestionEnabled: true,
      learningIngestionPolicyVersion: "learning-ingestion-v1"
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-ingestion-key-forged"
        },
        body: JSON.stringify({
          consent: "granted",
          qualityApproved: true,
          jurisdictionCode: "JO",
          catalogVersion: "forged",
          contribution: { targetResult: "metTarget" }
        })
      }
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "request_body_not_allowed" });
    expect(ingestServiceCase).not.toHaveBeenCalled();
  });

  it("submits only tenant/case scope and idempotency to the trusted ingestion service", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: true,
      learningIngestionEnabled: true,
      learningIngestionPolicyVersion: "learning-ingestion-v1"
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "learning-ingestion-key-03"
        }
      }
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: "accepted" });
    expect(ingestServiceCase).toHaveBeenCalledWith(
      "principal-1", tenantId, caseId, "learning-ingestion-key-03",
      expect.stringMatching(/^[0-9a-f]{64}$/), "learning-ingestion-v1"
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("reports pending professional review without consuming the case receipt", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: true,
      learningIngestionEnabled: true,
      learningIngestionPolicyVersion: "learning-ingestion-v1"
    });
    ingestServiceCase.mockResolvedValueOnce("awaiting_review");
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "learning-ingestion-key-06"
        }
      }
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "awaiting_quality_review" });
  });

  it("returns a generic withheld status without disclosing eligibility reasons", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: true,
      learningIngestionEnabled: true,
      learningIngestionPolicyVersion: "learning-ingestion-v1"
    });
    ingestServiceCase.mockResolvedValueOnce("withheld");
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "learning-ingestion-key-04"
        }
      }
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "withheld" });
  });

  it("maps ingestion conflicts, prior receipts, and withdrawn replay safely", async () => {
    const { app, ingestServiceCase } = createTestApi({
      casesEnabled: true,
      learningGovernanceEnabled: true,
      learningQualityReviewEnabled: true,
      learningIngestionEnabled: true,
      learningIngestionPolicyVersion: "learning-ingestion-v1"
    });
    const request = () => app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/learning-ingestion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "learning-ingestion-key-05"
        }
      }
    );
    ingestServiceCase.mockResolvedValueOnce("conflict");
    const conflict = await request();
    ingestServiceCase.mockResolvedValueOnce("already_processed");
    const alreadyProcessed = await request();
    ingestServiceCase.mockResolvedValueOnce("replayed_withdrawn");
    const withdrawn = await request();
    expect(conflict.status).toBe(409);
    expect(alreadyProcessed.status).toBe(409);
    expect(await withdrawn.json()).toEqual({ status: "withdrawn" });
  });

  it("rejects direct-identifier fields from stored service payloads", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const body = { ...caseInput, diagnosis: { currentLevel: 6, clientName: "Not allowed" } };
    const response = await app.request(caseRequest(body));
    expect(response.status).toBe(400);
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("rejects email addresses embedded in free-text service payloads", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const body = { ...caseInput, diagnosis: { note: "Contact: client@example.com" } };
    const response = await app.request(caseRequest(body));
    expect(response.status).toBe(400);
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("rejects oversized JSON before parsing or persistence", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const body = {
      ...caseInput,
      diagnosis: { values: Array.from({ length: 200 }, () => "x".repeat(5000)) }
    };
    const response = await app.request(caseRequest(body));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request_body" });
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("requires a scoped idempotency key for case creation", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    const response = await app.request(caseRequest(caseInput, { "Idempotency-Key": "short" }));
    expect(response.status).toBe(400);
    expect(createServiceCase).not.toHaveBeenCalled();
  });

  it("returns the existing case for an identical idempotent retry", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    createServiceCase.mockResolvedValueOnce({ kind: "replayed", record: storedCase });
    const response = await app.request(caseRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ case: storedCase });
  });

  it("rejects a conflicting reuse of a case idempotency key", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    createServiceCase.mockResolvedValueOnce({ kind: "conflict", record: null });
    const response = await app.request(caseRequest());
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "idempotency_conflict" });
  });

  it("reads a case only through the tenant-scoped data adapter", async () => {
    const { app, getServiceCase } = createTestApi({ casesEnabled: true });
    const response = await app.request(`/v1/tenants/${tenantId}/cases/${caseId}`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ case: storedCase });
    expect(getServiceCase).toHaveBeenCalledWith("principal-1", tenantId, caseId);
  });

  it("returns the same 404 for an inaccessible case", async () => {
    const { app, getServiceCase } = createTestApi({ casesEnabled: true });
    getServiceCase.mockResolvedValueOnce(null);
    const response = await app.request(`/v1/tenants/${tenantId}/cases/${caseId}`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "case_not_found" });
  });

  it("lists cases through the authenticated tenant-scoped adapter", async () => {
    const { app, listServiceCases } = createTestApi({ casesEnabled: true });
    const response = await app.request(`/v1/tenants/${tenantId}/cases?limit=1`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      cases: [{
        id: storedCase.id,
        tenantId: storedCase.tenantId,
        clientRef: storedCase.clientRef,
        serviceKey: storedCase.serviceKey,
        caseVersion: storedCase.caseVersion,
        createdAt: storedCase.createdAt,
        consents: storedCase.consents
      }],
      nextCursor: null
    });
    expect(listServiceCases).toHaveBeenCalledWith("principal-1", tenantId, 1, null);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects invalid case-history page sizes and cursors before database access", async () => {
    const { app, listServiceCases } = createTestApi({ casesEnabled: true });
    const badSize = await app.request(`/v1/tenants/${tenantId}/cases?limit=1000`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    const badCursor = await app.request(`/v1/tenants/${tenantId}/cases?cursor=bad`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(badSize.status).toBe(400);
    expect(await badSize.json()).toEqual({ error: "invalid_page_size" });
    expect(badCursor.status).toBe(400);
    expect(await badCursor.json()).toEqual({ error: "invalid_page_cursor" });
    expect(listServiceCases).not.toHaveBeenCalled();
  });

  it("keeps case history disabled behind the server-side release gate", async () => {
    const { app, listServiceCases } = createTestApi();
    const response = await app.request(`/v1/tenants/${tenantId}/cases`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "case_storage_disabled" });
    expect(listServiceCases).not.toHaveBeenCalled();
  });

  it("lists only the requested client's cases through the authenticated tenant adapter", async () => {
    const { app, listClientServiceCases } = createTestApi({ casesEnabled: true });
    const response = await app.request(
      `/v1/tenants/${tenantId}/clients/${caseInput.clientRef}/cases?limit=1`,
      { headers: { Authorization: "Bearer valid-token" } }
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      cases: [{
        id: storedCase.id, tenantId: storedCase.tenantId, clientRef: storedCase.clientRef,
        serviceKey: storedCase.serviceKey, caseVersion: storedCase.caseVersion,
        createdAt: storedCase.createdAt, consents: storedCase.consents
      }],
      nextCursor: null
    });
    expect(listClientServiceCases).toHaveBeenCalledWith(
      "principal-1", tenantId, caseInput.clientRef, 1, null
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects malformed client references before database access", async () => {
    const { app, listClientServiceCases } = createTestApi({ casesEnabled: true });
    const response = await app.request(
      `/v1/tenants/${tenantId}/clients/not-a-client/cases`,
      { headers: { Authorization: "Bearer valid-token" } }
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_client_ref" });
    expect(listClientServiceCases).not.toHaveBeenCalled();
  });

  it("returns client details only when tenant, client reference, and case all match", async () => {
    const { app, getServiceCase } = createTestApi({ casesEnabled: true });
    const path = `/v1/tenants/${tenantId}/clients/${caseInput.clientRef}/cases/${caseId}`;
    const response = await app.request(path, { headers: { Authorization: "Bearer valid-token" } });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ case: storedCase });
    expect(getServiceCase).toHaveBeenCalledWith("principal-1", tenantId, caseId);

    getServiceCase.mockResolvedValueOnce({ ...storedCase, clientRef: "client-ref-000002" });
    const mismatch = await app.request(path, { headers: { Authorization: "Bearer valid-token" } });
    expect(mismatch.status).toBe(404);
    expect(await mismatch.json()).toEqual({ error: "case_not_found" });
  });

  it("records consent revocation as a new event, never an update", async () => {
    const { app, appendConsentEvent } = createTestApi({ casesEnabled: true });
    const response = await app.request(
      `http://localhost/v1/tenants/${tenantId}/cases/${caseId}/consents`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "consent-key-000001"
        },
        body: JSON.stringify({ scope: "secondary_learning", decision: "revoked" })
      }
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: "recorded" });
    expect(appendConsentEvent).toHaveBeenCalledWith(
      "principal-1", tenantId, caseId,
      { scope: "secondary_learning", decision: "revoked" },
      "consent-key-000001", expect.stringMatching(/^[0-9a-f]{64}$/), "test-v1"
    );
  });

  it("routes salon-record revocation through the dedicated retention endpoint", async () => {
    const { app, appendConsentEvent } = createTestApi({ casesEnabled: true });
    const response = await app.request(
      `http://localhost/v1/tenants/${tenantId}/cases/${caseId}/consents`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "consent-key-000002"
        },
        body: JSON.stringify({ scope: "salon_record", decision: "revoked" })
      }
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "salon_record_revocation_requires_retention_endpoint"
    });
    expect(appendConsentEvent).not.toHaveBeenCalled();
  });

  it("rejects browser origins outside the explicit allow-list", async () => {
    const { app } = createTestApi();
    const response = await app.request("/health/live", {
      headers: { Origin: "https://untrusted.example" }
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "origin_not_allowed" });
  });

  it("sets exact-origin CORS headers for an allowed frontend", async () => {
    const { app } = createTestApi();
    const response = await app.request("/health/live", {
      headers: { Origin: "http://localhost:5173" }
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
    expect(response.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });

  it("allows only explicit request headers during preflight", async () => {
    const { app } = createTestApi();
    const response = await app.request("/v1/me", {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization, idempotency-key"
      }
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
    expect(response.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
    expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Authorization, Content-Type, Idempotency-Key");
  });
  it("keeps retention deletion independently gated from case storage", async () => {
    const { app, deleteServiceCaseForRetention } = createTestApi({ casesEnabled: false });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/retention-deletion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "retention-delete-key-01"
        }
      }
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "retention_deletion_disabled" });
    expect(deleteServiceCaseForRetention).not.toHaveBeenCalled();
  });

  it("revokes salon-record consent and deletes through the gated idempotent boundary", async () => {
    const { app, deleteServiceCaseForRetention } = createTestApi({
      casesEnabled: false,
      retentionDeletionEnabled: true
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/retention-deletion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "retention-delete-key-01"
        }
      }
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "deleted",
      consent: { scope: "salon_record", decision: "revoked" }
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(deleteServiceCaseForRetention).toHaveBeenCalledWith(
      "principal-1", tenantId, caseId, "retention-delete-key-01",
      expect.stringMatching(/^[0-9a-f]{64}$/)
    );
  });

  it("rejects conflicting retention deletion retries", async () => {
    const { app, deleteServiceCaseForRetention } = createTestApi({ retentionDeletionEnabled: true });
    deleteServiceCaseForRetention.mockResolvedValueOnce("conflict");
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/retention-deletion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "retention-delete-key-02"
        }
      }
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "idempotency_conflict" });
  });

  it("does not reveal an inaccessible retention target", async () => {
    const { app, deleteServiceCaseForRetention } = createTestApi({ retentionDeletionEnabled: true });
    deleteServiceCaseForRetention.mockResolvedValueOnce("not_found");
    const response = await app.request(
      `/v1/tenants/${tenantId}/cases/${caseId}/retention-deletion`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Idempotency-Key": "retention-delete-key-03"
        }
      }
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "case_not_found" });
  });

  it("rejects a create replay after retention deletion", async () => {
    const { app, createServiceCase } = createTestApi({ casesEnabled: true });
    createServiceCase.mockResolvedValueOnce({ kind: "retired", record: null });
    const response = await app.request(caseRequest());
    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: "case_retention_deleted" });
  });


  it("keeps all learning governance routes disabled by default", async () => {
    const { app, readTenantLearningGovernance, recordTenantLearningParticipation } = createTestApi();
    const read = await app.request(`/v1/tenants/${tenantId}/learning-governance`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    const write = await app.request(`/v1/tenants/${tenantId}/learning-participation`, {
      method: "POST",
      headers: {
        Authorization: "Bearer valid-token",
        "Content-Type": "application/json",
        "Idempotency-Key": "learning-participation-01"
      },
      body: JSON.stringify({ decision: "granted" })
    });
    expect(read.status).toBe(503);
    expect(write.status).toBe(503);
    expect(readTenantLearningGovernance).not.toHaveBeenCalled();
    expect(recordTenantLearningParticipation).not.toHaveBeenCalled();
  });

  it("reads only the minimal tenant governance projection and disables caching", async () => {
    const { app, readTenantLearningGovernance } = createTestApi({ learningGovernanceEnabled: true });
    const response = await app.request(`/v1/tenants/${tenantId}/learning-governance`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      governance: {
        participation: {
          decision: "granted",
          agreementVersion: "agreement-test-v1",
          decidedAt: "2026-11-29T12:00:00.000Z"
        },
        jurisdiction: {
          code: "JO",
          declaredAt: "2026-11-29T12:05:00.000Z",
          approval: null
        }
      }
    });
    expect(readTenantLearningGovernance).toHaveBeenCalledWith("principal-1", tenantId);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects governance reads without identity and hides inaccessible tenants", async () => {
    const { app, readTenantLearningGovernance } = createTestApi({ learningGovernanceEnabled: true });
    const unauthenticated = await app.request(`/v1/tenants/${tenantId}/learning-governance`);
    readTenantLearningGovernance.mockResolvedValueOnce(null);
    const inaccessible = await app.request(`/v1/tenants/${tenantId}/learning-governance`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(unauthenticated.status).toBe(401);
    expect(inaccessible.status).toBe(404);
    expect(await inaccessible.json()).toEqual({ error: "tenant_not_found" });
  });

  it("requires server-configured agreement version and rejects browser-selected versions", async () => {
    const missingVersion = createTestApi({
      learningGovernanceEnabled: true,
      learningParticipationAgreementVersion: null
    });
    const missing = await missingVersion.app.request(
      `/v1/tenants/${tenantId}/learning-participation`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-participation-02"
        },
        body: JSON.stringify({ decision: "granted" })
      }
    );
    const { app, recordTenantLearningParticipation } = createTestApi({
      learningGovernanceEnabled: true
    });
    const clientVersion = await app.request(
      `/v1/tenants/${tenantId}/learning-participation`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-participation-03"
        },
        body: JSON.stringify({ decision: "granted", agreementVersion: "client-v99" })
      }
    );
    expect(missing.status).toBe(503);
    expect(clientVersion.status).toBe(400);
    expect(recordTenantLearningParticipation).not.toHaveBeenCalled();
  });

  it("records owner/admin participation through the database boundary with server agreement and idempotency", async () => {
    const { app, recordTenantLearningParticipation } = createTestApi({
      learningGovernanceEnabled: true,
      learningParticipationAgreementVersion: "agreement-v7"
    });
    const response = await app.request(
      `/v1/tenants/${tenantId}/learning-participation`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-participation-04"
        },
        body: JSON.stringify({ decision: "granted" })
      }
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: "recorded" });
    expect(recordTenantLearningParticipation).toHaveBeenCalledWith(
      "principal-1", tenantId, "granted", "agreement-v7",
      "learning-participation-04", expect.stringMatching(/^[0-9a-f]{64}$/)
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("maps participation idempotency conflict and unauthorized tenant results", async () => {
    const { app, recordTenantLearningParticipation } = createTestApi({
      learningGovernanceEnabled: true
    });
    recordTenantLearningParticipation.mockResolvedValueOnce("conflict");
    const conflict = await app.request(
      `/v1/tenants/${tenantId}/learning-participation`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-participation-05"
        },
        body: JSON.stringify({ decision: "denied" })
      }
    );
    recordTenantLearningParticipation.mockResolvedValueOnce("not_found");
    const notFound = await app.request(
      `/v1/tenants/${tenantId}/learning-participation`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-participation-06"
        },
        body: JSON.stringify({ decision: "denied" })
      }
    );
    expect(conflict.status).toBe(409);
    expect(notFound.status).toBe(404);
  });

  it("records or clears a jurisdiction declaration without granting legal approval", async () => {
    const { app, recordTenantLearningJurisdiction } = createTestApi({
      learningGovernanceEnabled: true
    });
    const request = (jurisdictionCode: string | null, key: string) => app.request(
      `/v1/tenants/${tenantId}/learning-jurisdiction`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": key
        },
        body: JSON.stringify({ jurisdictionCode })
      }
    );
    const set = await request("JO", "learning-jurisdiction-01");
    const clear = await request(null, "learning-jurisdiction-02");
    expect(set.status).toBe(201);
    expect(clear.status).toBe(201);
    expect(recordTenantLearningJurisdiction).toHaveBeenNthCalledWith(
      1, "principal-1", tenantId, "JO", "learning-jurisdiction-01",
      expect.stringMatching(/^[0-9a-f]{64}$/)
    );
    expect(recordTenantLearningJurisdiction).toHaveBeenNthCalledWith(
      2, "principal-1", tenantId, null, "learning-jurisdiction-02",
      expect.stringMatching(/^[0-9a-f]{64}$/)
    );
  });

  it("rejects invalid jurisdiction codes and unknown governance fields", async () => {
    const { app, recordTenantLearningJurisdiction } = createTestApi({
      learningGovernanceEnabled: true
    });
    const invalid = await app.request(
      `/v1/tenants/${tenantId}/learning-jurisdiction`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-jurisdiction-03"
        },
        body: JSON.stringify({ jurisdictionCode: "jo" })
      }
    );
    const forgedApproval = await app.request(
      `/v1/tenants/${tenantId}/learning-jurisdiction`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
          "Idempotency-Key": "learning-jurisdiction-04"
        },
        body: JSON.stringify({ jurisdictionCode: "JO", approvalVersion: "approved-v1" })
      }
    );
    expect(invalid.status).toBe(400);
    expect(forgedApproval.status).toBe(400);
    expect(recordTenantLearningJurisdiction).not.toHaveBeenCalled();
  });

  it("lists only the tenant's pseudonymous client summaries behind the case-storage gate", async () => {
    const { app, listTenantClients } = createTestApi({ casesEnabled: true });
    const response = await app.request(`/v1/tenants/${tenantId}/clients?limit=10`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      clients: [{
        clientRef: "client-ref-000001",
        serviceCount: 3,
        firstRecordedAt: "2026-11-20T12:00:00.000000Z",
        lastRecordedAt: "2026-11-29T12:00:00.000000Z"
      }],
      nextCursor: null
    });
    expect(listTenantClients).toHaveBeenCalledWith("principal-1", tenantId, 10, null);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("fails closed for client directory without case storage", async () => {
    const { app, listTenantClients } = createTestApi();
    const response = await app.request(`/v1/tenants/${tenantId}/clients`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "case_storage_disabled" });
    expect(listTenantClients).not.toHaveBeenCalled();
  });

  it("rejects invalid client directory pagination before database access", async () => {
    const { app, listTenantClients } = createTestApi({ casesEnabled: true });
    const invalidSize = await app.request(`/v1/tenants/${tenantId}/clients?limit=1000`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    const invalidCursor = await app.request(`/v1/tenants/${tenantId}/clients?cursor=bad`, {
      headers: { Authorization: "Bearer valid-token" }
    });
    expect(invalidSize.status).toBe(400);
    expect(await invalidSize.json()).toEqual({ error: "invalid_page_size" });
    expect(invalidCursor.status).toBe(400);
    expect(await invalidCursor.json()).toEqual({ error: "invalid_page_cursor" });
    expect(listTenantClients).not.toHaveBeenCalled();
  });

});


describe("trusted diagnosis decision API boundary", () => {
  const diagnosis = {
    schemaVersion: 2,
    service: "fullColor",
    currentSwatchId: "elgon-5",
    targetSwatchId: "elgon-7.1",
    length: "medium",
    density: "medium",
    zones: {
      roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5", greyPercent: 20, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
      midLengths: { naturalLevel: null, artificialLevel: 5, shadeCode: "5", greyPercent: 10, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
      ends: { naturalLevel: null, artificialLevel: 6, shadeCode: "6", greyPercent: 0, porosity: "low", condition: "healthy", pigmentObservation: { dominantFamily: "yellow", intensity: "subtle" }, resistantOrCoarse: false }
    },
    chemicalHistory: {
      entries: [{ treatment: "permanentColor", occurredAt: "2026-06-01", details: "Previous color" }],
      completeness: "complete"
    },
    strandTest: "passed",
    allergyAlertTest: {
      status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04",
      testedProductRef: "product-ref", instructionSourceRef: "instruction-ref", instructionsFollowed: true
    },
    scalpAssessment: "normal",
    assessmentLighting: "standardized",
    notes: ""
  };

  const request = (body: unknown, token = "valid-token") => new Request(
    `http://localhost/v1/tenants/${tenantId}/diagnosis-decisions/preview`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }
  );

  it("returns not_configured for the empty mapping registry under exact manufacturer-confirmed scope", async () => {
    const { app, resolveTenantCatalogContext } = createTestApi({
      catalogMappingBasis: "manufacturer_confirmation",
      catalogMarketCode: "IT"
    });
    const response = await app.request(request({ diagnosis }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(resolveTenantCatalogContext).toHaveBeenCalledWith("principal-1", tenantId);
    expect(result.diagnosisClaimMapping).toEqual({
      status: "not_configured",
      reasonCodes: ["no_diagnosis_claim_mappings_configured"],
      matchingProposalCount: 0,
      unresolvedDiagnosisFields: [],
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    expect(result.decision.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(result.decision.formulaGenerationAllowed).toBe(false);
    expect(result.decision.chemicalExecutionAllowed).toBe(false);
    expect(result.persisted).toBe(false);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("accepts legacy diagnosis zones but treats absent pigment observations as unresolved", async () => {
    const legacyDiagnosis = {
      ...diagnosis,
      zones: {
        roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5", greyPercent: 20, porosity: "medium", condition: "healthy", resistantOrCoarse: false },
        midLengths: { naturalLevel: null, artificialLevel: 5, shadeCode: "5", greyPercent: 10, porosity: "medium", condition: "healthy", resistantOrCoarse: false },
        ends: { naturalLevel: null, artificialLevel: 6, shadeCode: "6", greyPercent: 0, porosity: "low", condition: "healthy", resistantOrCoarse: false }
      }
    };
    const { app } = createTestApi();
    const response = await app.request(request({ diagnosis: legacyDiagnosis }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.decision.diagnosisAssessment.issues).toContainEqual(expect.objectContaining({
      code: "zone_pigment_unclear",
      field: "zones.roots.pigmentObservation"
    }));
    expect(result.decision.formulaGenerationAllowed).toBe(false);
    expect(result.decision.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects unsupported pigment families at the authenticated API boundary", async () => {
    const malformedDiagnosis = {
      ...diagnosis,
      zones: {
        ...diagnosis.zones,
        roots: {
          ...diagnosis.zones.roots,
          pigmentObservation: { dominantFamily: "teal", intensity: "strong" }
        }
      }
    };
    const { app } = createTestApi();
    const response = await app.request(request({ diagnosis: malformedDiagnosis }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_diagnosis" });
  });

  it.each(["ombre", "foilyage"] as const)(
    "accepts the %s service through the authenticated diagnosis API without enabling execution",
    async (service) => {
      const { app } = createTestApi();
      const response = await app.request(request({ diagnosis: { ...diagnosis, service } }));
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.decision.status).toBe("MORE_INFORMATION_REQUIRED");
      expect(result.persisted).toBe(false);
      expect(result.formulaGenerationAllowed).toBe(false);
      expect(result.chemicalExecutionAllowed).toBe(false);
    }
  );

  it("uses server-owned date and unresolved evidence; it never grants formula or chemical execution", async () => {
    const { app, resolveEvidenceScopeReadiness, resolveTenantCatalogContext } = createTestApi();
    const response = await app.request(request({ diagnosis }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.assessmentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.evidenceResolution.status).toBe("mapping_confirmation_required");
    expect(result.evidenceResolution.diagnosisClaimMapping).toBe("not_configured");
    expect(result.diagnosisClaimMapping.status).toBe("scope_unavailable");
    expect(result.diagnosisClaimMapping.unresolvedDiagnosisFields).toEqual([]);
    expect(result.diagnosisClaimMapping.formulaGenerationAllowed).toBe(false);
    expect(result.diagnosisClaimMapping.chemicalExecutionAllowed).toBe(false);
    expect(result.evidenceResolution.market).toBe("JO");
    expect(result.evidenceResolution.mappingBasis).toBe("project_owner_attestation");
    expect(resolveTenantCatalogContext).toHaveBeenCalledWith("principal-1", tenantId);
    expect(resolveEvidenceScopeReadiness).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId, marketCode: "JO" }),
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/)
    );
    expect(result.decision.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(result.decision.formulaGenerationAllowed).toBe(false);
    expect(result.decision.chemicalExecutionAllowed).toBe(false);
    expect(result.persisted).toBe(false);
  });

  it("does not promote product-line scope readiness into diagnosis-specific verification", async () => {
    const { app, resolveEvidenceScopeReadiness } = createTestApi();
    resolveEvidenceScopeReadiness.mockResolvedValueOnce({
      status: "scope_verified",
      market: "IT",
      productLine: "Moda&Styling",
      mappingBasis: "manufacturer_confirmation",
      evaluatedClaimCount: 15,
      verifiedClaimCount: 15,
      blockedClaimCount: 0,
      reviewerIdentityUnverifiedCount: 0,
      unestablishedMarketClaimCount: 0,
      diagnosisClaimMapping: "not_configured",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    const response = await app.request(request({ diagnosis }));
    const result = await response.json();

    expect(result.evidenceResolution.status).toBe("scope_verified");
    expect(result.decision.status).toBe("MORE_INFORMATION_REQUIRED");
    expect(result.decision.formulaGenerationAllowed).toBe(false);
    expect(result.decision.chemicalExecutionAllowed).toBe(false);
  });

  it.each([
    { diagnosis, evidenceStatus: "verified" },
    { diagnosis, asOfDate: "2026-06-10" },
    { diagnosis, claimIds: ["CLM-MODA-ROOTS-TIME"] },
    { diagnosis, market: "IT", productLine: "Moda&Styling" },
    { diagnosis, mappingId: "D2C-JO-MODA-001" },
    { diagnosis, mappingIds: ["D2C-JO-MODA-001"] },
    { diagnosis, reviewStatus: "approved" },
    { diagnosis, reviewerApproved: true },
    { diagnosis, reviewerCredentialVerified: true },
    { diagnosis, diagnosisClaimMapping: { status: "approved", claimIds: ["CLM-MODA-ROOTS-TIME"] } },
    { diagnosis, evidenceResolution: { status: "scope_verified" } }
  ])("rejects client-supplied trust metadata", async (body) => {
    const { app, resolveEvidenceScopeReadiness, resolveTenantCatalogContext } = createTestApi();
    const response = await app.request(request(body));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_diagnosis_decision_request" });
    expect(resolveTenantCatalogContext).not.toHaveBeenCalled();
    expect(resolveEvidenceScopeReadiness).not.toHaveBeenCalled();
  });

  it("rejects mapping and approval metadata nested inside diagnosis", async () => {
    const { app, resolveEvidenceScopeReadiness, resolveTenantCatalogContext } = createTestApi();
    const forgedDiagnosis = {
      ...diagnosis,
      mappingId: "D2C-JO-MODA-001",
      claimIds: ["CLM-MODA-ROOTS-TIME"],
      market: "IT",
      productLine: "Moda&Styling",
      reviewStatus: "approved",
      evidenceStatus: "verified"
    };
    const response = await app.request(request({ diagnosis: forgedDiagnosis }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_diagnosis" });
    expect(resolveTenantCatalogContext).not.toHaveBeenCalled();
    expect(resolveEvidenceScopeReadiness).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated callers before evaluating diagnosis", async () => {
    const { app } = createTestApi();
    const response = await app.request(request({ diagnosis }, "invalid-token"));
    expect(response.status).toBe(401);
  });

  it("fails closed for malformed diagnosis payloads", async () => {
    const { app } = createTestApi();
    const response = await app.request(request({ diagnosis: { ...diagnosis, schemaVersion: 3 } }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_diagnosis" });
  });

});

describe("consultation create/read API boundary", () => {
  const diagnosis = {
    schemaVersion: 2,
    service: "fullColor",
    currentSwatchId: "elgon-5",
    targetSwatchId: "elgon-7.1",
    length: "medium",
    density: "medium",
    zones: {
      roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5", greyPercent: 20, porosity: "medium", condition: "healthy", resistantOrCoarse: false },
      midLengths: { naturalLevel: null, artificialLevel: 5, shadeCode: "5", greyPercent: 10, porosity: "medium", condition: "healthy", resistantOrCoarse: false },
      ends: { naturalLevel: null, artificialLevel: 6, shadeCode: "6", greyPercent: 0, porosity: "low", condition: "healthy", resistantOrCoarse: false }
    },
    chemicalHistory: {
      entries: [{ treatment: "permanentColor", occurredAt: "2026-06-01", details: "Free-text history must not be stored" }],
      completeness: "complete"
    },
    strandTest: "passed",
    allergyAlertTest: {
      status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04",
      testedProductRef: "private-product-ref", instructionSourceRef: "private-instruction-ref",
      instructionsFollowed: true
    },
    scalpAssessment: "normal",
    assessmentLighting: "standardized",
    notes: "Private consultation note must not be persisted"
  };

  function consultationRequest(body: unknown, token = "valid-token") {
    return new Request(`http://localhost/v1/tenants/${tenantId}/consultations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Idempotency-Key": "consultation-key-00001"
      },
      body: JSON.stringify(body)
    });
  }

  it("keeps consultation persistence disabled by default", async () => {
    const { app, createConsultationCase } = createTestApi();
    const response = await app.request(consultationRequest({
      clientRef: "client-consult-0001",
      diagnosis,
      consents: { salonRecord: "granted", secondaryLearning: "denied" }
    }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "consultations_disabled" });
    expect(createConsultationCase).not.toHaveBeenCalled();
  });

  it("creates a minimized consultation using server-derived market and policy", async () => {
    const { app, createConsultationCase } = createTestApi({ consultationsEnabled: true });
    const response = await app.request(consultationRequest({
      clientRef: "client-consult-0001",
      diagnosis,
      consents: { salonRecord: "granted", secondaryLearning: "denied" }
    }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      consultation: storedConsultation,
      status: "created",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    const input = createConsultationCase.mock.calls[0]?.[2];
    expect(input?.market).toBe("JO");
    expect(input?.serviceKey).toBe("fullColor");
    expect(input?.diagnosisSnapshot).not.toHaveProperty("notes");
    expect(input?.diagnosisSnapshot.chemicalHistory).toEqual({
      entries: [{ treatment: "permanentColor" }],
      completeness: "complete"
    });
    expect(input?.diagnosisSnapshot.allergyAlertTest).toEqual({
      status: "noReaction",
      instructionsFollowed: true
    });
    expect(JSON.stringify(input?.diagnosisSnapshot)).not.toContain("Free-text history");
    expect(JSON.stringify(input?.diagnosisSnapshot)).not.toContain("private-product-ref");
    expect(createConsultationCase.mock.calls[0]?.[5]).toBe("consultation-test-v1");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("requires explicit salon-record consent and a separate learning choice", async () => {
    const { app, createConsultationCase } = createTestApi({ consultationsEnabled: true });
    const response = await app.request(consultationRequest({
      clientRef: "client-consult-0001",
      diagnosis,
      consents: { salonRecord: "denied", secondaryLearning: "denied" }
    }));
    expect(response.status).toBe(400);
    expect(createConsultationCase).not.toHaveBeenCalled();
  });

  it("does not accept client-selected market or service metadata", async () => {
    const { app, createConsultationCase } = createTestApi({ consultationsEnabled: true });
    const response = await app.request(consultationRequest({
      clientRef: "client-consult-0001",
      diagnosis,
      consents: { salonRecord: "granted", secondaryLearning: "denied" },
      market: "IT",
      serviceKey: "forged-service"
    }));
    expect(response.status).toBe(400);
    expect(createConsultationCase).not.toHaveBeenCalled();
  });

  it("rejects unsupported tenant markets without attempting persistence", async () => {
    const { app, createConsultationCase } = createTestApi({
      consultationsEnabled: true,
      catalogMarketCode: "LB"
    });
    const response = await app.request(consultationRequest({
      clientRef: "client-consult-0001",
      diagnosis,
      consents: { salonRecord: "granted", secondaryLearning: "denied" }
    }));
    expect(response.status).toBe(409);
    expect(createConsultationCase).not.toHaveBeenCalled();
  });

  it("restores a tenant-scoped consultation without caching private data", async () => {
    const { app, getConsultationCase } = createTestApi({ consultationsEnabled: true });
    const response = await app.request(
      `/v1/tenants/${tenantId}/consultations/${storedConsultation.id}`,
      { headers: { Authorization: "Bearer valid-token" } }
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ consultation: storedConsultation });
    expect(getConsultationCase).toHaveBeenCalledWith(
      "principal-1", tenantId, storedConsultation.id
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects unauthenticated consultation creation before database access", async () => {
    const { app, resolveTenantMembership, createConsultationCase } = createTestApi({
      consultationsEnabled: true
    });
    const response = await app.request(consultationRequest({
      clientRef: "client-consult-0001",
      diagnosis,
      consents: { salonRecord: "granted", secondaryLearning: "denied" }
    }, "invalid-token"));
    expect(response.status).toBe(401);
    expect(resolveTenantMembership).not.toHaveBeenCalled();
    expect(createConsultationCase).not.toHaveBeenCalled();
  });
});



describe("authenticated Oxi-Cream artifact transcription API boundary", () => {
  const endpoint = "/v1/evidence/artifacts/oxi-cream/transcription-events";
  const request = (
    body: unknown,
    token = "valid-token",
    idempotencyKey = "artifact-transcription-test-001"
  ) => new Request(`http://localhost${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify(body)
  });

  it("binds the transcriber reference to the verified principal and fixed manifest locator", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const response = await app.request(request({
      reviewerRef: "reviewer:transcriber-test-001",
      cellId: "NL-2-DL-3",
      printedContent: "3% / 10 Vol"
    }));

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      eventId: "AREV-11111111-2222-4333-8444-555555555555",
      status: "transcription_claim_recorded",
      transcriptionStatus: "TRANSCRIBED",
      independentReviewStatus: "NOT_REVIEWED",
      reviewerIdentityStatus: "REVIEWER_IDENTITY_AND_SCOPE_CHECK_PASSED",
      reviewMethod: "SELF_ATTESTED_ORIGINAL_ARTIFACT_VISUAL_INSPECTION",
      technicalInterpretation: null,
      executionStatus: "not_executable",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    expect(recordArtifactTranscriptionEvent).toHaveBeenCalledWith(expect.objectContaining({
      sourceId: "SRC-ELGON-MODA-ITALY-PDF",
      sourceArtifactSha256: "c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e",
      productLineId: "Moda&Styling",
      sourceMarketCode: "IT",
      pageNumber: 12,
      sectionName: "Oxi-Cream selector",
      cellId: "NL-2-DL-3",
      naturalLevel: 2,
      desiredLift: 3,
      printedContent: "3% / 10 Vol",
      reviewerRef: "reviewer:transcriber-test-001",
      identityIssuer: "https://identity.example",
      identitySubjectRef: "subject:principal-1",
      idempotencyKey: "artifact-transcription-test-001",
      requestFingerprint: expect.stringMatching(/^[a-f0-9]{64}$/)
    }));
  });

  it("rejects unauthenticated callers before invoking the writer", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const response = await app.request(request({
      reviewerRef: "reviewer:transcriber-test-001",
      cellId: "NL-1-DL-1",
      printedContent: "3% / 10 Vol"
    }, "invalid-token"));
    expect(response.status).toBe(401);
    expect(recordArtifactTranscriptionEvent).not.toHaveBeenCalled();
  });

  it("rejects missing idempotency, unknown cells, and client-supplied trust metadata", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const body = {
      reviewerRef: "reviewer:transcriber-test-001",
      cellId: "NL-1-DL-1",
      printedContent: "3% / 10 Vol",
      reviewerRole: "independent_reviewer"
    };
    const forgedRole = await app.request(request(body));
    const unknownCell = await app.request(request({
      reviewerRef: "reviewer:transcriber-test-001",
      cellId: "NL-10-DL-1",
      printedContent: "3% / 10 Vol"
    }));
    const missingKey = await app.request(new Request(`http://localhost${endpoint}`, {
      method: "POST",
      headers: { Authorization: "Bearer valid-token", "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewerRef: "reviewer:transcriber-test-001",
        cellId: "NL-1-DL-1",
        printedContent: "3% / 10 Vol"
      })
    }));
    expect(forgedRole.status).toBe(400);
    expect(unknownCell.status).toBe(400);
    expect(missingKey.status).toBe(400);
    expect(recordArtifactTranscriptionEvent).not.toHaveBeenCalled();
  });

  it("maps database authorization and idempotency outcomes without promotion", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const body = {
      reviewerRef: "reviewer:transcriber-test-001",
      cellId: "NL-1-DL-1",
      printedContent: "3% / 10 Vol"
    };

    recordArtifactTranscriptionEvent.mockResolvedValueOnce({ kind: "forbidden" });
    expect((await app.request(request(body))).status).toBe(403);

    recordArtifactTranscriptionEvent.mockResolvedValueOnce({ kind: "conflict" });
    expect((await app.request(request(body, "valid-token", "artifact-transcription-test-002"))).status).toBe(409);

    recordArtifactTranscriptionEvent.mockResolvedValueOnce({ kind: "invalid" });
    expect((await app.request(request(body, "valid-token", "artifact-transcription-test-003"))).status).toBe(400);

    recordArtifactTranscriptionEvent.mockRejectedValueOnce(new Error("database unavailable"));
    expect((await app.request(request(body, "valid-token", "artifact-transcription-test-004"))).status).toBe(503);
  });
});
