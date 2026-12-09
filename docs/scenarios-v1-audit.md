# تدقيق تغطية سيناريوهات V1

- **نقطة التدقيق:** `main` عند commit `089c352af4612402f711a36236ff121725fd9600` (بعد دمج PR #257).
- **النطاق:** قراءة فقط للكود والقواعد الموجودة. هذا الملف لا يغيّر كوداً أو AWR ولا يضيف حسابات.
- **معنى التغطية:** «نعم» تعني أن V1 يتعامل مع السيناريو المحدد بوضوح ضمن حدوده الحالية؛ «نص نص» تعني وجود حقول أو حاجز أو مسار جزئي دون معالجة كاملة للنتيجة المطلوبة؛ «لا» تعني عدم وجود معالجة وظيفية واضحة للسيناريو.
- **حد ثابت:** كل معاينات الحساب تعليمية وغير تنفيذية؛ `approved_for_formula_execution` و`executionAllowed` تبقيان `false`.

## جدول السيناريوهات

| السيناريو | هل V1 مغطيه؟ | وين بالكود؟ (الملف والسطر) | شو الناقص بالضبط؟ |
|---|---|---|---|
| تغطية شيب خفيف (أقل من 30%) | نص نص | `src/domain/formula/clarification.ts:250-269, 414-433`; `src/domain/diagnosis/client-diagnosis-assessment.ts:58-69` | توجد فئة 0–30% وتقسيم Fashion/Natural، لكن لا يوجد قياس مستقل لانتشار الشيب حسب مناطق الرأس ضمن حساب الفورمولا، ولا تحقق نتيجة تغطية فعلية. |
| تغطية شيب متوسط (30–70%) | نص نص | `src/domain/formula/clarification.ts:250-269, 414-433`; `src/domain/formula/grey-coverage-guards.ts:35-64` | التقسيم العددي موجود، لكن قاعدة AWR-152 عند تجاوز 50% تمنع اعتماد تركيبة دون جدول تغطية Elgon معتمد؛ لا يوجد تحقق من نسبة التغطية النهائية أو توزيعها على المناطق. |
| تغطية شيب عنيد 100% | نص نص | `src/domain/formula/clarification.ts:151-156, 260-269, 357-362, 468-470`; `src/domain/formula/grey-coverage-guards.ts:35-73` | 100% يقع في نطاق [70,100] ويؤدي لتقسيم افتراضي، لكن لا توجد آلية تثبت تغطية 100% فعلياً. اختبار الشيب العنيد مطلوب في AWR-153، والحد/جدول التغطية فوق 50% يبقى BLOCKED_UNKNOWN. |
| تفتيح شعر طبيعي درجة واحدة | نص نص | `src/domain/formula/clarification.ts:311-344, 475-501` | يحسب محرك المعاينة مستوى الرفع ويختار Vol تعليمي، لكنه لا يثبت نتيجة التفتيح أو توافقها لهذا الشعر من بروتوكول Elgon معتمد، ولا توجد نتيجة خصلة مدمجة في حساب هذه المعاينة. |
| تفتيح شعر طبيعي درجتين | نص نص | `src/domain/formula/clarification.ts:311-344, 475-501`; `src/domain/formula/experimental-formula-engine.ts:23-40, 77-99` | فرق المستوى يدخل في المسار/الأوكسجين، لكن لا يوجد إثبات نتيجة رفع فعلية أو بروتوكول منتج/سوق موثق يضمن درجتين لكل حالة؛ المحرك التجريبي لا يمنح اعتماد تنفيذ. |
| سحب أساسي بنسبة 1:2 | نص نص | `src/domain/formula/clarification.ts:189-220, 542-602` | النسبة 1:2 ثابتة في معاينة البودرة، لكن لا يوجد اختيار مبني على طول وكثافة أو وزن مادة محسوب من طول الشعر؛ غرامات البودرة مدخل من المستخدم وليست ناتج تقدير V1. |
| بلاياج وميش | نص نص | `src/domain/diagnosis/client-diagnosis-types.ts:6-24`; `src/domain/formula/clarification.ts:189-200, 563-581`; `src/domain/formula/reel7-materials-ambre-balayage.ts:19-25, 55-80` | أنواع الخدمة مسجلة، وFreehand Clay له قيد تطبيق بلاياج بدون فويل، لكن AWR-221 يبقي خطوات البلاياج/الميش والأوزان والوقت BLOCKED_UNKNOWN؛ لا يوجد تنفيذ تقني للميش أو الفويل أو تقسيم الخصل. |
| تصحيح أسود صندوقي إلى أشقر | نص نص | `src/domain/formula/clarification.ts:99-103, 311-338, 566-568`; `src/domain/formula/grey-coverage-guards.ts:66-73` | يوجد تمييز عام للون الصناعي السابق ومسار إزالة لون عند استهداف مستوى أفتح، كما يُمنع Purple من الرفع العميق من الأسود. لا يوجد تمثيل لتراكم طبقات الأسود الصندوقي أو عدد مرات الصبغ/توزيع الصبغة على الأطوال أو تقدير مراحل إزالة اللون. |
| تصحيح الأحمر والبرتقالي إلى رمادي | نص نص | `src/domain/formula/clarification.ts:347-355, 424-434`; `src/domain/formula/safety-boundary-guards.ts:16-22`; `src/domain/formula/technique-safety-guards.ts:47-75` | توجد مقابلات عامة للأحمر/البرتقالي (أخضر/أزرق) وحواجز تمنع بعض الانعكاسات غير الموثقة، لكن لا يوجد مسار متكامل يثبت الوصول إلى رمادي، ولا تحليل متعدد المناطق/درجات للصبغة المتبقية أو معادلة رمادي موثقة من Elgon. |
| حنة وصبغة معدنية قديمة | نص نص | `src/domain/diagnosis/client-diagnosis-types.ts:32-46, 59-63`; `src/domain/diagnosis/client-diagnosis-assessment.ts:72-90, 132-141`; `src/domain/formula/clarification.ts:80-82` | التاريخ الكيميائي يتعرف على الحنة والصبغة المعدنية ويوقف الحالة للمراجعة المهنية، وهذا حاجز سلامة وليس معالجة للسيناريو. لا يوجد توصيف لتركيبة الحنة/المعدن أو اختبار توافق/تفاعل خاص بكل مادة داخل المحرك. |
| شعر تالف، مسامي، أو مطاطي | نص نص | `src/domain/diagnosis/client-diagnosis-types.ts:28-31, 48-57`; `src/domain/diagnosis/client-diagnosis-assessment.ts:42-66`; `src/domain/formula/clarification.ts:76-78, 357-362, 461-499`; `src/domain/formula/safety-boundary-guards.ts:31-44` | المسامية تؤثر جزئياً على المصحح/الوقت وVol الأطوال، والمطاطي/المتكسر يوقف المسار. لكن حالة التلف لا تتحول إلى تقييم كمي متدرج، ولا يوجد حد Elgon موثق لقوة الأوكسجين للشعر المتضرر؛ AWR-060 يبقي الحد BLOCKED_UNKNOWN عند غياب البروتوكول. |
| تونر ورينساج حسب الاصفرار | نص نص | `src/domain/formula/technique-safety-guards.ts:82-107, 168-183`; `src/domain/formula/clarification.ts:347-354, 424-427`; `src/domain/formula/reel5-base10-toning.ts` | يوجد فحص تعليمي لترتيب LIFT ثم TONER عند مستوى 9–10، وفحص رينساج عام، لكن لا يوجد اختيار تونر محسوب بحسب شدة الاصفرار/درجته أو معادلة Elgon موثقة تربط الاصفرار بالنتيجة. |
| ألوان Fashion | نص نص | `src/domain/formula/moda-styling-shade-classification.ts`; `src/domain/formula/clarification.ts:260-269, 414-445`; `src/domain/formula/technique-safety-guards.ts:127-145` | تصنيف بعض أكواد Moda إلى Fashion موجود، وتوجد معالجة حصة Fashion في نطاقات الشيب، لكن مزج Fashion + Fashion محجوب عند غياب قاعدة أوزان موثقة؛ لا يوجد حساب خلط عام لكل ألوان Fashion أو ضمان نتيجة اللون. |
| شعر رجالي قصير | لا | `src/domain/diagnosis/client-diagnosis-types.ts:6-24, 28-31, 74-90`; `src/domain/formula/clarification.ts:20-45, 414-539` | الطول القصير والجنس/نمط الخدمة يمكن تسجيل بعضه كبيانات عامة، لكن لا يوجد مسار خاص بالشعر الرجالي القصير، ولا حساب استهلاك أو توزيع مادة مرتبط بالطول القصير أو كثافة الشعر. |

## ملفات التنفيذ التي تمت مراجعتها

- `src/domain/skills.ts:1-54` — خمس مهارات صالون وصفية فقط؛ لا تدخل بالحساب.
- `src/domain/formula/clarification.ts:1-603` — مدخلات التشخيص، المسارات، تغطية الشيب، المصحح، الوقت، Vol الأطوال، معاينة Moda ومعاينة البودرة. لا يوجد ملف مستقل باسم `timeSpec` أو `lengthsVol`؛ كلاهما نوع/حقل ومنطق داخل هذا الملف (`13-18, 175-180, 357-362, 492-502`).
- `src/domain/diagnosis/client-diagnosis-types.ts:1-134` و`src/domain/diagnosis/client-diagnosis-assessment.ts:1-144` — نموذج التشخيص وفحوص الاكتمال/السلامة.
- `src/domain/diagnosis/diagnosis-decision.ts:1-205` — قرار الإيقاف/استكمال المعلومات/اختبار الخصلة/تأكيد المصنع/المراجعة المهنية.
- `src/app/ModaFormulaPreview.tsx:1-30` و`src/app/DiagnosisDecisionPreview.tsx:1-121` — عرض معاينة تعليمية ومهارات الصالون وقرار الخادم.
- `src/domain/formula/experimental-formula-engine.ts:1-...`، `general-color-understanding.ts`، `grey-coverage-guards.ts`، `safety-boundary-guards.ts`، `technique-safety-guards.ts`، وملفات Reel 1–8 ذات الصلة — طبقات فحص/تعليم/أدلة إضافية؛ نتائجها لا تسمح بالتنفيذ.
- ملفات AWR الموجودة في `docs/`: `AWR-001-ELGON-MODA-STYLING-SHADE-CLASSIFICATION.md`, `AWR-019-GENERAL-UNDERSTANDING.md`, `AWR-050-053-ELGON-OLIVE-SHAMPOO-GUARD.md`, `AWR-060-063-ELGON-SAFETY-BOUNDARIES.md`, `AWR-140-143-GENERAL-EDUCATIONAL-TECHNIQUES.md`, `AWR-160-164-ELGON-REEL1.md`, `AWR-190-194-ELGON-REEL4-ULTRA-BLONDE.md`, `AWR-200-204-ELGON-REEL5-BASE10-TONING.md`, `AWR-210-214-ELGON-REEL6-CHAMPAGNE-BLONDE.md`, `AWR-220-223-ELGON-REEL7-MATERIALS-AMBRE-BALAYAGE.md`, `AWR-230-234-ELGON-REEL8-JO-GANDOMI.md`، و`UNKNOWN-MAP-AWR-061-ELGON-MODA-STYLING-RECOLOUR-INTERVAL.md`.
- قواعد AWR-100 وما بعدها المستخدمة في الحساب موجودة كذلك كتعليقات/منطق داخل `src/domain/formula/clarification.ts` وملفات الحواجز المذكورة؛ لم يتم تعديل أي منها.

## الحصيلة

- نعم: **0**
- نص نص: **13**
- لا: **1**
- عدد السيناريوهات التي لها تغطية كاملة: **0**
- عدد السيناريوهات الناقصة بالكامل: **1**
- لا يتضمن هذا التدقيق أي توصيات تنفيذ أو خلطات أو حسابات جديدة.


## توضيح منفصل لتغطية الاختبارات

تغطية رحلات المتصفح الفعلية هي **6 اختبارات E2E** في `tests/e2e/salon-workflow.spec.ts`.
وتوجد **4 اختبارات مكتبة سيناريوهات** في `tests/domain/professional-salon-scenarios.test.ts` تتحقق من **16 سيناريو تدريبي اصطناعي**.

الصياغة الصحيحة هي: **6 رحلات E2E + 4 اختبارات سيناريو بتغطي 16 سيناريو تدريبي**.
اختبارات مكتبة السيناريوهات ليست رحلات E2E إضافية، لذلك لا يجوز وصف المجموع بأنه 10 رحلات E2E أو 10/10 E2E.
