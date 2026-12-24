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

export interface ShadowDyeDeveloperInput {
  serviceType: string | null | undefined;
  hairHistory: string | null | undefined;
  currentLevel: number | null;
  targetLevel: number;
  ash: number;
  beige: number;
  greyPercentage: number | null;
  greyStrategy: "FULL_COVERAGE" | "GREY_BLENDING" | null | undefined;
  stubbornGrey: boolean | undefined;
  hairTexture: "fine" | "normal" | "coarse" | "unknown" | undefined;
  hairResistance: "normal" | "resistant" | "unknown" | undefined;
  porosity: "LOW" | "NORMAL" | "HIGH" | "UNKNOWN" | undefined;
  hairCondition: "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING" | undefined;
  dyeGrams: number | null;
}

export interface ShadowDyeDeveloperDecision extends Omit<DyeDeveloperDecision, "developerGrams"> {
  developerGrams: number | null;
  developerGramsProvisional: number | null;
  developerGramsConfirmed: null;
  provisional: true;
}

function emptyShadowDecision(
  status: "blocked" | "assessment",
  reason: string,
  trace: string,
): ShadowDyeDeveloperDecision {
  return {
    status,
    developerVolume: null,
    developerGrams: null,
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

function mapHistory(value: string | null | undefined): DyeHairHistory | null {
  if (value === "NATURAL" || value === "PREVIOUSLY_COLORED" || value === "PREVIOUSLY_LIGHTENED") return value;
  return null;
}

function mapTexture(value: ShadowDyeDeveloperInput["hairTexture"]): DyeHairTexture {
  if (value === "fine") return "FINE";
  if (value === "normal") return "MEDIUM";
  if (value === "coarse") return "COARSE";
  return "UNKNOWN";
}

function mapResistance(value: ShadowDyeDeveloperInput["hairResistance"]): DyeHairResistance {
  if (value === "normal") return "NORMAL";
  if (value === "resistant") return "RESISTANT";
  return "UNKNOWN";
}

function mapPorosity(value: ShadowDyeDeveloperInput["porosity"]): DyePorosity {
  if (value === "LOW" || value === "NORMAL" || value === "HIGH") return value;
  return "UNKNOWN";
}

function mapCondition(value: ShadowDyeDeveloperInput["hairCondition"]): DyeHairCondition {
  if (value === "HEALTHY") return "HEALTHY";
  if (value === "DRY_OR_SLIGHTLY_DAMAGED") return "WEAK";
  if (value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") return "CLEARLY_DAMAGED";
  return "UNKNOWN";
}

function mapGreyStrategy(value: ShadowDyeDeveloperInput["greyStrategy"]): DyeGreyStrategy {
  return value === "FULL_COVERAGE" || value === "GREY_BLENDING" ? value : null;
}

export function decideShadowDyeDeveloper(
  input: ShadowDyeDeveloperInput,
): ShadowDyeDeveloperDecision {
  if (!input.serviceType) {
    return emptyShadowDecision(
      "blocked",
      "SERVICE_TYPE_REQUIRED",
      "Shadow serviceType is missing; no DYE fallback was inferred and chemical selection was stopped.",
    );
  }
  if (input.serviceType !== "DYE") {
    return emptyShadowDecision(
      "blocked",
      "UNSUPPORTED_SERVICE",
      "Non-DYE service: the DYE decision module was not invoked.",
    );
  }

  const hairHistory = mapHistory(input.hairHistory);
  if (hairHistory === null) {
    return emptyShadowDecision(
      "blocked",
      "HISTORY_REQUIRED",
      "Shadow has no verified hairHistory; no NATURAL default was inferred and chemical selection was stopped.",
    );
  }
  if (input.currentLevel === null || !Number.isFinite(input.currentLevel)) {
    return emptyShadowDecision(
      "assessment",
      "CURRENT_LEVEL_REQUIRED",
      "Current level is unavailable in the Shadow planner; no substitute level was inferred.",
    );
  }
  if (input.greyPercentage === null || !Number.isFinite(input.greyPercentage)) {
    return emptyShadowDecision(
      "assessment",
      "GREY_PERCENTAGE_REQUIRED",
      "Grey percentage is unavailable; no zero-grey default was inferred.",
    );
  }

  if (input.dyeGrams !== null &&
      (!Number.isFinite(input.dyeGrams) || input.dyeGrams <= 0)) {
    return emptyShadowDecision(
      "blocked",
      "INVALID_DYE_GRAMS",
      "Shadow received a non-positive or non-finite provisional dye-gram quantity; no internal quantity was substituted.",
    );
  }
  const hasProvisionalDyeGrams = input.dyeGrams !== null;
  const decisionBasisGrams = input.dyeGrams ?? 1;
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
    dyeGrams: decisionBasisGrams,
  });

  const developerGramsProvisional = hasProvisionalDyeGrams
    ? decision.developerGrams
    : null;
  const trace = [
    ...decision.trace,
    `Shadow mapping inputs: serviceType=DYE; hairHistory=${hairHistory}; currentLevel=${input.currentLevel}; targetLevel=${input.targetLevel}; ash=${input.ash}; beige=${input.beige}; greyPercentage=${input.greyPercentage}; greyStrategy=${mapGreyStrategy(input.greyStrategy) ?? "NONE"}; stubbornGrey=${input.stubbornGrey === true}.`,
    `Shadow mapping: texture=${mapTexture(input.hairTexture)}, resistance=${mapResistance(input.hairResistance)}, porosity=${mapPorosity(input.porosity)}, condition=${mapCondition(input.hairCondition)}.`,
    "Shadow mapping: ash/beige are read from diagnosis.target.reflection. Missing reflection components are passed as 0.",
    hasProvisionalDyeGrams
      ? "Shadow mapping: provisional dye grams are passed as the 1:1 developer-gram basis."
      : "Shadow mapping: no provisional dye grams exist; 1g is an internal decision-only basis, not a client quantity. Only developerRatio is exposed and provisional developer grams remain null.",
    "Shadow mapping: result is provisional only; confirmed developer grams remain null and formula execution remains closed.",
  ];

  return {
    ...decision,
    developerGrams: developerGramsProvisional,
    developerGramsProvisional,
    developerGramsConfirmed: null,
    trace,
    approvedForFormulaExecution: false,
    provisional: true,
  };
}
