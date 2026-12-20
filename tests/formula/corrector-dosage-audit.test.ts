import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(process.cwd(), "src");
const sourceFiles: string[] = [];

function collectSourceFiles(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(absolutePath);
    } else if (entry.isFile() && /\\.tsx?$/.test(entry.name)) {
      sourceFiles.push(absolutePath);
    }
  }
}

function readSourceTree(): Array<{ path: string; content: string; lines: string[] }> {
  collectSourceFiles(sourceRoot);
  return sourceFiles.map((path) => {
    const content = readFileSync(path, "utf8");
    return { path: relative(process.cwd(), path), content, lines: content.split(/\\r?\\n/) };
  });
}

describe("repository-wide corrector dosage safety audit", () => {
  const sources = readSourceTree();

  it("scans every TypeScript and TSX production source file recursively", () => {
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every(({ path }) => /\\.tsx?$/.test(path))).toBe(true);
    expect(sources.some(({ path }) => path.startsWith("tests/"))).toBe(false);
  });

  it("keeps approvedForFormulaExecution literal-false-only in every production source", () => {
    const violations: string[] = [];
    const identifier = /approvedForFormulaExecution/g;

    for (const source of sources) {
      source.lines.forEach((line, index) => {
        if (!identifier.test(line)) {
          identifier.lastIndex = 0;
          return;
        }
        identifier.lastIndex = 0;
        const location = `${source.path}:${index + 1}`;
        if (/approvedForFormulaExecution\\s*[:=]\\s*true\\b/.test(line)) {
          violations.push(`${location}: literal true assignment`);
        }
        if (/approvedForFormulaExecution\\??\\s*:\\s*boolean\\b/.test(line)) {
          violations.push(`${location}: boolean type permits true`);
        }
        if (/approvedForFormulaExecution\\s*=\\s*(?!false\\b)/.test(line)) {
          violations.push(`${location}: non-false assignment`);
        }
        if (/approvedForFormulaExecution\\s*:\\s*(?!false\\b)/.test(line) &&
            !/approvedForFormulaExecution\\s*:\\s*false\\s*(?:as const)?\\s*[,;}]/.test(line)) {
          violations.push(`${location}: non-literal-false property value or declaration`);
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it("contains no legacy 20% or 25% INTENSIFY/reinforcement dosage expression", () => {
    const violations: string[] = [];
    const legacyDose = /(?:\\b20\\s*%|\\b25\\s*%|\\b0\\.2(?:0+)?\\b|\\b0\\.25(?:0+)?\\b)/i;
    const reinforcementContext = /INTENSIFY|reinforcement|reinforce|تقوية|تقويه/i;

    for (const source of sources) {
      source.lines.forEach((line, index) => {
        const context = source.lines.slice(Math.max(0, index - 2), Math.min(source.lines.length, index + 3)).join(" ");
        if (legacyDose.test(line) && reinforcementContext.test(context)) {
          violations.push(`${source.path}:${index + 1}: ${line.trim()}`);
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it("keeps legacy 0.2 and 0.25 dose constants out of corrector-policy.ts", () => {
    const policy = sources.find(({ path }) => path.endsWith("src/domain/formula/corrector-policy.ts"));
    expect(policy).toBeDefined();
    expect(policy?.content).not.toMatch(/(?:^|[^\\d.])0\\.2(?:0+)?(?:$|[^\\d])/m);
    expect(policy?.content).not.toMatch(/(?:^|[^\\d.])0\\.25(?:0+)?(?:$|[^\\d])/m);
  });
});
