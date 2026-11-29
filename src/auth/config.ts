export interface FrontendAuthConfig {
  authUrl: string;
  apiUrl: string;
}

export type FrontendAuthConfigResult =
  | { ok: true; config: FrontendAuthConfig }
  | { ok: false; missing: string[]; invalid: string[] };

function normalizePublicUrl(value: string | undefined): string | null {
  if (!value?.trim()) return null;

  try {
    const url = new URL(value.trim());
    const localHttp = url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");

    if ((url.protocol !== "https:" && !localHttp) ||
        url.username || url.password || url.search || url.hash) {
      return null;
    }

    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function resolveFrontendAuthConfig(
  authUrl: string | undefined,
  apiUrl: string | undefined
): FrontendAuthConfigResult {
  const missing: string[] = [];
  const invalid: string[] = [];
  const normalizedAuthUrl = normalizePublicUrl(authUrl);
  const normalizedApiUrl = normalizePublicUrl(apiUrl);

  if (!authUrl?.trim()) missing.push("VITE_NEON_AUTH_URL");
  else if (!normalizedAuthUrl) invalid.push("VITE_NEON_AUTH_URL");

  if (!apiUrl?.trim()) missing.push("VITE_COLORIST_API_URL");
  else if (!normalizedApiUrl) invalid.push("VITE_COLORIST_API_URL");

  if (missing.length > 0 || invalid.length > 0) {
    return { ok: false, missing, invalid };
  }

  return {
    ok: true,
    config: {
      authUrl: normalizedAuthUrl!,
      apiUrl: normalizedApiUrl!
    }
  };
}
