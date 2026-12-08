import type { ClientDiagnosis } from "./diagnosis/client-diagnosis-types.js";

export type SalonSkill = {
  id: string;
  title: string;
  whenToUse: string;
  withModa: string;
  doNotUseWhen: string;
  boundary: string;
};

/**
 * اقتراحات شغل صالون فقط، وما إلها أي دخل بحساب الفورمولا أو السماح بالتنفيذ.
 */
export const salonSkills: readonly SalonSkill[] = [
  {
    id: "SKILL-001",
    title: "ورقة برم للشيب العنيد على الجبهة",
    whenToUse: "لما يكون الشيب عنيد ومتركّز عند مقدمة الشعر وفوق الجبهة، وبدّه تشبيع مرتب.",
    withModa: "1) نظّفي خط الشعر بفوطة غامقة قبل ما تبلّشي. 2) حطي اللون على منطقة الشيب بتشبيع، وكرري التمرير 3 مرات. 3) حطي ورقة البرم فوق الجبهة واضغطي عليها لتثبيت الشعر وتشبيعه، من غير ما تضغطي المنتج على الجلد. اعملي هالخطوة بس إذا طريقة استعمال Moda وتعليمات المنتج بتسمح فيها.",
    doNotUseWhen: "ممنوع إذا الجلد متهيج أو مجروح، أو إذا الورقة/الضغط ممكن يخلّي اللون يلامس الجلد أو يسبب تهيّج، أو إذا تعليمات المنتج ما بتسمح بهالطريقة.",
    boundary: "هاي طريقة تطبيق صالون؛ ما بتغيّر الخلطة ولا وقت المعالجة."
  },
  {
    id: "SKILL-002",
    title: "فرشاية عريضة وكثيفة للجذور",
    whenToUse: "لما بدك توزّعي اللون على الجذور بسرعة وبشكل متساوي، خصوصاً بالمناطق اللي بدها تغطية مرتبة.",
    withModa: "1) خدي فرشاية عريضة وكثيفة. 2) وزّعي اللون ككتلة على الجذر. 3) لا ترجعي ترسمي بالفرشاية رايح جاي على نفس المكان؛ خلي التوزيع ثابت ومتساوي. 4) نقطة الأوكسجين بالنهاية للتنشيط ما بتنعمل إلا إذا تعليمات Moda للمنتج بتسمح وبتحدد الطريقة؛ ممنوع تقدير الكمية من عندك.",
    doNotUseWhen: "ممنوع تضيفي أوكسجين إذا التعليمات ما طلبت هالخطوة أو ما وضحتها، وممنوع إذا في تهيّج بفروة الرأس أو احتمال تداخل اللون على الأطوال بدون قصد.",
    boundary: "نقطة التنشيط مش جزء من الحساب، وما بتغيّر نسبة الخلط أو كمية الأوكسجين المحسوبة."
  },
  {
    id: "SKILL-003",
    title: "تسييح الجذور",
    whenToUse: "لما بدك تخففي حدّ الجذور وتعملي انتقال أنعم بين لون القاعدة وبداية الخصلة.",
    withModa: "1) شيلي أو امسحي زيادة البودرة القريبة من الفروة بلطف، من غير فرك الجلد. 2) خدي لون القاعدة وذوّبيه على بداية الخصلة. 3) اشتغلي الدمج بخفة لمدة 2–3 دقايق، وخلي الشغل محصور ببداية الخصلة.",
    doNotUseWhen: "ممنوع إذا الفروة متهيجة، أو إذا الشعر متضرر أو السحب مش متساوي، أو إذا تعليمات المنتج ما بتسمح بتمرير اللون على الأطوال.",
    boundary: "مدة 2–3 دقايق للدمج بس، مش وقت معالجة الصبغة."
  },
  {
    id: "SKILL-004",
    title: "تمويه الشيب",
    whenToUse: "لما الزبونة بدها تخفف شكل الشيب وتدمجه مع الخصل، مش تغطيه بلون واحد مصمت.",
    withModa: "1) وزّعي لولايت بين الخصل. 2) أضيفي بيبي هايلايت ناعمة حتى يندمج شكل الشيب مع اللون. 3) احكي للزبونة إن صيانة الرينساج ممكن تكون كل 6–8 أسابيع حسب بهتان اللون وحالة الشعر، وراجعي الحالة بكل زيارة.",
    doNotUseWhen: "ممنوع إذا الشعر ما بتحمّل التفتيح، أو اختبار الخصلة ما نجح، أو في مانع سلامة/حساسية، أو إذا الزبونة طالبة تغطية كاملة وموحّدة للشيب.",
    boundary: "فترة 6–8 أسابيع تذكير صالون مرن، مش موعد إلزامي ولا تعليمات رسمية من Elgon."
  },
  {
    id: "SKILL-005",
    title: "ترتيب السحب",
    whenToUse: "لما الخطة فيها سحب لون على مرحلتين: تفتيح أولاً، وبعدها تنظيف مظهر الاصفرار.",
    withModa: "1) إذا المنتج الأخضر القوي وتعليماته مناسبين للحالة، بيكون أول مرحلة للتفتيح. 2) بعد تقييم الشعر ونتيجة المرحلة الأولى، بتكون البنفسجية ثانياً لتنظيف مظهر الاصفرار، فقط إذا تعليمات المنتج بتسمح بهالترتيب. 3) التزمي بتعليمات كل منتج لحاله، وما تخلطي المساحيق مع بعض.",
    doNotUseWhen: "ممنوع إذا نوع المسحوق أو تعليماته مش واضحين، أو إذا الشعر متضرر/اختبار الخصلة ما نجح، أو إذا الترتيب بين المرحلتين مش مسموح بتعليمات المنتجات.",
    boundary: "الترتيب اقتراح فني فقط؛ ما بحدد نسب خلط أو أوكسجين أو أوقات معالجة."
  }
  {
    id: "SKILL-006",
    title: "تقييم الرينساج",
    whenToUse: "لما يكون الشعر مرفوعاً وتحتاج المختصة تقييم الخلفية والهدف قبل اختيار مسار الرينساج.",
    withModa: "1) ثبّتي مستوى الرفع وملاحظة الخلفية تحت إضاءة محايدة. 2) طابقي الهدف مع خريطة Moda الموثقة قبل اختيار الدرجة. 3) راجعي حالة المسامية واختبار الخصلة وتعليمات المنتج قبل أي تطبيق.",
    doNotUseWhen: "لا تعرضي خلطة أو تكملي إذا كانت خريطة Moda أو بيانات الخلفية أو تعليمات المنتج غير مكتملة، أو إذا ظهر حاجز أمان.",
    boundary: "مهارة تقييم وتنظيم فقط؛ لا تحدد غرامات أو Vol أو وقت معالجة أو عدد جلسات."
  },
] as const;

export function salonSkillsForDiagnosis(diagnosis: ClientDiagnosis): readonly SalonSkill[] {
  const selected = new Set<string>();
  const root = diagnosis.zones.roots;
  if ((root.greyPercent ?? 0) >= 70 && root.resistantOrCoarse === true) {
    selected.add("SKILL-001");
    selected.add("SKILL-002");
  }
  const artificialLevel = root.artificialLevel ?? diagnosis.zones.midLengths.artificialLevel ?? diagnosis.zones.ends.artificialLevel;
  const targetLevel = Number(/^\\s*(\\d{1,2})/.exec(diagnosis.targetSwatchId ?? "")?.[1] ?? NaN);
  const hasOldColor = diagnosis.chemicalHistory.entries.some(entry =>
    entry.treatment === "permanentColor" || entry.treatment === "demiPermanentColor" ||
    entry.treatment === "semiPermanentColor" || entry.treatment === "directDye"
  );
  if (hasOldColor && artificialLevel !== null && Number.isFinite(targetLevel) && targetLevel > artificialLevel) {
    selected.add("SKILL-005");
    selected.add("SKILL-003");
  }
  const notes = diagnosis.notes.toLowerCase();
  const tonerRequested = diagnosis.service === "tonerAfterLightening" ||
    /toner|rinse|رينساج|تونر/.test(notes);
  if (tonerRequested) selected.add("SKILL-006");
  return salonSkills.filter(skill => selected.has(skill.id));
}

