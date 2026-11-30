export interface ClientSummaryCursor {
  lastSeenAt: string;
  clientRef: string;
}

const clientRefPattern = /^[A-Za-z0-9._:-]{8,120}$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export function parseClientSummaryCursor(value: string): ClientSummaryCursor | null {
  if (value.length < 32 || value.length > 400 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    if (Buffer.from(decoded, "utf8").toString("base64url") !== value) return null;
    const separator = decoded.indexOf("|");
    if (separator < 1) return null;
    const lastSeenAt = decoded.slice(0, separator);
    const clientRef = decoded.slice(separator + 1);
    if (!timestampPattern.test(lastSeenAt) || !clientRefPattern.test(clientRef)) return null;
    const parsed = new Date(`${lastSeenAt.slice(0, 23)}Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== `${lastSeenAt.slice(0, 23)}Z`) {
      return null;
    }
    return { lastSeenAt, clientRef };
  } catch {
    return null;
  }
}

export function encodeClientSummaryCursor(lastSeenAt: string, clientRef: string): string {
  return Buffer.from(`${lastSeenAt}|${clientRef}`, "utf8").toString("base64url");
}
