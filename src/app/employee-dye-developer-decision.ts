import {
  decideDyeDeveloper,
  type DyeDeveloperDecision,
  type DyeHairCondition,
  type DyeHairHistory,
  type DyeHairResistance,
  type DyeHairTexture,
  type DyePorosity,
  type DyeGreyStrategy,
} from "./dye-developer-decision.js";

export interface EmployeeDyeDeveloperInput {
  serviceType: string | undefined;
  hairHistory: string | undefined;
  currentLevel: number | null;
  targetLevel: number;
  ash: number;
  beige: number;
  greyPercentage: number | null;
  greyStrategy: "FULL_COVERAGE" | "GREY_BLENDING" | undefined;
  stubbornGrey: boolean | undefined;
  hairTexture: "UNKNOWN" | "FINE" | "MEDIUM" | "COARSE" | undefined;
  hairResistance: "UNKNOWN" | "NORMAL" | "RESISTANT" | undefined;
  porosity: "LOW" | "NORMAL" | "HIGH" | "UNKNOWN";
  hairCondition: "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING" | undefined;
  dyeGrams: number | null;
}

export interface EmployeeDyeDeveloperDecision extends Omit<DyeDeveloperDecision, "developerGrams"> {
  developerGramsProvisional: number | null;
  developerGramsConfirmed: null;
  provisional: true;
}

function emptyDecision(
  status: "blocked" | "assessment",
  reason: string,
  trace: string,
): EmployeeDyeDeveloperDecision {
  return {
    status,
    developerVolume: null,
    developerGramsProvisional: null,
    developerGramsConfirmed: null,
    developerRatio: null,
    processingWindowMinutes: null,
    checkAtMinutes: null,
    reasonCodes: [reason],
    warningCodes: [],
    trace: [trace],
    approvedForFormulaExecution: false,
    provisional: true,
  };
}

function mapHistory(value: string | undefined): DyeHairHistory | null {
  if (value === "NATURAL" || value === "PREVIOUSLY_COLORED" || value === "PREVIOUSLY_LIGHTENED") return value;
  return null;
}

function mapCondition(value: EmployeeDyeDeveloperInput["hairCondition"]): DyeHairCondition {
  // Employee contract: omitted hairCondition historically means HEALTHY.
  if (value === undefined || value === "HEALTHY") return "HEALTHY";
  if (value === "DRY_OR_SLIGHTLY_DAMAGED") return "WEAK";
  if (value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") return "CLEARLY_DAMAGED";
  return "UNKNOWN";
}

function mapGreyStrategy(value: EmployeeDyeDeveloperInput["greyStrategy"]): DyeGreyStrategy {
  return value === "FULL_COVERAGE" || value === "GREY_BLENDING" ? value : null;
}

function mapTexture(value: EmployeeDyeDeveloperInput["hairTexture"]): DyeHairTexture {
  return value === "FINE" || value === "MEDIUM" || value === "COARSE" ? value : "UNKNOWN";
}

function mapResistance(value: EmployeeDyeDeveloperInput["hairResistance"]): DyeHairResistance {
  return value === "NORMAL" || value === "RESISTANT" ? value : "UNKNOWN";
}

function mapPorosity(value: EmployeeDyeDeveloperInput["porosity"]): DyePorosity {
  return value === "LOW" || value === "NORMAL" || value === "HIGH" ? value : "UNKNOWN";
}

export function decideEmployeeDyeDeveloper(
  input: EmployeeDyeDeveloperInput,
): EmployeeDyeDeveloperDecision {
  if (!input.serviceType) {
    return emptyDecision("blocked", "SERVICE_TYPE_REQUIRED",
      "Employee serviceType is missing; no DYE fallback was inferred.");
  }
  if (input.serviceType !== "DYE") {
    return emptyDecision("blocked", "UNSUPPORTED_SERVICE",
      "Non-DYE service bypasses the pure DYE decision module.");
  }
  const hairHistory = mapHistory(input.hairHistory);
  if (hairHistory === null) {
    return emptyDecision("blocked", "HISTORY_REQUIRED",
      "Employee hairHistory is missing or unsupported; NATURAL was not inferred.");
  }
  if (input.currentLevel === null || !Number.isFinite(input.currentLevel)) {
    return emptyDecision("assessment", "CURRENT_LEVEL_REQUIRED",
      "Employee current level is unavailable; no substitute level was inferred.");
  }
  if (input.greyPercentage === null || !Number.isFinite(input.greyPercentage)) {
    return emptyDecision("assessment", "GREY_PERCENTAGE_REQUIRED",
      "Employee grey percentage is unavailable; no zero-grey default was inferred.");
  }
  if (input.dyeGrams !== null && (!Number.isFinite(input.dyeGrams) || input.dyeGrams <= 0)) {
    return emptyDecision("blocked", "INVALID_DYE_GRAMS",
      "Employee dye grams are invalid; no replacement quantity was invented.");
  }

  const hasDyeGrams = input.dyeGrams !== null;
  const decision = decideDyeDeveloper({
    serviceType: input.serviceType,
    hairHistory,
    currentLevel: input.currentLevel,
    targetLevel: input.targetLevel,
    ash: input.ash,
    beige: input.beige,
    greyPercentage: input.greyPercentage,
    greyStrategy: mapGreyStrategy(input.greyStrategy),
    stubbornGrey: input.stubbornGrey === true,
    hairTexture: mapTexture(input.hairTexture),
    hairResistance: mapResistance(input.hairResistance),
    porosity: mapPorosity(input.porosity),
    hairCondition: mapCondition(input.hairCondition),
    dyeGrams: input.dyeGrams ?? 1,
  });
  const trace = [
    ...decision.trace,
    "Employee mapping: ash/beige are not decomposed in EmployeeInputValues; both are passed as 0 rather than inferred from reflection digits.",
    "Employee mapping: texture and resistance are not collected by the existing employee model; UNKNOWN is passed for both.",
    hasDyeGrams
      ? "Employee mapping: existing provisional dye grams are passed 1:1 as the developer-gram basis."
      : "Employee mapping: no dye grams were supplied; internal 1g decision basis only, exposed provisional grams remain null.",
    "Employee mapping: omitted hairCondition preserves the employee-model HEALTHY default; the pure policy still receives UNKNOWN only when explicitly supplied.",
    "Employee mapping: confirmed developer grams remain null and formula execution remains closed.",
  ];
  const { developerGrams, ...decisionWithoutGrams } = decision;
  return {
    ...decisionWithoutGrams,
    developerGramsProvisional: hasDyeGrams ? developerGrams : null,
    developerGramsConfirmed: null,
    trace,
    approvedForFormulaExecution: false,
    provisional: true,
  };
}
