import { ZonePigmentFields } from "./ZonePigmentFields.js";
import type {
  ChemicalTreatment,
  ClientDiagnosis,
  HairZone,
  ZoneDiagnosis
} from "../domain/diagnosis/client-diagnosis.js";

export const serviceLabels: Record<ClientDiagnosis["service"] extends infer T ? Exclude<T, null> : never, string> = {
  fullColor: "صبغة كاملة",
  rootRetouch: "صبغة جذور",
  colorUnification: "توحيد لون",
  greyCoverage: "تغطية الشيب",
  colorWithHighlights: "صبغة مع خصل",
  highlightsOnly: "خصل فقط",
  babylights: "بيبي لايتس",
  balayage: "بالياج",
  ombre: "أومبريه",
  foilyage: "فويلياج",
  partialHighlights: "خصل جزئية",
  fullHighlights: "خصل كاملة",
  lowlights: "خصل داكنة",
  tonerAfterLightening: "تونر بعد التفتيح",
  colorCorrection: "تصحيح لون",
  lightening: "تفتيح",
  bleachAndColor: "سحب لون ثم صبغة",
  repigmentation: "إعادة تصبغ"
};

const zoneLabels: Record<HairZone, string> = {
  roots: "الجذور",
  midLengths: "منتصف الشعر",
  ends: "الأطراف"
};

export const treatmentLabels: Record<ChemicalTreatment, string> = {
  permanentColor: "صبغة دائمة",
  demiPermanentColor: "صبغة ديمي",
  semiPermanentColor: "صبغة شبه دائمة",
  bleach: "سحب لون / بودرة تفتيح",
  highlights: "خصل سابقة",
  henna: "حناء",
  metallicDye: "صبغة أملاح معدنية",
  relaxer: "فرد كيميائي",
  straightening: "تمليس كيميائي",
  keratin: "كيراتين",
  directDye: "صبغة مباشرة",
  other: "معالجة كيميائية أخرى",
  none: "لا يوجد تاريخ كيميائي",
  unknown: "التاريخ غير معروف"
};

const createZone = (): ZoneDiagnosis => ({
  naturalLevel: null,
  artificialLevel: null,
  shadeCode: null,
  greyPercent: null,
  porosity: "unknown",
  condition: "unknown",
  pigmentObservation: { dominantFamily: "unclear", intensity: "unclear" },
  resistantOrCoarse: null
});

export const createEmptyDiagnosis = (): ClientDiagnosis => ({
  schemaVersion: 2,
  service: null,
  currentSwatchId: null,
  targetSwatchId: null,
  length: null,
  density: null,
  zones: { roots: createZone(), midLengths: createZone(), ends: createZone() },
  chemicalHistory: { entries: [], completeness: "unknown" },
  strandTest: "notDone",
  allergyAlertTest: { status: "notDone", performedAt: null, observationCompletedAt: null, testedProductRef: null, instructionSourceRef: null, instructionsFollowed: false },
  scalpAssessment: "unknown",
  assessmentLighting: "unknown",
  notes: ""
});

const levelOptions = Array.from({ length: 12 }, (_, index) => index + 1);

export function ZoneFields({ zone, profile, onPatch }: {
  zone: HairZone;
  profile: ZoneDiagnosis;
  onPatch: (patch: Partial<ZoneDiagnosis>) => void;
}) {
  return <fieldset className="diagnosis-zone">
    <legend>{zoneLabels[zone]}</legend>
    <div className="diagnosis-fields">
      <label>المستوى الطبيعي
        <select value={profile.naturalLevel ?? ""} onChange={(event) => onPatch({ naturalLevel: event.target.value ? Number(event.target.value) : null })}>
          <option value="">غير مسجل</option>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
        </select>
      </label>
      <label>المستوى الاصطناعي الحالي
        <select value={profile.artificialLevel ?? ""} onChange={(event) => onPatch({ artificialLevel: event.target.value ? Number(event.target.value) : null })}>
          <option value="">غير مسجل</option>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
        </select>
      </label>
      <label>كود اللون الحالي إن عُرف
        <input value={profile.shadeCode ?? ""} onChange={(event) => onPatch({ shadeCode: event.target.value || null })} placeholder="مثال: 5/1" />
      </label>
      <label>نسبة الشيب %
        <input type="number" min="0" max="100" step="1" value={profile.greyPercent ?? ""} onChange={(event) => onPatch({ greyPercent: event.target.value === "" ? null : Number(event.target.value) })} placeholder="0–100" />
      </label>
      <label>المسامية
        <select value={profile.porosity} onChange={(event) => onPatch({ porosity: event.target.value as ZoneDiagnosis["porosity"] })}>
          <option value="unknown">لم تُقيّم</option><option value="low">منخفضة</option><option value="medium">متوسطة</option><option value="high">عالية</option>
        </select>
      </label>
      <label>حالة الشعر
        <select value={profile.condition} onChange={(event) => onPatch({ condition: event.target.value as ZoneDiagnosis["condition"] })}>
          <option value="unknown">لم تُقيّم</option><option value="healthy">سليم</option><option value="dry">جاف</option><option value="porous">مسامي</option><option value="damaged">متضرر</option><option value="elasticityConcern">مشكلة مرونة</option>
        </select>
      </label>
      <label>الشعر مقاوم أو خشن؟
        <select value={profile.resistantOrCoarse === null ? "" : String(profile.resistantOrCoarse)} onChange={(event) => onPatch({ resistantOrCoarse: event.target.value === "" ? null : event.target.value === "true" })}>
          <option value="">لم يُحدد</option><option value="true">نعم</option><option value="false">لا</option>
        </select>
      </label>
    </div>
    <ZonePigmentFields value={profile.pigmentObservation} onChange={(pigmentObservation) => onPatch({ pigmentObservation })} />
  </fieldset>;
}
