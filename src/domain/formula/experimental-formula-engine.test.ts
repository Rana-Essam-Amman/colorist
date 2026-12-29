import { describe, expect, it } from "vitest";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";
import {
  APPROVED_FOR_FORMULA_EXECUTION,
  EXPERIMENTAL_NOTICE,
  evaluateExperimentalFormula,
  type ExperimentalFormulaInput,
  type FormulaGateEvidence,
} from "./experimental-formula-engine";

const completeEvidence: FormulaGateEvidence = {
  exactProductIdentity: "Product identity evidence",
  validShadeIdentity: "Shade identity evidence",
  chemicalAndColourHistory: "History evidence",
  sectionMappingAndBanding: "Section mapping evidence",
  hairConditionAndDamage: "Condition evidence",
  whiteHairDistribution: "Distribution evidence",
  exactFormulaAndProcessingInstructions: "Existing source evidence",
};
const validInput: ExperimentalFormulaInput = {
  naturalLevel: "6",
  whiteHairPercentage: 30,
  desiredLevel: "7",
  tone: "Ash",
  evidence: completeEvidence,
};

describe("experimental formula engine", () => {
  it("keeps official execution disabled and returns field-level UNKNOWN values", () => {
    const result = evaluateExperimentalFormula(validInput);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.status).toBe("EXPERIMENTAL_PARTIAL");
    expect(result.formula).not.toBeNull();
    expect(result.formula?.targetDyeGrams.status).toBe("UNKNOWN");
    expect(result.formula?.naturalDyeGrams.status).toBe("UNKNOWN");
    expect(result.formula?.correctorGrams.status).toBe("UNKNOWN");
    expect(result.formula?.oxidantGrams.status).toBe("UNKNOWN");
    expect(result.formula?.oxidantStrength.status).toBe("CALCULATED");
    expect(result.notice).toBe(EXPERIMENTAL_NOTICE);
  });

  it("calculates only the AWR-001 fashion-shade range at a 60g total", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 60 });
    expect(result.formula?.targetDyeGrams).toEqual({ status: "CALCULATED_RANGE", minGrams: 40, maxGrams: 45, source: "AWR-001" });
    expect(result.formula?.naturalDyeGrams).toEqual({ status: "CALCULATED_RANGE", minGrams: 15, maxGrams: 20, source: "AWR-001" });
    expect(result.formula?.oxidantGrams.status).toBe("CALCULATED");
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("scales the AWR-001 fashion split without choosing between the source's alternatives", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 30 });
    expect(result.formula?.targetDyeGrams).toMatchObject({ minGrams: 20, maxGrams: 22.5 });
    expect(result.formula?.naturalDyeGrams).toMatchObject({ minGrams: 7.5, maxGrams: 10 });
  });

  it("uses zero additional natural dye for a natural target under AWR-001", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "NATURAL", totalDyeGrams: 60 });
    expect(result.formula?.targetDyeGrams).toEqual({ status: "CALCULATED", grams: 60, source: "AWR-001" });
    expect(result.formula?.naturalDyeGrams).toEqual({ status: "CALCULATED", grams: 0, source: "AWR-001" });
  });

  it("rejects missing inputs and invalid total dye mass", () => {
    const missing = evaluateExperimentalFormula({ naturalLevel: "", whiteHairPercentage: 30, desiredLevel: "", tone: "" });
    expect(missing.status).toBe("INVALID_INPUT");
    expect(missing.formula).toBeNull();
    const badMass = evaluateExperimentalFormula({ ...validInput, totalDyeGrams: 0 });
    expect(badMass.inputErrors).toContain("TOTAL_DYE_GRAMS_MUST_BE_POSITIVE");
    expect(badMass.formula).toBeNull();
  });

  it.each([-1, 100.1, Number.NaN, Number.POSITIVE_INFINITY])("rejects invalid white-hair percentage %s", (percentage) => {
    const result = evaluateExperimentalFormula({ ...validInput, whiteHairPercentage: percentage });
    expect(result.status).toBe("INVALID_INPUT");
    expect(result.inputErrors).toContain("WHITE_HAIR_PERCENTAGE_OUT_OF_RANGE");
    expect(result.formula).toBeNull();
  });

  it("keeps all eight gates as official execution controls, not experimental calculation blockers", () => {
    const result = evaluateExperimentalFormula(validInput);
    expect(result.gates).toHaveLength(8);
    expect(result.missingGates).toEqual([]);
    const withoutEvidence = evaluateExperimentalFormula({ naturalLevel: validInput.naturalLevel, whiteHairPercentage: validInput.whiteHairPercentage, desiredLevel: validInput.desiredLevel, tone: validInput.tone });
    expect(withoutEvidence.status).toBe("EXPERIMENTAL_PARTIAL");
    expect(withoutEvidence.missingGates).toHaveLength(7);
    expect(withoutEvidence.formula).not.toBeNull();
    expect(withoutEvidence.approvedForFormulaExecution).toBe(false);
  });

  it("does not infer AWR-001 arithmetic when shade class, total mass, or supported grey range is absent", () => {
    const noClass = evaluateExperimentalFormula({ ...validInput, totalDyeGrams: 60 });
    const noMass = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION" });
    const outOfRuleRange = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 60, whiteHairPercentage: 41 });
    for (const result of [noClass, noMass, outOfRuleRange]) {
      expect(result.formula).not.toBeNull();
      expect(result.formula?.targetDyeGrams.status).toBe("UNKNOWN");
      expect(result.formula?.naturalDyeGrams.status).toBe("UNKNOWN");
    }
  });

  it("emits the actual AWR trace including the read-only AWR-019 layer for the supplied NL 5 / 30% grey / DL 7 / 7.1 / orange / medium case", () => {
    const shadeClassification = classifyModaStylingShadeCode("7.1");
    if (shadeClassification.status !== "KNOWN") throw new Error("Expected source-listed Elgon shade 7.1");
    const caseInput: ExperimentalFormulaInput = {
      naturalLevel: "5",
      whiteHairPercentage: 30,
      desiredLevel: "7",
      tone: "7.1",
      shadeClass: shadeClassification.shadeClass,
      totalDyeGrams: 60,
      unwantedUndertone: "ORANGE",
      correctorIntensity: "MEDIUM",
      safetyBoundaries: { hairCondition: "HEALTHY", lastColorDate: "2026-11-30", assessmentDate: "2026-12-03", moisture: "NORMAL", unwantedHue: "ORANGE", selectedCorrector: "BLUE" },
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "ORANGE",
        targetFinish: "PLATINUM",
        inci: "AQUA, ACID BLUE 9, ACID VIOLET 43",
        ingredientEvidence: "PACKAGE_LABEL",
        pigmentStrength: "STANDARD",
      },
      greyCoverage: {
        distribution: "SCATTERED", applicationHairState: "DRY", applicationDurationMinutes: 35,
        resistantGrey: false, previouslyBlackColored: false,
      },
    };

    const result = evaluateExperimentalFormula(caseInput);
    const trace = result.formula?.trace;

    expect(result.status).toBe("EXPERIMENTAL_PARTIAL");
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(trace).toHaveLength(29);
    expect(trace?.every((step) => Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(trace?.map((step) => step.step)).toEqual(Array.from({ length: 29 }, (_, index) => index + 1));
    expect(trace?.every((step) => /^AWR-\d{3}$/.test(step.rule))).toBe(true);
    expect(trace?.map(({ step, rule }) => [step, rule])).toEqual([
      [1, "AWR-013"],
      [2, "AWR-018"],
      [3, "AWR-001"],
      [4, "AWR-001"],
      [5, "AWR-016"],
      [6, "AWR-016"],
      [7, "AWR-016"],
      [8, "AWR-017"],
      [9, "AWR-017"],
      [10, "AWR-019"],
      [11, "AWR-019"],
      [12, "AWR-019"],
      [13, "AWR-019"],
      [14, "AWR-052"],
      [15, "AWR-050"],
      [16, "AWR-051"],
      [17, "AWR-053"], [18, "AWR-060"], [19, "AWR-061"], [20, "AWR-062"], [21, "AWR-063"],
      [22, "AWR-140"], [23, "AWR-063"], [24, "AWR-142"], [25, "AWR-143"],
      [26, "AWR-150"], [27, "AWR-151"], [28, "AWR-152"], [29, "AWR-153"],
    ]);
    expect(trace?.[2]?.detail).toContain("تصنيف الدرجة = FASHION");
    expect(trace?.[2]?.detail).not.toContain("UNKNOWN");
    expect(trace?.[3]?.detail).toContain("بدائل تقسيم الصبغة");
    expect(trace?.[3]?.detail).not.toContain("UNKNOWN");
    expect(result.formula?.targetDyeGrams).toMatchObject({ status: "CALCULATED_RANGE", minGrams: 36, maxGrams: 42 });
    expect(result.formula?.naturalDyeGrams).toMatchObject({ status: "CALCULATED_RANGE", minGrams: 15, maxGrams: 20 });
    expect(trace?.[0]?.detail).toBe("فرق الرفع = 2 (DL 7 - NL 5)");
    expect(trace?.[1]?.detail).toBe("الأوكسي = 20 Vol");
    expect(trace?.[4]?.detail).toBe("لون المصحح = أزرق (BLUE).");
    expect(trace?.[5]?.detail).toBe("كمية المصحح = 3-4غ.");
    expect(trace?.[7]?.detail).toContain("60غ");
    expect(trace?.[8]?.detail).toContain("مجموع الخلطة = 120غ");
    expect(result.shampooCorrection?.status).toBe("REJECTED_OLIVE_RISK");
    expect(result.shampooCorrection?.oliveRisk).toBe(true);
    expect(trace?.slice(13, 21).map((step) => step.rule)).toEqual(["AWR-052", "AWR-050", "AWR-051", "AWR-053", "AWR-060", "AWR-061", "AWR-062", "AWR-063"]);
    expect(trace?.[16]?.detail).toContain("يلزم الوصول أولاً إلى أصفر فاتح جداً");
    expect(trace?.slice(21, 25).map((step) => step.rule)).toEqual(["AWR-140", "AWR-063", "AWR-142", "AWR-143"]);
    expect(trace?.slice(25).map((step) => step.rule)).toEqual(["AWR-150", "AWR-151", "AWR-152", "AWR-153"]);
    expect(result.greyCoverage.decisions.map((decision) => decision.status)).toEqual(["ALLOWED_SCREEN_ONLY", "ALLOWED_SCREEN_ONLY", "NOT_APPLICABLE", "NOT_APPLICABLE"]);
    expect(result.greyCoverage.executionAuthorized).toBe(false);
    console.log("ENGINE_TRACE_LEGACY_DL7_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("ENGINE_TRACE_LEGACY_DL7_OUTPUT_END");
    console.log("CASE_VALIDATION_TRACE_BEGIN");
    console.log(JSON.stringify({
      safetyBoundaries: result.safetyBoundaries.decisions,
      greyCoverage: result.greyCoverage.decisions,
    }));
    console.log("CASE_VALIDATION_TRACE_END");

  });

  it("emits the complete 5.0 / HEALTHY / NORMAL / 0% scattered-grey / 8.3+9.1 case trace", () => {
    const shade83 = classifyModaStylingShadeCode("8.3");
    const shade91 = classifyModaStylingShadeCode("9.1");
    if (shade83.status !== "KNOWN" || shade91.status !== "KNOWN")
      throw new Error("Expected both source-listed Elgon Fashion shade components");
    const result = evaluateExperimentalFormula({
      naturalLevel: "5",
      whiteHairPercentage: 0,
      desiredLevel: "9",
      tone: "9.1",
      techniqueSafety: {
        currentHairCode: "5.0",
        currentHairCondition: "HEALTHY",
        moisture: "NORMAL",
        targetShadeCodes: ["8.3", "9.1"],
        shadeComponents: [{ code: "8.3", grams: 40 }, { code: "9.1", grams: 20 }],
        confirmedOxidantVol: 20,
        targetMode: "MIXING",
        baseBuilderCompleted: true,
        unwantedReflectionCode: ".3",
        unwantedReflectionName: "GOLDEN",
        correctorAmountGrams: 3,
        rinseHairState: "WET",
        rinseOxidantPercent: 2,
        rinseDurationMinutes: 15,
      },
      greyCoverage: {
        distribution: "SCATTERED",
        resistantGrey: false,
        previouslyBlackColored: false,
      },
    });
    const trace = result.formula?.trace;
    if (!trace) throw new Error("Expected complete-case runtime trace");

    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.formula?.targetDyeGrams.status).toBe("UNKNOWN");
    expect(result.formula?.naturalDyeGrams.status).toBe("UNKNOWN");
    expect(result.techniqueSafety.targetShadeValidation).toEqual([
      { code: "8.3", status: "VERIFIED" },
      { code: "9.1", status: "VERIFIED" },
    ]);
    expect(result.techniqueSafety.caseValidations.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: "AWR-063", status: "BLOCKED_UNKNOWN" },
      { id: "CORRECTOR-INPUT", status: "VERIFIED_INPUT" },
      { id: "AWR-001", status: "VERIFIED_INPUT" },
      { id: "AWR-001", status: "VERIFIED_INPUT" },
      { id: "AWR-001", status: "BLOCKED_UNKNOWN" },
      { id: "AWR-018", status: "REJECTED" },
      { id: "AWR-018", status: "REJECTED" },
    ]);
    expect(result.techniqueSafety.decisions.map(({ rule, status }) => ({ rule, status }))).toEqual([
      { rule: "AWR-140", status: "NOT_APPLICABLE" },
      { rule: "AWR-063", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-142", status: "BLOCKED" },
      { rule: "AWR-143", status: "ALLOWED_SCREEN_ONLY" },
    ]);
    expect(result.greyCoverage.decisions.map(({ status }) => status)).toEqual([
      "NOT_APPLICABLE", "NOT_APPLICABLE", "NOT_APPLICABLE", "NOT_APPLICABLE",
    ]);
    expect(result.safetyBoundaries.decisions.find(({ rule }) => rule === "AWR-060")?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(result.safetyBoundaries.decisions.find(({ rule }) => rule === "AWR-061")?.status).toBe("BLOCKED_UNKNOWN");
    expect(result.safetyBoundaries.decisions.find(({ rule }) => rule === "AWR-062")?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(result.techniqueSafety.decisions.find(({ rule }) => rule === "AWR-063")?.detail).toContain("GOLDEN");
    expect(result.techniqueSafety.decisions.find(({ rule }) => rule === "AWR-143")?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(result.techniqueSafety.decisions.find(({ rule }) => rule === "AWR-143")?.detail).toContain("شعر رطب");
    expect(result.techniqueSafety.caseValidations[4]?.detail).toContain("Fashion + Fashion");
    expect(result.techniqueSafety.caseValidations[5]?.detail).toContain("فرق الرفع 3");
    expect(result.techniqueSafety.caseValidations[6]?.detail).toContain("فرق الرفع 4");
    expect(trace.map(({ step }) => step)).toEqual(Array.from({ length: trace.length }, (_, index) => index + 1));
    expect(trace[0]?.detail).toContain("فرق الرفع = 4");
    expect(trace[1]?.rule).toBe("AWR-017");
    expect(trace[1]?.detail).toContain("20 Vol مدخل مؤكد");
    expect(trace[1]?.detail).toContain("فرق الرفع 3");
    expect(trace[1]?.detail).toContain("فرق الرفع 4");
    expect(trace[2]?.detail).toContain("8.3");
    expect(trace[2]?.detail).toContain("9.1");
    expect(trace[3]?.detail).toContain("Fashion + Fashion");
    expect(trace[4]?.detail).toContain("GOLDEN");
    expect(trace[5]?.rule).toBe("AWR-016");
    expect(trace[5]?.detail).toContain("3غ مدخل مؤكد");
    const healthyTraceStep = trace.find(({ rule, detail }) => rule === "AWR-060" && detail.includes("HEALTHY"));
    expect(healthyTraceStep).toBeDefined();
    const rinseTraceStep = trace.find(({ rule, detail }) => rule === "AWR-143" && detail.includes("شعر رطب"));
    expect(rinseTraceStep?.detail).toContain("2%");
    expect(rinseTraceStep?.detail).toContain("15 دقيقة");
    const goldenTraceSteps = trace.filter(({ rule, detail }) => rule === "AWR-063" && detail.includes("GOLDEN"));
    expect(goldenTraceSteps).toHaveLength(1);
    expect(goldenTraceSteps[0]?.detail).toContain("BLOCKED/UNKNOWN");
    expect(trace.filter(({ rule }) => rule === "AWR-063")).toHaveLength(1);
    expect(healthyTraceStep?.detail).toBe("AWR-060: لم يُطلب 40 Vol على شعر HEALTHY، تم تسجيل HEALTHY و 20 Vol.");
    const lastColourTraceStep = trace.find(({ rule }) => rule === "AWR-061");
    expect(lastColourTraceStep?.detail).toContain("AWR-061 BLOCKED/UNKNOWN");
    const twoStageTraceStep = trace.find(({ rule }) => rule === "AWR-142");
    expect(twoStageTraceStep?.detail).toContain("AWR-142 BLOCKED");
    expect(trace.filter(({ rule, detail }) => rule === "AWR-017" && detail.includes("20 Vol مدخل مؤكد؛ REJECTED"))).toHaveLength(1);
    console.log("ENGINE_TRACE_REGRESSION_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("ENGINE_TRACE_REGRESSION_OUTPUT_END");
    console.log("CASE_VALIDATION_TRACE_BEGIN");
    console.log(JSON.stringify({
      targetShadeValidation: result.techniqueSafety.targetShadeValidation,
      caseValidations: result.techniqueSafety.caseValidations,
      techniqueDecisions: result.techniqueSafety.decisions,
      greyCoverage: result.greyCoverage.decisions,
      safetyBoundaries: result.safetyBoundaries.decisions,
    }));
    console.log("CASE_VALIDATION_TRACE_END");
  });

  it("emits a complete runtime trace for 70% scattered grey and rejects light-only coverage", () => {
    const shadeClassification = classifyModaStylingShadeCode("7.1");
    if (shadeClassification.status !== "KNOWN") throw new Error("Expected source-listed Elgon shade 7.1");
    const caseInput: ExperimentalFormulaInput = {
      naturalLevel: "5",
      whiteHairPercentage: 70,
      desiredLevel: "7",
      tone: "7.1",
      shadeClass: shadeClassification.shadeClass,
      totalDyeGrams: 60,
      unwantedUndertone: "ORANGE",
      correctorIntensity: "MEDIUM",
      safetyBoundaries: { hairCondition: "HEALTHY", lastColorDate: "2026-11-30", assessmentDate: "2026-12-03", moisture: "NORMAL", unwantedHue: "ORANGE", selectedCorrector: "BLUE" },
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "ORANGE",
        targetFinish: "PLATINUM",
        inci: "AQUA, ACID BLUE 9, ACID VIOLET 43",
        ingredientEvidence: "PACKAGE_LABEL",
        pigmentStrength: "STANDARD",
      },
      greyCoverage: {
        distribution: "SCATTERED", applicationHairState: "DRY", applicationDurationMinutes: 35,
        resistantGrey: false, previouslyBlackColored: false, coverageShadeCode: "9.1", productLine: "MODA_STYLING",
      },
    };

    const result = evaluateExperimentalFormula(caseInput);
    const trace = result.formula?.trace;
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(trace).toHaveLength(29);
    expect(trace?.every((step) => Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(trace?.map((step) => step.step)).toEqual(Array.from({ length: 29 }, (_, index) => index + 1));
    expect(trace?.every((step) => /^AWR-\d{3}$/.test(step.rule))).toBe(true);
    expect(trace?.[6]).toMatchObject({ step: 7, rule: "AWR-016" });
    expect(trace?.[15]).toMatchObject({ step: 16, rule: "AWR-051" });
    expect(result.greyCoverage.decisions[2]).toMatchObject({ rule: "AWR-152", status: "REJECTED" });
    expect(result.greyCoverage.decisions[2]?.detail).toContain("70%");
    expect(result.greyCoverage.decisions[2]?.detail).toContain("رُفض اللون الفاتح وحده");
    expect(result.greyCoverage.decisions[2]?.detail).toContain("يجب إضافة لون طبيعي أو أغمق");
    expect(trace?.[27]?.detail).toBe(result.greyCoverage.decisions[2]?.detail);
    expect(result.greyCoverage.executionAuthorized).toBe(false);

    expect(JSON.parse(JSON.stringify(trace))).toEqual(trace);
    console.log("ENGINE_TRACE_70_PERCENT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("ENGINE_TRACE_70_PERCENT_END");
  });

  it("rejects orange hair with a blue-and-violet shampoo pigment fixture and emits the olive warning", () => {
    const result = evaluateExperimentalFormula({
      ...validInput,
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "ORANGE",
        targetFinish: "PLATINUM",
        inci: "AQUA, ACID BLUE 9, ACID VIOLET 43",
        ingredientEvidence: "PACKAGE_LABEL",
        pigmentStrength: "STANDARD",
      },
    });
    expect(result.shampooCorrection?.status).toBe("REJECTED_OLIVE_RISK");
    expect(result.shampooCorrection?.oliveRisk).toBe(true);
    expect(result.shampooCorrection?.pigments).toEqual(["BLUE", "VIOLET"]);
    expect(result.shampooCorrection?.trace.map((step) => step.rule)).toEqual([
      "AWR-052", "AWR-050", "AWR-051", "AWR-053",
    ]);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("allows only a light-violet, no-blue correction preview on very pale yellow hair", () => {
    const result = evaluateExperimentalFormula({
      ...validInput,
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "PALE_YELLOW",
        targetFinish: "PLATINUM",
        inci: "AQUA, ACID VIOLET 43",
        ingredientEvidence: "PACKAGE_LABEL",
        pigmentStrength: "LIGHT",
      },
    });
    expect(result.shampooCorrection?.status).toBe("RECOMMENDATION_ALLOWED");
    expect(result.shampooCorrection?.oliveRisk).toBe(false);
    expect(result.shampooCorrection?.pigments).toEqual(["VIOLET"]);
    expect(result.shampooCorrection?.executionAuthorized).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("does not infer blue in the official Elgon Silver Shampoo published INCI", () => {
    const result = evaluateExperimentalFormula({
      ...validInput,
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "ORANGE",
        targetFinish: "PLATINUM",
        inci: "AQUA, SODIUM LAURETH SULFATE, DECYL GLUCOSIDE, ACID VIOLET 43, PARFUM, GLYCERIN",
        ingredientEvidence: "MANUFACTURER_SOURCE",
        pigmentStrength: "UNKNOWN",
      },
    });
    expect(result.shampooCorrection?.pigments).toEqual(["VIOLET"]);
    expect(result.shampooCorrection?.oliveRisk).toBe(false);
    expect(result.shampooCorrection?.status).toBe("REJECTED_TONE_MISMATCH");
  });

  it("blocks shampoo correction when the INCI or its evidence is unknown", () => {
    const result = evaluateExperimentalFormula({
      ...validInput,
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "PALE_YELLOW",
        targetFinish: "PLATINUM",
        inci: "",
        ingredientEvidence: "UNVERIFIED",
        pigmentStrength: "LIGHT",
      },
    });
    expect(result.shampooCorrection?.status).toBe("BLOCKED_UNKNOWN");
    expect(result.shampooCorrection?.executionAuthorized).toBe(false);
  });

  it("blocks a pale-yellow recommendation when the INCI contains an unclassified color index", () => {
    const result = evaluateExperimentalFormula({
      ...validInput,
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "PALE_YELLOW",
        targetFinish: "PLATINUM",
        inci: "AQUA, ACID VIOLET 43, CI 12345",
        ingredientEvidence: "PACKAGE_LABEL",
        pigmentStrength: "LIGHT",
      },
    });
    expect(result.shampooCorrection?.status).toBe("BLOCKED_UNKNOWN");
    expect(result.shampooCorrection?.unknownColorants).toEqual(["12345"]);
    expect(result.shampooCorrection?.executionAuthorized).toBe(false);
  });

  it("keeps AWR-019 comparison findings separate from Elgon formula amounts", () => {
    const baseline = evaluateExperimentalFormula({
      naturalLevel: "5", whiteHairPercentage: 30, desiredLevel: "7", tone: "7.1",
    });
    const compared = evaluateExperimentalFormula({
      naturalLevel: "5", whiteHairPercentage: 30, desiredLevel: "7", tone: "7.1",
      comparisonTones: ["7.4"],
    });

    expect(compared.generalUnderstanding.conflicts).toHaveLength(1);
    expect(compared.formula?.targetDyeGrams).toEqual(baseline.formula?.targetDyeGrams);
    expect(compared.formula?.naturalDyeGrams).toEqual(baseline.formula?.naturalDyeGrams);
    expect(compared.formula?.correctorGrams).toEqual(baseline.formula?.correctorGrams);
    expect(compared.formula?.oxidantGrams).toEqual(baseline.formula?.oxidantGrams);
    expect(compared.approvedForFormulaExecution).toBe(false);
  });


  it("rejects 40 Vol on weak, burned, or previously lightened hair", () => {
    for (const hairCondition of ["WEAK", "BURNED", "PREVIOUSLY_LIGHTENED"] as const) {
      const result = evaluateExperimentalFormula({ ...validInput, naturalLevel: "5", desiredLevel: "9", hairVirginAndHealthy: true, safetyBoundaries: { hairCondition,
        lastColorDate: "2026-11-30", assessmentDate: "2026-12-03", moisture: "NORMAL", unwantedHue: "ORANGE", selectedCorrector: "BLUE" } });
      expect(result.safetyBoundaries.decisions[0]?.status).toBe("REJECTED");
      expect(result.approvedForFormulaExecution).toBe(false);
    }
  });
  it("blocks a three-day re-colour without inventing an interval and blocks a missing last-colour date", () => {
    const threeDays = evaluateExperimentalFormula({ ...validInput, safetyBoundaries: { hairCondition: "HEALTHY",
      lastColorDate: "2026-11-30", assessmentDate: "2026-12-03", moisture: "NORMAL", unwantedHue: "ORANGE", selectedCorrector: "BLUE" } });
    expect(threeDays.safetyBoundaries.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
    expect(threeDays.safetyBoundaries.decisions[1]?.detail).toContain("3 يوم");
    const missing = evaluateExperimentalFormula({ ...validInput, safetyBoundaries: { hairCondition: "HEALTHY",
      assessmentDate: "2026-12-03", moisture: "NORMAL", unwantedHue: "ORANGE", selectedCorrector: "BLUE" } });
    expect(missing.safetyBoundaries.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
  });
  it("stops when Moisture is missing and requires treatment when dry", () => {
    const missing = evaluateExperimentalFormula({ ...validInput, safetyBoundaries: { hairCondition: "HEALTHY",
      lastColorDate: "2026-11-01", assessmentDate: "2026-12-03", unwantedHue: "ORANGE", selectedCorrector: "BLUE" } });
    expect(missing.safetyBoundaries.decisions[2]?.status).toBe("BLOCKED_UNKNOWN");
    const dry = evaluateExperimentalFormula({ ...validInput, safetyBoundaries: { hairCondition: "HEALTHY",
      lastColorDate: "2026-11-01", assessmentDate: "2026-12-03", moisture: "DRY", unwantedHue: "ORANGE", selectedCorrector: "BLUE" } });
    expect(dry.safetyBoundaries.decisions[2]).toMatchObject({ status: "BLOCKED_TREATMENT_REQUIRED", requiredAction: "MOISTURE_TREATMENT_AND_REASSESSMENT" });
  });
  it("rejects a mismatched corrector and suggests the exact AWR-023 complement", () => {
    const result = evaluateExperimentalFormula({ ...validInput, safetyBoundaries: { hairCondition: "HEALTHY",
      lastColorDate: "2026-11-01", assessmentDate: "2026-12-03", moisture: "NORMAL", unwantedHue: "ORANGE", selectedCorrector: "VIOLET" } });
    expect(result.safetyBoundaries.decisions[3]).toMatchObject({ status: "REJECTED", suggestedCorrector: "BLUE" });
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("keeps compromised-hair maximum and 40 Vol eligibility BLOCKED when Elgon protocol is absent", () => {
    const weak = evaluateExperimentalFormula({ ...validInput, naturalLevel: "5", desiredLevel: "6", safetyBoundaries: { hairCondition: "WEAK",
      lastColorDate: "2026-11-01", assessmentDate: "2026-12-03", moisture: "HEALTHY", unwantedHue: "GREEN", selectedCorrector: "RED" } });
    expect(weak.safetyBoundaries.decisions[0]?.status).toBe("BLOCKED_UNKNOWN");
    const healthy40 = evaluateExperimentalFormula({ ...validInput, naturalLevel: "5", desiredLevel: "9", hairVirginAndHealthy: true, safetyBoundaries: { hairCondition: "HEALTHY",
      lastColorDate: "2026-11-01", assessmentDate: "2026-12-03", moisture: "HEALTHY", unwantedHue: "GREEN", selectedCorrector: "RED" } });
    expect(healthy40.safetyBoundaries.decisions[0]?.status).toBe("BLOCKED_UNKNOWN");
    expect(healthy40.safetyBoundaries.executionAuthorized).toBe(false);
  });

});
