import catalog from "../../data/elgon/italy/moda-styling.catalog.json";

const shades = catalog.entries.filter(
  (entry) => entry.entryType === "shade" && typeof entry.depth === "number",
);
const naturalLevels = new Set(
  shades.filter((entry) => entry.family === "Naturals")
    .flatMap((entry) => typeof entry.depth === "number" ? [entry.depth] : []),
);

const familyLabels: Record<string, string> = {
  "Naturals": "طبيعي",
  "Intense Naturals": "طبيعي مكثف",
  "Ash": "رمادي",
  "Ash Pearl": "رمادي لؤلؤي",
  "Intense Gray": "رمادي مكثف",
  "Olive": "زيتوني",
  "Pearl": "لؤلؤي",
  "Golden Blondes": "أشقر ذهبي",
  "Golden Ash": "أشقر رمادي ذهبي",
  "Sand": "رملي",
  "Golden": "ذهبي",
  "Brown": "بني",
  "Beige Brown": "بني بيج",
  "Intense Brown": "بني مكثف",
  "Ash Brown": "بني رمادي",
  "Copper": "نحاسي",
  "Red": "أحمر",
  "Mahogany and Violet": "ماهوجني وبنفسجي",
  "Ultra Blondes": "أشقر فائق",
  "Toners": "تونر",
  "Chroma": "كروما",
};

export const tonerShadeCodes: string[] = ["10/105", "10/107", "10/011", "10/112", "10/18", "10/71"];

const chromaEntries = catalog.entries.filter(
  (entry) => entry.entryType === "shade" && entry.family === "Chroma" &&
    (entry.code === "901" || entry.code === "977"),
);
export const chromaShadeCodes = ["901", "977"];
export const chromaTargetOptions = chromaShadeCodes
  .map((code) => chromaEntries.find((entry) => entry.code === code))
  .filter((entry) => entry !== undefined)
  .map((entry) => ({ value: entry.code, label: entry.displayName, depth: entry.depth }));

export const tonerTargetOptions = tonerShadeCodes
  .filter((code) => shades.some((entry) => entry.code === code && entry.family === "Toners" && entry.depth === 10))
  .map((code) => ({ value: code.slice(2), label: code }));

export const currentShadeOptions = shades.map((entry) => ({
  code: entry.code,
  label: `${entry.code} · ${familyLabels[entry.family] ?? entry.family}`,
}));
const fantasyPastelFamilies = new Set(["Copper", "Red", "Mahogany and Violet", "Ash Pearl", "Intense Gray"]);
const excludedFantasyPastelShadeCodes = new Set(["8/17", "9/17", "10/17"]);
export const fantasyPastelShadeOptions = shades.filter((entry) => typeof entry.depth === "number" && entry.depth >= 5 && entry.depth <= 10 && fantasyPastelFamilies.has(entry.family) && !excludedFantasyPastelShadeCodes.has(entry.code))
  .map((entry) => ({ value: entry.code, label: entry.code, depth: entry.depth, family: entry.family }));
export function isFantasyPastelShadeCode(code: string): boolean {
  return fantasyPastelShadeOptions.some((option) => option.value === code);
}

export function toneOnToneShadeOptionsForCurrentCode(currentShadeCode: string) {
  const currentLevel = catalogShadeLevel(currentShadeCode);
  if (currentLevel === null) return [];
  return shades
    .filter((entry) => entry.code !== "0/0" && entry.depth !== 12 &&
      typeof entry.depth === "number" && entry.depth <= currentLevel && entry.depth >= currentLevel - 1)
    .map((entry) => ({ value: entry.code, label: entry.code, depth: entry.depth }));
}

const fractionalTargetLevelOptions = Array.from({ length: 11 }, (_, index) => index + 1)
  .filter((level) => naturalLevels.has(level) && naturalLevels.has(level + 1))
  .flatMap((level) => [0.25, 0.5, 0.75].map((part) => (level + part).toFixed(2).replace(/0$/, "")));

const reflectionMap = new Map<string, string>();
for (const entry of shades) {
  const slash = entry.code.indexOf("/");
  const suffix = slash === -1 ? "" : entry.code.slice(slash);
  if (!reflectionMap.has(suffix)) reflectionMap.set(suffix, entry.family);
}

export const targetReflectionOptions = [...reflectionMap.entries()]
  .filter(([suffix]) => [...naturalLevels].some((level) =>
    catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === `${level}${suffix}`) &&
    catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === `${level + 1}${suffix}`),
  ))
  .sort(([left], [right]) => left.localeCompare(right, "en"))
  .map(([suffix, family]) => ({
    value: suffix || "NATURAL",
    label: suffix ? `${suffix.slice(1)} · ${familyLabels[family] ?? family}` : (familyLabels[family] ?? family),
  }));

const ordinaryEmployeeShadeFamilies = new Set([
  "Naturals", "Intense Naturals", "Ash", "Ash Pearl", "Intense Gray", "Olive",
  "Pearl", "Golden Blondes", "Golden Ash", "Golden", "Sand", "Brown",
  "Beige Brown", "Intense Brown", "Ash Brown", "Copper", "Red",
  "Mahogany and Violet", "Ultra Blondes",
]);

function isOrdinaryEmployeeShade(code: string): boolean {
  const entry = shades.find((candidate) => candidate.code === code);
  return Boolean(entry && ordinaryEmployeeShadeFamilies.has(entry.family));
}

export function targetReflectionOptionsForLevel(targetLevel: string) {
  const level = Number(targetLevel);
  if (!Number.isInteger(level)) return targetReflectionOptions;
  if (level === 12) {
    return level12EligibleReflectionSuffixes
      .filter((suffix) => shades.some((entry) => entry.code === `12${suffix}` && entry.family === "Ultra Blondes"))
      .map((suffix) => ({ value: suffix, label: `${suffix.slice(1)} · أشقر فائق` }));
  }

  return shades
    .filter((entry) => entry.depth === level && isOrdinaryEmployeeShade(entry.code))
    .map((entry) => {
      const slash = entry.code.indexOf("/");
      const suffix = slash === -1 ? "" : entry.code.slice(slash);
      return {
        value: suffix || "NATURAL",
        label: suffix ? `${suffix.slice(1)} · ${familyLabels[entry.family] ?? entry.family}` : (familyLabels[entry.family] ?? entry.family),
      };
    })
    .sort((left, right) => left.value.localeCompare(right.value, "en"));
}

// Level-12 Ultra Blondes are restricted to the six exact catalog codes approved for this employee path.
export const level12EligibleReflectionSuffixes = ["/0", "/1", "/11", "/13", "/17", "/72"];

export const wholeTargetLevelOptions = [
  ...Array.from({ length: 10 }, (_, index) => String(index + 1))
    .filter((level) => targetReflectionOptionsForLevel(level).length > 0),
  ...(level12EligibleReflectionSuffixes.every((suffix) =>
    catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === `12${suffix}` && entry.family === "Ultra Blondes"),
  ) ? ["12"] : []),
];

export const targetLevelOptions = [
  ...wholeTargetLevelOptions,
  ...fractionalTargetLevelOptions,
].sort((left, right) => Number(left) - Number(right));

export function catalogHasShade(code: string): boolean {
  return shades.some((entry) => entry.code === code);
}

/** Corrector products are auxiliary catalog entries, not shade codes. */
export function catalogHasCorrector(code: string): boolean {
  return catalog.entries.some((entry) =>
    entry.entryType === "auxiliary_color_product" &&
    entry.family === "Correctors" &&
    entry.code === code,
  );
}

export function catalogHasChromaShade(code: string): boolean {
  return catalog.entries.some((entry) => entry.entryType === "shade" &&
    entry.family === "Chroma" && entry.code === code);
}

export function catalogHasTonerShade(code: string): boolean {
  return shades.some((entry) => entry.code === code && entry.family === "Toners" && entry.depth === 10);
}

export function catalogShadeLevel(code: string): number | null {
  const entry = shades.find((candidate) => candidate.code === code);
  return entry && typeof entry.depth === "number" ? entry.depth : null;
}

export function catalogHasOrdinaryEmployeeShade(code: string): boolean {
  return isOrdinaryEmployeeShade(code);
}

function isTargetReflection(value: string): boolean {
  if (value === "NATURAL") return true;
  if (!value.startsWith("/")) return false;
  const numeric = Number(value.slice(1));
  return Number.isInteger(numeric) && numeric >= 0;
}

/** Family choices are derived only from ordinary DYE shades present in Moda & Styling. */
const familyReflectionMap = new Map<string, Set<string>>();
for (const entry of shades.filter((candidate) => isOrdinaryEmployeeShade(candidate.code))) {
  const slash = entry.code.indexOf("/");
  const reflection = slash === -1 ? "NATURAL" : entry.code.slice(slash);
  const families = familyReflectionMap.get(reflection) ?? new Set<string>();
  families.add(entry.family);
  familyReflectionMap.set(reflection, families);
}

export const employeeShadeFamilyOptions = [...familyReflectionMap.entries()]
  .sort(([left], [right]) => left.localeCompare(right, "en"))
  .map(([value, families]) => {
    const names = [...families].map((family) => familyLabels[family] ?? family).sort((a, b) => a.localeCompare(b, "ar"));
    const code = value === "NATURAL" ? "طبيعي" : value.slice(1);
    return { value, label: `${names.join(" / ")} · ${code}` };
  });

export type EmployeeTargetCatalogStatus =
  | { status: "catalog_match"; codes: string[] }
  | { status: "derived_from_catalog"; codes: string[] }
  | { status: "not_in_catalog"; codes: string[] }
  | { status: "unresolved"; codes: [] };

/** Describes the current explicit target without changing the solver's catalog gate. */
export function employeeTargetCatalogStatus(targetLevel: string, targetReflection: string): EmployeeTargetCatalogStatus {
  const level = Number(targetLevel);
  if (!Number.isFinite(level) || !isTargetReflection(targetReflection)) {
    return { status: "unresolved", codes: [] };
  }
  const suffix = targetReflection === "NATURAL" ? "" : targetReflection;
  if (Number.isInteger(level)) {
    const code = `${level}${suffix}`;
    return catalogHasOrdinaryEmployeeShade(code)
      ? { status: "catalog_match", codes: [code] }
      : { status: "not_in_catalog", codes: [code] };
  }
  if (!Number.isInteger(level * 4) || level <= 1 || level >= 10) {
    return { status: "unresolved", codes: [] };
  }
  const codes = [`${Math.floor(level)}${suffix}`, `${Math.floor(level) + 1}${suffix}`];
  return codes.every(catalogHasShade)
    ? { status: "derived_from_catalog", codes }
    : { status: "not_in_catalog", codes };
}

/** Safe same-reflection consultation alternatives; no solver is called here. */
export function employeeConsultationTargetAlternatives(currentShadeCode: string, targetReflection: string) {
  const currentLevel = catalogShadeLevel(currentShadeCode);
  if (currentLevel === null || !isTargetReflection(targetReflection)) return [];
  const suffix = targetReflection === "NATURAL" ? "" : targetReflection;
  return [
    { targetLevel: String(currentLevel), label: "هدف مساوٍ للمستوى الحالي" },
    { targetLevel: String(currentLevel - 1), label: "هدف أغمق بدرجة" },
  ].filter((candidate) => {
    const level = Number(candidate.targetLevel);
    return targetLevelOptions.includes(candidate.targetLevel) &&
      level >= 1 && catalogHasOrdinaryEmployeeShade(`${level}${suffix}`);
  }).map((candidate) => ({ ...candidate, code: `${candidate.targetLevel}${suffix}` }));
}


/** Catalog-bounded same-level natural component selection for employee grey allocation. */
export function employeeNaturalCodeForLevel(level: number, intense: boolean): string | null {
  const family = intense ? "Intense Naturals" : "Naturals";
  const entry = shades.find((candidate) =>
    candidate.depth === level && candidate.family === family &&
    (intense ? candidate.code.endsWith("/00") : !candidate.code.includes("/")),
  );
  return entry?.code ?? null;
}


/** Warm repigmentation shades restricted to ordinary employee-eligible catalog entries. */
export function employeeRepigmentationCodeForLevel(level: number, preferCopper: boolean): string | null {
  const preferredFamilies = preferCopper ? ["Copper", "Golden"] : ["Golden", "Copper"];
  for (const family of preferredFamilies) {
    const entry = shades.find((candidate) =>
      candidate.depth === level &&
      candidate.family === family &&
      isOrdinaryEmployeeShade(candidate.code) &&
      (family === "Copper" || candidate.code.endsWith("/3")),
    );
    if (entry) return entry.code;
  }
  return null;
}
