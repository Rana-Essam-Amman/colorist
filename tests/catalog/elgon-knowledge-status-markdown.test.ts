import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("Elgon knowledge status markdown integrity", () => {
  it("keeps numbered evidence blockers on distinct Markdown lines", () => {
    const document = readFileSync(
      new URL("../../docs/ELGON_KNOWLEDGE_CLOSURE_STATUS.md", import.meta.url),
      "utf8"
    );

    expect(document).not.toContain("\\n3. **Grey coverage**");
    expect(document).toMatch(/\n2\. \*\*10 MIN chart label:?\*\*[^\n]*\n3\. \*\*Grey coverage:?\*\*/);
  });
});
