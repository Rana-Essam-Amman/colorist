import { describe, expect, it, vi } from "vitest";
import { createApi } from "../../backend/api/src/app.js";

function createTestApi() {
  const resolveMemberships = vi.fn(async () => [
    { tenantId: "tenant-1", tenantName: "Salon One", role: "owner" as const }
  ]);

  const app = createApi({
    verifyAccessToken: async (token) => {
      if (token !== "valid-token") throw new Error("invalid_token");
      return { subject: "principal-1" };
    },
    resolveMemberships,
    checkDatabase: async () => undefined,
    allowedOrigins: ["http://localhost:5173"]
  });

  return { app, resolveMemberships };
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
    const { app, resolveMemberships } = createTestApi();

    for (const authorization of [undefined, "Basic token", "Bearer", "Bearer one two"]) {
      const response = await app.request("/v1/me", {
        headers: authorization ? { Authorization: authorization } : {}
      });
      expect(response.status).toBe(401);
    }

    expect(resolveMemberships).not.toHaveBeenCalled();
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
        { tenantId: "tenant-1", tenantName: "Salon One", role: "owner" }
      ]
    });
    expect(resolveMemberships).toHaveBeenCalledWith("principal-1");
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
