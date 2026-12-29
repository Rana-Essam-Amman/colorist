import { describe, expect, it } from "vitest";
import {
  calculateMixtureMass,
  FormulaMathError
} from "../../src/domain/formula/mass.js";

describe("calculateMixtureMass", () => {
  it("calculates a 1:1 ratio without changing color mass", () => {
    expect(calculateMixtureMass(60_000, { colorParts: 1, oxidantParts: 1 })).toEqual({
      colorMassMg: 60_000,
      oxidantMassMg: 60_000,
      totalMassMg: 120_000,
      ratio: { colorParts: 1, oxidantParts: 1 }
    });
  });

  it("calculates a 1:1.5 ratio using integer milligrams", () => {
    expect(calculateMixtureMass(60_000, { colorParts: 2, oxidantParts: 3 })).toMatchObject({
      oxidantMassMg: 90_000,
      totalMassMg: 150_000
    });
  });

  it("rounds a half milligram upward deterministically", () => {
    expect(calculateMixtureMass(1, { colorParts: 2, oxidantParts: 1 }).oxidantMassMg).toBe(1);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid color mass: %s",
    (mass) => {
      expect(() => calculateMixtureMass(mass, { colorParts: 1, oxidantParts: 1 }))
        .toThrowError(FormulaMathError);
    }
  );

  it("rejects zero or fractional ratio parts", () => {
    expect(() => calculateMixtureMass(1_000, { colorParts: 0, oxidantParts: 1 }))
      .toThrowError(FormulaMathError);
    expect(() => calculateMixtureMass(1_000, { colorParts: 1, oxidantParts: 1.5 }))
      .toThrowError(FormulaMathError);
  });
});
