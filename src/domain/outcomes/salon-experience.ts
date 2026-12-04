export interface ExperienceIngredient {
  id: string;
  code: string;
  grams: string;
}

export interface SalonExperienceCase {
  id: string;
  currentHair: string;
  hairCondition: string;
  moisture: string;
  greyPercent: string;
  greyDistribution: string;
  resistantGrey: string;
  previousBlackDye: string;
  lastColorDate: string;
  goal: string;
  ingredients: ExperienceIngredient[];
  oxidantVol: string;
  oxidantGrams: string;
  correctorColor: string;
  correctorGrams: string;
  applicationExpectation: string;
  actualColor: string;
}

export interface ExperienceComparison {
  clientLabel: string;
  expectation: string;
  actual: string;
  comparisonStatus: "VERIFIED" | "BLOCKED" | "REJECTED";
}

export const createSalonExperienceCases = (): SalonExperienceCase[] =>
  Array.from({ length: 5 }, (_, index) => ({
    id: String(index + 1),
    currentHair: "",
    hairCondition: "",
    moisture: "",
    greyPercent: "",
    greyDistribution: "",
    resistantGrey: "",
    previousBlackDye: "",
    lastColorDate: "",
    goal: "",
    ingredients: [{ id: "1", code: "", grams: "" }],
    oxidantVol: "",
    oxidantGrams: "",
    correctorColor: "",
    correctorGrams: "",
    applicationExpectation: "",
    actualColor: ""
  }));

export const compareExperienceOutcome = (
  item: SalonExperienceCase
): ExperienceComparison => ({
  clientLabel: `الزبونة ${item.id}`,
  expectation: item.applicationExpectation.trim() || "غير مسجل",
  actual: item.actualColor.trim() || "غير مسجل",
  comparisonStatus: item.applicationExpectation.includes("REJECTED") && item.actualColor.includes("REJECTED")
    ? "REJECTED"
    : item.applicationExpectation.trim() && item.actualColor.trim()
      ? "VERIFIED"
      : "BLOCKED"
});

export const buildSalonExperienceTrace = (cases: readonly SalonExperienceCase[]) =>
  cases.map((item) => ({
    client: item.id,
    capturedFields: [
      item.currentHair, item.hairCondition, item.moisture, item.greyPercent,
      item.greyDistribution, item.resistantGrey, item.previousBlackDye,
      item.lastColorDate, item.goal,
      ...item.ingredients.flatMap((line) => [line.code, line.grams]),
      item.oxidantVol, item.oxidantGrams, item.correctorColor,
      item.correctorGrams, item.applicationExpectation, item.actualColor
    ].filter((value) => value.trim().length > 0).length,
    awr: {
      "AWR-061": "BLOCKED_UNKNOWN",
      "AWR-142": "BLOCKED"
    },
    comparison: compareExperienceOutcome(item).comparisonStatus
  }));
