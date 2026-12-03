export type Reel3Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";

export type Reel3TechniqueName =
  | "All Decolore"
  | "Balayage"
  | "Silver Amber"
  | "Baby Light"
  | "Head Frame Scottish"
  | "Irtaj";

export type Reel3ColorName =
  | "أشقر رمادي"
  | "Silver Amber"
  | "رمادي فاتح"
  | "بني غامق";

export interface Reel3TechniqueInput {
  selectedTechniques?: readonly string[];
  selectedColors?: readonly string[];
  formulaRequestedFor?: readonly string[];
}

export interface Reel3TraceStep {
  step: number;
  rule: "AWR-180" | "AWR-181" | "AWR-182" | "AWR-183" | "AWR-184";
  status: Reel3Status;
  detail: string;
}

export interface Reel3TechniqueResult {
  status: "BLOCKED" | "RECORDED_SCREEN_ONLY";
  decisions: Reel3TraceStep[];
  executionAuthorized: false;
}

const TECHNIQUES: readonly Reel3TechniqueName[] = [
  "All Decolore",
  "Balayage",
  "Silver Amber",
  "Baby Light",
  "Head Frame Scottish",
  "Irtaj",
];

const COLORS: readonly Reel3ColorName[] = [
  "أشقر رمادي",
  "Silver Amber",
  "رمادي فاتح",
  "بني غامق",
];

export function evaluateReel3Technique(input: Reel3TechniqueInput = {}): Reel3TechniqueResult {
  const decisions: Reel3TraceStep[] = [];
  const append = (rule: Reel3TraceStep["rule"], status: Reel3Status, detail: string): void => {
    decisions.push({ step: decisions.length + 1, rule, status, detail });
  };

  for (const technique of input.selectedTechniques ?? []) {
    if (!TECHNIQUES.includes(technique as Reel3TechniqueName)) {
      append("AWR-180", "BLOCKED_UNKNOWN", `AWR-180 BLOCKED/UNKNOWN: اسم التقنية "${technique}" غير موجود ضمن أسماء الريل الستة.`);
      continue;
    }
    append("AWR-180", "VERIFIED_INPUT", `AWR-180 VERIFIED_INPUT: "${technique}" اسم تقنية وارد في الريل؛ ليس كود Elgon.`);
    append("AWR-180", "BLOCKED_UNKNOWN", `AWR-180 BLOCKED/UNKNOWN: كود Elgon للتقنية "${technique}" غير مذكور؛ لا تحويل من اسم التقنية إلى كود.`);

    if (technique === "Baby Light") {
      append("AWR-181", "VERIFIED_INPUT", "AWR-181 VERIFIED_INPUT: Baby Light تقنية توزيع خصل رفيعة جداً؛ ليست لوناً. لا لون أو غرامات أو Vol.");
    }
    if (technique === "Balayage") {
      append("AWR-182", "VERIFIED_INPUT", "AWR-182 VERIFIED_INPUT: Balayage تقنية تدرج حر بالفرشاة من الغامق إلى الفاتح؛ ليست خلطة. لا نسبة أو Vol.");
    }
    if (technique === "Head Frame Scottish") {
      append("AWR-183", "VERIFIED_INPUT", "AWR-183 VERIFIED_INPUT: Head Frame Scottish تقنية توزيع خصل حول الوجه فقط لإضاءة الوجه؛ ليست لوناً.");
    }
  }

  for (const color of input.selectedColors ?? []) {
    if (!COLORS.includes(color as Reel3ColorName)) {
      append("AWR-184", "BLOCKED_UNKNOWN", `AWR-184 BLOCKED/UNKNOWN: "${color}" ليس اسماً ضمن الألوان المذكورة في الريل.`);
      continue;
    }
    append("AWR-184", "VERIFIED_INPUT", `AWR-184 VERIFIED_INPUT: "${color}" اسم لون كما ورد في الريل؛ لا يُعامل ككود Elgon.`);
    append("AWR-184", "BLOCKED_UNKNOWN", `AWR-184 BLOCKED/UNKNOWN: كود Elgon للون "${color}" غير موثق في الريل؛ لا تحويل إلى كود.`);
  }

  for (const technique of input.formulaRequestedFor ?? []) {
    append("AWR-180", "BLOCKED_UNKNOWN", `AWR-180 BLOCKED/UNKNOWN: طُلبت خلطة لتقنية "${technique}" لكن الريل لا يوثق خلطة أو كوداً أو غرامات أو Vol.`);
  }

  return {
    status: (input.formulaRequestedFor?.length ?? 0) > 0 ? "BLOCKED" : "RECORDED_SCREEN_ONLY",
    decisions,
    executionAuthorized: false,
  };
}
