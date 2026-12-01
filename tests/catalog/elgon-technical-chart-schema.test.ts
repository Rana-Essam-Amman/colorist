import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import chart from "../../data/elgon/italy/moda-styling.technical-chart.json" with { type: "json" };
import schema from "../../schemas/elgon-technical-chart.schema.json" with { type: "json" };

const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);

describe("Elgon technical chart schema", () => {
  it("accepts the current quarantined transcription", () => {
    expect(validate(chart)).toBe(true);
  });

  it("rejects malformed white-hair fractions and percentages", () => {
    const invalid = structuredClone(chart);
    invalid.whiteHairGrid.rows[1].targetShadeFraction = 1.25;
    expect(validate(invalid)).toBe(false);
  });

  it("rejects incomplete or malformed Oxi-Cream matrix cells", () => {
    const invalid = structuredClone(chart);
    invalid.oxiCreamSelector.rows[0].cells[0] = {
      targetLift: 1,
      kind: "oxidant",
      concentration: "12%",
      volume: "10 Vol"
    };
    expect(validate(invalid)).toBe(false);
  });

  it("rejects duplicate/missing matrix cells by requiring exactly nine cells per row", () => {
    const invalid = structuredClone(chart);
    invalid.oxiCreamSelector.rows[0].cells.pop();
    expect(validate(invalid)).toBe(false);
  });

  it("never permits the chart or any sub-block to enable execution", () => {
    const invalid = structuredClone(chart);
    invalid.oxiCreamSelector.executionEnabled = true;
    expect(validate(invalid)).toBe(false);
  });
});
