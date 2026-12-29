import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import * as dyeDecisionModule from "../../src/app/dye-developer-decision.js";

const root = resolve(process.cwd());
const guardPath = "tests/governance/no-pending-elgon-confirmation-labels.test.ts";
const textExtensions = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".mdx", ".txt",
  ".yml", ".yaml", ".html", ".css", ".sql", ".mjs", ".svg", ".example",
]);
const excludedDirectories = new Set([
  ".git", "node_modules", "dist", "build", "coverage", ".next",
  ".turbo", ".vite", ".cache", "out", "target", "storybook-static", "vendor",
  "playwright-report", "test-results",
]);
const prohibitedPatterns = [
  "PENDING_ELGON",
  "PENDING_CONFIRMATION",
  "ADOPTED_WORKING_RULE",
  "pending Elgon",
  "Elgon confirmation",
  "pending confirmation",
  "temporary working rule",
  "تأكيد Elgon",
  "بانتظار تأكيد",
  "مؤقتة بانتظار",
  "قاعدة عمل مؤقتة",
];

interface ScanIssue {
  file: string;
  line: number;
  pattern: string;
}

interface ScanException {
  file: string;
  reason: string;
}

function isLockFile(path: string): boolean {
  const name = path.split(sep).at(-1) ?? path;
  return name.endsWith(".lock") || name.endsWith(".lockfile") ||
    name === "package-lock.json" ||
    name === "npm-shrinkwrap.json" ||
    name === "pnpm-lock.yaml" ||
    name === "yarn.lock" ||
    name === "bun.lockb" ||
    name === "bun.lock";
}

function collectTextFiles(directory: string, files: string[]): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = resolve(directory, entry.name);
    const relativePath = relative(root, absolutePath);
    if (entry.isDirectory()) {
      if (!excludedDirectories.has(entry.name)) collectTextFiles(absolutePath, files);
      continue;
    }
    if (!entry.isFile() || relativePath === guardPath || isLockFile(relativePath)) continue;
    const extension = extname(entry.name).toLowerCase();
    if (!textExtensions.has(extension) && extension !== "") continue;
    files.push(absolutePath);
  }
}

function scanRepository(): { issues: ScanIssue[]; exceptions: ScanException[] } {
  const files: string[] = [];
  const issues: ScanIssue[] = [];
  const exceptions: ScanException[] = [];
  collectTextFiles(root, files);

  for (const absolutePath of files) {
    const file = relative(root, absolutePath).split(sep).join("/");
    const size = statSync(absolutePath).size;
    if (size > 2 * 1024 * 1024) {
      exceptions.push({ file, reason: `larger than 2MB (${size} bytes)` });
      continue;
    }

    const buffer = readFileSync(absolutePath);
    if (buffer.includes(0)) {
      exceptions.push({ file, reason: "binary content (NUL byte)" });
      continue;
    }

    let content: string;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      exceptions.push({ file, reason: "binary or invalid UTF-8 content" });
      continue;
    }

    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      for (const pattern of prohibitedPatterns) {
        const escapedPattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const expression = pattern === "ADOPTED_WORKING_RULE"
          ? /ADOPTED_WORKING_RULE(?![A-Za-z0-9])/gi
          : pattern === "PENDING_ELGON"
            ? /PENDING_ELGON(?![A-Za-z0-9])/gi
            : pattern === "PENDING_CONFIRMATION"
              ? /PENDING_CONFIRMATION(?![A-Za-z0-9])/gi
              : new RegExp(escapedPattern, "gi");
        const line = lines[index] ?? "";
        for (const match of line.matchAll(expression)) {
          issues.push({ file, line: index + 1, pattern });
        }
      }
    }
  }

  return { issues, exceptions };
}

describe("repository decision-label governance", () => {
  it("does not match approved internal labels or the plural AWR filename", () => {
    const safeLabels = [
      "ADOPTED_INTERNAL_RULE",
      "DRAFT_ADOPTED_INTERNAL_RULE",
      "UNKNOWN_ELGON_MAPPING",
      "ADOPTED_WORKING_RULES.md",
    ];
    const expressions = [
      /ADOPTED_WORKING_RULE(?![A-Za-z0-9])/i,
      /PENDING_ELGON(?![A-Za-z0-9])/i,
      /PENDING_CONFIRMATION(?![A-Za-z0-9])/i,
    ];
    for (const label of safeLabels) {
      expect(expressions.some((expression) => expression.test(label))).toBe(false);
    }
  });

  it("no pending Elgon confirmation labels remain", () => {
    const { issues, exceptions } = scanRepository();
    console.info(
      `Repository text scan skipped ${exceptions.length} files: ${JSON.stringify(exceptions)}`,
    );
    const report = issues.map(
      (issue) => `${issue.file}:${issue.line} [${issue.pattern}]`,
    );
    if (report.length > 0) {
      console.error(`GUARD_FAILURE_BEGIN\n${report.join("\n")}\nGUARD_FAILURE_END`);
    }
    expect(report, report.length > 0
      ? `Forbidden decision labels remain:\n${report.join("\n")}`
      : "No prohibited decision labels remain").toEqual([]);
  });

  it("keeps the DYE decision module free of reconstructed policy labels and reason codes", () => {
    const source = readFileSync(
      resolve(root, "src/app/dye-developer-decision.ts"),
      "utf8",
    );
    const forbiddenLabels = [
      "ADOPTED_WORKING_RULE",
      "PENDING_ELGON",
      "PENDING_CONFIRMATION",
      "pending Elgon",
      "Elgon confirmation",
    ];
    const forbiddenFragments = ["ADOPTED", "PENDING", "WORKING_RULE"];
    for (const label of forbiddenLabels) {
      expect(source).not.toContain(label);
    }
    for (const fragment of forbiddenFragments) {
      expect(source).not.toContain(fragment);
    }

    const selected = dyeDecisionModule.decideDyeDeveloper({
      serviceType: "DYE",
      hairHistory: "NATURAL",
      currentLevel: 5,
      targetLevel: 5,
      greyPercentage: 0,
      greyStrategy: null,
      stubbornGrey: false,
      hairTexture: "UNKNOWN",
      hairResistance: "UNKNOWN",
      porosity: "NORMAL",
      hairCondition: "HEALTHY",
      dyeGrams: 60,
    });
    const blocked = dyeDecisionModule.decideDyeDeveloper({
      serviceType: "TONER",
      hairHistory: "NATURAL",
      currentLevel: 5,
      targetLevel: 5,
      greyPercentage: 0,
      greyStrategy: null,
      stubbornGrey: false,
      hairTexture: "UNKNOWN",
      hairResistance: "UNKNOWN",
      porosity: "NORMAL",
      hairCondition: "HEALTHY",
      dyeGrams: 60,
    });
    const exportedStringValues = Object.values(dyeDecisionModule).filter(
      (value) => typeof value === "string",
    );
    const serialized = JSON.stringify({ exportedStringValues, selected, blocked });
    for (const label of forbiddenLabels) {
      expect(serialized).not.toContain(label);
    }
    const serviceGuard = source.match(
      /if \(input\.serviceType !== "DYE"\) \{([\s\S]*?)\n  \}/,
    )?.[1] ?? "";
    const literalReason = serviceGuard.match(
      /return emptyDecision\("blocked", "([A-Z_]+)",/,
    )?.[1];
    expect(literalReason).toMatch(/^[A-Z]+(?:_[A-Z]+)*$/);
    expect(serviceGuard).not.toMatch(/\.join\s*\(|\.concat\s*\(|String\.fromCharCode/);
    expect(blocked.reasonCodes).toEqual([literalReason]);
  });

});
