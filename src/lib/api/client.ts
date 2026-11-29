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
  cases: StoredServiceCase[];
  nextCursor: string | null;
}

export class ApiClientError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "ApiClientError";
  }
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

function parseServiceCasePage(value: unknown, expectedTenantId: string): ServiceCasePage {
  if (!isRecord(value) || !Array.isArray(value.cases) ||
      !(value.nextCursor === null || typeof value.nextCursor === "string")) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  const cases = value.cases.map((item): StoredServiceCase => {
    if (!isRecord(item) || typeof item.id !== "string" ||
        item.tenantId !== expectedTenantId || typeof item.clientRef !== "string" ||
        typeof item.serviceKey !== "string" ||
        typeof item.schemaVersion !== "number" || typeof item.caseVersion !== "number" ||
        !isRecord(item.diagnosis) || !isRecord(item.plannedSnapshot) ||
        !isRecord(item.actualWork) || !isRecord(item.observedResult) ||
        typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt)) ||
        !Array.isArray(item.consents)) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    const consents = item.consents.map((consent) => {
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
      id: item.id,
      tenantId: item.tenantId,
      clientRef: item.clientRef,
      serviceKey: item.serviceKey,
      schemaVersion: item.schemaVersion,
      caseVersion: item.caseVersion,
      diagnosis: item.diagnosis,
      plannedSnapshot: item.plannedSnapshot,
      actualWork: item.actualWork,
      observedResult: item.observedResult,
      createdAt: item.createdAt,
      consents
    };
  });
  return { cases, nextCursor: value.nextCursor };
}

export function createColoristApiClient(
  apiBaseUrl: string | undefined,
  getAccessToken: AccessTokenProvider,
  fetchImplementation: typeof fetch = fetch
) {
  const baseUrl = resolveApiBaseUrl(apiBaseUrl);

  async function request<T>(path: string, parse: (value: unknown) => T): Promise<T> {
    const token = await getAccessToken();
    if (!token) throw new ApiClientError("Authentication required", 401, "unauthorized");

    const response = await fetchImplementation(new URL(path, baseUrl), {
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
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

  return {
    getCurrentUser: () => request("/v1/me", parseCurrentUser),
    getServiceCaseHistory
  };
}
