/* ============================================================
   safe-mode.js (v3.3.3) - two small things, both Untested on the TV.
   1) SAFE MODE: diag.js counts start-ups that never reached the Home Screen
      (localStorage apl.bootFails). After 3 in a row this start-up (APL_SAFE)
      comes up with the heavy effects off (classes perf + reduce-motion), and
      a toast says so. A good start resets the count.
   2) Comfort: Settings > Accessibility > Large Text / High Contrast
      (body classes big-text / hi-contrast, see css/custom.css).
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    /* v8.7.85: the wisdom colour only counts as a deliberate pick if the user made it after this version. Older saved values (from earlier builds or the
       default setup) are reset to "Auto" once; from then on any value other than Auto in the saved prefs is the user's own choice. */
    try {
        if (!sys.pref("hekamColorMig")) {
            var hv = sys.pref("hekamColor");
            if (hv !== undefined && hv !== "auto") sys.setPref("hekamColor", "auto");
            sys.setPref("hekamColorMig", 1);
        }
    } catch (eMig) {}
    var autoCur = null, autoAt = 0, wasAway = false;
    /* design round 18 (Muse 12): Auto is gone. It picked a different gradient at every launch, so the
       launcher's own text colour changed under the viewer for no reason he asked for. Four themes stay,
       white is the default. */
    var AWAY = ["has-quran", "has-aplpage", "has-settings", "has-cc", "has-search", "has-blackout", "blackout-active", "screensaver-active", "mihrab-active", "mode-grid", "mode-full"];
    function isAway() {
        var b = document.body, i;
        if (!b) return false;
        for (i = 0; i < AWAY.length; i++) if (b.classList.contains(AWAY[i])) return true;
        return !!(document.documentElement && document.documentElement.classList.contains("apl-away"));
    }
    function homeEntered() {
        /* no Auto any more: nothing to re-roll on the way back to Home */
    }
    function watchHome() {
        var a = isAway();
        if (wasAway && !a) homeEntered();
        wasAway = a;
    }
        APL.uiAutoGrad = function () { return null; };   /* design round 18: Auto is gone */
    /* design round 19: the Settings screen offers the four themes, so it needs the resolved one (not the
       raw pref, which may be an old name that maps to it). */
    var curTheme = "white";
    APL.uiTextTheme = function () { return curTheme || "white"; };
    APL.uiTextThemes = function () {
        return [
            { key: "white", ar: "أبيض", en: "White", swatch: "#FFFFFF" },
            { key: "goldlight", ar: "ذهبى فاتح", en: "Light gold", swatch: "linear-gradient(90deg,#FFF0B0,#FFC873)" },
            { key: "golddeep", ar: "ذهبى عميق", en: "Deep gold", swatch: "linear-gradient(90deg,#F2D67C,#D4AF37)" },
            { key: "silver", ar: "فضى دافئ", en: "Warm silver", swatch: "linear-gradient(90deg,#FFFFFF,#C7CDD8)" }
        ];
    };
    function apply() {
        var b = document.body;
        if (!b) return;
        /* v8.9.108 (audit B65): one scale with three levels (100 / 125 / 150). bigText stays in step for the code that reads it. */
        var _fs = String(sys.pref("fontScale") || (sys.pref("bigText") ? "125" : "100"));
        b.classList.toggle("big-text", _fs === "125" || _fs === "150");
        b.classList.toggle("font-150", _fs === "150");
        b.classList.toggle("hi-contrast", !!sys.pref("highContrast"));
        var f = String(sys.pref("uiFont") || "default");
        /* v7.2.0: real fonts. Old saved names are mapped to the nearest real one; "system" = the screen's own font (the old look). */
        var LEGACY = { tahoma: "cairo", serif: "elmessiri", notosans: "almarai", samsung: "system" };
        if (LEGACY[f]) f = LEGACY[f];
        var NAMES = ["default", "tajawal", "cairo", "almarai", "plex", "kufi", "naskh", "elmessiri", "readex", "changa", "amiri", "classic", "condensed", "heavy", "apl"];
        if (f !== "system" && NAMES.indexOf(f) < 0) f = "default";
        NAMES.forEach(function (n) { b.classList.toggle("font-" + n, f === n); });
        b.classList.toggle("font-ui", f !== "system");
        var acc = String(sys.pref("uiAccent") || "green");   /* v8.9.98 (his 52131433): launcher accent colour */
        if (["green", "gold", "blue"].indexOf(acc) < 0) acc = "green";
        b.classList.toggle("acc-gold", acc === "gold");
        b.classList.toggle("acc-blue", acc === "blue");
        /* design round 18 (Muse 12): the Mushaf night colour follows the same four themes, white by default.
           A saved "mauve" from an older build reads as white. */
        var MQ_MAP = { white: "white", default: "white", mauve: "white", auto: "white" };
        b.classList.toggle("mq-night-mauve", MQ_MAP[String(sys.pref("mushafNightColor") || "white")] === "mauve");
        /* design round 18 (Muse 12): four text themes - white (the default), light gold, deep gold and warm
           silver - and no Auto. A value saved by an older build lands on the nearest one instead of dropping
           back to the default, so nobody's choice is thrown away. */
        var TC_MAP = {
            white: "white", default: "white", auto: "white",
            violetpink: "white", candy: "white", cosmic: "white", lavender: "white",
            silver: "silver", ocean: "silver", aurora: "silver", mint: "silver", neon: "silver",
            golddeep: "golddeep", sunset: "golddeep", fire: "golddeep",
            goldlight: "goldlight", rosegold: "goldlight", gold: "goldlight", mihrabgold: "goldlight"
        };
        var tc = TC_MAP[String(sys.pref("uiTextColor") || "white")] || "white";
        curTheme = tc;
        b.classList.toggle("txt-mauve", tc !== "white");
        b.classList.toggle("txt-g-goldlight", tc === "goldlight");
        b.classList.toggle("txt-g-golddeep", tc === "golddeep");
        b.classList.toggle("txt-g-silver", tc === "silver");
    }
    apply();
    ["bigText", "fontScale", "highContrast", "uiFont", "uiAccent", "uiTextColor", "mushafNightColor", "widgetGlass", "windowBlur", "qaDebug"].forEach(function (k) { sys.onPref(k, apply); });
    try {
        if (global.MutationObserver && document.body) { new global.MutationObserver(watchHome).observe(document.body, { attributes: true, attributeFilter: ["class"] }); }
        if (global.MutationObserver && document.documentElement) { new global.MutationObserver(watchHome).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); }
        document.addEventListener("visibilitychange", function () { if (document.hidden) wasAway = true; else watchHome(); });
        wasAway = isAway();
    } catch (e) {}

    if (global.APL_SAFE && document.body) {
        document.body.classList.add("perf", "reduce-motion", "auto-perf");
        global.setTimeout(function () {
            try { APL.toast("\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0622\u0645\u0646: \u0627\u0644\u0645\u0624\u062B\u0631\u0627\u062A \u0645\u0642\u0641\u0648\u0644\u0629 \u0644\u0623\u0646 \u0627\u0644\u0634\u0627\u0634\u0629 \u0641\u0634\u0644\u062A \u062A\u0641\u062A\u062D 3 \u0645\u0631\u0627\u062A", true); } catch (e) {}
        }, 3000);
    }
    APL.safeMode = { active: !!global.APL_SAFE };

    /* 3) What's New (v3.3.3): shown once per version, 8 s after the Home Screen is up; also in Settings > Performance. Untested on the TV. */
    var NEWS_AR = [
                "✔ 1.0.93:  ✔ 1.0.93:  الحزمة أخف بـ546 كيلو بايت · حلقة التركيز بقت ٤px واضحة على كل عنصر · مفيش نت أول مرة بقى شاشة تقول السبب وفيها «جرّب تاني» بدل شاشة فاضية · البولد بقى نفس خط العائلة",
                "✔ 1.0.92:  «شاشة سوداء» في «المظهر» — الشاشة بتبقى سودة جوه أبرار، وأي زرار في الريموت بيرجّعها ومايعملش حاجة تانية في نفس الضغطة، والصوت والأذان شغالين عادي تحتها · خلفية من فلاشة USB بتتنسخ على التلفزيون الأول · عشرة مؤثرات بصرية كلها مطفية لحد ما تشغّلها · وقسم «استهلاك البيانات»: عدّاد على التلفزيون نفسه، مفيش أي إرسال لأي مكان.",
                "✔ 1.0.91:  خلفية من فلاشة USB — الصورة بتتنسخ على التلفزيون الأول فتقدر تشيل الفلاشة والخلفية تفضل · وعشرة مؤثرات بصرية في «المؤثرات البصرية» جوه الإعدادات، كلها مطفية لحد ما تشغّلها · وصف «إطفاء الشاشة الآن» في «المظهر» · وقسم «استهلاك البيانات»: عدّاد على التلفزيون نفسه يوريك استهلاك أبرار (المقيس، والتقديري مكتوب جنبه) — مفيش أي إرسال لأي مكان.",
                "✔ 1.0.90:  التحديث بقى من TV-Store على التلفزيون — صف النسخة الجديدة في «حول» مبقاش يفتح متصفح ولا يقول «تنزيل وتثبيت يدوي»؛ بيفتح صفحة أبرار في TV-Store على الشاشة، ولو TV-Store مش موجود بيقول كده ومابيفتحش حاجة. وسجل منبهات الصلاة مبقاش يضيّع منبه: أي حذف بيفشل بيسيب الرقم في السجل، و«موجود بالفعل» بيتقرا من النظام مش من السجل، وقراءة تأكيد بتفشل معناها «مش عارف» مش «اتشال»؛ وقايمة منبهات من غير أرقام بقت «مش معروفة» مش «فاضية».",
                "✔ 1.0.89:  الحكمة على الشاشة الرئيسية بقت النص لوحده من غير سطر مصدر · صفحة الصلاة بقت تفتح على أول مربع في أول صف، والشمال واليمين بيلفّوا جوه نفس الصف بدل ما يقفوا عند آخره · واختبار جديد بيمنع أي CSS selector مكسور",
                "✔ 1.0.88:  المهام: الساعة بقت بالدقايق (٩:٣٠ م بدل ٩ م)، والمهمة اللي خلّصتها مابقتش تلبس «فات»، والترتيب بقى المتأخر الأول ثم الأقرب ثم المكتمل · ورياض الصالحين بقى فيه سطر المصدر: sunnah.com",
                "✔ 1.0.87:  مجلس القرّاء بقى زي اللانشر بالحرف: فهرس ١٤ كيلو في الحزمة، وملف لكل قارئ بيتحمّل أول ما تفتحه — بدل ما التطبيق يفك ٣ ميجا كل مرة، وأسماء الملفات والبيانات هي نفسها اللي في اللانشر",
                "✔ 1.0.86:  شاشة التلاوة: الاتجاه بقى زي اللانشر بالحرف — يمين = +١٠ ثواني وشمال = −١٠ في العربي والإنجليزي، والأزرار التلاتة متصفّة من الشمال لليمين",
                "✔ 1.0.85:  شاشة التلاوة: زرار الشمال بيقدّم عشرة ثواني واليمين بيرجّع (زي اللانشر)، والتقديم مابيعدّيش نهاية التسجيل ولا بيقفل الشاشة على آخر آية",
                "✔ 1.0.84:  ابتهالات وتواشح: ٢٨ منشد و٢١٠ تسجيل في تاب تاسع · التلاوة بتفتح على شاشة كاملة بالشكل السينمائي · أبواب المصحف المجوّد لكل قارئ في مجلس القرّاء · والمصادر في «عن أبرار»",
                "✔ 1.0.83:  ✔ 1.0.83:  صفحة «تلاوات مختارة» جوّه الراديو: ٣٤٦ قارئ و٤٢٨٢٦ تسجيل من شبكة تلاوة، السور والمصاحف والإذاعات والبث المباشر، بحث بالكتابة وشريط حروف، ومفضلة بالدوسة الطويلة، والصوت بيكمل شغّال وانت خارج الصفحة — وكارت الحكمة بقى يختار قسم فيه حكمة فعلًا بدل ما يقول «تعذّر الجلب» على قسم فاضي",
                "✔ 1.0.82:  ✔ 1.0.82:  صفحة «تلاوات مختارة» جوّه الراديو: ٣٤٦ قارئ و٤٢٨٢٦ تسجيل من شبكة تلاوة، السور والمصاحف والإذاعات والبث المباشر، بحث بالكتابة وشريط حروف، ومفضلة بالدوسة الطويلة، والصوت بيكمل شغّال وانت خارج الصفحة",
                "✔ 1.0.81:  كروت الاستماع في الفرنساوي بقت «0 h 00 min» بدل «0 h 00 m» — الحرف «m» لوحده ممكن يتقري «أمتار» — وأطول قيمة ممكنة في اليوم أو الشهر بتدخل من غير أي قص",
                "✔ 1.0.80:  «ما الجديد» بقى يعرض آخر ١٠ إصدارات بس بدل ١١٤ سطر — والباقي في المستودع",
                "✔ 1.0.79:  إذاعات جديدة من المصدر (١١ محطة متحققة) والفلتر اللغوي بيشمل الفلبيني، وكروت الاستماع ما بتتقصّش في الفرنساوي، وأسماء أقسام الحِكم ما بتتقصّش، و١٥ نص فرنساوي كان ناقص",
                "✔ 1.0.78:  منتقي السور والمقرئين بقى يتبع إعداد حجم النص: أسماء السور ٣٢px والأرقام والسطور ٢٨px عند ١٥٠٪، ومفيش نص أصغر من ٢٨ في المودالين",
                "✔ 1.0.77:  شريط الحروف: خانة «أرقام» واحدة بدل خانتين أرقام، وكروت الاستماع بتقول الوقت بالكلمات (٠ ساعة ٠٠ دقيقة)",
                "✔ 1.0.76:  شريط الاستماع بقى صف واحد بأربع كروت قصيرة، والقائمة رجعت ٥ صفوف ظاهرة على ١٩٢٠ (كانت ٢٫٥).",
                "✔ 1.0.75:  العدّاد بقى بيعيد الحساب من الساعة كل نبضة، وبيتصحّح عند الرجوع للشاشة وعند أي ضغطة ريموت — مفيش تجمّد. والعربي: «مضى ساعتان» و«٢٣ ساعة».",
                "✔ 1.0.74:  عدّاد المناسبة بقى ٢٨px على ١٢٨٠ بإعلان واحد بدل إعلانين — ده اللي كان بيوقف بوابة الإصدارات ١٫٧٠ لحد ١٫٧٣.",
                "✔ 1.0.73:  وقت الأذان بقى بيتحسب من التاريخ نفسه في كل الحالات — مفيش رجوع لنص ساعة محفوظ، فالسطر والعدّاد وخلية الشريط مستحيل يختلفوا.",
                "✔ 1.0.72:  شريط الاستماع بقى أربع كروت ٢×٢ (ساعات اليوم، ساعات الشهر، قيد التشغيل، الإذاعة)، ووقت الأذان بيتطبع من نفس التاريخ اللي العدّاد بيحسب منه فمستحيل يختلفوا.",
                "✔ 1.0.71:  السبحة: الخرطوم دخل جوه الإطار من الاتنين — مفيش خرزة متقصّة فوق ولا تحت، وسطر التلميح جوه الإطار.",
                "✔ 1.0.70:  التكبير ١٥٠٪: عدّاد الصلاة بقى كل رقم فوق وحدته بدل ما يبان أجزاء، والشريط العلوي بياخد نصه كامل — «الراديو» خرج من بين التواريخ، والتاريخ الميلادي والهجري كاملين، وعدّاد المناسبة ٢٨px. والسبحة: سطر التلميح جوه الإطار وآخر خرزة مش متقصّة.",
                "✔ 1.0.69:  التكبير ١٥٠٪: نجمة المفضلة في الراديو وسطر «من ٣٣» في السبحة صاروا ٢٨px، فمفيش نص أصغر من ٢٨px على شاشة الراديو وشاشة السبحة.",
                "✔ 1.0.68:  الخلفيات رجعت لجودتها الأصلية، والتاريخ الهجري أوفلاين بقى مطابق لأم القرى من جدول مضمّن",
                "✔ 1.0.67:  شاشة مصدر الكارت ما بقتش تنادي حاجات مش موجودة، والبوت رجع نظيف",
                "✔ 1.0.66:  مكتبة الحكم والتفسير بقوا بيتحملوا أول مرة وبعدها بيتخزّنوا — الحزمة بقت أصغر ٥ ميجا من غير ما ينقص أي محتوى",
                "✔ 1.0.65:  خلفيات المحراب والبيت بقت أخف بـ١ ميجا بنفس الشكل (قصّ 16:9 زي ما الشاشة بتعرضها بالظبط)",
                "✔ 1.0.64:  الضغط على كارت النص بيفتح شاشة مصدرها: الإحالة وكود QR للرابط المنشور، والآية بتروح للمصحف",
                "✔ 1.0.63:  الكارت بقى يوصل للتلفزيون: صلّحنا سيرفرات المصادر في الحزمة، ولون رابط المصدر بقى محسوب على كل ثيم",
                "✔ 1.0.62:  كارت النص بقى من حزمة متحقق منها: آية أو حديث أو حكمة، نص واحد في اليوم، ونفس النص في الرئيسية والمحراب، ومن غير أي قصّ",
                "✔ 1.0.61:  اللغة وطريقة الحساب بقوا بيفتحوا قائمة اختيار، وسؤال الحول بقى فيه «مش متأكد»",
                "✔ 1.0.60:  المحرك يسأل عن الحول بنفسه، والعملة بقت جوه الحساب، والتلاوة ما بتتقدّمش غلط بعد ما تخلص السورة",
                "✔ 1.0.59:  من فحص الـ٢٩ بند: شريط تقدم الرئيسية مبقاش يكتب العرض كل ثانية، وفحص الحلقة مبقاش بيقرأ الـlayout لكل بلاطة، ومستمع تغيير الحجم بقى مخنوق، وعلم وقفة نهاية السورة مبقاش ياكل أي وقفة تانية، والتوقيت الزمني دخل في توقيع الشهر المحفوظ.",
                "✔ 1.0.58:  الزكاة: صياغة سؤال الحول ونتيجة الحالتين بقت بنص كلود (عربي/إنجليزي/فرنسي)، وتاريخ اكتمال الحول بيظهر بس لما المستخدم يدخل تاريخ بداية.",
                "✔ 1.0.57:  الفرنسي: أول يوم من رمضان وأول يوم من ذي الحجة بقوا «1er jour» بدل «1e jour»، وقاعدة العصر الحنفي بقت بتقول ضعف ارتفاع الشيء مش ضعف الشيء.",
                "✔ 1.0.56:  جولة المراجعة التانية: تصحيحات فرنسية (صياغة الإقامة، «argent» بين الفضة والنقود، d'Abrar، tasbih، Maghrib)، وقفل الصلاة بقى بيمشي على يوم التطبيق مش يوم الجهاز ومؤقته جوه مؤقتات التطبيق، والزكاة بقت بتقيّم الوزن الدقيق وبترفض الوزن السالب.",
                "✔ 1.0.55:  الراديو: مواضع التركيز في القائمة بقت بتتحسب بعد ترتيب البلاطات النهائي بدل ما تتنقل من ترتيب تاني، فمفيش احتمال إن المؤشر يقع على عنصر غلط لما الحروف تصفّي.",
                "✔ 1.0.54:  المصحف: لو انتقلت للسور أو البحث والصفحة لسه بتحمّل مش هيتسحبك للقراءة تاني، والصفحة القصيرة بعد صفحة طويلة بقت تكبر لحجمها الصح بدل ما تفضل صغيرة.",
                "✔ 1.0.53:  الرئيسية: نص الحديث والحكمة بقى بيتجاب مرة واحدة ويتخزن لليوم، ومبيتبعتش طلبين لنفس الملف، ولما اليوم يتغير اللي معروض بيتغيّر معاه. والتنبيه: صوت واحد مشترك بدل AudioContext جديد مع كل تنبيه.",
                "✔ 1.0.52:  شاشة الصلاة: عدّاد الإقامة بقى بيتحرك كل ثانية، ومواقيت بكرة مبقاش عليها علامة «فاتت»، وزر «العودة لليوم» بقى بيخرج من التنقل بأمان. والتنبيه: لو استئناف الصوت فشل بقى بيتسجل بدل ما يختفي.",
                "✔ 1.0.51:  الراديو: فتح شاشة الراديو بقى بيبني خريطة الروابط مرة واحدة بدل ما يلف على كل المحطات مع كل رسم (قِسنا: ٩٠٥ نداء بقوا ١٨١، وإعادة الرسم مبقتش بتنادي ولا مرة).",
                "✔ 1.0.50:  الراديو: ترتيب الحروف بقى واحد وفيه «ى» فالمحطات اللي بتبدأ بيها مش هتقع في آخر الشريط. المهام: وقت محفوظ زي ٩٩:٩٩ بيتظبط لوقت حقيقي. الختمة: الحفظ بقى مرة واحدة بعد آخر تقليب بدل كل تقليب، وبيتحفظ فورًا لما الشاشة تتخفي أو التطبيق يتقفل.",
                "✔ 1.0.49:  الطقس: كود حالة مش معروف بقى بيظهر «حالة غير معروفة» بدل «عاصفة رعدية شديدة»، ومدينة محفوظة مش معروفة بترجع للقاهرة بدل ما توقف التحديث. والخلفيات: بينج بقى بيجيب ٣ أسواق مع بعض بمهلة كلية ٢٥ ثانية بدل ٨ أسواق ورا بعض.",
                "✔ 1.0.48:  تعويض مسافات Tizen 6.0: التطبيق بيقيس عند التشغيل هل الشاشة بتدعم مسافات الفليكس، ولو مش بتدعم بيلبس ملف CSS مولَّد بيحوّل كل مسافة لهامش. وزيادة: ?noflexgap=1 في الرابط بيوريك الحالة دي على أي تلفزيون.",
                "✔ 1.0.47:  الجد مع الإخوة: التنبيه بقى بيقول إن الحساب بحسب القانون المصري وإن المذاهب اختلفت، بدل ما يقول إن النتيجة غير متحققة. ومعاه سطر يوضح إن المعاش والتعويضات مش من ضمن التركة اللي بتتحسب.",
                "✔ 1.0.46:  الوصية الواجبة: الحفيد اللي بيرث بنفسه مبقاش يوقف الحساب، بقى بياخد ميراثه وبس والتطبيق بيقول السبب بكلام واضح (قرار كلود على المادة ٧٦).",
                "✔ 1.0.45:  سطر مرجع القانون المصري في «مسائل خاصة» بقى مترجم للفرنسي كمان، وتوثيق في المحرك لسبب رفض حالة «معه نصيب فبيتكمّل» في الوصية الواجبة (المادة ٧٦) بدل التخمين.",
                "✔ 1.0.44:  المواريث: سطر مرجع في «مسائل خاصة» بيقول إن الأكدرية والوصية الواجبة بيمشوا على القانون المصري (المادة ٢٢ من قانون ٧٧/١٩٤٣ والمواد ٧٦–٧٨ من قانون ٧١/١٩٤٦)، وتعليق في الكود يوثّق سبب تثبيت أنصبة الأكدرية (٩/٢٧، ٦/٢٧، ٨/٢٧، ٤/٢٧) بمصدرها.",
                "✔ 1.0.43:  شريط الستارة بقى يحمل عدّاد المناسبة الجاية بدل اسم التطبيق: «رمضان بعد ٥١ يومًا و١٨ ساعة». القرار قرار كلود ونُفّذ حرفيًا (تقطيع لتحت، الوحدة الصفرية ماتظهرش، ثواني في آخر دقيقة بس، أرقام عربية-هندية في العربي، سطر واحد، مقاس vw). مقيس على 1920×1080 و1280×720 في العربي والإنجليزي والفرنسي: النص بيبان كامل ومفيش تجاوز. لو مفيش مناسبة في ١٢٠ يوم أو الحساب فشل بيرجع اسم «أبرار».",
                "✔ 1.0.42:  السبحة: نص الذكر الطويل بقى يبان كامل — كان في حد أقصى ثابت ٢٦٠px في الـCSS بيقطع آخر الدعاء، واتشال. مقيس: ١٦٢ حرف بقت ٣٦٣px كاملة على 1920×1080 و٢٥١px كاملة على 1280×720، من غير أي قطع ولا تغطية للعدّاد.",
                "✔ 1.0.41:  الأذكار: الصفحة بترجّع كروتها لما تتقفل (كانت بتفضل في الذاكرة بعد القفل). مقيس: ٢٧ كارت قبل القفل ← ٠ بعده، وعدد العناصر ثابت ٤١٥ على ٤ دورات فتح وقفل.",
                "✔ 1.0.40:  الحديث: الضغط المطوّل على الحديث في القائمة بيفتح شرح الحديث ومعاني الكلمات (زي ما بيعمل في شاشة القراءة)، والضغطة القصيرة بتفتح الحديث زي ما هي.",
                "✔ 1.0.39:  السبحة: الضغط المطوّل على OK بيفتح «فضل من قال هذا الذكر» والعدّ بيرجع مكانه (الضغطة القصيرة بس هي اللي بتعدّ) — مقيس بمسار الريموت: ٠ ← ١ ← الفضل ← رجوع ← ١.",
                "✔ 1.0.38:  ذاكرة: الحزم بترجّع ذاكرتها لما تخرج من التطبيق أو تقفل الصفحات، من غير مؤقت شغال في الخلفية (المؤقت كان بيعلّق بوابات الإصدار). مقيس: ١.٣ ميجا بتتحرر والقراءة اللي بعدها بترجع نفس المحتوى.",
                "✔ 1.0.37:  تست الأذكار بقى بيسمح بحركة عقدة أو اتنين من التطبيق نفسه (توست أو سطر حالة) وبيمنع أي نمو حقيقي، فالبوابة مبتفشلش على ضوضاء مش تسريب.",
                "✔ 1.0.36:  ذاكرة: الحزم (التفسير والحكم والمصحف) بقت بترجّع الذاكرة بتاعتها لما تقعد أربع دقايق من غير قراءة أو لما تخرج من التطبيق، وبتتحمّل تاني أول ما تحتاجها. مقيس: ١.٣ ميجا بتتحرر، والقراءة اللي بعدها بترجع نفس المحتوى بالحرف.",
                "✔ 1.0.35:  أدوات القياس: تست الأذكار بقى بيفتح ويقفل الصفحة ٦ دورات ويتأكد إن مفيش عنصر بيتراكم، وبيشتغل على نسخة Node اللي على السيرفر. وتست ثبات مقاس المصحف بقى بيعيد القياس مرة واحدة لو الرنّين اختلفوا تحت الحمل.",
                "✔ 1.0.34:  الأذكار: الصفحة بترجّع كل اللي بتبنيه لما تتقفل — مفيش عناصر بتتراكم مع كل فتح وقفل، ولا مستمع تمرير بيتكرر على الصفحة.",
                "✔ 1.0.33:  أداء: توقيع «الحكمة في القوس» بقى بحث ثنائي — كان ينزل ١٫٥px في المرة ويقيس كل خطوة (لحد ٤٠ مرور layout على التلفزيون)، ودلوقتي بيوصل لأكبر حجم بفرق نص بكسل في ٦ مرورات كتير. وفي الاستماع: الصوت الخام للآية بيتحرر أول ما تتفك، فمابقاش يمسك النسختين. مفيش تغيير في الشكل.",
                "✔ 1.0.32:  الافتراضيات الجديدة للتثبيت: الثيم «حبر الليل» (لون تمييز واحد على أرضية غامقة)، النص أبيض، وتقليل الحركة مفعّل — والاختيارات المحفوظة على تلفزيون مستعمل زي ما هي. والأذكار الفرنسية كمّلت: التسبيح ١٠٠ وبند الصبح وبند المسا بقوا بالفرنسي، بصياغة راجعها كلود. وسطر المتجر بقى «يتطلب Tizen 6.0 أو أحدث».",
                "✔ 1.0.31:  رجّعت إصلاح إعادة رسم الرئيسية اللي كان في 1.0.30: القياس على سيرفر البناء بيّن إنه بيخلّي الرئيسية تزوّد ٨١ عنصر DOM كل دورة، فرجعته لسلوكه الأول (لو الرسم وقع في نصه الرئيسية تفضل ناقصة لحد ما حاجة تتغيّر — وده أخف من تسريب). مفيش أي تغيير تاني غير ده.",
                "✔ 1.0.30:  المواريث: حصة الأم في العمريتين اتصححت (الأخ المحجوب مابقاش يأثر عليها)، والأكدرية مابقتش تتطبّق مع إخوة لأم؛ والأرقام العربية والفواصل في المبالغ بقت تتقري صح بعد ما كانت التركة بتطلع صفر، والوصية بالسالب مابقتش تزوّد التركة، وأنصبة القروش بقت تجمع على التركة بالظبط مع علامة ≈ للنصيب المقرَّب، والزكاة بقت تقول «واجبة» على النصاب بالظبط و«مش متأكد» مابقتش تلغي جواب مؤكد، وأي رقم مش مقروء بقى يتقال بدل ما يتحوّل صفر. وفي الإقلاع: مفيش نجاح كاذب ولا شاشة سوداء لو الحزمة علّقت (مهلة ١٢ ثانية)، وكارت الحكمة بيقول لو الجلب فشل، وحفظ الختمة بيقول لو التخزين فشل، وأسماء أزرار الاستماع بقت مترجمة، وصفحة المواقيت مابقتش تعرض مواعيد يوم تاني تحت عنوان اليوم المختار.",
                "✔ 1.0.29:  الضغط المطوّل على الحديث بيفتح التفاصيل، وثلاث نصوص في الرئيسية (آية وحديث وحكمة)، وصفحة اختيار البلد أسرع، والسبحة بتفتح على ذكر، والضغط المطوّل على اسم القارئ بيضيفه للمفضلة، ورمز الآية في المصحف بقى زي اللانشر، والإقلاع مابقاش يستنى الطقس، والطقس بقى متكاش، والثيم الافتراضي خفيف، والريموت بيبدأ على زر السبحة.",
                "✔ 1.0.28:  الضغط المطوّل على الحديث بيفتح الشرح ومعاني الكلمات، وشكل كارت الصلاة بقى ويدجت صلاة لانشر بعرض الشاشة كافتراضي للتثبيت الجديد، واسم الويدجت اتصلّح، وإيقاف تنبيه الأذان مابقاش يعلّق التطبيق",
                "✔ 1.0.27:  ثيم «حبر الليل» بقى خامس شكل اختياري، والسبحة: الترجمة سطر واحد بقصّ ظاهر والقراءة بحجمها الكامل في كل لغة، و«اقرأ الترجمة» بيفتح النص كله، وسطر البار ما بيجريش تحت زرار الرجوع، والحد الأدنى بقى Tizen 6.0",
                "✔ 1.0.26:  التركيز بيرجع على نفس البلاطة اللي فتحت الشاشة، والمصحف والاستماع بيقولوا إزاي تخرج في سطر ٥ ثواني، وقراءة السبحة وترجمتها دخلوا في كرتها على ٧٢٠ زي ١٠٨٠، ودليل الريموت الفرنسي بيلف بدل ما يتقص",
                "✔ 1.0.25:  شكل كارت الصلاة بقى اختيار — «الحالي» أو «ويدجت صلاة لانشر»: حبة عايمة من غير كارت خارجي، والعدّاد فضل ١٢٠px، وسطحها بلون الثيم",
                "✔ 1.0.24:  الكارت اللي فوق الساعة بقى اختيار — آية اليوم أو حديث أو حكمة أو «بدون»، و«بدون» بيرجّع المساحة لكارت الصلاة القادمة والمواقيت، وأربع ثيمات (زجاج، مشربية، ليل، سيبيا)، وآية المصحف اللي بتتلا بقت متعلّمة بقلم تظليل بلون المصحف، والحرارة جنب الساعة والتاريخ بيمشي مع اليوم الهجري، وسطر «مضى» بيقول فات قد إيه على آخر أذان، والباقة فضلت ١٤٫٨ ميجا رغم الثيمات والبيانات الجديدة",
                "✔ 1.0.23:  كل بنود الشريط السفلي بتتوصل بالأسهم، والقايمة بتتمرّر لآخرها لما الفوكس يخرج منها فمفيش حاجة تفضل تحت الشاشة على ٧٢٠، والسبحة ونوافذ الحاسبات بقت جوه الشاشة، واللغة بتتغيّر من غير ما التطبيق يعيد التشغيل، وعملة الزكاة بقت تتبع بلد المدينة",
                "✔ 1.0.22:  قصص الصحابة في الراديو، وشاشة المساعدة بقت على نفس مقياس الكانفاس، وشرايط الاستماع بتتلف بدل ما تخرج برّه الشاشة على ٧٢٠",
                "✔ 1.0.21:  شبكة الدول بقت كلها ظاهرة على شاشة ٧٢٠ — الصفوف الأخيرة كانت بتنزل تحت الشاشة",
                "✔ 1.0.20:  المحراب وبلدك بقوا داخلين في شاشة ٧٢٠، ومواقيت الصلاة الإنجليزية بقت سطر واحد، وسطر التلميح مابقاش فوق أول كارت، والراديو بقى يتبني وقت ما يفتح فباقي الشاشات بقت أخف",
                "✔ 1.0.19:  الذكر الطويل بيتحرك بسرعة قراءة، وحافته بتتلاشى لما يكون فيه باقي تحت",
                "✔ 1.0.18:  رجّعنا ثلاث صيغ أذكار لروايتها الأصلية، وسيبنا التصحيح الواحد المؤكد",
                "✔ 1.0.17:  أذكار الصباح والمساء بالفرنساوي، وتصحيح أربع صياغات عربية على نص حصن المسلم",
                "✔ 1.0.16:  عناوين كروت الأذكار وأسماء الإذاعات بقت كاملة — الحروف النازلة كانت بتتقص ٣px",
                "✔ 1.0.15:  هوامش قارئ المصحف بقت على نِسَب الشاشة، وعمود الحِكم مابقاش يتقص من الجنبين",
                "✔ 1.0.14:  شاشات ٧٢٠p: الشريط العلوي سطر واحد، ونص السبحة وخرزها جوه الشاشة، وتذييل الشرح كامل مش مقصوص",
                "✔ 1.0.13:  الشاشات الفرنساوية بقت جوه إطارها، وسطر مصدر الأوقات بيظهر دايمًا، والسبحة مبقتش تطبع صفحة الصلاة وراها، وحجم خط المصحف بقى ثابت",
                "✔ 1.0.12:  شيلنا شاشات لانشر قديمة مالهاش لازمة، وكلام أوضح عن الراديو ومحوّل التاريخ",
                "✔ 1.0.11:  لوحات الإعدادات بقت على قد محتواها، وكلام أوضح عن مصدر الأوقات، وسد ٣ طرق مسدودة",
                "✔ 1.0.10:  صف المناسبات بقى سطر واحد: التاريخين جنب بعض على الحد الشمال",
                "✔ 1.0.9:  صف المناسبات بقى موزّع على عرض الشاشة بدل ما كان فاضي",
                "✔ 1.0.8:  إصلاح حاسبة التقاعد اللي كانت بتضرب خطأ من المسار المباشر · فحص التحديث بقى يقول محدّث ولا فيه نسخة جديدة",
                "✔ 1.0.7:  شيلنا الثواني من العدّاد و«بدون اتصال» واقتباس الحديث من المناسبات، ووزن ميت من الواجهة",
                "✔ 1.0.6:  تغيير اليوم في شاشة الصلاة بقى أسرع ٤ مرات، ومفيش إعادة بناء للشاشة",
                "✔ 1.0.5:  البلاطة المخفية ما بتاخدش الفوكس · الضغط المطوّل بيفتح اللي ضغطت عليه · رجوع الفوكس ما بيسرقش الفوكس من شاشة جديدة",
                "✔ 1.0.4:  حركة أسرع (الصلاة ٧→٣٨ إطار، المصحف ١٦→٢٣) · رجوع ظاهر في أول تشغيل · زرار المدينة في الإعدادات · ٣٢٤ مدينة في ٢٤٢ دولة · النزول من آخر صف في الأذكار",
                "✔ 1.0.3:  فحص التحديث في «الإعدادات › عن أبرار»: لما ينزل إصدار أحدث بيظهر سطر «فيه نسخة جديدة» ويفتح صفحة الإصدار · أرقام الإصدار بقت بمجموعة واحدة (عربي أو لاتيني) حسب إعداد الأرقام",
                "✔ 1.0.2:  شاشة «عندك مشكلة؟» في الإعدادات: كود QR ولينك البوت، تبعت منه المشكلة وموديل تلفزيونك · صفحة الحديث بقت بتنزّل صح: العشرين باب كلهم بيتوصلوا بالسهم، والنافذة مابتخرجش بره الشاشة",
                "✔ 1.0.1:  الأسهم تحت مابقتش تنط فوق صف طويل في المناسبات، وصفحة المناسبات بقت قائمة واحدة مضغوطة: خمس مناسبات كاملة في الشاشة، والفضل كامل من غير قص، والاسم ٣٢ والتواريخ ٢٨",
                "✔ 1.0.0:  الأذان مابقاش بيتكرر بعد إعادة تشغيل التطبيق · الرئيسية مابقاش تنزّل المواقيت من الشبكة كل مرة · شاشة أول تشغيل بتقول نتيجة اختيار المدينة الحقيقية · صفحة الحديث ٣ صفوف كاملة بأسماء ٢٨px · المناسبات بخطوط أكبر · شاشة بوت أوضح.",
                "✔ 0.2.60:  زر الرجوع من الشاشة الرئيسية بقى يقفل التطبيق، وجوّه الشاشات لسه بيرجّع خطوة واحدة.",
                "✔ 0.2.60:  شاشة الخطأ مابقتش تعرض تفاصيل تقنية، وبقت تقول «حاول فتح الشاشة مرة أخرى» مع زرار للإغلاق.",
                "✔ 0.2.60:  مواقيت الصلاة على الرئيسية بقت بخط أرقام اللغة المختارة — عربية-هندية في الواجهة العربية.",
                "✔ 0.2.60:  تلميح الإغلاق في شاشة المساعدة رجع لمكانه، وبقى زرار تقدر تقف عليه بحلقة واضحة.",
                "✔ 0.2.45:  مفيش توهج ذهبي زخرفي خلاص — الفوكس بيبان بحلقة حادة، وتوهج الشاشة بقى تعريف واحد بدل تلاتة.",
                "✔ 0.2.44:  رسالة الفشل بقى ليها حالة خاصة — مش بتتخفي لما «عدم الإزعاج» شغال، ولونها مقيس (خطأ 10.06 · تحذير 12.49) مش أحمر عشوائي.",
                "✔ 0.2.43:  زرار الصلاة بقى 76px زي باقي أزرار التطبيق، وإطارات الزجاج في التطبيق كله بقت ٣ مستويات بدل ٨.",
                "✔ 0.2.42:  كل ثيم في المصحف بقى بيرسم أرضيته: السيبيا كريمي دافي مش كهرماني (8.71:1)، وsoft وhi-contrast رجعوا يبانوا. وكل أزرار التطبيق بارتفاع واحد 76px.",
                "✔ 0.2.41:  رقم الآية في ورق المصحف بقى ذهبي غامق بـ8.24:1 بدل الذهبي الفاتح اللي كان 1.85:1، وكل ثيم بقى له رقمه المقيس.",
                "✔ 0.2.40:  سطر التاريخ في الشريط العلوي بقى كتلتين — عنصر واحد للهجري وعنصر واحد للميلادي بينهم نقطة، و«هـ» بمسافة.",
                "✔ 0.2.39:  أسماء القرّاء في الراديو بقت بتلفّ على سطرين بدل ما تتقص (الـnowrap كان السبب)، والمصحف بيستنى خطه بدل ما يعيد الترتيب، وخطوط الواجهة مابتبدّلش في نص الرسم.",
                "✔ 0.2.38:  الرئيسية بقت خمس صلوات (الشروق راح لشاشة الصلاة)، وشاشة الختمة فيها بلوك إحصاء واحد بدل تلاتة ومن غير لابل «الصفحة الحالية»، والمصحف من غير سطر التعليم الرمادي تحت النص.",
                "✔ 0.2.37:  لون واحد للنص الثانوي: اللونين الشاذين وأربع لبلات بيضاء ٧٢٪ بقوا نفس #C7CDD8 اللي باقي الشاشات بتستخدمه.",
                "✔ 0.2.36:  صندوق السطر بقى على قد النص: 1.45 للعربي اللي فيه علامة، و1.75 للنص القرآني كامل التشكيل — فالعنوان وعدّاد الأذكار وعدّاد الحديث وفوتر الإعدادات وآية اليوم مبقوش يقصّوا التشكيل.",
                "✔ 0.2.35:  في صفحة الورق، علامة الآية فضلت ذهبية لكن رقمها بقى غامق — كان 1.75:1 وبقى 11.5:1 — وملاحظة السورة بقت أغمق (7.4:1).",
                "✔ 0.2.34:  ٤٥ تسمية في الأذكار والحديث والراديو كانت بتتقص من نص الكلمة (الحروف النازلة والنقط). كل واحدة بقى لها صندوق سطر 1.45 وارتفاع مضاعف صحيح و«…» عند القطع، وفيه اختبار بيمنع رجوعها.",
                "✔ 0.2.33:  الراديو بقى فيه زرار باسمه «أضف للمفضلة / إزالة من المفضلة» — الإضافة كانت متاحة بالضغط المطوّل بس، والريموت مابيقولش إن فيه ضغطة بتتطوّل. الضغط المطوّل فضل اختصار.",
                "✔ 0.2.32:  سلم الخطوط وتباعد الحروف: وقت الأذان بقى الرقم البطل الوحيد (١٢٠)، والعدّاد الصغير في الصلاة ٥٦، وعنوان الصفحة قاعدة واحدة ٤٨/٧٠٠ بدل ست قواعد متعارضة، والمواقيت ٤٨، وأسهم الروابط ٣٦، والثمانية مواضع اللي كان فيها تباعد حروف رجعت صفر.",
                "✔ 0.2.32:  الرئيسية بقت على أرضية ٢٨px: التاريخ الهجري و«ص/م» والتاريخ الميلادي وتلميح ملء الشاشة وتسميات التيلات كلهم ٢٨ (كانوا ٢٠–٢٤)، وساعة الشريط العلوي ٥٦.",
                "✔ 0.2.31:  شريط الحروف في الراديو اتشال (كان مكرر مع البحث ومقطوع عند «ع»)، وشارة «محفوظ تلقائيًا» اتشالت من عنوان الإعدادات، وسطر «لا توجد حسابات محفوظة» مبقى يظهر وهو فاضي.",
                "✔ 0.2.30:  تلميح الريموت بقى بيسمّي زرار المنتصف OK في كل الشاشات — الأذكار كانت بتقول «موافق» والباقي بيقول OK، فبقى للزرار اسم واحد.",
                "✔ 0.2.29:  التطبيق بقى فعلًا بيرجع للشاشة اللي كنت فيها بعد ما التلفزيون يقفل الويب فيو. الحارس اللي بيقول «فيه صفحة مفتوحة؟» كان بيحسب الشاشة الرئيسية نفسها صفحة مفتوحة، فكل تشغيل كان بيستسلم ويمسح التسجيلة من غير ما يفتح حاجة.",
                "✔ 0.2.28:  أيقونة المعلومات في الحسابات بقت معلّمة كزخرفة لقارئ الشاشة، وفيه اختبار بيمشي على تسع شاشات ويفشل لو أي صورة على الشاشة ملهاش alt.",
                "✔ 0.2.17:  مؤشر واحد بس على الشاشة (كان ممكن يكون تلاتة في نفس الوقت)، والأزرار الملوّنة الأربعة بقت شغالة في كل الشاشات: أحمر رجوع خطوة، أخضر الرئيسية، أصفر السبحة، أزرق شاشة بتشرح أزرار الريموت.",
                "✔ 0.2.16:  شبكة الأذكار رجعت لعرض المحتوى ١٧٦٠ (أربع كروت ٤٢٢ و٢٤ بينهم)، وفيها مؤشر تمرير على الشمال بيقول إن فيه صفوف تحت.",
                "✔ 0.2.15:  المصحف بيفتح في ٢٢٠ مللي بدل ٣٩٠ — ملف النص بيتقرأ في نفس وقت بناء شاشة القراءة، مش بعده.",
                "✔ 0.2.14:  أول ضغطة على «السبحة» بقت أسرع (321 مللي ← 160) لأن ملفاتها بتتحمّل والتلفزيون على الرئيسية، وفهرس المصحف بيتجاب في وقت الخمول فـ«المصحف» بيلاقيه جاهز.",
                "✔ 0.2.13:  لون النص بقى قسم لوحده في الإعدادات (أربع صفوف بعيّنة لون لكل واحد)، وقسم المظهر رجع لسويتشاته، والفوتر بقى له مساحته.",
                "✔ 0.2.12:  لون النص بقى له مكان تختار منه: أربع صفوف في الإعدادات › المظهر، كل صف بعيّنة لونه، والاختيار بيتطبّق ويتحفظ فورًا.",
                "✔ 0.2.11:  لون نص اللانشر بقى ٤ ثيمات بس — أبيض (الافتراضى)، ذهبى فاتح، ذهبى عميق، فضى دافئ — و«تلقائى» اتشال. والپانة الفاتحة اتشالت من الزجاج، والكبسولة البيضا والورق بياخدوا نص غامق ثابت.",
                "✔ 0.2.10:  المحراب الحى بقى بلونه الثابت مهما كان لون نص اللانشر (كان بياخد التدرّج البنفسجى)، وأرقام العدّاد أبيض، وسطر التاريخ «السبت • ٣ رجب ١٤٤٨هـ» زي كل الشاشات. ولون النص الافتراضى بقى ذهبى/أبيض بدل Auto.",
                "✔ 0.2.9:  الحزمة بقت ٢١.٦ ميجا بدل ٢٥.٧ — مجموعة الخلفيات اتنقّت لـ٢٤ صورة بنفس الجودة، مفيش إعادة ضغط. سطر التاريخ بقى واحد على كل الشاشات، وعنوان الصفحة مقاس واحد ٤٠px، والشريط العلوي فيه زر واحد «خيارات» و«رجوع» بدل تلات. التطبيق بيرجع للشاشة اللي كنت فيها بعد ما يتقفل، وفتحه بقى أسرع.",
                "✔ 0.2.0:  أبرار مبقى بيفتح تطبيقات ولا بيستخدم روت ولا أوامر شل. اتشال منه كل مسار لانشر: مفيش زرار بيفتح تطبيق تانى، ومفيش مبدّل تطبيقات، ومفيش إعدادات لانشر. واتشالت حاجات كانت بتوعد بحاجة ومش بتعملها. الحزمة بقت أخف.",
                "✔ 0.1.0:  أبرار أول إصدار مستقل — نفس مميزات أبرار لكن كتطبيق عادي بدون روت وبدون لانشر: مواقيت الصلاة والأذان، الهجري، رمضان والعيدين، المصحف والتلاوة والتفسير، التحفيظ، الراديو والأناشيد، الأذكار، السبحة، الخلفيات والودجت، وحاسبات الميراث والزكاة والقضاء والكفارة. الشاشة الرئيسية بقت صفحات أبرار نفسها.",
    ];
    var NEWS_EN = [
                "✔ 1.0.93:  ✔ 1.0.93:  A package 546 KB lighter · a 4px focus ring on every element · no network on the first open now says why and offers Try again instead of an empty screen · bold is the same typeface",
                "✔ 1.0.92:  A Black screen in Appearance - the picture goes black inside Abrar, and any key on the remote brings it back without doing anything else in that press; the sound and the adhan keep playing under it - a wallpaper from a USB stick, copied onto the TV first - ten visual effects, all off until you switch them on - and a Data usage section: a counter on this TV, with nothing sent anywhere.",
                "✔ 1.0.91:  A wallpaper from a USB stick - the picture is copied onto the TV first, so you can take the stick out and the wallpaper stays - ten visual effects in Settings › Visual effects, all off until you switch them on - a Sleep now row in Appearance - and a Data usage section: a counter on this TV that shows what Abrar itself used (measured, with the estimated part named beside it), and nothing is sent anywhere.",
                "✔ 1.0.90:  Updates come from TV-Store on the TV now - the new-version row in About no longer opens a browser or says \"download and install manually\"; it opens Abrar's page in TV-Store on the screen itself, and when TV-Store is not on the TV it says so and opens nothing. The prayer alarm record no longer loses an alarm: a remove that fails keeps its id for the next sync, \"already registered\" is read from the system (getAll) rather than the local record, a confirmation read that fails means \"I do not know\" rather than \"it is gone\"; and a system list with no ids reads as unknown, not empty.",
                "✔ 1.0.89:  The wisdom card on Home is the text alone, with no source line under it - the Prayer page opens on the first tile of the first row and the arrows wrap inside the row instead of stopping at its end - and a new test refuses any broken CSS selector",
                "✔ 1.0.88:  Tasks: the time now carries its minutes (9:30 pm, not 9 pm), a task you finished no longer wears «missed», and the list puts what was missed first, then the nearest, then what is done - and Riyad as-Salihin now names its source: sunnah.com",
                "✔ 1.0.87:  The Majlis data now matches the launcher exactly: a 14 KB index inside the package and one file per reciter, fetched the first time he is opened, instead of the app unpacking 3 MB every time - same file names and same records as the launcher",
                "✔ 1.0.86:  On the recitation screen the arrows now mean what they mean in the launcher - right is +10 seconds and left is -10, in Arabic and English alike - and the three buttons read left to right",
                "✔ 1.0.85:  On the recitation screen the LEFT arrow goes forward ten seconds and RIGHT goes back, the way the launcher does it - and forward never runs past the end of a recording or closes the screen on the last ayah",
                "✔ 1.0.84:  «Chants and praises»: 28 munshids and 210 recordings in a ninth tab - a recitation opens on a full screen in the launcher's cinematic shape - each reciter's Majlis sections on his own page - and the sources listed in «About Abrar»",
                "✔ 1.0.83:  ✔ 1.0.83:  «Selected recitations» inside the radio: Tilawah's 346 reciters and 42,826 recordings, the surahs, complete mushafs, stations and live channels, typed search with a letter strip, favourites by a long press, and the sound keeps playing after you leave - and the wisdom card now picks a section that really holds a wisdom instead of saying it could not load on an empty one",
                "✔ 1.0.82:  ✔ 1.0.82:  «Selected recitations» inside the radio: Tilawah's 346 reciters and 42,826 recordings, the surahs, complete mushafs, stations and live channels, typed search with a letter strip, favourites by a long press, and the sound keeps playing after you leave the page",
                "✔ 1.0.81:  the listening cards in French read «0 h 00 min» instead of «0 h 00 m» - a bare «m» can be read as «mètres» - and the longest value a day or a month can hold still fits with nothing cut",
                "✔ 1.0.80:  «What's New» shows the last ten releases instead of 114 lines - the rest stays in the repository",
                "✔ 1.0.79:  Eleven stations the provider added (each verified live) and Filipino in the language filter; the listening cards no longer truncate in French, hekam category names are no longer cut, and fifteen French strings that were missing.",
                "✔ 1.0.78:  The surah and reciter pickers follow the text-size setting: surah names 32px and numbers and meta lines 28px at 150%, and nothing in either modal is under 28px.",
                "✔ 1.0.77:  The letter strip has one Numbers chip instead of two digit chips, and the listening cards say the time in words (0 hours 00 minutes).",
                "✔ 1.0.76:  The listening bar is one row of four short cards, and the station list has its five visible rows back at 1920 (it had 2.5).",
                "✔ 1.0.75:  The countdown recomputes from the clock on every tick and corrects itself on returning to the screen or any remote press - it cannot freeze. Arabic: «مضى ساعتان» and «٢٣ ساعة».",
                "✔ 1.0.74:  The occasion countdown is 28px at 720 through one declaration instead of two - the duplicate is what stopped the 1.0.70 to 1.0.73 release gates.",
                "✔ 1.0.73:  A prayer's clock time is now always computed from its own date - there is no fallback to a saved time string, so the adhan line, the countdown and the strip cell can never disagree.",
                "✔ 1.0.72:  The listening bar is four cards in a 2x2 grid (today, this month, playing, station), and a prayer's clock time is printed from the same date the countdown uses, so the two can never disagree.",
                "✔ 1.0.71:  The tasbih: the strand sits inside the frame at both ends - no bead cut at the top or the bottom - and the hint line is inside the frame.",
                "✔ 1.0.70:  At 150% text: the prayer countdown stacks each number over its own unit instead of reading as fragments; the top bar holds its full line - the screen's name left the date strip, both dates print whole, and the occasion countdown is 28px; the tasbih's hint sits inside the frame and the last bead is no longer cut.",
                "✔ 1.0.69:  At 150% text: the radio's favourite star and the tasbih's «of 33» line are 28px, so no text on the radio screen or the tasbih falls below 28px.",
                "✔ 1.0.68:  The wallpapers are back to their original quality, and the offline Hijri date matches Umm al-Qura from a bundled table",
                "✔ 1.0.67:  The card source screen no longer calls APIs that do not exist, and the boot is clean again",
                "✔ 1.0.66:  The hikam library and the tafsir download on first open and stay on the TV - the package is 5 MB smaller with nothing removed",
                "✔ 1.0.65:  The wallpapers are a megabyte lighter with the same picture (cropped to 16:9, exactly what the screen already showed)",
                "✔ 1.0.64:  Pressing the text card opens its source screen: the citation and a QR of the published link, and an ayah still opens in the mushaf",
                "✔ 1.0.63:  The card now reaches the TV: the pack's source servers are declared in the package, and the source link colour is measured per theme",
                "✔ 1.0.62:  The text card comes from a verified pack: ayah, hadith or wisdom, one text a day, the same on Home and in the mihrab, and never cut",
                "✔ 1.0.61:  Language and calculation method open a chooser, and the hawl question has a «Not sure» answer",
                "✔ 1.0.60:  The zakat engine asks about the hawl itself and keeps the currency with the figures; a finished recitation can no longer advance the next surah",
                "✔ 1.0.59:  From the 29-item audit: the Home's progress bar no longer writes its width every second, the ring check no longer reads layout for every tile, the resize listener is throttled, the surah-boundary pause flag no longer swallows another pause, and the time zone joined the saved month's signature.",
                "✔ 1.0.58:  Zakat: the hawl question and both results are Claude's wording (Arabic/English/French), and the completion date only shows when the user gave a start date.",
                "✔ 1.0.57:  French: the first day of Ramadan and of Dhul-Hijjah read «1er jour» instead of «1e jour», and the Hanafi Asr rule now says twice the height of the object, not twice the object.",
                "✔ 1.0.56:  Second review round: French wording fixes (the iqama line, argent for money vs silver, d'Abrar, tasbih, Maghrib), the prayer lock follows the app's day instead of the device date and its timer lives in the app's registry, and zakat values the exact weight and rejects a negative one.",
                "✔ 1.0.55:  Radio: the list's focus positions are worked out after the final tile order instead of being carried over from a different one, so the cursor cannot land on the wrong element when a letter filters.",
                "✔ 1.0.54:  Mushaf: moving to the surah list or the search while a page is loading no longer pulls you back to the page, and a short page after a long one grows to its real size instead of staying small.",
                "✔ 1.0.53:  Home: the hadith and wisdom texts are fetched once and cached for the day, the same file is never requested twice at once, and the day change clears what is on screen. Alerts: one shared audio context instead of a new one per beep.",
                "✔ 1.0.52:  Prayer page: the iqama countdown moves every second, tomorrow's times are no longer marked as past, and the back-to-today button leaves the remote order safely. Alerts: a failed audio resume is now recorded instead of vanishing.",
                "✔ 1.0.51:  Radio: opening the radio screen builds the URL map once instead of walking every station on each paint (measured: 905 calls down to 181, and a repaint makes none).",
                "✔ 1.0.50:  Radio: one letter order, with «ى», so stations starting with it no longer land at the end of the strip. Tasks: a stored time like 99:99 is clamped to a real clock time. Khatma: the progress is written once after the last page turn instead of on every turn, and flushed at once when the screen hides or the app closes.",
                "✔ 1.0.49:  Weather: an unknown condition code now shows as unknown instead of a severe thunderstorm, and an unresolvable saved city falls back to Cairo instead of stopping the updates. Wallpapers: Bing fetches three markets together under one 25 s limit instead of eight in a row.",
                "✔ 1.0.48:  Tizen 6.0 gap compensation: at boot the app measures whether the screen supports flex gap, and when it does not it loads a generated stylesheet that writes every gap as a margin. Plus ?noflexgap=1 in the URL shows that state on any TV.",
                "✔ 1.0.47:  Grandfather with siblings: the note now says the calculation follows Egyptian law and that the schools differ, instead of calling the result unverified. Plus a line on the estate screen saying the pension and insurance payouts are not part of it.",
                "✔ 1.0.46:  Obligatory bequest: a grandchild who already inherits no longer stops the calculation; they keep their inheritance and the screen says why (Claude's ruling on art. 76).",
                "✔ 1.0.45:  The Egyptian law reference line in «Special cases» now has its French text too, and the engine documents why the obligatory bequest's top-up case (art. 76) is refused rather than guessed.",
                "✔ 1.0.44:  Inheritance: a reference line in «Special cases» saying the Akdariyya and the obligatory bequest follow Egyptian law (art. 22 of Law 77/1943 and arts. 76-78 of Law 71/1946), and a code comment documenting why the Akdariyya figures (9/27, 6/27, 8/27, 4/27) are kept, with their source.",
                "✔ 1.0.43:  The top bar now carries the countdown to the next Islamic occasion instead of the app name: «Ramadan in 51 days and 18 hours». Claude's decision implemented as written (floor, zero units hidden, seconds only in the last minute, Arabic-Indic digits in Arabic, one line, vw sizing). Measured at 1920x1080 and 1280x720 in Arabic, English and French: the text shows in full with no overflow. With no occasion within 120 days, or if the date cannot be worked out, it falls back to «أبرار».",
                "✔ 1.0.42:  Tasbih: the long dhikr text now shows in full - a fixed 260px cap in the CSS was cutting the end of it, and it is gone. Measured: the 162-character dhikr is 363px complete at 1920x1080 and 251px complete at 1280x720, with nothing cut and nothing covering the counter.",
                "✔ 1.0.41:  Adhkar: the screen gives its cards back when it closes (they stayed in the document before). Measured: 27 cards before the close -> 0 after, node count flat at 415 over four open/close rounds.",
                "✔ 1.0.40:  Hadith: holding OK on a row in the list opens the hadith's explanation and word meanings (as in the reader), while a short press still just opens the hadith.",
                "✔ 1.0.39:  Tasbih: holding OK opens the virtue of the dhikr and gives the press back (only a short press counts) - measured through the remote path: 0 -> 1 -> virtue -> back -> 1.",
                "✔ 1.0.38:  Memory: the data packs give their memory back when the app goes to the background or a page closes, with no background timer (a repeating timer hung the release gate). Measured: 1.3 MB released, the next read returns identical content.",
                "✔ 1.0.37:  The adhkar test now allows a node or two of the app's own noise (a toast, a status line) and still fails on real growth, so the gate does not go red on something that is not a leak.",
                "✔ 1.0.36:  Memory: the data packs (tafsir, hikam, the mushaf) give their memory back after four idle minutes or when the app goes to the background, and reload on the next read. Measured: 1.3 MB released, and the next read returns identical content.",
                "✔ 1.0.35:  Measurement tools: the adhkar test now opens and closes the screen six times and fails if anything accumulates, and it runs on the Node version the CI uses. The Mushaf fit test re-measures once when the two runs disagree under load.",
                "✔ 1.0.34:  Adhkar: the screen gives back everything it builds when it closes - no cards or scroll rail left behind per open, and one scroll listener instead of one per build.",
                "✔ 1.0.33:  Performance: the dome fit is a binary search now (it stepped 1.5px at a time and measured every step - up to forty layout passes on the TV - and lands within half a pixel in at most six). In listening, the raw audio of an ayah is released as soon as it is decoded, so it no longer holds both copies. No visual change.",
                "✔ 1.0.32:  New-install defaults: the «Night Ink» look (one accent on a dark ground), white text and motion reduction on - a TV that is already set up keeps its own choices. The French adhkar are complete: the tasbih-100 card and the morning and evening quick cards are in French, with the wording Claude reviewed. The store line now reads «Requires Tizen 6.0 or later».",
                "✔ 1.0.31:  Reverted the Home repaint change that shipped in 1.0.30: the build runner measured the Home growing 81 DOM nodes per cycle with it, so it is back to its previous behaviour (a paint that throws half-way leaves the Home short until something else changes, which is the smaller fault). Nothing else changed.",
                "✔ 1.0.30:  Inheritance: the mother's share in the Umariyyatan is fixed (a blocked sibling no longer moves it) and the akdariyya no longer applies with maternal siblings; Arabic-Indic digits and thousands separators are read in every amount (an Arabic estate used to come out as zero), a negative will no longer adds to the estate, the heirs' cents now add up to the estate exactly (with ≈ on a share that was rounded to the cent), zakat is due on a sum exactly at the nisab, an unpriced asset no longer voids a definite answer, and an unreadable number is reported instead of read as zero. At start-up there is no false success and no endless black screen if the bundle hangs (a 12 s limit); the wisdom card says when the fetch failed, the khatma says when the save failed, the listening buttons are translated, and the prayer page no longer shows another day's times under the chosen day's heading.",
                "✔ 1.0.29:  Hold OK on a hadith to open it, three texts on the Home (verse, hadith, wisdom), a faster country page, the tasbih opens on a dhikr, hold OK on the reciter to favourite it, the mushaf's ayah mark matches the launcher, boot no longer waits for the weather, the weather is cached, the default look is the light one, and the cursor starts on the tasbih.",
                "✔ 1.0.28:  A held OK on a hadith opens its commentary and word meanings; the prayer card's default shape is the launcher's prayer widget across the screen for a new install; the widget's name is corrected; and switching the adhan alert off no longer freezes the app",
                "✔ 1.0.27:  «Night Ink» is a fifth optional look, the tasbih's translation is one line with a visible ellipsis and its reading stays at full size in every language, «Read the translation» opens the whole text, the top bar's line never runs under the back button, and the floor is Tizen 6.0",
                "✔ 1.0.26:  Focus lands back on the tile that opened a screen, the mushaf and the listening page say how to leave in a five-second line, the tasbih's reading and its translation screen fit their card at 720 as well as 1080, and the French remote guide wraps instead of being cut",
                "✔ 1.0.25:  The prayer card has two shapes - the card as it ships, or a floating wisdom widget: no outer card, the counter still 120px, on the theme's own surface",
                "✔ 1.0.24:  The card above the clock is a choice - the day's ayah, a hadith, a wisdom or nothing - and with nothing chosen the next-prayer card and the times take its row back, four looks (glass, mashrabiya, night, sepia), the playing ayah marked with a highlighter stroke in the mushaf's own gold, the temperature beside the clock and a date that follows the Hijri day, a line saying how long since the last adhan, and a package that stays at 14.8 MB with the four looks and the new data in it",
                "✔ 1.0.23:  Every bottom-bar item is reachable with the arrows, a list scrolls to its end when the cursor leaves it so nothing stays under the fold on a 720 screen, the tasbih and the calculator windows fit the screen, the language changes without restarting the app, and the zakat currency follows the city's country",
                "✔ 1.0.22:  The Companions' stories on the radio, the help screen on the same canvas scale, and the listening pills wrap instead of leaving a 720 screen",
                "✔ 1.0.21:  Every country in the first-run grid is reachable on a 720 screen - the last rows were below the screen",
                "✔ 1.0.20:  The mihrab and the country grid fit a 720 screen, the English prayer times stay on one line, the hint no longer sits on the first card, and the radio builds when it opens so the other screens are lighter",
                "✔ 1.0.19:  A long dhikr scrolls at a reading pace, and its edge fades while there is more below",
                "✔ 1.0.18:  Three dhikr texts are back to their narrated wording, keeping the one confirmed correction",
                "✔ 1.0.17:  The morning and evening adhkar in French, and four Arabic corrections against Hisn al-Muslim",
                "✔ 1.0.16:  Adhkar card titles and radio station names are whole again - their descenders were being cut by 3px",
                "✔ 1.0.15:  The reader's margins follow the screen, and the wisdom column is no longer cut at the sides",
                "✔ 1.0.14:  720p screens: one-line top bar, the tasbih's text and beads inside the screen, and the remote hint whole instead of cut",
                "✔ 1.0.13:  The French screens fit their frames, the source line under the prayer times always shows, the tasbih no longer prints the prayer page behind it, and the mushaf keeps one font size",
                "✔ 1.0.12:  Removed old launcher screens nobody could reach, and clearer wording for the radio and the date converter",
                "✔ 1.0.11:  Settings panels fit their content, clearer wording about where the times come from, and three dead ends closed",
                "✔ 1.0.10:  One line per occasion row: both dates side by side on the far edge",
                "✔ 1.0.9:  The occasions row now spreads across the screen instead of sitting half empty",
                "✔ 1.0.8:  Fixed the retirement calculator crashing when opened from the calculators list · the update check now says up to date or new version",
                "✔ 1.0.7:  Removed the seconds from the countdown, the offline notice and the hadith quote on occasions, plus dead UI weight",
                "✔ 1.0.6:  Changing the day on the prayer screen is 4x faster, with no full page rebuild",
                "✔ 1.0.5:  A hidden tile no longer takes focus · long-press opens the tile you pressed · a late focus restore no longer steals focus from a new screen",
                "✔ 1.0.4:  Faster motion (prayer 7->38 fps, Mushaf 16->23) · a visible Back in first-run · the city button in Settings · 324 cities in 242 countries · Down from the last adhkar row",
                "✔ 1.0.3:  Update check in Settings › About: when a newer version is published, one row says «a new version is available» and opens its release page · the version number now uses one set of digits (Arabic or Latin) as the Digits setting asks",
                "✔ 1.0.2:  A «Something wrong?» screen in Settings: a QR code and the bot's address to send the problem and your TV model · the hadith page scrolls properly: all twenty chapters are reachable with the arrows, and the window no longer runs past the screen",
                "✔ 1.0.1:  Down no longer jumps over a tall row on the occasions page, and the page is one compact column: five whole occasions on screen, the whole virtue never clipped, the name at 32 and the dates at 28",
                "✔ 1.0.0:  The adhan no longer repeats after a restart · Home no longer re-downloads the prayer times every time it opens · the first-run screen says what really happened when the city is set · the hadith page fits three whole rows with 28px names · larger type on the occasions page · a clearer boot screen.",
                "✔ 0.2.60:  Back on the Home screen now closes the app; inside screens it is still one step back.",
                "✔ 0.2.60:  The error screen no longer shows technical details: it says \"Try opening the screen again.\" with a button to close it.",
                "✔ 0.2.60:  Prayer times on Home now use the digits of the chosen language - Arabic-Indic digits in the Arabic interface.",
                "✔ 0.2.60:  The close hint in the help screen is back in its place, and it is a button you can stand on with a clear ring.",
                "✔ 0.2.45:  No decorative gold blur anywhere - focus is a hard ring, and the screen glow is one definition instead of three.",
                "✔ 0.2.44:  A failure message has its own state now - it is never hidden by Do Not Disturb, and its colour is a measured token (error 10.06, warning 12.49), not a bare red.",
                "✔ 0.2.43:  The prayer page's buttons are 76px like every other button in the app, and the glass frames are three levels instead of eight.",
                "✔ 0.2.42:  Every mushaf theme paints its own ground again - sepia is a warm cream, not amber (8.71:1), and soft and hi-contrast are visible again. Every button is one height, 76px.",
                "✔ 0.2.41:  The ayah number on the paper page is a dark gold at 8.24:1 instead of gold at 1.85:1, and every mushaf theme now has its own measured value.",
                "✔ 0.2.40:  The top bar date is two blocks - one element for the Hijri line and one for the Gregorian, separated by a single dot, with «هـ» spaced.",
                "✔ 0.2.39:  Reader names in the radio wrap to two lines instead of being cut (nowrap was the cause), the mushaf waits for its own face instead of reflowing, and the UI faces never swap mid-paint.",
                "✔ 0.2.38:  The Home row is the five prayers (sunrise moved to the Prayer screen), the khatma screen keeps one stat block and loses the «الصفحة الحالية» label, and the mushaf has no grey instruction line under the text.",
                "✔ 0.2.37:  One colour for the secondary text - the two stray ones and four white-at-72% labels are now the same #C7CDD8 the rest of the app uses.",
                "✔ 0.2.36:  The line box follows the text: 1.45 for Arabic with a mark, 1.75 for fully vocalised Quran text - the title, the dhikr count, the hadith count, the settings footer and the verse of the day stop cutting their diacritics.",
                "✔ 0.2.35:  On the paper page the ayah mark stays gold but its number is now dark - 1.75:1 became 11.5:1 - and the surah note is darker (7.4:1).",
                "✔ 0.2.34:  Forty-five labels on the adhkar, hadith and radio screens were cut mid-letter - their reserved height was shorter than their own line box. Each now has a 1.45 line box, a whole-multiple height and an ellipsis where it stops, and a test keeps it that way.",
                "✔ 0.2.33:  The radio has a named «Add to favourites / Remove from favourites» button - adding a station was reachable only by holding OK, and a remote says nothing about holding a key. The long press stays as a shortcut.",
                "✔ 0.2.32:  The type scale and letter-spacing: the adhan time is the screen's one 120px hero, the prayer countdown is 56px, the page title is a single 48px/700 rule instead of six competing ones, the times are 48px, the link arrows 36px, and the eight places that still spaced Arabic letters are back to 0.",
                "✔ 0.2.32:  The Home Screen now holds the 28px floor: the Hijri date, the AM/PM mark, the Gregorian date, the full-screen hint and every tile label are 28px (they were 20-24), and the top bar clock is 56px.",
                "✔ 0.2.31:  The radio's letter strip is gone (it duplicated search and stopped at «ع»), the «محفوظ تلقائيًا» chip is off the Settings title, and the calculators no longer print an empty «لا توجد حسابات محفوظة» line.",
                "✔ 0.2.30:  The hint line names the remote's centre button OK on every screen - the adhkar screens said «موافق» while the rest of the app said OK, so one button had two names.",
                "✔ 0.2.29:  The app really does come back to the screen the reader was on when the TV tears the webview down. The guard that asks \"is a page already open?\" counted the Home Screen itself as one, so every cold start gave up and dropped the record without restoring anything.",
                "✔ 0.2.28:  The info mark beside the calculators' note is marked as decoration for screen readers, and a new test walks nine screens and fails if any image on screen has no alt.",
                "✔ 0.2.17:  One cursor on the screen, never three - and the four colour keys now work everywhere: red one step back, green the Home Screen, yellow the tasbih, blue a short screen that explains the remote.",
                "✔ 0.2.16:  The adhkar grid is back to the 1760 content width (four 422 cards with 24 between them), and a rail on the left shows there are rows below the fold.",
                "✔ 0.2.15:  The Mushaf opens in 220ms instead of 390 - the text file is read while the reader is being built, not after it.",
                "✔ 0.2.14:  The first press on «السبحة» is faster (321ms -> 160ms) because its files load while the TV sits on the Home Screen, and the mushaf index is fetched on an idle callback so «المصحف» usually finds it ready.",
                "✔ 0.2.13:  The text colour is its own section in Settings - four rows, each with its colour sample - so Appearance keeps its switches, the rows are back to their full height and the footer has its room.",
                "✔ 0.2.12:  The text colour has a place to be chosen: four rows in Settings > Appearance, each with its colour sample, applied and saved at once.",
                "✔ 0.2.11:  The launcher text colour is four themes only - white (the default), light gold, deep gold and warm silver - and Auto is gone. The pale glass pane is gone too, and the surfaces that are white on purpose keep dark text.",
                "✔ 0.2.10:  The Living Mihrab keeps its own palette whatever the launcher text colour is (it was taking the purple gradient), its countdown digits are white, and its date line reads «السبت • ٣ رجب ١٤٤٨هـ» like every other screen. The default text colour is gold/white instead of Auto.",
                "✔ 0.2.9:  The package is 21.6 MB instead of 25.7: the wallpaper set is curated down to 24 pictures at the same quality, nothing recompressed. One date line on every screen, one 40px page title, and one «Options» button in the top bar with «Back» instead of three. The app returns to the screen you were on after it closes, and starts faster.",
                "✔ 0.2.0:  Abrar no longer opens other apps, uses no root and runs no shell commands. Every launcher path is gone: no key opens another app, no App Switcher, no launcher settings. Two features that promised something and never did it are gone too. The package is lighter.",
                "✔ 0.1.0:  Abrar, the first standalone build - the same Islamic features as Abrar, as an ordinary app: no root, no launcher, no HDMI layer, no self-update. Prayer times and the adhan, the Hijri calendar, Ramadan and the two Eids, the Mushaf with recitation and tafsir, memorisation, radio and nasheeds, adhkar, tasbih, wallpapers and widgets, and the inheritance, zakat and qada/kaffara calculators. The Home Screen is Abrar's own pages.",
    ];
    /* 13 Dec 2026: French had no list of its own and read the English one. The three newest entries are
       written in French and the older ones stay English rather than half-translated. */
    var NEWS_FR = [
                "✔ 1.0.81 :  les cartes d'écoute en français affichent «0 h 00 min» au lieu de «0 h 00 m» - un «m» seul peut se lire «mètres» - et la plus longue valeur d'un jour ou d'un mois tient sans être coupée",
                "✔ 1.0.80 :  « Quoi de neuf » n'affiche plus que les dix dernières versions au lieu de 114 lignes - le reste est dans le dépôt",
                "\u2714 1.0.25 :  La carte de pri\u00e8re a deux formes - celle d'origine, ou un widget flottant : sans carte ext\u00e9rieure, le compteur toujours \u00e0 120px, sur la surface du th\u00e8me",
                "\u2714 1.0.24 :  La carte au-dessus de l'horloge devient un choix - la sourate du jour, un hadith, une sagesse ou rien ; sans elle, la carte de la pri\u00e8re suivante et les horaires reprennent sa place ; quatre th\u00e8mes (verre, moucharabieh, nuit, s\u00e9pia), la sourate en cours de lecture marqu\u00e9e d'un surligneur dans l'or du Mushaf, la temp\u00e9rature \u00e0 c\u00f4t\u00e9 de l'horloge et une date qui suit le jour h\u00e9girien, une ligne qui dit depuis quand le dernier adhan est pass\u00e9, et un paquet qui reste \u00e0 14,8 Mo malgr\u00e9 les quatre th\u00e8mes et les nouvelles donn\u00e9es",
                "\u2714 1.0.19:  Une invocation longue d\u00e9file \u00e0 une allure de lecture, et son bord s'estompe quand il reste du texte",
                "\u2714 1.0.18:  Trois textes d'invocations retrouvent leur formulation rapport\u00e9e, avec la seule correction confirm\u00e9e",
                "\u2714 1.0.17:  Les invocations du matin et du soir en fran\u00e7ais, et quatre corrections arabes d'apr\u00e8s Hisn al-Muslim",
                "\u2714 1.0.16:  Les titres des cartes d'adhkar et les noms des radios sont entiers - leurs jambages \u00e9taient coup\u00e9s de 3px",
                "\u2714 1.0.15:  Les marges du lecteur suivent l'\u00e9cran, et la colonne des sagesses n'est plus coup\u00e9e sur les c\u00f4t\u00e9s",
                "\u2714 1.0.14:  \u00c9crans 720p : barre du haut sur une ligne, texte et grains du chapelet dans l'\u00e9cran, et l'aide de la t\u00e9l\u00e9commande enti\u00e8re au lieu d'\u00eatre coup\u00e9e",
                "\u2714 1.0.13:  Les \u00e9crans fran\u00e7ais tiennent dans leur cadre, la ligne de source sous les horaires s'affiche toujours, le chapelet ne double plus la barre du haut, et le Mushaf garde une seule taille de texte",
                "\u2714 1.0.12:  Retrait d'anciens \u00e9crans du lanceur que personne ne pouvait atteindre, et un texte plus clair pour la radio et le convertisseur de dates",
                "\u2714 1.0.11:  Les panneaux de r\u00e9glages prennent la taille de leur contenu, un texte plus clair sur l'origine des horaires, et trois impasses ferm\u00e9es"
    ];
    /* 19 Dec 2026 (owner): the panel shows the last ten releases and one line says the rest is in the
       repository. Every release was 114 lines - 15770px of text in a 715px box at 150%, which is an
       archive, not a changelog. The full history stays in the repository. */
    var NEWS_MORE_AR = "\u2026 \u0627\u0644\u0625\u0635\u062f\u0627\u0631\u0627\u062a \u0627\u0644\u0623\u0642\u062f\u0645 \u0641\u064a \u0627\u0644\u0645\u0633\u062a\u0648\u062f\u0639";
    var NEWS_MORE_EN = "Older releases are in the repository";
    function newsList() {
        var all;
        if (APL.lang === "ar") all = NEWS_AR;
        else if (APL.lang === "fr") all = NEWS_FR.concat(NEWS_EN.slice(5));
        else all = NEWS_EN;
        var out = all.slice(0, 10);
        out.push(APL.lang === "ar" ? NEWS_MORE_AR : (APL.tx ? APL.tx(NEWS_MORE_EN) : NEWS_MORE_EN));
        return out;
    }
    function showNews() {
        APL.alert({ title: APL.t("What's New"), message: newsList().join("\n"), buttons: [{ label: APL.t("OK") }] });
    }
    /* 14 Dec 2026 (owner): this panel no longer opens by itself - not on a fresh install and not after an
       update. It used to come up eight seconds into the first start, over whatever the viewer was doing,
       and on a TV that had just been installed it read as the app hanging. It now lives in
       Settings › About Abrar (js/abrar-settings.js) as an ordinary row the viewer opens himself.
       The old path also marked the version seen before showing it, so a start where that write did not
       stick brought the panel back on every boot; none of that machinery is needed any more, so the
       «seen» bookkeeping and the bare-home check went with it. */
    APL.whatsNew = { show: showNews };
})(window);
