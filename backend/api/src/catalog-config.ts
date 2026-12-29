const serviceKeyPattern = /^[A-Za-z0-9._:-]{1,100}$/;
const catalogVersionPattern = /^[A-Za-z0-9._:-]{1,120}$/;
const reviewVersionPattern = /^[A-Za-z0-9._:-]{1,80}$/;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parses only server-owned configuration; request payloads never reach this function. */
export function parseServiceCatalogVersions(
  raw: string | undefined
): Readonly<Record<string, string>> | null {
  if (!raw?.trim()) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!isObject(value) || Object.keys(value).length > 100) return null;
    const entries = Object.entries(value);
    if (entries.some(([key, version]) =>
      !serviceKeyPattern.test(key) ||
      typeof version !== "string" ||
      !catalogVersionPattern.test(version)
    )) return null;
    return Object.freeze(Object.fromEntries(entries) as Record<string, string>);
  } catch {
    return null;
  }
}

export function parseLearningQualityReviewVersion(
  raw: string | undefined
): string | null {
  const value = raw?.trim() ?? "";
  return reviewVersionPattern.test(value) ? value : null;
}
