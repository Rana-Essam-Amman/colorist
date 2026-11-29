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

  return { getCurrentUser: () => request("/v1/me", parseCurrentUser) };
}
