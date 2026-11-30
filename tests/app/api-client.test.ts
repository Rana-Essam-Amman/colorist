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
        caseVersion: 1,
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

  it("loads a client's history with tenant and client reference validation", async () => {
    const payload = {
      cases: [{
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tenantId: "11111111-1111-4111-8111-111111111111",
        clientRef: "client-ref-000001",
        serviceKey: "hair-color",
        caseVersion: 1,
        createdAt: "2026-11-29T12:00:00.000Z",
        consents: []
      }],
      nextCursor: null
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111", "client-ref-000001", 20
    )).resolves.toEqual(payload);
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/clients/client-ref-000001/cases?limit=20");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
  });

  it("rejects a history response containing a different client reference", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      cases: [{
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tenantId: "11111111-1111-4111-8111-111111111111",
        clientRef: "client-ref-000002",
        serviceKey: "hair-color",
        caseVersion: 1,
        createdAt: "2026-11-29T12:00:00.000Z",
        consents: []
      }],
      nextCursor: null
    }), { status: 200 }));
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111", "client-ref-000001"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("loads client details only through the matching client-scoped route", async () => {
    const record = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      tenantId: "11111111-1111-4111-8111-111111111111",
      clientRef: "client-ref-000001",
      serviceKey: "hair-color",
      schemaVersion: 1,
      caseVersion: 1,
      diagnosis: {},
      plannedSnapshot: {},
      actualWork: {},
      observedResult: {},
      createdAt: "2026-11-29T12:00:00.000Z",
      consents: []
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: record }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientServiceCase(
      record.tenantId, record.clientRef, record.id
    )).resolves.toEqual(record);
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      "https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/clients/client-ref-000001/cases/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    );
  });

  it("loads a client's history with tenant and client reference validation", async () => {
    const payload = {
      cases: [{
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tenantId: "11111111-1111-4111-8111-111111111111",
        clientRef: "client-ref-000001",
        serviceKey: "hair-color",
        caseVersion: 1,
        createdAt: "2026-11-29T12:00:00.000Z",
        consents: []
      }],
      nextCursor: null
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111", "client-ref-000001", 20
    )).resolves.toEqual(payload);
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/clients/client-ref-000001/cases?limit=20");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
  });

  it("rejects a history response containing a different client reference", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      cases: [{
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tenantId: "11111111-1111-4111-8111-111111111111",
        clientRef: "client-ref-000002",
        serviceKey: "hair-color",
        caseVersion: 1,
        createdAt: "2026-11-29T12:00:00.000Z",
        consents: []
      }],
      nextCursor: null
    }), { status: 200 }));
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientServiceCaseHistory(
      "11111111-1111-4111-8111-111111111111", "client-ref-000001"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("loads client details only through the matching client-scoped route", async () => {
    const record = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      tenantId: "11111111-1111-4111-8111-111111111111",
      clientRef: "client-ref-000001",
      serviceKey: "hair-color",
      schemaVersion: 1,
      caseVersion: 1,
      diagnosis: {},
      plannedSnapshot: {},
      actualWork: {},
      observedResult: {},
      createdAt: "2026-11-29T12:00:00.000Z",
      consents: []
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: record }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientServiceCase(
      record.tenantId, record.clientRef, record.id
    )).resolves.toEqual(record);
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      "https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/clients/client-ref-000001/cases/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    );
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

  it("rejects history list payloads that include full case details", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        cases: [{
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          tenantId: "11111111-1111-4111-8111-111111111111",
          clientRef: "client-ref-000001",
          serviceKey: "fullColor",
          caseVersion: 1,
          createdAt: "2026-11-29T12:00:00.000Z",
          consents: [],
          diagnosis: { currentLevel: 6 }
        }],
        nextCursor: null
      }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCaseHistory("11111111-1111-4111-8111-111111111111"))
      .rejects.toMatchObject({ status: 502, code: "invalid_response" });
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

  it("creates a tenant-scoped service case with an idempotency key and no browser credentials", async () => {
    const input = {
      clientRef: "client-ref-000001",
      serviceKey: "fullColor",
      schemaVersion: 1,
      diagnosis: { schemaVersion: 1 },
      plannedSnapshot: { planId: "plan-000001" },
      actualWork: { zones: [] },
      observedResult: { zones: [] },
      consents: [
        { scope: "salon_record", decision: "granted" },
        { scope: "secondary_learning", decision: "denied" },
        { scope: "photography", decision: "denied" }
      ]
    } as const;
    const storedCase = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      tenantId: "11111111-1111-4111-8111-111111111111",
      clientRef: input.clientRef,
      serviceKey: input.serviceKey,
      schemaVersion: 1,
      caseVersion: 1,
      diagnosis: input.diagnosis,
      plannedSnapshot: input.plannedSnapshot,
      actualWork: input.actualWork,
      observedResult: input.observedResult,
      createdAt: "2026-11-29T12:00:00.000Z",
      consents: input.consents.map((consent) => ({
        ...consent, policyVersion: "policy-v1", decidedAt: "2026-11-29T12:00:00.000Z"
      }))
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: storedCase }), { status: 201 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.createServiceCase(
      "11111111-1111-4111-8111-111111111111", input, "service-case-create-0001"
    )).resolves.toEqual(storedCase);

    const [url, init] = fetcher.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/cases");
    expect(init?.method).toBe("POST");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
    expect(init?.redirect).toBe("error");
    expect(headers.get("Authorization")).toBe("Bearer token");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Idempotency-Key")).toBe("service-case-create-0001");
    expect(JSON.parse(String(init?.body))).toEqual(input);
  });

  it("rejects invalid tenant IDs, idempotency keys, and missing salon-record consent before network access", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    const input = {
      clientRef: "client-ref-000001",
      serviceKey: "fullColor",
      schemaVersion: 1,
      diagnosis: {},
      plannedSnapshot: {},
      actualWork: {},
      observedResult: {},
      consents: [
        { scope: "salon_record", decision: "denied" },
        { scope: "secondary_learning", decision: "denied" },
        { scope: "photography", decision: "denied" }
      ]
    } as const;
    await expect(client.createServiceCase("not-a-tenant", input, "service-case-create-0001"))
      .rejects.toMatchObject({ status: 400, code: "invalid_tenant_id" });
    await expect(client.createServiceCase(
      "11111111-1111-4111-8111-111111111111", input, "short"
    )).rejects.toMatchObject({ status: 400, code: "idempotency_key_required" });
    await expect(client.createServiceCase(
      "11111111-1111-4111-8111-111111111111", input, "service-case-create-0001"
    )).rejects.toMatchObject({ status: 400, code: "invalid_service_case" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a created case response that claims a different tenant", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: {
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
      } }), { status: 201 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    const input = {
      clientRef: "client-ref-000001",
      serviceKey: "fullColor",
      schemaVersion: 1,
      diagnosis: {},
      plannedSnapshot: {},
      actualWork: {},
      observedResult: {},
      consents: [
        { scope: "salon_record", decision: "granted" },
        { scope: "secondary_learning", decision: "denied" },
        { scope: "photography", decision: "denied" }
      ]
    } as const;
    await expect(client.createServiceCase(
      "11111111-1111-4111-8111-111111111111", input, "service-case-create-0001"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("surfaces the server-side disabled case-storage gate without fallback", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: "case_storage_disabled" }), { status: 503 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    const input = {
      clientRef: "client-ref-000001",
      serviceKey: "fullColor",
      schemaVersion: 1,
      diagnosis: {},
      plannedSnapshot: {},
      actualWork: {},
      observedResult: {},
      consents: [
        { scope: "salon_record", decision: "granted" },
        { scope: "secondary_learning", decision: "denied" },
        { scope: "photography", decision: "denied" }
      ]
    } as const;
    await expect(client.createServiceCase(
      "11111111-1111-4111-8111-111111111111", input, "service-case-create-0001"
    )).rejects.toMatchObject({ status: 503, code: "case_storage_disabled" });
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

  it("loads one tenant-scoped service case without caching or cookies", async () => {
    const storedCase = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      tenantId: "11111111-1111-4111-8111-111111111111",
      clientRef: "client-ref-000001",
      serviceKey: "fullColor",
      schemaVersion: 1,
      caseVersion: 1,
      diagnosis: { service: "fullColor" },
      plannedSnapshot: { planId: "plan-000001" },
      actualWork: { zones: [] },
      observedResult: { zones: [] },
      createdAt: "2026-11-29T12:00:00.000Z",
      consents: [{
        scope: "salon_record", decision: "granted",
        policyVersion: "policy-v1", decidedAt: "2026-11-29T12:00:00.000Z"
      }]
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: storedCase }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCase(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    )).resolves.toEqual(storedCase);

    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/cases/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
    expect(init?.redirect).toBe("error");
  });

  it("rejects malformed tenant and case identifiers before network access", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCase(
      "not-a-tenant", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    )).rejects.toMatchObject({ status: 400, code: "invalid_tenant_id" });
    await expect(client.getServiceCase(
      "11111111-1111-4111-8111-111111111111", "not-a-case"
    )).rejects.toMatchObject({ status: 400, code: "invalid_case_id" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a detail response belonging to another tenant", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: {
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
      } }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCase(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });


  it("rejects a detail response with a different case ID", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ case: {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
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
        consents: []
      } }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getServiceCase(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });

  it("requests salon-record revocation and deletion with a stable idempotency key", async () => {
    const payload = {
      status: "deleted",
      consent: { scope: "salon_record", decision: "revoked" }
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.deleteServiceCaseForRetention(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "retention-delete-key-0001"
    )).resolves.toEqual({ status: "deleted", consentRevoked: true });

    const [url, init] = fetcher.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/cases/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/retention-deletion");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeUndefined();
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
    expect(init?.redirect).toBe("error");
    expect(headers.get("Authorization")).toBe("Bearer token");
    expect(headers.get("Idempotency-Key")).toBe("retention-delete-key-0001");
  });

  it("rejects malformed retention deletion responses and identifiers before network access", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.deleteServiceCaseForRetention(
      "not-a-tenant", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "retention-delete-key-0001"
    )).rejects.toMatchObject({ status: 400, code: "invalid_tenant_id" });
    await expect(client.deleteServiceCaseForRetention(
      "11111111-1111-4111-8111-111111111111", "not-a-case", "retention-delete-key-0001"
    )).rejects.toMatchObject({ status: 400, code: "invalid_case_id" });
    await expect(client.deleteServiceCaseForRetention(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "short"
    )).rejects.toMatchObject({ status: 400, code: "idempotency_key_required" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a deletion response that does not confirm salon-record revocation", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        status: "deleted",
        consent: { scope: "secondary_learning", decision: "revoked" }
      }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.deleteServiceCaseForRetention(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "retention-delete-key-0001"
    )).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });


  it("loads a tenant-scoped pseudonymous client directory without caching", async () => {
    const payload = {
      clients: [{
        clientRef: "client-ref-000001",
        serviceCount: 3,
        firstRecordedAt: "2026-11-20T12:00:00.000000Z",
        lastRecordedAt: "2026-11-29T12:00:00.000000Z"
      }],
      nextCursor: null
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", fetcher);
    await expect(client.getClientDirectory(
      "11111111-1111-4111-8111-111111111111", 10
    )).resolves.toEqual(payload);
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/v1/tenants/11111111-1111-4111-8111-111111111111/clients?limit=10");
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    expect(init?.credentials).toBe("omit");
    expect(init?.redirect).toBe("error");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token");
  });

  it("rejects malformed client directory data and invalid cursors", async () => {
    const malformed = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        clients: [{ clientRef: "Client Name", serviceCount: 0, firstRecordedAt: "bad", lastRecordedAt: "bad" }],
        nextCursor: null
      }), { status: 200 })
    );
    const client = createColoristApiClient("https://api.example.test", async () => "token", malformed);
    await expect(client.getClientDirectory("11111111-1111-4111-8111-111111111111"))
      .rejects.toMatchObject({ status: 502, code: "invalid_response" });
    await expect(client.getClientDirectory(
      "11111111-1111-4111-8111-111111111111", 20, "invalid cursor"
    )).rejects.toMatchObject({ status: 400, code: "invalid_page_cursor" });
    expect(malformed).toHaveBeenCalledOnce();
  });

});
