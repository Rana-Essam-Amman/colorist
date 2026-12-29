import { createHash } from "node:crypto";
import type { EvidenceSource } from "./evidence-registry-validation.js";

export type EvidenceArtifactIntegrityResult = {
  status: "empty_artifact" | "expected_digest_missing" | "expected_digest_invalid" |
    "digest_mismatch" | "digest_match";
  expectedSha256: string | null;
  actualSha256: string | null;
  revisionIdentified: boolean;
};

const sha256Pattern = /^[a-f0-9]{64}$/;

export function verifyEvidenceArtifactBytes(
  source: EvidenceSource,
  artifactBytes: Uint8Array
): EvidenceArtifactIntegrityResult {
  const expectedSha256 = source.artifactSha256;
  const revisionIdentified = source.revisionStatus === "identified" &&
    Boolean(source.revisionLabel?.trim());

  if (artifactBytes.byteLength === 0) {
    return { status: "empty_artifact", expectedSha256, actualSha256: null, revisionIdentified };
  }

  const actualSha256 = createHash("sha256").update(artifactBytes).digest("hex");
  if (!expectedSha256) {
    return { status: "expected_digest_missing", expectedSha256: null, actualSha256, revisionIdentified };
  }
  if (!sha256Pattern.test(expectedSha256)) {
    return { status: "expected_digest_invalid", expectedSha256, actualSha256, revisionIdentified };
  }
  return {
    status: actualSha256 === expectedSha256 ? "digest_match" : "digest_mismatch",
    expectedSha256,
    actualSha256,
    revisionIdentified
  };
}
