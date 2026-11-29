const OFFICIAL_ELGON_HOSTS = new Set(["elgoncosmetic.com", "www.elgoncosmetic.com", "cdn.shopify.com"]);
const OFFICIAL_CHART_FILE = "Moda_Styling_Cartella_Colore_Fotografica_Digitale_new_FINAL.pdf";

export function isValidCalendarDate(value: string): boolean {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidHttpsSource(value: string): boolean {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username === "" && url.password === "" &&
      url.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isOfficialElgonSource(value: string): boolean {
  if (!isValidHttpsSource(value)) return false;
  const url = new URL(value);
  if (!OFFICIAL_ELGON_HOSTS.has(url.hostname)) return false;
  if (url.hostname !== "cdn.shopify.com") return true;
  return url.pathname.endsWith(`/${OFFICIAL_CHART_FILE}`) && url.pathname.includes("/files/");
}

export function isNonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isUsableRuleInput(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  return typeof value === "boolean";
}
