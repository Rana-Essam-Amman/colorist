import { createRemoteJWKSet, jwtVerify } from "jose";

export interface VerifiedPrincipal {
  subject: string;
}

export function createNeonAuthVerifier(jwksUrl: string, issuer: string) {
  const jwks = createRemoteJWKSet(new URL(jwksUrl));

  return async (token: string): Promise<VerifiedPrincipal> => {
    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ["EdDSA"],
      issuer,
      audience: issuer,
      requiredClaims: ["sub", "exp"],
      clockTolerance: 5
    });

    if (
      typeof payload.sub !== "string" ||
      payload.sub.length < 1 ||
      payload.sub.length > 200
    ) {
      throw new Error("invalid_principal_subject");
    }

    return { subject: payload.sub };
  };
}
