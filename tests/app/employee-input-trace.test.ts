import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("employee input trace module boundary", () => {
  it("does not import the employee input model", async () => {
    const source = await readFile(new URL("../../src/app/employee-input-trace.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(source).not.toMatch(/import\(["'][^"']*employee-input-model/);
  });

  it("is the trace builder used by the employee input model", async () => {
    const source = await readFile(new URL("../../src/app/employee-input-model.ts", import.meta.url), "utf8");
    expect(source).toContain('import { buildEmployeeInputTrace, createEmployeeInputTrace } from "./employee-input-trace.js";');
    expect(source).toContain("createEmployeeInputTrace(normalizedValues, totalWeight, result)");
    expect(source).toContain("buildEmployeeInputTrace(values, weight, result, zone)");
  });
});
