import { describe, expect, it } from "vitest";
import {
  assessCurrentHairDiagnosis,
  createCurrentHairDiagnosis,
  summarizeCurrentHairDiagnosis,
  validateCurrentHairDiagnosis,
  type CurrentHairDiagnosis,
  type CurrentHairDiagnosisGlobal,
  type CurrentHairDiagnosisZone,
  type CurrentHairDiagnosisZones,
} from "../../src/app/current-hair-diagnosis.js";

function zone(
  overrides: Partial<CurrentHairDiagnosisZone> = {},
): CurrentHairDiagnosisZone {
  return {
    currentLevel: 6,
    naturalLevel: 6,
    greyPercent: 0,
    resistantGrey: "NO",
    existingColor: "NATURAL",
    porosity: "LOW",
    elasticity: "GOOD",
    damage: "NONE",
    banding: "NONE",
    confidence: 0.9,
    ...overrides,
  };
}

function zones(
  overrides: Partial<CurrentHairDiagnosisZones> = {},
): CurrentHairDiagnosisZones {
  return {
    root: zone(),
    mid: zone(),
    ends: zone(),
    faceFrame: zone(),
    ...overrides,
  };
}

function global(
  overrides: Partial<CurrentHairDiagnosisGlobal> = {},
): CurrentHairDiagnosisGlobal {
  return {
    hairLength: "LONG",
    strandThickness: "MEDIUM",
    density: "MEDIUM",
    scalpSensitivity: "NONE",
    previousChemicalServices: ["PERMANENT_COLOR"],
    lastChemicalServiceWeeksAgo: 12,
    allergyTestStatus: "PASSED",
    ...overrides,
  };
}

function diagnosis(
  overrides: Partial<CurrentHairDiagnosis> = {},
): CurrentHairDiagnosis {
  return {
    schemaVersion: 1,
    diagnosisId: "diag_2026_001",
    createdAt: "2026-12-30T10:00:00Z",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    employeeConfirmed: true,
    confirmedAt: "2026-12-30T10:05:00Z",
    zones: zones(),
    global: global(),
    ...overrides,
  };
}

describe("current hair diagnosis creation and immutability", () => {
  it("creates a confirmed employee diagnosis", () => {
    const result = createCurrentHairDiagnosis(diagnosis());
    expect(result.employeeConfirmed).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.zones)).toBe(true);
    expect(Object.isFrozen(result.zones.root)).toBe(true);
    expect(Object.isFrozen(result.global.previousChemicalServices)).toBe(true);
  });

  it("creates an unconfirmed model proposal", () => {
    const result = createCurrentHairDiagnosis(
      diagnosis({
        provenanceKind: "OPEN_SOURCE_MODEL",
        adapterId: "model_adapter_1",
        adapterVersion: "1.2.0",
        employeeConfirmed: false,
        confirmedAt: null,
      }),
    );
    expect(result.employeeConfirmed).toBe(false);
    expect(result.confirmedAt).toBeNull();
  });

  it("does not mutate the caller input", () => {
    const input = diagnosis();
    const before = JSON.stringify(input);
    createCurrentHairDiagnosis(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(Object.isFrozen(input)).toBe(false);
  });

  it("returns an independent frozen copy", () => {
    const input = diagnosis();
    const result = createCurrentHairDiagnosis(input);
    expect(result).not.toBe(input);
    expect(result.zones).not.toBe(input.zones);
    expect(result.global.previousChemicalServices).not.toBe(
      input.global.previousChemicalServices,
    );
  });

  it("throws the first error code and path", () => {
    expect(() => createCurrentHairDiagnosis({})).toThrow(
      "REQUIRED_FIELD_ABSENT at adapterId",
    );
  });
});

describe("current hair diagnosis validation", () => {
  it("accepts a complete confirmed diagnosis", () => {
    expect(validateCurrentHairDiagnosis(diagnosis()).valid).toBe(true);
  });

  it("accepts a complete unconfirmed proposal", () => {
    const input = diagnosis({
      employeeConfirmed: false,
      confirmedAt: null,
    });
    expect(validateCurrentHairDiagnosis(input)).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("returns one root error for a non-object input", () => {
    expect(validateCurrentHairDiagnosis(null)).toEqual({
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    });
    expect(validateCurrentHairDiagnosis([]).errors).toHaveLength(1);
  });

  it("rejects unknown and personal fields at every level", () => {
    const input = {
      ...diagnosis(),
      clientName: "private",
      photoUrl: "https://example.test/photo",
      zones: {
        ...zones(),
        root: { ...zone(), freeText: "notes" },
      },
      global: { ...global(), accountId: "account" },
    };
    const errors = validateCurrentHairDiagnosis(input).errors;
    expect(errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "clientName",
    });
    expect(errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "photoUrl",
    });
    expect(errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "zones.root.freeText",
    });
    expect(errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "global.accountId",
    });
  });

  it("requires the schema version to be exactly one", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      schemaVersion: 2,
    });
    expect(result.errors).toContainEqual({
      code: "SCHEMA_VERSION_UNSUPPORTED",
      path: "schemaVersion",
    });
  });

  it("rejects invalid identifiers and adapter versions", () => {
    const invalidId = validateCurrentHairDiagnosis({
      ...diagnosis(),
      diagnosisId: "diagnosis id",
    });
    expect(invalidId.errors).toContainEqual({
      code: "INVALID_IDENTIFIER",
      path: "diagnosisId",
    });

    const invalidVersion = validateCurrentHairDiagnosis({
      ...diagnosis(),
      provenanceKind: "OPEN_SOURCE_MODEL",
      adapterId: "adapter_1",
      adapterVersion: "version with spaces",
    });
    expect(invalidVersion.errors).toContainEqual({
      code: "INVALID_IDENTIFIER",
      path: "adapterVersion",
    });
  });

  it("requires an adapter identifier for non-employee provenance", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      provenanceKind: "OPEN_SOURCE_MODEL",
      adapterId: null,
    });
    expect(result.errors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_REQUIRED",
      path: "adapterId",
    });
  });

  it("prohibits adapter metadata for human employee provenance", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      adapterId: "employee_adapter",
      adapterVersion: "1.0",
    });
    expect(result.errors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_NOT_ALLOWED",
      path: "adapterId",
    });
    expect(result.errors).toContainEqual({
      code: "ADAPTER_VERSION_NOT_ALLOWED",
      path: "adapterVersion",
    });
  });

  it("checks confirmation time only for confirmed diagnoses", () => {
    const absentTime = validateCurrentHairDiagnosis({
      ...diagnosis(),
      confirmedAt: null,
    });
    expect(absentTime.errors).toContainEqual({
      code: "CONFIRMATION_TIMESTAMP_REQUIRED",
      path: "confirmedAt",
    });

    const notAllowed = validateCurrentHairDiagnosis({
      ...diagnosis(),
      employeeConfirmed: false,
      confirmedAt: "2026-12-30T10:05:00Z",
    });
    expect(notAllowed.errors).toContainEqual({
      code: "CONFIRMATION_TIMESTAMP_NOT_ALLOWED",
      path: "confirmedAt",
    });
  });

  it("validates ISO timestamps and their chronological order", () => {
    const invalid = validateCurrentHairDiagnosis({
      ...diagnosis(),
      createdAt: "yesterday",
    });
    expect(invalid.errors).toContainEqual({
      code: "INVALID_TIMESTAMP",
      path: "createdAt",
    });

    const impossibleDate = validateCurrentHairDiagnosis({
      ...diagnosis(),
      createdAt: "2026-02-31T10:00:00Z",
    });
    expect(impossibleDate.errors).toContainEqual({
      code: "INVALID_TIMESTAMP",
      path: "createdAt",
    });

    const reversed = validateCurrentHairDiagnosis({
      ...diagnosis(),
      confirmedAt: "2026-12-30T09:59:00Z",
    });
    expect(reversed.errors).toContainEqual({
      code: "TIMESTAMP_ORDER_INVALID",
      path: "confirmedAt",
    });
  });

  it("does not cascade adapter checks from an invalid provenance", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      provenanceKind: "NOT_A_PROVENANCE",
      adapterId: null,
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "provenanceKind",
    });
    expect(result.errors).not.toContainEqual({
      code: "ADAPTER_IDENTIFIER_REQUIRED",
      path: "adapterId",
    });
  });

  it("does not cascade confirmation checks from a non-boolean flag", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      employeeConfirmed: "yes",
      confirmedAt: null,
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "employeeConfirmed",
    });
    expect(result.errors).not.toContainEqual({
      code: "CONFIRMATION_TIMESTAMP_REQUIRED",
      path: "confirmedAt",
    });
  });

  it("does not check timestamp order when either timestamp is invalid", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      createdAt: "invalid",
    });
    expect(result.errors).not.toContainEqual({
      code: "TIMESTAMP_ORDER_INVALID",
      path: "confirmedAt",
    });
  });

  it("rejects out-of-range zone measurements", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      zones: {
        ...zones(),
        root: {
          ...zone(),
          currentLevel: 11,
          naturalLevel: 0,
          greyPercent: 101,
          confidence: 1.1,
        },
      },
    });
    expect(
      result.errors.filter((error) => error.code === "NUMBER_OUT_OF_RANGE"),
    ).toHaveLength(4);
  });

  it("rejects invalid zone enums and non-finite numbers", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      zones: {
        ...zones(),
        mid: {
          ...zone(),
          existingColor: "temporary",
          confidence: Number.POSITIVE_INFINITY,
        },
      },
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "zones.mid.existingColor",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "zones.mid.confidence",
    });
  });

  it("rejects invalid global enums and negative service age", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: {
        ...global(),
        hairLength: "waist",
        lastChemicalServiceWeeksAgo: -1,
      },
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "global.hairLength",
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "global.lastChemicalServiceWeeksAgo",
    });
  });

  it("rejects empty chemical history", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: global({ previousChemicalServices: [] }),
    });
    expect(result.errors).toContainEqual({
      code: "INCONSISTENT_HISTORY",
      path: "global.previousChemicalServices",
    });
  });

  it("requires none to be exclusive", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: global({ previousChemicalServices: ["NONE", "BLEACH"] }),
    });
    expect(result.errors).toContainEqual({
      code: "INCONSISTENT_HISTORY",
      path: "global.previousChemicalServices",
    });
  });

  it("requires unknown to be exclusive", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: global({ previousChemicalServices: ["UNKNOWN", "HENNA"] }),
    });
    expect(result.errors).toContainEqual({
      code: "INCONSISTENT_HISTORY",
      path: "global.previousChemicalServices",
    });
  });

  it("does not allow a service age with none or unknown history", () => {
    for (const service of ["NONE", "UNKNOWN"] as const) {
      const result = validateCurrentHairDiagnosis({
        ...diagnosis(),
        global: global({
          previousChemicalServices: [service],
          lastChemicalServiceWeeksAgo: 4,
        }),
      });
      expect(result.errors).toContainEqual({
        code: "INCONSISTENT_HISTORY",
        path: "global.lastChemicalServiceWeeksAgo",
      });
    }
  });

  it("allows unknown service timing when an actual service is known", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: global({
        previousChemicalServices: ["BLEACH"],
        lastChemicalServiceWeeksAgo: null,
      }),
    });
    expect(result.valid).toBe(true);
  });

  it("rejects duplicate chemical services", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: global({
        previousChemicalServices: ["BLEACH", "BLEACH"],
      }),
    });
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "global.previousChemicalServices.1",
    });
  });

  it("does not cascade from absent or malformed zone and global containers", () => {
    const noZones = validateCurrentHairDiagnosis({
      ...diagnosis(),
      zones: null,
    });
    expect(noZones.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "zones",
    });
    expect(noZones.errors.some((error) => error.path.startsWith("zones."))).toBe(
      false,
    );

    const noRoot = validateCurrentHairDiagnosis({
      ...diagnosis(),
      zones: {
        mid: zone(),
        ends: zone(),
        faceFrame: zone(),
      },
    });
    expect(noRoot.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "zones.root",
    });
    expect(
      noRoot.errors.some((error) => error.path.startsWith("zones.root.")),
    ).toBe(false);

    const badRoot = validateCurrentHairDiagnosis({
      ...diagnosis(),
      zones: {
        ...zones(),
        root: null,
      },
    });
    expect(badRoot.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "zones.root",
    });
    expect(
      badRoot.errors.some((error) => error.path.startsWith("zones.root.")),
    ).toBe(false);

    const noGlobal = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: null,
    });
    expect(noGlobal.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "global",
    });
    expect(
      noGlobal.errors.some((error) => error.path.startsWith("global.")),
    ).toBe(false);
  });

  it("does not cascade history rules when services are not an array", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      global: {
        ...global(),
        previousChemicalServices: "BLEACH",
      },
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "global.previousChemicalServices",
    });
    expect(result.errors).not.toContainEqual({
      code: "INCONSISTENT_HISTORY",
      path: "global.previousChemicalServices",
    });
  });

  it("sorts validation errors by code order and then path", () => {
    const result = validateCurrentHairDiagnosis({
      ...diagnosis(),
      zones: {
        ...zones(),
        root: {
          ...zone(),
          currentLevel: 12,
          naturalLevel: 0,
        },
      },
      extraField: true,
    });
    const codes = result.errors.map((error) => error.code);
    expect(codes.indexOf("UNKNOWN_FIELD")).toBeLessThan(
      codes.indexOf("NUMBER_OUT_OF_RANGE"),
    );
    const rangePaths = result.errors
      .filter((error) => error.code === "NUMBER_OUT_OF_RANGE")
      .map((error) => error.path);
    expect(rangePaths).toEqual([
      "zones.root.currentLevel",
      "zones.root.naturalLevel",
    ]);
  });
});

describe("current hair diagnosis readiness assessment", () => {
  it("is ready when all required readings are known and safe", () => {
    expect(assessCurrentHairDiagnosis(diagnosis())).toEqual({
      status: "READY_FOR_EXPERT_DECISION",
      reasons: [],
    });
  });

  it("requires employee reading for an unconfirmed proposal", () => {
    const result = assessCurrentHairDiagnosis(
      diagnosis({ employeeConfirmed: false, confirmedAt: null }),
    );
    expect(result.status).toBe("NEEDS_EMPLOYEE_READING");
    expect(result.reasons).toContain("DIAGNOSIS_NOT_CONFIRMED");
  });

  it("collects absent levels, root grey, unknown readings and history", () => {
    const result = assessCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({
            currentLevel: null,
            greyPercent: null,
            existingColor: "UNKNOWN",
            porosity: "UNKNOWN",
            damage: "UNKNOWN",
            elasticity: "UNKNOWN",
          }),
          mid: zone({ currentLevel: null }),
          ends: zone({ currentLevel: null }),
          faceFrame: zone({ currentLevel: null }),
        }),
        global: global({
          previousChemicalServices: ["UNKNOWN"],
          lastChemicalServiceWeeksAgo: null,
          allergyTestStatus: "NOT_DONE",
        }),
      }),
    );
    expect(result.status).toBe("NEEDS_EMPLOYEE_READING");
    expect(result.reasons).toEqual([
      "ROOT_CURRENT_LEVEL_ABSENT",
      "MID_CURRENT_LEVEL_ABSENT",
      "ENDS_CURRENT_LEVEL_ABSENT",
      "FACE_FRAME_CURRENT_LEVEL_ABSENT",
      "ROOT_GREY_PERCENT_ABSENT",
      "EXISTING_COLOR_UNKNOWN",
      "POROSITY_UNKNOWN",
      "DAMAGE_UNKNOWN",
      "ELASTICITY_UNKNOWN",
      "CHEMICAL_HISTORY_UNKNOWN",
      "ALLERGY_TEST_NOT_DONE",
    ]);
  });

  it.each([
    ["allergy test failed", "ALLERGY_TEST_FAILED"],
    ["high scalp sensitivity", "SCALP_SENSITIVITY_HIGH"],
    ["severe damage", "SEVERE_DAMAGE_PRESENT"],
    ["poor elasticity", "POOR_ELASTICITY_PRESENT"],
    ["metallic salts", "METALLIC_SALTS_PRESENT"],
    ["henna", "HENNA_PRESENT"],
  ] as const)("requires safety review for %s", (_label, expectedReason) => {
    const overrides: Partial<CurrentHairDiagnosis> =
      expectedReason === "ALLERGY_TEST_FAILED"
        ? { global: global({ allergyTestStatus: "FAILED" }) }
        : expectedReason === "SCALP_SENSITIVITY_HIGH"
          ? { global: global({ scalpSensitivity: "HIGH" }) }
          : expectedReason === "SEVERE_DAMAGE_PRESENT"
            ? { zones: zones({ root: zone({ damage: "SEVERE" }) }) }
            : expectedReason === "POOR_ELASTICITY_PRESENT"
              ? { zones: zones({ root: zone({ elasticity: "POOR" }) }) }
              : expectedReason === "METALLIC_SALTS_PRESENT"
                ? {
                    global: global({
                      previousChemicalServices: ["METALLIC_SALTS"],
                    }),
                  }
                : {
                    global: global({
                      previousChemicalServices: ["HENNA"],
                    }),
                  };
    const result = assessCurrentHairDiagnosis(diagnosis(overrides));
    expect(result.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(result.reasons).toContain(expectedReason);
  });

  it("prioritizes safety review and preserves every reason in contract order", () => {
    const result = assessCurrentHairDiagnosis(
      diagnosis({
        employeeConfirmed: false,
        confirmedAt: null,
        zones: zones({
          root: zone({
            currentLevel: null,
            greyPercent: null,
            existingColor: "HENNA",
            damage: "SEVERE",
            elasticity: "POOR",
          }),
        }),
        global: global({
          previousChemicalServices: ["METALLIC_SALTS"],
          allergyTestStatus: "FAILED",
          scalpSensitivity: "HIGH",
        }),
      }),
    );
    expect(result.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(result.reasons).toEqual([
      "DIAGNOSIS_NOT_CONFIRMED",
      "ROOT_CURRENT_LEVEL_ABSENT",
      "ROOT_GREY_PERCENT_ABSENT",
      "SEVERE_DAMAGE_PRESENT",
      "POOR_ELASTICITY_PRESENT",
      "ALLERGY_TEST_FAILED",
      "SCALP_SENSITIVITY_HIGH",
      "METALLIC_SALTS_PRESENT",
      "HENNA_PRESENT",
    ].sort((left, right) => {
      const order = [
        "DIAGNOSIS_NOT_CONFIRMED",
        "ROOT_CURRENT_LEVEL_ABSENT",
        "MID_CURRENT_LEVEL_ABSENT",
        "ENDS_CURRENT_LEVEL_ABSENT",
        "FACE_FRAME_CURRENT_LEVEL_ABSENT",
        "ROOT_GREY_PERCENT_ABSENT",
        "EXISTING_COLOR_UNKNOWN",
        "POROSITY_UNKNOWN",
        "DAMAGE_UNKNOWN",
        "ELASTICITY_UNKNOWN",
        "CHEMICAL_HISTORY_UNKNOWN",
        "ALLERGY_TEST_NOT_DONE",
        "ALLERGY_TEST_FAILED",
        "SCALP_SENSITIVITY_HIGH",
        "SEVERE_DAMAGE_PRESENT",
        "POOR_ELASTICITY_PRESENT",
        "METALLIC_SALTS_PRESENT",
        "HENNA_PRESENT",
      ];
      return order.indexOf(left) - order.indexOf(right);
    }));
  });

  it("detects existing color uncertainty in any zone", () => {
    const result = assessCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          faceFrame: zone({ existingColor: "UNKNOWN" }),
        }),
      }),
    );
    expect(result.reasons).toContain("EXISTING_COLOR_UNKNOWN");
  });
});

describe("current hair diagnosis numeric summary", () => {
  it("calculates weighted current level and level spread", () => {
    const result = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({
            currentLevel: 8,
            naturalLevel: 5,
            greyPercent: 30,
            resistantGrey: "YES",
          }),
          mid: zone({ currentLevel: 6 }),
          ends: zone({ currentLevel: 4 }),
          faceFrame: zone({ currentLevel: 10 }),
        }),
      }),
    );
    expect(result.currentLevel).toBe(6.7);
    expect(result.levelSpread).toBe(6);
    expect(result.naturalRootLevel).toBe(5);
    expect(result.rootGreyPercent).toBe(30);
    expect(result.greyBand).toBe("MEDIUM");
    expect(result.resistantGrey).toBe("YES");
  });

  it("redistributes weights over present levels and rounds to one decimal", () => {
    const result = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({ currentLevel: 8 }),
          mid: zone({ currentLevel: null }),
          ends: zone({ currentLevel: 4 }),
          faceFrame: zone({ currentLevel: null }),
        }),
      }),
    );
    expect(result.currentLevel).toBe(6.2);
    expect(result.levelSpread).toBe(4);
  });

  it("returns null current level and spread when fewer than two levels exist", () => {
    const result = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({ currentLevel: null }),
          mid: zone({ currentLevel: null }),
          ends: zone({ currentLevel: null }),
          faceFrame: zone({ currentLevel: null }),
        }),
      }),
    );
    expect(result.currentLevel).toBeNull();
    expect(result.levelSpread).toBeNull();
  });

  it.each([
    [0, "NONE"],
    [29, "LOW"],
    [30, "MEDIUM"],
    [69, "MEDIUM"],
    [70, "HIGH"],
    [100, "HIGH"],
    [null, "UNKNOWN"],
  ] as const)("maps root grey %s to %s", (greyPercent, expectedBand) => {
    const result = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({ greyPercent }),
        }),
      }),
    );
    expect(result.greyBand).toBe(expectedBand);
  });

  it("selects the worst known condition and ignores unknown values", () => {
    const result = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({
            porosity: "LOW",
            damage: "MILD",
            elasticity: "GOOD",
          }),
          mid: zone({
            porosity: "UNKNOWN",
            damage: "SEVERE",
            elasticity: "REDUCED",
          }),
          ends: zone({
            porosity: "HIGH",
            damage: "UNKNOWN",
            elasticity: "POOR",
          }),
        }),
      }),
    );
    expect(result.worstPorosity).toBe("HIGH");
    expect(result.worstDamage).toBe("SEVERE");
    expect(result.worstElasticity).toBe("POOR");
  });

  it("returns unknown when all values for a worst-condition field are unknown", () => {
    const result = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({
            porosity: "UNKNOWN",
            damage: "UNKNOWN",
            elasticity: "UNKNOWN",
          }),
          mid: zone({
            porosity: "UNKNOWN",
            damage: "UNKNOWN",
            elasticity: "UNKNOWN",
          }),
          ends: zone({
            porosity: "UNKNOWN",
            damage: "UNKNOWN",
            elasticity: "UNKNOWN",
          }),
          faceFrame: zone({
            porosity: "UNKNOWN",
            damage: "UNKNOWN",
            elasticity: "UNKNOWN",
          }),
        }),
      }),
    );
    expect(result.worstPorosity).toBe("UNKNOWN");
    expect(result.worstDamage).toBe("UNKNOWN");
    expect(result.worstElasticity).toBe("UNKNOWN");
  });

  it("returns tri-state artificial color, bleach, henna and metallic salts", () => {
    const positive = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({ existingColor: "ARTIFICIAL_PERMANENT" }),
          mid: zone({ existingColor: "BLEACHED" }),
          ends: zone({ existingColor: "HENNA" }),
          faceFrame: zone({ existingColor: "METALLIC_SALTS" }),
        }),
        global: global({
          previousChemicalServices: ["PERMANENT_COLOR"],
        }),
      }),
    );
    expect(positive.artificialColorPresent).toBe(true);
    expect(positive.bleachPresent).toBe(true);
    expect(positive.hennaPresent).toBe(true);
    expect(positive.metallicSaltsPresent).toBe(true);

    const uncertain = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({
          root: zone({ existingColor: "UNKNOWN" }),
        }),
        global: global({
          previousChemicalServices: ["UNKNOWN"],
          lastChemicalServiceWeeksAgo: null,
        }),
      }),
    );
    expect(uncertain.artificialColorPresent).toBeNull();
    expect(uncertain.bleachPresent).toBeNull();
    expect(uncertain.hennaPresent).toBeNull();
    expect(uncertain.metallicSaltsPresent).toBeNull();

    const absent = summarizeCurrentHairDiagnosis(
      diagnosis({
        global: global({ previousChemicalServices: ["KERATIN"] }),
      }),
    );
    expect(absent.artificialColorPresent).toBe(false);
    expect(absent.bleachPresent).toBe(false);
    expect(absent.hennaPresent).toBe(false);
    expect(absent.metallicSaltsPresent).toBe(false);
  });

  it("summarizes banding as true, null or false", () => {
    const present = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({ ends: zone({ banding: "MILD" }) }),
      }),
    );
    expect(present.bandingPresent).toBe(true);

    const unknown = summarizeCurrentHairDiagnosis(
      diagnosis({
        zones: zones({ ends: zone({ banding: "UNKNOWN" }) }),
      }),
    );
    expect(unknown.bandingPresent).toBeNull();

    const absent = summarizeCurrentHairDiagnosis(diagnosis());
    expect(absent.bandingPresent).toBe(false);
  });
});
