import type { VerifiedPrincipal } from "./auth.js";
import type { ApiDependencies } from "./api-types.js";

export function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) return null;
  return parts[1];
}

export async function authenticate(
  header: string | undefined,
  verifyAccessToken: ApiDependencies["verifyAccessToken"]
): Promise<VerifiedPrincipal | null> {
  const token = readBearerToken(header);
  if (!token) return null;
  try {
    const principal = await verifyAccessToken(token);
    if (typeof principal.subject !== "string" ||
        principal.subject.length < 1 || principal.subject.length > 200) return null;
    return principal;
  } catch {
    return null;
  }
}
