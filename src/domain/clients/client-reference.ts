const clientReferencePattern = /^(?=.*[0-9])(?=.*[-._:])[A-Za-z0-9._:-]{8,120}$/;
const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createOpaqueClientReference(randomId: string = crypto.randomUUID()): string {
  if (!uuidV4Pattern.test(randomId)) {
    throw new Error("client_reference_requires_random_uuid");
  }
  return `client-${randomId}`;
}

export function isOpaqueClientReference(value: string): boolean {
  return clientReferencePattern.test(value);
}
