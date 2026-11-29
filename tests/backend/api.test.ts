import { describe, expect, it, vi } from "vitest";
import { createApi } from "../../backend/api/src/app.js";

const tenantId = "11111111-1111-4111-8111-111111111111";

function createTestApi() {
  const resolveMemberships = vi.fn(async () => [
    { tenantId, tenantName: "Salon One", role: "owner" as const }
  ]);

  const resolveTenantMembership = vi.fn(async (subject: string, requestedTenantId: string) => {
    if (subject !== "principal-1" || requestedTenantId !== tenantId) return null;
    return { tenantId, tenantName: "Salon One", role: "owner" as const };
  });

  const app = createApi({
    verifyAccessToken: async (token) => {
      if (token !== "valid-token") throw new Error("invalid_token");
      return { subject: "principal-1" };
    },
    resolveMemberships,
    resolveTenantMembership,
    checkDatabase: async () => undefined,
    allowedOrigins: ["http://localhost:5173"]
  });

  return { app, resolveMemberships, resolveTenantMembership };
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
      verifyAccessToken: async () => ({ subject: "principal-1" }),
      resolveMemberships: async () => [],
      resolveTenantMembership: async () => null,
      checkDatabase: async () => {
        throw new Error("private connection detail");
      },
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
      memberships: [
        { tenantId, tenantName: "Salon One", role: "owner" }
      ]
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

  it("answers allowed preflight requests with the exact CORS policy", async () => {
    const { app } = createTestApi();
    const response = await app.request("/v1/me", {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization"
      }
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
    expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Authorization, Content-Type");
  });
});
