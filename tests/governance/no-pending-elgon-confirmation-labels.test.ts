import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());
const guardPath = "tests/governance/no-pending-elgon-confirmation-labels.test.ts";
const textExtensions = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".mdx", ".txt",
  ".yml", ".yaml", ".html", ".css", ".sql", ".mjs", ".svg", ".example",
]);
const extensionlessTextFiles = new Set([".gitignore"]);
const excludedDirectories = new Set([
  ".git", "node_modules", "dist", "build", "coverage", ".next",
  ".turbo", "playwright-report", "test-results",
]);
const prohibitedPatterns = [
  "PENDING_ELGON_CONFIRMATION",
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
  return name.endsWith(".lock") ||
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
    if (!textExtensions.has(extension) &&
        !(extension === "" && extensionlessTextFiles.has(entry.name))) continue;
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
        const escapedPattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\        const expression = new RegExp(
          pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          "gi",
        );");
        const expression = new RegExp(
          pattern === "ADOPTED_WORKING_RULE"
            ? `\\b${escapedPattern}\\b`
            : escapedPattern,
          "gi",
        );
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
});
