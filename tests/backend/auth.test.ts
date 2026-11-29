import { afterEach, describe, expect, it, vi } from "vitest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createNeonAuthVerifier } from "../../backend/api/src/auth.js";

const issuer = "https://colorist-auth.example";

async function createSignedToken(options: {
  issuer?: string;
  audience?: string;
  expiresAt?: string;
} = {}) {
  const { privateKey, publicKey } = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(publicKey);
  const keyId = "colorist-auth-test-key";

  vi.stubGlobal("fetch", vi.fn(async () => new Response(
    JSON.stringify({
      keys: [{ ...jwk, kid: keyId, alg: "EdDSA", use: "sig" }]
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  )));

  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "EdDSA", kid: keyId })
    .setSubject("test-principal")
    .setIssuer(options.issuer ?? issuer)
    .setAudience(options.audience ?? issuer)
    .setExpirationTime(options.expiresAt ?? "5m")
    .sign(privateKey);

  return token;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Neon Managed Better Auth token verification", () => {
  it("accepts a correctly signed token with the expected issuer and audience", async () => {
    const token = await createSignedToken();
    const verify = createNeonAuthVerifier(
      "https://colorist-auth.example/.well-known/jwks.json",
      issuer
    );

    await expect(verify(token)).resolves.toEqual({ subject: "test-principal" });
  });

  it("rejects a token with an unexpected audience", async () => {
    const token = await createSignedToken({ audience: "https://other.example" });
    const verify = createNeonAuthVerifier(
      "https://colorist-auth.example/.well-known/jwks.json",
      issuer
    );

    await expect(verify(token)).rejects.toThrow();
  });

  it("rejects a token with an unexpected issuer", async () => {
    const token = await createSignedToken({ issuer: "https://other.example" });
    const verify = createNeonAuthVerifier(
      "https://colorist-auth.example/.well-known/jwks.json",
      issuer
    );

    await expect(verify(token)).rejects.toThrow();
  });

  it("rejects an expired token", async () => {
    const token = await createSignedToken({ expiresAt: "0s" });
    const verify = createNeonAuthVerifier(
      "https://colorist-auth.example/.well-known/jwks.json",
      issuer
    );

    await expect(verify(token)).rejects.toThrow();
  });
});
