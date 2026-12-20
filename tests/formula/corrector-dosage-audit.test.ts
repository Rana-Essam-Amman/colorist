import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(process.cwd(), "src");

function collectSourceFiles(directory: string, files: string[] = []): string[] {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) collectSourceFiles(absolutePath, files);
    else if (entry.isFile() && /\.tsx?$/.test(entry.name)) files.push(absolutePath);
  }
  return files;
}

const sources = collectSourceFiles(sourceRoot).map((path) => {
  const content = readFileSync(path, "utf8");
  return { path: relative(process.cwd(), path), content, lines: content.split(/\r?\n/) };
});

describe("repository-wide corrector dosage safety audit", () => {
  it("scans every TypeScript and TSX production source file recursively", () => {
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every(({ path }) => /\.tsx?$/.test(path))).toBe(true);
    expect(sources.some(({ path }) => path.startsWith("tests/"))).toBe(false);
  });

  it("keeps approvedForFormulaExecution literal-false-only in every production source", () => {
    const violations: string[] = [];
    const hasVerifiedFalseConstant = sources.some(({ content }) =>
      /export\s+const\s+APPROVED_FOR_FORMULA_EXECUTION\s*=\s*false\s+as\s+const/.test(content));
    for (const source of sources) {
      source.lines.forEach((line, index) => {
        if (!line.includes("approvedForFormulaExecution")) return;
        const location = source.path + ":" + (index + 1);
        if (/approvedForFormulaExecution\s*[:=]\s*true\b/.test(line)) violations.push(location + ": literal true assignment");
        if (/approvedForFormulaExecution\??\s*:\s*boolean\b/.test(line)) violations.push(location + ": boolean type permits true");
        if (/approvedForFormulaExecution\s*=\s*(?!false\b)/.test(line)) violations.push(location + ": non-false assignment");
        const alias = /approvedForFormulaExecution\s*:\s*([A-Z][A-Z0-9_]*)\b/.exec(line);
        if (alias?.[1] && (alias[1] !== "APPROVED_FOR_FORMULA_EXECUTION" || !hasVerifiedFalseConstant)) {
          violations.push(location + ": property value is not literal false or the verified false-as-const constant");
        }
        if (/approvedForFormulaExecution\s*:\s*(?!false\b|[A-Z][A-Z0-9_]*\b)/.test(line)) {
          violations.push(location + ": property value is not constrained to false");
        }
      });
    }
    expect(violations).toEqual([]);
  });

  it("contains no legacy 20% or 25% INTENSIFY/reinforcement dosage expression", () => {
    const violations: string[] = [];
    const legacyDose = /(?:\b20\s*%|\b25\s*%|\b0\.2(?:0+)?\b|\b0\.25(?:0+)?\b)/i;
    const reinforcementContext = /INTENSIFY|reinforcement|reinforce|تقوية|تقويه/i;
    for (const source of sources) {
      source.lines.forEach((line, index) => {
        const context = source.lines.slice(Math.max(0, index - 2), Math.min(source.lines.length, index + 3)).join(" ");
        if (legacyDose.test(line) && reinforcementContext.test(context)) {
          violations.push(source.path + ":" + (index + 1) + ": " + line.trim());
        }
      });
    }
    expect(violations).toEqual([]);
  });

  it("keeps legacy 0.2 and 0.25 dose constants out of corrector-policy.ts", () => {
    const policy = sources.find(({ path }) => path.endsWith("src/domain/formula/corrector-policy.ts"));
    expect(policy).toBeDefined();
    expect(policy?.content).not.toMatch(/(?:^|[^\d.])0\.2(?:0+)?(?:$|[^\d])/m);
    expect(policy?.content).not.toMatch(/(?:^|[^\d.])0\.25(?:0+)?(?:$|[^\d])/m);
  });
});
