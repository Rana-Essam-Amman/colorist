import { readFile, readdir } from "node:fs/promises";
import { describe, expect, it } from "vitest";

async function listSourceFiles(directory: URL): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = new URL(`${entry.name}${entry.isDirectory() ? "/" : ""}`, directory);
    return entry.isDirectory() ? listSourceFiles(path) : [path.pathname];
  }));
  return nested.flat();
}

describe("employee input trace module boundary", () => {
  it("removes the duplicated trace source type from src", async () => {
    const files = await listSourceFiles(new URL("../../src/", import.meta.url));
    const contents = await Promise.all(files.filter((file) => file.endsWith(".ts")).map((file) => readFile(file, "utf8")));
    expect(contents.join("\\n")).not.toContain("EmployeeInputTraceSource");
  });

  it("imports the original EmployeeInputValues from its shared module", async () => {
    const source = await readFile(new URL("../../src/app/employee-input-trace.ts", import.meta.url), "utf8");
    expect(source).toContain('import type { EmployeeInputValues } from "./employee-input-values.js";');
    expect(source).not.toContain("EmployeeInputTraceSource");
  });
  it("does not import the employee input model", async () => {
    const source = await readFile(new URL("../../src/app/employee-input-trace.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(source).not.toMatch(/import\(["'][^"']*employee-input-model/);
  });

  it("is the trace builder used by the employee input model", async () => {
    const source = await readFile(new URL("../../src/app/employee-input-model.ts", import.meta.url), "utf8");
    expect(source).toContain('import { buildEmployeeInputTrace, createEmployeeInputTrace } from "./employee-input-trace.js";');
    expect(source).toContain("createEmployeeInputTrace(normalizedValues, totalWeight, tracedResult)");
    expect(source).toContain("buildEmployeeInputTrace(values, weight, result, zone)");
  });
});
