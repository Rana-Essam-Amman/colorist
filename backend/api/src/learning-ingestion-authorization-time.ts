function iso(value: Date | string | null): string | null {
  if (value === null) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

export function latestApprovalTime(
  effective: Date | string | null,
  recorded: Date | string | null,
  declaredAt?: Date | string | null
): string | null {
  const effectiveAt = iso(effective);
  const recordedAt = iso(recorded);
  const declarationAt = declaredAt === undefined ? null : iso(declaredAt);
  if (!effectiveAt || !recordedAt || (declaredAt !== undefined && !declarationAt)) return null;
  const times = [Date.parse(effectiveAt), Date.parse(recordedAt)];
  if (declarationAt !== null) times.push(Date.parse(declarationAt));
  return new Date(Math.max(...times)).toISOString();
}
