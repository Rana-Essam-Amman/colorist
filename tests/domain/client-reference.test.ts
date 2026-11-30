import { describe, expect, it } from "vitest";
import { createOpaqueClientReference, isOpaqueClientReference } from "../../src/domain/clients/client-reference.js";

describe("opaque client references", () => {
  it("creates a random UUID-backed reference accepted by the contract", () => {
    const reference = createOpaqueClientReference("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    expect(reference).toBe("client-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    expect(isOpaqueClientReference(reference)).toBe(true);
  });

  it("rejects non-random or malformed identifiers at creation", () => {
    expect(() => createOpaqueClientReference("client-name-rana")).toThrow("client_reference_requires_random_uuid");
    expect(isOpaqueClientReference("Client Name")).toBe(false);
  });
});
