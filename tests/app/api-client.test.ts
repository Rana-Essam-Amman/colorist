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
