import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, createColoristApiClient } from "../../src/lib/api/client.js";

const validResponse = {
  subject: "user-123",
  memberships: [{ tenantId: "tenant-1", tenantName: "Studio One", role: "owner" }]
};

afterEach(() => vi.restoreAllMocks());

describe("Colorist API client", () => {
  it("sends a bearer token without cookies and disables caching", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(validResponse), {
        status: 200, headers: { "Content-Type": "application/json" }
      })
    );
    const client = createColoristApiClient(
      "https://api.example.test", async () => "signed-access-token", fetcher
    );
    await expect(client.getCurrentUser()).resolves.toEqual(validResponse);

    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/v1/me");
    expect(init?.credentials).toBe("omit");
    expect(init?.cache).toBe("no-store");
    expect(init?.redirect).toBe("error");
    expect(new Headers(init?.headers).get("Authorization"))
      .toBe("Bearer signed-access-token");
  });

  it("loads tenant-scoped service history with bounded pagination and no caching", async () => {
    const payload = {
      cases: [{
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tenantId: "11111111-1111-4111-8111-111111111111",
        clientRef: "client-ref-000001",
        serviceKey: "fullColor",
        schemaVersion: 1,
        caseVersion: 1,
        diagnosis: {},
        plannedSnapshot: {},
        actualWork: {},
        observedResult: {},
        createdAt: "2026-11-29T12:00:00.000Z",
        consents: [{
          scope: "salon_record", decision: "granted",
          policyVersion: "policy-v1", decidedAt: "2026-11-29T12:00:00.000Z"
        }]
      }],
      nextCursor: "opaque-cursor"
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111", 20, "opaque-cursor"
    )).resolves.toEqual(payload);
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/cases?limit=20&cursor=opaque-cursor");
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
  });

  it("rejects invalid tenant IDs and page sizes before making a request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCaseHistory("not-a-tenant")).rejects.toMatchObject({
      status: 400, code: "invalid_tenant_id"
    });
    await expect(client.getServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111", 51
    )).rejects.toMatchObject({ status: 400, code: "invalid_page_size" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects history rows that claim a different tenant", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        cases: [{
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          tenantId: "22222222-2222-4222-8222-222222222222",
          clientRef: "client-ref-000001",
          serviceKey: "fullColor",
          schemaVersion: 1,
          caseVersion: 1,
          diagnosis: {},
          plannedSnapshot: {},
          actualWork: {},
          observedResult: {},
          createdAt: "2026-11-29T12:00:00.000Z",
          consents: []
        }],
        nextCursor: null
      }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("fails closed when the history payload is malformed", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ cases: [{ id: "incomplete" }], nextCursor: null }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("does not make a network request without a token", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createColoristApiClient(
      "https://api.example.test", async () => null, fetcher
    );
    await expect(client.getCurrentUser()).rejects.toMatchObject({
      status: 401, code: "unauthorized"
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects insecure non-local API URLs", () => {
    expect(() => createColoristApiClient("http://api.example.test", async () => "token"))
      .toThrow("must use HTTPS");
  });

  it("rejects API URLs containing credentials or query parameters", () => {
    expect(() => createColoristApiClient(
      "https://user:pass@api.example.test?debug=true", async () => "token"
    )).toThrow("must not contain credentials");
  });

  it("rejects malformed successful payloads", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        subject: "user-123",
        memberships: [{ tenantId: "tenant-1", tenantName: "Studio", role: "superuser" }]
      }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getCurrentUser()).rejects.toBeInstanceOf(ApiClientError);
  });

  it("surfaces authentication rejection without exposing response details", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "expired", fetcher);
    await expect(client.getCurrentUser()).rejects.toMatchObject({
      status: 401, code: "unauthorized", message: "Authentication required"
    });
  });
});
