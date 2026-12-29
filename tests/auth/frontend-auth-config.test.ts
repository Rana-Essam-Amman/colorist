import { describe, expect, it } from "vitest";
import { resolveFrontendAuthConfig } from "../../src/auth/config.js";

describe("resolveFrontendAuthConfig", () => {
  it("reports both required public endpoints when absent", () => {
    expect(resolveFrontendAuthConfig(undefined, undefined)).toEqual({
      ok: false,
      missing: ["VITE_NEON_AUTH_URL", "VITE_COLORIST_API_URL"],
      invalid: []
    });
  });

  it("accepts HTTPS endpoints and removes trailing slashes", () => {
    expect(resolveFrontendAuthConfig(
      "https://auth.example.test/",
      "https://api.example.test/"
    )).toEqual({
      ok: true,
      config: {
        authUrl: "https://auth.example.test",
        apiUrl: "https://api.example.test"
      }
    });
  });

  it("allows HTTP only for localhost development", () => {
    expect(resolveFrontendAuthConfig(
      "http://localhost:3000",
      "http://127.0.0.1:8787"
    ).ok).toBe(true);
    expect(resolveFrontendAuthConfig(
      "http://auth.example.test",
      "https://api.example.test"
    )).toEqual({
      ok: false,
      missing: [],
      invalid: ["VITE_NEON_AUTH_URL"]
    });
  });

  it("rejects embedded credentials, query strings, and fragments", () => {
    for (const unsafeUrl of [
      "https://user:password@auth.example.test",
      "https://auth.example.test?token=secret",
      "https://auth.example.test#fragment"
    ]) {
      const result = resolveFrontendAuthConfig(unsafeUrl, "https://api.example.test");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.invalid).toContain("VITE_NEON_AUTH_URL");
    }
  });

  it("rejects malformed URLs", () => {
    const result = resolveFrontendAuthConfig("not-a-url", "https://api.example.test");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.invalid).toContain("VITE_NEON_AUTH_URL");
  });
});
