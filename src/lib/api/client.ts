import { ApiClientError } from "./api-client-error.js";
import { createClientDirectoryReader } from "./client-directory-api.js";
import { parseServiceCaseSummary, type ServiceCaseSummary } from "./service-case-summary.js";
import { createLearningInsightsReader } from "./learning-insights-client.js";
import { createDiagnosisPreviewReader } from "./diagnosis-preview-client.js";
export type { ServiceCaseSummary } from "./service-case-summary.js";
export { ApiClientError };
export type { ClientDirectoryPage, ClientSummary } from "./client-directory-contract.js";

export type MembershipRole = "owner" | "admin" | "colorist" | "assistant" | "viewer";

export interface TenantMembership {
  tenantId: string;
  tenantName: string;
  role: MembershipRole;
}

export interface CurrentUser {
  subject: string;
  memberships: TenantMembership[];
}

export type AccessTokenProvider = () => Promise<string | null>;

export interface CaseConsentDecision {
  scope: "salon_record" | "secondary_learning" | "photography";
  decision: "granted" | "denied";
}

export interface CreateServiceCaseInput {
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  consents: readonly CaseConsentDecision[];
}

export interface StoredServiceCase {
  id: string;
  tenantId: string;
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  caseVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  createdAt: string;
  consents: readonly {
    scope: "salon_record" | "secondary_learning" | "photography";
    decision: "granted" | "denied" | "revoked";
    policyVersion: string;
    decidedAt: string;
  }[];
}

export interface ServiceCasePage {
  cases: ServiceCaseSummary[];
  nextCursor: string | null;
}

export interface RetentionDeletionResult {
  status: "deleted" | "already_deleted";
  consentRevoked: true;
}

const membershipRoles = new Set<MembershipRole>([
  "owner", "admin", "colorist", "assistant", "viewer"
]);

function resolveApiBaseUrl(value: string | undefined): URL {
  if (!value) throw new Error("Missing VITE_COLORIST_API_URL configuration");
  const url = new URL(value);
  const localHttp = url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1");

  if (url.protocol !== "https:" && !localHttp) {
    throw new Error("Colorist API URL must use HTTPS outside localhost");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Colorist API URL must not contain credentials, query, or hash");
  }
  url.pathname = url.pathname.replace(/\/$/, "");
  return url;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCurrentUser(value: unknown): CurrentUser {
  if (!isRecord(value) || typeof value.subject !== "string" ||
      value.subject.length < 1 || value.subject.length > 200 ||
      !Array.isArray(value.memberships)) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }

  const memberships = value.memberships.map((item): TenantMembership => {
    if (!isRecord(item) || typeof item.tenantId !== "string" ||
        typeof item.tenantName !== "string" || typeof item.role !== "string" ||
        !membershipRoles.has(item.role as MembershipRole)) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return {
      tenantId: item.tenantId,
      tenantName: item.tenantName,
      role: item.role as MembershipRole
    };
  });

  return { subject: value.subject, memberships };
}

function parseStoredServiceCase(value: unknown, expectedTenantId: string): StoredServiceCase {
  if (!isRecord(value) || typeof value.id !== "string" ||
      value.tenantId !== expectedTenantId || typeof value.clientRef !== "string" ||
      typeof value.serviceKey !== "string" ||
      typeof value.schemaVersion !== "number" || !Number.isInteger(value.schemaVersion) ||
      typeof value.caseVersion !== "number" || !Number.isInteger(value.caseVersion) ||
      !isRecord(value.diagnosis) || !isRecord(value.plannedSnapshot) ||
      !isRecord(value.actualWork) || !isRecord(value.observedResult) ||
      typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      !Array.isArray(value.consents)) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  const consents = value.consents.map((consent) => {
    if (!isRecord(consent) ||
        !["salon_record", "secondary_learning", "photography"].includes(String(consent.scope)) ||
        !["granted", "denied", "revoked"].includes(String(consent.decision)) ||
        typeof consent.policyVersion !== "string" ||
        typeof consent.decidedAt !== "string" || !Number.isFinite(Date.parse(consent.decidedAt))) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return {
      scope: consent.scope as StoredServiceCase["consents"][number]["scope"],
      decision: consent.decision as StoredServiceCase["consents"][number]["decision"],
      policyVersion: consent.policyVersion,
      decidedAt: consent.decidedAt
    };
  });
  return {
    id: value.id,
    tenantId: value.tenantId,
    clientRef: value.clientRef,
    serviceKey: value.serviceKey,
    schemaVersion: value.schemaVersion,
    caseVersion: value.caseVersion,
    diagnosis: value.diagnosis,
    plannedSnapshot: value.plannedSnapshot,
    actualWork: value.actualWork,
    observedResult: value.observedResult,
    createdAt: value.createdAt,
    consents
  };
}

function parseServiceCasePage(value: unknown, expectedTenantId: string): ServiceCasePage {
  if (!isRecord(value) || !Array.isArray(value.cases) ||
      !(value.nextCursor === null || typeof value.nextCursor === "string")) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  return { cases: value.cases.map((item) => parseServiceCaseSummary(item, expectedTenantId)), nextCursor: value.nextCursor };
}

function parseRetentionDeletionResult(value: unknown): RetentionDeletionResult {
  if (!isRecord(value) ||
      !["deleted", "already_deleted"].includes(String(value.status)) ||
      !isRecord(value.consent) ||
      value.consent.scope !== "salon_record" ||
      value.consent.decision !== "revoked") {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  return {
    status: value.status as RetentionDeletionResult["status"],
    consentRevoked: true
  };
}

function parseCreatedServiceCase(value: unknown, expectedTenantId: string): StoredServiceCase {
  if (!isRecord(value) || !("case" in value)) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  return parseStoredServiceCase(value.case, expectedTenantId);
}

function validateCreateServiceCaseInput(value: CreateServiceCaseInput): void {
  if (!isRecord(value) || typeof value.clientRef !== "string" ||
      !/^[A-Za-z0-9._:-]{8,120}$/.test(value.clientRef) ||
      typeof value.serviceKey !== "string" || value.serviceKey.trim().length < 1 ||
      value.serviceKey.length > 100 || typeof value.schemaVersion !== "number" ||
      !Number.isInteger(value.schemaVersion) || value.schemaVersion < 1 ||
      !isRecord(value.diagnosis) || !isRecord(value.plannedSnapshot) ||
      !isRecord(value.actualWork) || !isRecord(value.observedResult) ||
      !Array.isArray(value.consents) || value.consents.length !== 3) {
    throw new ApiClientError("Invalid service case", 400, "invalid_service_case");
  }
  const validConsents = value.consents.every((consent) =>
    isRecord(consent) &&
    ["salon_record", "secondary_learning", "photography"].includes(String(consent.scope)) &&
    ["granted", "denied"].includes(String(consent.decision))
  );
  if (!validConsents) {
    throw new ApiClientError("Invalid service case consent", 400, "invalid_service_case");
  }
  const scopes = new Set(value.consents.map((consent) => consent.scope));
  if (scopes.size !== 3 ||
      !value.consents.some((consent) => consent.scope === "salon_record" && consent.decision === "granted")) {
    throw new ApiClientError("Invalid service case consent", 400, "invalid_service_case");
  }
}

export function createColoristApiClient(
  apiBaseUrl: string | undefined,
  getAccessToken: AccessTokenProvider,
  fetchImplementation: typeof fetch = fetch
) {
  const baseUrl = resolveApiBaseUrl(apiBaseUrl);

  async function request<T>(
    path: string,
    parse: (value: unknown) => T,
    init: RequestInit = {}
  ): Promise<T> {
    const token = await getAccessToken();
    if (!token) throw new ApiClientError("Authentication required", 401, "unauthorized");

    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${token}`);
    if (init.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetchImplementation(new URL(path, baseUrl), {
      ...init,
      method: init.method ?? "GET",
      headers,
      cache: "no-store",
      credentials: "omit",
      redirect: "error"
    });

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }

    if (!response.ok) {
      const code = isRecord(payload) && typeof payload.error === "string"
        ? payload.error : "request_failed";
      throw new ApiClientError(
        response.status === 401 ? "Authentication required" : "API request failed",
        response.status,
        code
      );
    }
    return parse(payload);
  }

  const getClientDirectory = createClientDirectoryReader(request);
  const getGlobalLearningInsights = createLearningInsightsReader(request);
  const previewDiagnosisDecision = createDiagnosisPreviewReader(request);

  async function getServiceCaseHistory(
    tenantId: string,
    limit = 20,
    cursor: string | null = null
  ): Promise<ServiceCasePage> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new ApiClientError("Invalid page size", 400, "invalid_page_size");
    }
    const query = new URLSearchParams({ limit: String(limit) });
    if (cursor !== null) query.set("cursor", cursor);
    return request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/cases?${query.toString()}`,
      (value) => parseServiceCasePage(value, tenantId)
    );
  }

  async function getClientServiceCaseHistory(
    tenantId: string,
    clientRef: string,
    limit = 20,
    cursor: string | null = null
  ): Promise<ServiceCasePage> {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!/^(?=.*[0-9])(?=.*[-._:])[A-Za-z0-9._:-]{8,120}$/.test(clientRef)) {
      throw new ApiClientError("Invalid client reference", 400, "invalid_client_ref");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new ApiClientError("Invalid page size", 400, "invalid_page_size");
    }
    const query = new URLSearchParams({ limit: String(limit) });
    if (cursor !== null) query.set("cursor", cursor);
    return request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/clients/${encodeURIComponent(clientRef)}/cases?${query.toString()}`,
      (value) => {
        const page = parseServiceCasePage(value, tenantId);
        if (page.cases.some((item) => item.clientRef !== clientRef)) {
          throw new ApiClientError("Invalid API response", 502, "invalid_response");
        }
        return page;
      }
    );
  }

  async function getClientServiceCase(
    tenantId: string,
    clientRef: string,
    caseId: string
  ): Promise<StoredServiceCase> {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!uuidPattern.test(caseId)) {
      throw new ApiClientError("Invalid case", 400, "invalid_case_id");
    }
    if (!/^(?=.*[0-9])(?=.*[-._:])[A-Za-z0-9._:-]{8,120}$/.test(clientRef)) {
      throw new ApiClientError("Invalid client reference", 400, "invalid_client_ref");
    }
    const record = await request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/clients/${encodeURIComponent(clientRef)}/cases/${encodeURIComponent(caseId)}`,
      (value) => parseCreatedServiceCase(value, tenantId)
    );
    if (record.id !== caseId || record.clientRef !== clientRef) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return record;
  }

  async function getServiceCase(
    tenantId: string,
    caseId: string
  ): Promise<StoredServiceCase> {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!uuidPattern.test(caseId)) {
      throw new ApiClientError("Invalid case", 400, "invalid_case_id");
    }
    const record = await request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/cases/${encodeURIComponent(caseId)}`,
      (value) => parseCreatedServiceCase(value, tenantId)
    );
    if (record.id !== caseId) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return record;
  }

  async function createServiceCase(
    tenantId: string,
    input: CreateServiceCaseInput,
    idempotencyKey: string
  ): Promise<StoredServiceCase> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!/^[A-Za-z0-9._:-]{16,160}$/.test(idempotencyKey)) {
      throw new ApiClientError("Invalid idempotency key", 400, "idempotency_key_required");
    }
    validateCreateServiceCaseInput(input);
    return request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/cases`,
      (value) => parseCreatedServiceCase(value, tenantId),
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(input)
      }
    );
  }

  function parseShadowApiResponse(value: unknown): Record<string, unknown> {
    if (!isRecord(value)) throw new ApiClientError("Invalid API response",502,"invalid_response");
    return value;
  }
  async function createShadowCase(
    tenantId:string,payload:Record<string,unknown>,idempotencyKey:string,consultationId:string|null=null
  ):Promise<Record<string,unknown>> {
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId))
      throw new ApiClientError("Invalid tenant",400,"invalid_tenant_id");
    if(!/^[A-Za-z0-9._:-]{16,160}$/.test(idempotencyKey))
      throw new ApiClientError("Invalid idempotency key",400,"idempotency_key_required");
    if(consultationId!==null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(consultationId))
      throw new ApiClientError("Invalid consultation",400,"invalid_consultation_id");
    return request(`/v1/tenants/${encodeURIComponent(tenantId)}/shadow-cases`,parseShadowApiResponse,{
      method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":idempotencyKey},
      body:JSON.stringify({schemaVersion:Object.hasOwn(payload,"expertBaseline")?2:1,consultationId,payload})
    });
  }
  async function appendShadowCaseEvent(
    tenantId:string,caseId:string,eventType:"PACKET_REVEALED"|"EXPERT_BASELINE_CORRECTED"|"EXPERT_DECISION_RECORDED"|"STRAND_RESULT_RECORDED"|"ACTUAL_OUTCOME_RECORDED"|"CASE_ABORTED",
    payload:Record<string,unknown>,idempotencyKey:string
  ):Promise<Record<string,unknown>> {
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId) ||
       !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(caseId))
      throw new ApiClientError("Invalid shadow case",400,"invalid_resource_id");
    if(!/^[A-Za-z0-9._:-]{16,160}$/.test(idempotencyKey))
      throw new ApiClientError("Invalid idempotency key",400,"idempotency_key_required");
    return request(`/v1/tenants/${encodeURIComponent(tenantId)}/shadow-cases/${encodeURIComponent(caseId)}/events`,parseShadowApiResponse,{
      method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":idempotencyKey},
      body:JSON.stringify({eventType,schemaVersion:eventType==="PACKET_REVEALED"||eventType==="EXPERT_BASELINE_CORRECTED"?2:1,payload})
    });
  }
  async function getShadowCase(tenantId:string,caseId:string):Promise<Record<string,unknown>> {
    if(!/^[0-9a-f-]{36}$/i.test(tenantId)||!/^[0-9a-f-]{36}$/i.test(caseId))
      throw new ApiClientError("Invalid shadow case",400,"invalid_resource_id");
    return request(`/v1/tenants/${encodeURIComponent(tenantId)}/shadow-cases/${encodeURIComponent(caseId)}`,parseShadowApiResponse);
  }
  async function listShadowCases(tenantId:string,limit=20):Promise<Record<string,unknown>> {
    if(!/^[0-9a-f-]{36}$/i.test(tenantId)||!Number.isInteger(limit)||limit<1||limit>50)
      throw new ApiClientError("Invalid shadow case query",400,"invalid_request");
    return request(`/v1/tenants/${encodeURIComponent(tenantId)}/shadow-cases?limit=${limit}`,parseShadowApiResponse);
  }
  async function getShadowCaseMetrics(tenantId:string):Promise<Record<string,unknown>> {
    if(!/^[0-9a-f-]{36}$/i.test(tenantId))
      throw new ApiClientError("Invalid tenant",400,"invalid_tenant_id");
    return request(`/v1/tenants/${encodeURIComponent(tenantId)}/shadow-cases/metrics`,parseShadowApiResponse);
  }

  async function deleteServiceCaseForRetention(
    tenantId: string,
    caseId: string,
    idempotencyKey: string
  ): Promise<RetentionDeletionResult> {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!uuidPattern.test(caseId)) {
      throw new ApiClientError("Invalid case", 400, "invalid_case_id");
    }
    if (!/^[A-Za-z0-9._:-]{16,160}$/.test(idempotencyKey)) {
      throw new ApiClientError("Invalid idempotency key", 400, "idempotency_key_required");
    }
    return request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/cases/${encodeURIComponent(caseId)}/retention-deletion`,
      parseRetentionDeletionResult,
      { method: "POST", headers: { "Idempotency-Key": idempotencyKey } }
    );
  }

  return {
    getCurrentUser: () => request("/v1/me", parseCurrentUser),
    createShadowCase, appendShadowCaseEvent, getShadowCase, listShadowCases, getShadowCaseMetrics,
    getGlobalLearningInsights,
    previewDiagnosisDecision,
    getServiceCaseHistory,
    getClientDirectory,
    getClientServiceCaseHistory,
    getClientServiceCase,
    getServiceCase,
    createServiceCase,
    deleteServiceCaseForRetention
  };
}
