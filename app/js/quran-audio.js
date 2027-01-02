/* ============================================================
   quran-audio.js — Standalone Online Quran Listening Page & Widget.
   Faithful to reference image-1.png:
     - Top pill buttons: Right = Search (البحث في الآيات), Center = Reciter (اسم القارئ), Left = Surah (سورة ...).
     - Middle area: King Fahd Hafs calligraphy font (UthmanicHafs) + Ayah end marker ﴿١٧﴾ + Saadi/Muyassar Tafsir.
     - Bottom audio controls: Repeat mode, Prev ayah, Play/Pause, Next ayah, More options.
     - Streaming: EveryAyah CDN per-ayah high-quality MP3 audio (43 top reciters).
     - Perfect TV remote navigation with programmatic auto-scroll for Reciters and Surahs list!

   Chromium 76 compatible (no ?. / ??).
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys, K = APL && APL.KEY;
    if (!APL || !sys) return;

    /* --- Reciters Catalog (43 verified reciters) --- */
    var RECITERS = [
        { key: "Minshawy_Murattal_128kbps", name_ar: "محمد صديق المنشاوي مرتل", name_en: "Minshawy Murattal" },
        { key: "Minshawy_Mujawwad_192kbps", name_ar: "محمد صديق المنشاوي مجود", name_en: "Minshawy Mujawwad" },
        /* v8.9.9: Sheikh Mostafa Ismail takes Abdul Basit Murattal's place; Abdul Basit Murattal moved to the end.
           Mostafa Ismail plays from ONE continuous file per surah (surahBase), with each ayah located by the measured time windows
           in APL.QA_MI_TIMINGS — the per-ayah set of his recording is incomplete (2017 of 6236 ayahs), so the per-ayah URL scheme
           cannot serve him. The continuous file also removes every ayah-to-ayah seam. */
        { key: "Mostafa_Ismail_128kbps", name_ar: "مصطفى إسماعيل", name_en: "Mostafa Ismail", surahBase: "https://download.quranicaudio.com/quran/mostafa_ismaeel/" },
        /* v8.9.9: Sheikh Muhammad Rifat, whole-surah continuous playback, no per-ayah highlight.
           Only 31 surahs of his murattal survive; the CDN fills the rest with ANOTHER reciter's files (verified from
           the embedded ID3 tags), so the whitelist below is enforced everywhere — missing surahs never show or play. */
        { key: "Muhammad_Refaat", name_ar: "محمد رفعت", name_en: "Muhammad Rifat", surahBase: "https://cdn.mp3quran.net/audio/muhammad-refaat/r1/", rifat: true },
        { key: "Abdul_Basit_Mujawwad_128kbps", name_ar: "عبد الباسط مجود", name_en: "Abdul Basit Mujawwad" },
        { key: "Husary_64kbps", name_ar: "محمود خليل الحصري", name_en: "Mahmoud Khalil Al-Husary" },
        { key: "Husary_Mujawwad_64kbps", name_ar: "محمود خليل الحصري - مجود", name_en: "Husary Mujawwad" },
        { key: "Husary_Muallim_128kbps", name_ar: "محمود خليل الحصري (المعلم)", name_en: "Husary Muallim" },
        { key: "Alafasy_64kbps", name_ar: "مشاري بن راشد العفاسي", name_en: "Mishary Alafasy" },
        { key: "Abdurrahmaan_As-Sudais_64kbps", name_ar: "عبد الرحمن السديس", name_en: "Abdurrahmaan As-Sudais" },
        { key: "Saood_ash-Shuraym_64kbps", name_ar: "سعود بن إبراهيم الشريم", name_en: "Saood ash-Shuraym" },
        { key: "Maher_AlMuaiqly_64kbps", name_ar: "ماهر المعيقلي", name_en: "Maher Al Muaiqly" },
        { key: "Yasser_Ad-Dussary_128kbps", name_ar: "ياسر الدوسري", name_en: "Yasser Ad-Dussary" },
        { key: "Mohammad_al_Tablaway_64kbps", name_ar: "محمد الطبلاوي", name_en: "Mohammad al Tablaway" },
        { key: "Mahmoud_Ali_Al_Banna_32kbps", name_ar: "محمود علي البنا", name_en: "Mahmoud Ali Al Banna" },
        { key: "Ahmed_Ibn_Ali_Al_Ajamy_128kbps", name_ar: "أحمد بن علي العجمي", name_en: "Ahmed Ibn Ali Al Ajamy" },
        { key: "Abu_Bakr_Ash-Shaatree_64kbps", name_ar: "أبو بكر الشاطري", name_en: "Abu Bakr Ash-Shaatree" },
        { key: "Abdullaah_3awwaad_Al-Juhaynee_128kbps", name_ar: "عبد الله عواد الجهني", name_en: "Abdullah Al-Juhaynee" },
        { key: "Abdullah_Basfar_64kbps", name_ar: "عبد الله باسفر", name_en: "Abdullah Basfar" },
        { key: "Abdullah_Matroud_128kbps", name_ar: "عبد الله مطرود", name_en: "Abdullah Matroud" },
        { key: "Fares_Abbad_64kbps", name_ar: "فارس عباد", name_en: "Fares Abbad" },
        { key: "Hani_Rifai_64kbps", name_ar: "هاني الرفاعي", name_en: "Hani Rifai" },
        { key: "Ali_Jaber_64kbps", name_ar: "علي جابر", name_en: "Ali Jaber" },
        { key: "Ali_Hajjaj_AlSuesy_128kbps", name_ar: "علي حجاج السوسي", name_en: "Ali Hajjaj AlSuesy" },
        { key: "Muhammad_Jibreel_64kbps", name_ar: "محمد جبريل", name_en: "Muhammad Jibreel" },
        { key: "Muhammad_Ayyoub_64kbps", name_ar: "محمد أيوب", name_en: "Muhammad Ayyoub" },
        { key: "Nasser_Alqatami_128kbps", name_ar: "ناصر القطامي", name_en: "Nasser Alqatami" },
        { key: "Nabil_Rifa3i_48kbps", name_ar: "نبيل الرفاعي", name_en: "Nabil Rifa3i" },
        { key: "Khaalid_Abdullaah_al-Qahtaanee_192kbps", name_ar: "خالد عبد الله القحطاني", name_en: "Khalid Abdullah al-Qahtanee" },
        { key: "khalefa_al_tunaiji_64kbps", name_ar: "خليفة الطنيجي", name_en: "Khalefa Al-Tunaiji" },
        { key: "Ayman_Sowaid_64kbps", name_ar: "أيمن سويد", name_en: "Ayman Sowaid" },
        { key: "Ibrahim_Akhdar_32kbps", name_ar: "إبراهيم أخضر", name_en: "Ibrahim Akhdar" },
        { key: "Ahmed_Neana_128kbps", name_ar: "أحمد نعينع", name_en: "Ahmed Neana" },
        { key: "Salah_Al_Budair_128kbps", name_ar: "صلاح البدير", name_en: "Salah Al Budair" },
        { key: "Salaah_AbdulRahman_Bukhatir_128kbps", name_ar: "صلاح عبد الرحمن بوخاطر", name_en: "Salah Bukhatir" },
        { key: "Sahl_Yassin_128kbps", name_ar: "سهل ياسين", name_en: "Sahl Yassin" },
        { key: "Aziz_Alili_128kbps", name_ar: "عزيز العللي", name_en: "Aziz Alili" },
        { key: "Akram_AlAlaqimy_128kbps", name_ar: "أكرم العلاقمي", name_en: "Akram Al Alaqimy" },
        { key: "Muhsin_Al_Qasim_192kbps", name_ar: "محسن القاسم", name_en: "Muhsin Al Qasim" },
        { key: "Muhammad_AbdulKareem_128kbps", name_ar: "محمد عبد الكريم", name_en: "Muhammad AbdulKareem" },
        { key: "Yaser_Salamah_128kbps", name_ar: "ياسر سلامة", name_en: "Yaser Salamah" },
        { key: "Hudhaify_64kbps", name_ar: "علي الحذيفي", name_en: "Hudhaify" },
        { key: "Abdul_Basit_Murattal_64kbps", name_ar: "عبد الباسط مرتل", name_en: "Abdul Basit Murattal" }
    ];

    /* --- Surahs Basic Metadata (114 surahs) --- */
    var SURAHS = [];
    var S_NAMES = [
        "الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس",
        "هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه",
        "الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم",
        "لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر",
        "فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق",
        "الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة",
        "الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج",
        "نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس",
        "التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد",
        "الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات",
        "القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر",
        "المسد","الإخلاص","الفلق","الناس"
    ];
    var S_COUNTS = [
        7,286,200,176,120,165,206,75,129,109,
        123,111,43,52,99,128,111,110,98,135,
        112,78,118,64,77,227,93,88,69,60,
        34,30,73,54,45,83,182,88,75,85,
        54,53,89,59,37,35,38,29,18,45,
        60,49,62,55,78,96,29,22,24,13,
        14,11,11,18,12,12,30,52,52,44,
        28,28,20,56,40,31,50,40,46,42,
        29,19,36,25,22,17,19,26,30,20,
        15,21,11,8,8,19,5,8,8,11,
        11,8,3,9,5,4,7,3,6,3,
        5,4,5,6
    ];
    var S_TYPES = [
        "مكية","مدنية","مدنية","مدنية","مدنية","مكية","مكية","مدنية","مدنية","مكية",
        "مكية","مكية","مدنية","مكية","مكية","مكية","مكية","مكية","مكية","مكية",
        "مكية","مدنية","مكية","مدنية","مكية","مكية","مكية","مكية","مكية","مكية",
        "مكية","مكية","مدنية","مكية","مكية","مكية","مكية","مكية","مكية","مكية",
        "مكية","مكية","مكية","مكية","مكية","مكية","مدنية","مدنية","مدنية","مكية",
        "مكية","مكية","مكية","مكية","مدنية","مكية","مدنية","مدنية","مدنية","مدنية",
        "مدنية","مدنية","مدنية","مدنية","مدنية","مدنية","مكية","مكية","مكية","مكية",
        "مكية","مكية","مكية","مكية","مكية","مدنية","مكية","مكية","مكية","مكية",
        "مكية","مكية","مكية","مكية","مكية","مكية","مكية","مكية","مكية","مكية",
        "مكية","مكية","مكية","مكية","مكية","مكية","مكية","مدنية","مدنية","مكية",
        "مكية","مكية","مكية","مكية","مكية","مكية","مكية","مكية","مكية","مدنية",
        "مكية","مكية","مكية","مكية"
    ];

    /* v8.7.24: English surah names and display helper (Arabic stays when the language is Arabic) */
    var S_NAMES_EN = ["Al-Fatihah", "Al-Baqarah", "Aal-Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am", "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Ta-Ha", "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan", "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum", "Luqman", "As-Sajdah", "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir", "Fussilat", "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah", "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf", "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid", "Al-Mujadilah", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa", "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj", "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams", "Al-Layl", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat", "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Kawthar", "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas"];
    function NM(o) { return (APL.lang === "ar" || !o) ? (o && o.name_ar) : (o.name_en || o.name_ar); }
    /* v8.7.25: English for the Quran player. In English mode every label, tooltip and placeholder inside the player is translated
       (exact texts, surah and reciter names, a few phrases); verse and tafsir text is never touched. */
    var QA_D = {"تشغيل متواصل": "Continuous play", "تكرار الآية الحالية": "Repeat the current verse", "تكرار السورة كاملة": "Repeat the whole surah", "إيقاف التكرار": "Repeat off", "البحث في الآيات": "Search verses", "إذاعة القرآن الكريم من القاهرة": "Holy Quran Radio from Cairo", "إذاعة القرآن": "Quran Radio", "إذاعة القرآن · مباشر": "Quran Radio · Live", "وضع التكرار": "Repeat mode", "الآية السابقة": "Previous verse", "تشغيل / إيقاف مؤقت": "Play / Pause", "الآية التالية": "Next verse", "خيارات إضافية": "More options", "جاري تحميل نص الآية الكريمة…": "Loading the verse…", "جاري تحميل التفسير…": "Loading the tafsir…", "جاري الاتصال…": "Connecting…", "اختر سورة من المصحف الشريف": "Choose a surah", "تنقل بالأسهم واضغط OK للاختيار والاستماع": "Move with the arrows and press OK to choose and listen", "السورة المحددة بالريموت:": "Surah selected with the remote:", "اضغط زر [ OK ] لتشغيل السورة والاستماع فوراً ◀": "Press [ OK ] to play the surah now ◀", "اختر القارئ (٤٣ قارئ معتمد)": "Choose a reciter (43 approved reciters)", "القارئ المحدد بالريموت:": "Reciter selected with the remote:", "اضغط زر [ OK ] لتشغيل القارئ والاستماع فوراً ◀": "Press [ OK ] to play with this reciter now ◀", "البحث الفوري في نصوص الآيات": "Instant search in the verses", "اكتب كلمة أو جزءاً من الآية للبحث...": "Type a word or part of a verse to search...", "أدخل كلمتين على الأقل لبدء البحث الفوري": "Enter at least two letters to start the instant search", "جاري تحميل فهرس وبيانات البحث…": "Loading the search index and data…", "تعذر تحميل بيانات البحث": "Could not load the search data", "لم يتم العثور على نتائج مطابقة": "No matching results", "خيارات مشغل القرآن الكريم": "Quran player options", "1.0× (عادي)": "1.0× (normal)", "مفعّل": "On", "معطّل": "Off", "إظهار التفسير أسفل الآية:": "Show the tafsir under the verse:", "حفظ وإغلاق": "Save and close"};
    var QA_FR = {"سورة ": "Surah ", "الآية ": "Verse ", " آية": " verses", "مكية": "Meccan", "مدنية": "Medinan", "القارئ رقم ": "Reciter no. ", "رقم ": "No. ", " من ١١٤ · ": " of 114 · ", " من ٤٣ قارئاً معتمداً": " of 43 approved reciters"};
    function qaMaps() {
        if (QA_D._ready) return;
        QA_D._ready = true;
        for (var bi = 2; bi <= 7; bi++) QA_D[blockLabel(bi)] = "Repeat a block of " + bi + " verses (memorising)";
        for (var i = 0; i < SURAHS.length; i++) QA_D[SURAHS[i].name_ar] = SURAHS[i].name_en;
        for (var j = 0; j < RECITERS.length; j++) if (RECITERS[j].name_en) QA_D[RECITERS[j].name_ar] = RECITERS[j].name_en;
    }
    function qaText(s) {
        var t = s.replace(/^\s+|\s+$/g, "");
        if (!t || !/[\u0600-\u06FF\u0660-\u0669]/.test(t) || t.length > 90) return s;
        qaMaps();
        if (Object.prototype.hasOwnProperty.call(QA_D, t)) return s.replace(t, QA_D[t]);
        var out = s, k;
        for (k in QA_FR) if (out.indexOf(k) >= 0) out = out.split(k).join(QA_FR[k]);
        for (var i = 0; i < SURAHS.length; i++) if (out.indexOf("Surah " + SURAHS[i].name_ar) >= 0) out = out.split("Surah " + SURAHS[i].name_ar).join("Surah " + SURAHS[i].name_en);
        return out.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 1632); });
    }
    function qaSkip(n) {
        var e = n.nodeType === 1 ? n : n.parentNode;
        if (!e) return true;
        if ((verseTextEl && verseTextEl.contains(e)) || (tafsirTextEl && tafsirTextEl.contains(e))) return true;
        return !!(e.closest && e.closest(".qa-sr-body, .qa-verse-main, .qa-tafsir-main"));
    }
    function qaWalk(n) {
        if (n.nodeType === 3) { if (!qaSkip(n)) { var v = qaText(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } return; }
        if (n.nodeType !== 1 || qaSkip(n)) return;
        var at = ["title", "placeholder", "aria-label"];
        for (var a = 0; a < at.length; a++) { var av = n.getAttribute(at[a]); if (av) { var nv = qaText(av); if (nv !== av) n.setAttribute(at[a], nv); } }
        for (var c = n.firstChild; c; c = c.nextSibling) qaWalk(c);
    }
    /* 14 Dec 2026: every call built a new observer on the same element and none was ever disconnected, so
       they piled up - measured 8 callbacks in 5 s on a non-Arabic UI. One observer is kept, and closePage
       disconnects it. */
    var qaMO = null;
    /* 14 Dec 2026: UI timers that fire after the page closed kept painting into a gone screen (a widget
       placement, a fit, a scroll, a focus). They are tracked here and cleared on close. Timers that must
       survive the page - the background advance - are not in this list. */
    var qaTimers = [];
    function qaTimeout(fn, ms) {
        var id = global.setTimeout(function () {
            var i = qaTimers.indexOf(id);
            if (i >= 0) qaTimers.splice(i, 1);
            try { fn(); } catch (e) {}
        }, ms);
        qaTimers.push(id);
        return id;
    }
    function qaClearTimers() {
        for (var i = 0; i < qaTimers.length; i++) { try { clearTimeout(qaTimers[i]); } catch (e) {} }
        qaTimers = [];
    }
    function qaStopWatch() {
        if (qaMO) { try { qaMO.disconnect(); } catch (e) {} qaMO = null; }
    }
    function qaWatch(el) {
        if (APL.lang === "ar" || !global.MutationObserver) return;
        qaStopWatch();
        var busy = false;
        var mo = new global.MutationObserver(function (recs) {
            if (busy) return;
            busy = true;
            try {
                for (var i = 0; i < recs.length; i++) {
                    var r = recs[i];
                    if (r.type === "childList") { for (var j = 0; j < r.addedNodes.length; j++) qaWalk(r.addedNodes[j]); }
                    else if (r.type === "characterData") qaWalk(r.target);
                    else qaWalk(r.target);
                }
            } catch (e) {}
            busy = false;
        });
        mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["title", "placeholder", "aria-label"] });
        qaMO = mo;
        qaWalk(el);
    }
    for (var sIdx = 0; sIdx < 114; sIdx++) {
        SURAHS.push({
            id: sIdx + 1,
            name_ar: S_NAMES[sIdx],
            name_en: S_NAMES_EN[sIdx],
            verses: S_COUNTS[sIdx],
            type: S_TYPES[sIdx]
        });
    }

    /* --- State & Preferences --- */
    var audioEl = null;
    var isOpen = false;
    var curSurah = parseInt(sys.pref("quran_audio_surah"), 10) || 16;
    var curAyah = parseInt(sys.pref("quran_audio_ayah"), 10) || 23;
    var curReciter = sys.pref("quran_audio_reciter") || "Minshawy_Murattal_128kbps";
    var curMode = sys.pref("quran_audio_mode") || "continuous"; // "continuous" | "repeat_verse" | "repeat_surah" | "off"
    /* v8.7.92: memorisation block repeat ("block2".."block7"): a block of N ayahs plays again and again from its first ayah */
    var blockStart = 0, blockSurah = 0, blockPass = 0, blockFirst = 0, linkRun = null, gapNow = false;
    /* v8.7.93 options (both off by default): a pause after each verse to repeat after the reciter ("tah_gap": 0 | "len" | seconds),
       and linking the finished block with the one before it ("tah_chain") */
    var tahGap = 0, tahChain = false;   /* v8.7.93: kept in memory only: off every time the listening page opens, never saved */
    function gapMs() {
        var g = tahGap;
        if (g === "len") { var d = audioEl && audioEl.duration > 0 && audioEl.duration < 120 ? audioEl.duration * 1000 : 4000; return Math.max(1500, Math.min(30000, d)); }
        g = parseFloat(g);
        return g > 0 ? g * 1000 : 0;
    }
    function tahTimes() { var t = parseInt(sys.pref("quran_audio_times"), 10); return t > 0 ? t : 0; }   /* 0 = repeat until changed */
    function TX(s) { return APL.tx ? APL.tx(s) : s; }   /* French: the English text is the key into lang-fr.js; missing = English */
    function T(ar, en) { return APL.lang === "ar" ? ar : TX(en); }
    /* v8.7.93: plain readable counts: "٣ مرات" / "3x" */
    /* v8.9.108 (audit B63): UI numbers follow the Digits setting. The mushaf text itself is untouched: its ayah numbers are
       drawn by the Quran font from the page text, never through this function. */
    function numT(n) { return APL.digits ? APL.digits(String(n)) : String(n); }
    function timesTxt(n) { return APL.lang === "ar" ? (n === 2 ? "مرتين" : numT(n) + (n > 10 ? " مرة" : " مرات")) : n + "x"; }
    function blockN(mode) { var m = /^block([0-9]+)$/.exec(String(mode)); return m && Number(m[1]) >= 1 && Number(m[1]) <= 10 ? Number(m[1]) : 0; }
    function blockLabel(n) { return "تكرار " + (n === 2 ? "آيتين" : toEastern(n) + " آيات") + " للحفظ"; }
    /* French: there is no French tafsir in the package, so a French reader sees the English tafsir. Kept on purpose
       until a French tafsir is available; the on/off toast below says "English translation" for that reason. */
    var showTafsir = sys.pref("quran_audio_tafsir") !== false;
    var favReciters = sys.pref("quran_audio_fav_reciters") || ["Minshawy_Murattal_128kbps", "Husary_64kbps", "Abdul_Basit_Murattal_64kbps", "Alafasy_64kbps"];

    var isPlaying = false;
    /* 18 Dec 2026 (worklist 23): the stamp that tells an end from the previous file apart from this one's. */
    var srcStamp = 0, srcStampAtLoad = 0, srcSetAt = 0;
    function markSrc() { srcStamp++; srcSetAt = Date.now(); }
    var isLoading = false;
    var activeModal = null; // null | "surah" | "reciter" | "search" | "more"
    var verseCache = {};
    var tafsirCache = {};
    var tafsirSurahCache = {};
    var tafsirOrder = [];
    var metaData = null;
    var searchData = null;
    var normalizedSearchData = null;
    var searchDebounceTimer = null;
    var searchInFlight = false;
    var juzCache = {};
    var juzOrder = [];
    var overlayEl = null, glassTimer = 0;
    var wasPlayingBeforeHidden = false;
    var qaNav = null;
    var preferredBase = "";
    var preferredBaseTimer = null;
    var stallWatchdog = null;
    var verseReq = 0;
    var verseOrder = [];
    var tafsirAyahOrder = [];
    var wasPlayingBeforeAlert = false;
    var endedAdvanceTimer = null;
    /* v8.7.60: ayah preloading (shared by the listening page and the Mushaf recitation).
       The next two ayahs are loaded into spare audio elements (and warmed in the HTTP cache) while the current one plays,
       so the switch to the next ayah starts from an already buffered element instead of waiting for a download. */
    var PRELOAD_AHEAD = 2;
    var fallbackTried = false;
    var preMap = {};          /* url -> { obj (blob url once downloaded), xhr } */
    var curObj = "";          /* blob url the player is using now */
    var playBlobFor = "";     /* the real url of the ayah that plays from a blob */
    var playGuard = null;
    function toastErr(m) { if (APL.toast) APL.toast(m, true, "error"); }
    var mushafActive = false; /* a recitation started from the Mushaf is running */
    var mushafCb = null;      /* (surah, ayah, active) => the Mushaf follows the recited ayah */

    function lruSet(cache, order, key, val, max) {
        var sKey = String(key);
        var idx = order.indexOf(sKey);
        if (idx !== -1) order.splice(idx, 1);
        order.push(sKey);
        cache[sKey] = val;
        while (order.length > max) {
            var oldKey = order.shift();
            delete cache[oldKey];
        }
    }

    function lruGet(cache, order, key) {
        var sKey = String(key);
        if (!cache || !cache[sKey]) return null;
        var idx = order.indexOf(sKey);
        if (idx !== -1) {
            order.splice(idx, 1);
            order.push(sKey);
        }
        return cache[sKey];
    }

    function setPreferredMirror() {
        preferredBase = "https://mirrors.quranicaudio.com/everyayah/";
        if (preferredBaseTimer) clearTimeout(preferredBaseTimer);
        preferredBaseTimer = setTimeout(function () {
            preferredBase = "";
        }, 10 * 60 * 1000);
    }

    function normalizeArabic(s) {
        return String(s || "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ًٌٍَُِّْٰۖۗۘۙۚۛ]/g, "").toLowerCase();
    }

    /* DOM elements */
    var rootEl = null;
    var btnSurah = null, btnReciter = null, btnSearch = null, btnRadio = null;
    var verseTextEl = null, tafsirTextEl = null, verseWrapEl = null, enCreditEl = null;
    var btnTah = null, btnRep = null, btnMode = null, btnPrev = null, btnPlay = null, btnNext = null, btnMore = null, btnBg = null, btnVolDn = null, btnVolUp = null;
    var modalOverlay = null, modalContent = null;
    var focusArea = "player"; // "top" | "verse" | "player" | "modal"
    function isRtlBar() { try { return document.documentElement.getAttribute("dir") === "rtl"; } catch (e) { return false; } }
    var focusIdx = 4; // player controls: 0=mode, 1=memorise, 2=repeat count, 3=prev, 4=play, 5=next, 6=background, 7=vol-, 8=vol+, 9=more
    var topFocusIdx = 0; // 0=search (right), 1=reciter (center), 2=surah (left)
    var modalFocusIdx = 0;
    /* v8.9.9: long-press OK on a reciter row toggles its favorite */
    var lpTimer = null, lpItem = -1, lpFired = false, pickTimer = null;
    /* 17 Dec 2026 (owner: «ضغطه طويله على اسم القارئ بصفحة الاستماع لازم تضيفه للمفضله»): the reciter pill on the
       player has two meanings now - a short press opens the picker as before, a held press favourites the
       reciter that is playing. Told apart the way the hadith reader tells them apart: a release decides when
       the set sends one, and the press stream decides when it does not (a press that arrives before the short
       action has run is the same finger, however slowly the set repeats). */
    var pillDownAt = 0, pillLastAt = 0, pillShort = null;
    /* 17 Dec 2026 (owner): a held OK on the reciter pill toggles the favourite, and the confirmation has to be
       read from the sofa. The app's own toast cannot do it here: abrar-screens.css hides #toast on Abrar Home
       screens (so the old shelf's toast never shows through the new Home) and the toast sits at z-index 140
       under this page's overlay at 9999. The chip is drawn inside the overlay instead, in the empty band above
       the panel - measured at 1920x1080: the panel starts at y=82, the chip ends at y=58. */
    var favChipEl = null, favChipT = 0;
    function favChipShow(text, added) {
        try {
            var host = document.body || overlayEl || rootEl;
            if (!favChipEl || !favChipEl.parentNode) {
                favChipEl = document.createElement("div");
                favChipEl.className = "qa-fav-chip";
                favChipEl.setAttribute("role", "status");
                favChipEl.innerHTML = '<span class="qa-fav-chip__h"></span><span class="qa-fav-chip__t"></span>';
                host.appendChild(favChipEl);
            }
            favChipEl.style.direction = (APL.lang === "ar") ? "rtl" : "ltr";
            favChipEl.querySelector(".qa-fav-chip__h").textContent = added ? "\u2665" : "\u2661";
            favChipEl.querySelector(".qa-fav-chip__t").textContent = text;
            favChipEl.classList.toggle("is-added", !!added);
            favChipEl.classList.add("is-on");
            clearTimeout(favChipT);
            favChipT = setTimeout(function () {
                try { favChipEl.classList.remove("is-on"); } catch (eH) {}
            }, 2000);
        } catch (eC) {}
    }
    function favChipHide() {
        try { clearTimeout(favChipT); if (favChipEl) favChipEl.classList.remove("is-on"); } catch (eD) {}
    }

    function pillTarget() { return !!(btnReciter && isOpen && !activeModal && focusArea === "top" && topFocusIdx === 1); }
    function pillCancel() { if (pillShort) { clearTimeout(pillShort); pillShort = null; } }
    function pillShortAction() { pillDownAt = 0; pillLastAt = 0; openReciterPicker(); }
    function pillFavToggle() {
        var had = favReciters.indexOf(curReciter) !== -1, r = getReciterObj(curReciter);
        toggleFavReciter(curReciter, btnReciter);
        try {
            var nm = (APL.lang === "ar" ? (r.name_ar || r.name) : (r.name || r.name_ar)) || "";
            favChipShow(had ? T("أُزيل من المفضلة: ", "Removed from favourites: ") + nm
                            : T("أُضيف إلى المفضلة: ", "Added to favourites: ") + nm, !had);
        } catch (eF) {}
        try { btnReciter.classList.toggle("is-fav", favReciters.indexOf(curReciter) !== -1); } catch (eC) {}
    }
    function pillPress() {
        var now = Date.now();
        if (pillDownAt && now - pillLastAt < 350) {          /* the same finger, repeating */
            pillLastAt = now;
            pillCancel();
            if (now - pillDownAt >= 500) pillFavToggle();
            return;
        }
        pillDownAt = now; pillLastAt = now;
        pillCancel();
        pillShort = setTimeout(function () {
            pillShort = null;
            if (!pillTarget()) { pillDownAt = 0; pillLastAt = 0; return; }
            pillShortAction();
        }, 550);
    }
    function lpCancel() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } }
    function pickCancel() { if (pickTimer) { clearTimeout(pickTimer); pickTimer = null; } }

    /* Helpers */
    function pad3(n) {
        var s = String(n);
        while (s.length < 3) s = "0" + s;
        return s;
    }

    function toEastern(n) {
        return String(n).replace(/[0-9]/g, function (d) {
            return "٠١٢٣٤٥٦٧٨٩"[parseInt(d, 10)];
        });
    }

    function getReciterObj(key) {
        for (var i = 0; i < RECITERS.length; i++) {
            if (RECITERS[i].key === key) return RECITERS[i];
        }
        return RECITERS[0];
    }

    /* v8.9.9: the Mushaf page keeps its own reciter — a reciter picked on the listening page
       (e.g. Muhammad Rifat, who has no ayah sync) never changes it. The Mushaf's reciter is the last non-Rifat choice. */
    function activeRecKey() { return mushafActive ? (sys.pref("quran_audio_reciter_mushaf") || sys.pref("quran_audio_reciter") || curReciter) : curReciter; }

    function getSurahObj(id) {
        if (id >= 1 && id <= 114) return SURAHS[id - 1];
        return SURAHS[0];
    }

    function buildAudioUrl(reciterKey, surah, ayah) {
        var rec = getReciterObj(reciterKey);
        if (rec.surahBase) return rec.surahBase + pad3(parseInt(surah, 10) || 1) + ".mp3";   /* whole-surah reciter: one file per surah */
        var base = rec.audioBaseUrl || ("https://everyayah.com/data/" + reciterKey);
        if (preferredBase && base.indexOf("https://everyayah.com/data/") === 0) {
            base = base.replace("https://everyayah.com/data/", preferredBase);
        }
        return base + "/" + pad3(parseInt(surah, 10) || 1) + pad3(parseInt(ayah, 10) || 1) + ".mp3";
    }

    /* ---- Whole-surah reciters (Mostafa Ismail): continuous file + ayah time windows ----
       Inside a surah the audio never reloads and never seeks at an ayah edge: the highlight follows the audio clock,
       so the transition between ayahs is the reciter's own unbroken recording (no gap, click or cut by construction).
       Repeat / block wraps / surah jumps seek inside the same file or load the next surah's file. */
    function surahRec(rec) { rec = rec || getReciterObj(activeRecKey()); if (!rec || !rec.surahBase) return null; if (rec.rifat) return rec; return APL.QA_MI_TIMINGS ? rec : null; }
    function miWindow(s, a) {
        var t = APL.QA_MI_TIMINGS && APL.QA_MI_TIMINGS[(parseInt(s, 10) || 1) - 1];
        return (t && t[(parseInt(a, 10) || 1) - 1]) || null;
    }
    /* v8.9.9: the 31 surahs with a genuine Muhammad Rifat recording (everything else on that server is another reciter's filler) */
    var RIFAT_SURAHS = [1, 10, 11, 12, 17, 18, 19, 20, 48, 54, 55, 56, 69, 72, 73, 75, 76, 77, 78, 79, 81, 82, 83, 85, 86, 87, 88, 89, 96, 98, 100];
    function rifatRec() { var r = getReciterObj(curReciter); return r && r.rifat ? r : null; }
    function rifatHas(s) { return RIFAT_SURAHS.indexOf(parseInt(s, 10) || 1) !== -1; }
    function rifatNext(s) { for (var i = 0; i < RIFAT_SURAHS.length; i++) if (RIFAT_SURAHS[i] > s) return RIFAT_SURAHS[i]; return 0; }
    function rifatPrev(s) { for (var i = RIFAT_SURAHS.length - 1; i >= 0; i--) if (RIFAT_SURAHS[i] < s) return RIFAT_SURAHS[i]; return 0; }
    function rifatFix(s) { if (rifatHas(s)) return s; var n = rifatNext(s); return n || RIFAT_SURAHS[0]; }
    var surahLoaded = 0;            /* the surah whose whole-surah file is on the element now */
    var surahBoundaryTimer = null;
    var boundaryPause = false, boundaryToken = 0;   /* v8.9.90+: the next "pause" event comes from surahBoundary itself */
    function clearSurahBoundary() { if (surahBoundaryTimer) { clearTimeout(surahBoundaryTimer); surahBoundaryTimer = null; } }
    function armSurahBoundary() {
        clearSurahBoundary();
        var rec = surahRec();
        if (!rec || rec.rifat || !audioEl || !isPlaying) return;   /* Muhammad Rifat has no ayah timings: no boundary watcher */
        if (surahLoaded !== (parseInt(curSurah, 10) || 1)) return;
        var w = miWindow(curSurah, curAyah); if (!w) return;
        var left = w[1] - (audioEl.currentTime || 0) * 1000;
        surahBoundaryTimer = setTimeout(surahBoundary, Math.max(0, left - 40));
    }
    function surahTick() {   /* runs on every timeupdate: precision re-arm after seeks, boundary catch if a timer was lost */
        var rec = surahRec();
        if (!rec || rec.rifat || !audioEl || !isPlaying) return;
        var w = miWindow(curSurah, curAyah); if (!w) return;
        if ((audioEl.currentTime || 0) * 1000 >= w[1] - 40) surahBoundary();
        else armSurahBoundary();
    }
    function surahBoundary() {
        surahBoundaryTimer = null;
        var rec0 = surahRec();
        if (!rec0 || rec0.rifat || !audioEl || !isPlaying) return;
        var w = miWindow(curSurah, curAyah); if (!w) return;
        if ((audioEl.currentTime || 0) * 1000 < w[1] - 60) { armSurahBoundary(); return; }   /* fired before the real edge: wait on */
        var sNum = parseInt(curSurah, 10) || 1, aNum = parseInt(curAyah, 10) || 1;
        var mode = mushafActive ? "continuous" : curMode;
        var nc = nextCoords(sNum, aNum, mode);
        var gapNeeded = blockN(mode) && gapMs() > 0;
        if (nc && nc.s === sNum && nc.a === aNum + 1 && !gapNeeded) {
            /* rolling into the next ayah of the same unbroken file: no load, no seek — state and highlight only */
            curAyah = nc.a;
            sys.setPref("quran_audio_ayah", curAyah);
            if (isOpen) {
                renderHeader();
                renderVerseArea();
                var reqId = ++verseReq;
                loadVerseData(curSurah, curAyah, function () { if (reqId === verseReq) renderVerseArea(); });
            }
            updateControlsUI();
            if (mushafActive && mushafCb) { try { mushafCb(curSurah, curAyah, true); } catch (e) {} }
            armSurahBoundary();
            return;
        }
        /* repeat / block wrap / surah change / stop: pause at the edge and let the shared mode logic decide the next move */
        /* v8.9.90+: this pause fires its "pause" event AFTER onAudioEnded has set the advance timer, and the
           pause listener used to clear that timer, so nothing ever started the next surah. The pause is flagged so the listener leaves the timer alone. */
        /* 18 Dec 2026 (worklist 24): the flag was cleared by a 1500 ms timer, so any other pause inside that window was
           treated as the boundary pause and swallowed. The boundary's own pause event clears it (see the listener); the
           timer stays only as a fallback, and it is tied to this boundary so a later one cannot clear it early. */
        boundaryPause = true; boundaryToken++;
        (function (tok) { qaTimeout(function () { if (boundaryToken === tok) boundaryPause = false; }, 1500); })(boundaryToken);
        try { audioEl.pause(); } catch (e) {}
        onAudioEnded();
    }
    var playToken = 0;   /* 14 Dec 2026 (infinall): identifies the current play() request - see its catch below */
    function surahPlayCurrent(rec) {
        fallbackTried = false;
        haltChain(); chainResume = false; curWanted = false;
        clearPreloads();   /* per-ayah buffers mean nothing for a whole-surah reciter */
        if (rec.rifat && !rifatHas(curSurah)) { curSurah = rifatFix(curSurah); curAyah = 1; sys.setPref("quran_audio_surah", curSurah); sys.setPref("quran_audio_ayah", 1); }
        var w = rec.rifat ? null : miWindow(curSurah, curAyah);   /* Rifat: no timings, always from the top of the surah */
        var startSec = w ? w[0] / 1000 : 0;
        clearSurahBoundary();
        if (surahLoaded !== curSurah || !audioEl.src || audioEl.src.indexOf(rec.surahBase) === -1) {
            surahLoaded = 0;
            audioEl.src = rec.surahBase + pad3(curSurah) + ".mp3"; markSrc();
            try { audioEl.load(); } catch (e) {}
            /* v8.9.97: one pending seek at a time, bound to the surah it was made for (a fast surah switch must not seek the new file to the old ayah) */
            if (audioEl._qaMeta) { audioEl.removeEventListener("loadedmetadata", audioEl._qaMeta); audioEl._qaMeta = null; }
            var mySurah = curSurah;
            var onMeta = function () {
                audioEl.removeEventListener("loadedmetadata", onMeta);
                if (audioEl._qaMeta === onMeta) audioEl._qaMeta = null;
                if (surahLoaded !== mySurah || curSurah !== mySurah) return;
                try { audioEl.currentTime = startSec; } catch (e2) {}
            };
            audioEl._qaMeta = onMeta;
            audioEl.addEventListener("loadedmetadata", onMeta);
            surahLoaded = curSurah;
        } else if (w) {
            var nowMs = (audioEl.currentTime || 0) * 1000;
            if (nowMs < w[0] - 60 || nowMs > w[0] + 600) { try { audioEl.currentTime = startSec; } catch (e3) {} }
        }
        isLoading = true;
        updateControlsUI();
        /* 14 Dec 2026 (infinall): the catch below belonged to whichever play() was rejected, not to the current
           request - a late rejection from a surah the viewer had already left reset isLoading/isPlaying of the
           new one and left the player showing "stopped" while it was loading. One token per request; an old
           rejection is ignored. */
        var myPlay = ++playToken;
        var p = audioEl.play();
        if (p && p.catch) {
            p.catch(function (err) {
                if (myPlay !== playToken) return;
                isLoading = false;
                isPlaying = false;
                updateControlsUI();
                if (err && err.name === "AbortError") return;
                if (mushafActive) {
                    var why = (err && (err.name || err.message)) ? String(err.name || err.message) : "unknown";
                    toastErr((APL.lang === "ar" ? "تعذّر تشغيل التلاوة: " : TX("Could not start the recitation: ")) + why);
                }
            });
        }
        armSurahBoundary();
    }

    /* v8.9.97 (his 50968857): the recitation's own volume (the audio element, not the TV master volume) in steps of 10%, and a
       visible background-play switch on the player bar. Both keep their value across sessions. */
    function curVol() { var v = Number(sys.pref("quran_vol")); return (v >= 0 && v <= 1) ? v : 1; }
    function applyVol(a) { try { if (a) a.volume = curVol(); } catch (e) {} try { if (chainGain) chainGain.gain.value = curVol(); } catch (e2) {} }
    var qSleepTimer = null, qSleepMin = 0;
    function setQuranSleep(min) {
        if (qSleepTimer) { clearTimeout(qSleepTimer); qSleepTimer = null; }
        qSleepMin = min;
        if (min > 0) {
            qSleepTimer = setTimeout(function () {
                qSleepTimer = null; qSleepMin = 0;
                if (audioEl) { try { audioEl.pause(); } catch (e) {} }
                /* 14 Dec 2026 (infinall): the timer paused the <audio> element only. With the chain player
                   (WebAudio, ayah by ayah) the next ayah was already queued and kept playing after the
                   countdown said the recitation had stopped. */
                try { haltChain(); } catch (e2) {}
                chainResume = false; curWanted = false;
                isPlaying = false;
                updateControlsUI();
                if (APL.toast) APL.toast(T("تم إيقاف التلاوة (انتهى المؤقّت)", "Recitation stopped (timer ended)"), true);
            }, min * 60000);
        }
        if (APL.toast) APL.toast(min ? T("هتقف التلاوة بعد ", "Recitation stops in ") + min + T(" دقيقة", " min") : T("تم إلغاء مؤقّت التلاوة", "Recitation timer is off"), true);
    }
    function stepVol(dir) {
        var v = Math.round(curVol() * 10) + dir;
        v = Math.max(0, Math.min(10, v)) / 10;
        sys.setPref("quran_vol", v);
        applyVol(audioEl); paintVolBtns();
        if (APL.toast) APL.toast((APL.lang === "ar" ? "صوت التلاوة: " : TX("Recitation volume: ")) + (APL.pct ? APL.pct(Math.round(v * 100)) : Math.round(v * 100) + "%"), true);
    }
    function paintVolBtns() {
        var t = APL.pct ? APL.pct(Math.round(curVol() * 100)) : Math.round(curVol() * 100) + "%";
        if (btnVolDn) { var a = btnVolDn.querySelector(".qa-vol-p"); if (a) a.textContent = t; }
        if (btnVolUp) { var b = btnVolUp.querySelector(".qa-vol-p"); if (b) b.textContent = t; }
    }
    function paintBgBtn() {
        if (!btnBg) return;
        var on = sys.pref("quran_bg_playback") === true;
        btnBg.classList.toggle("is-active", on);
        var st = btnBg.querySelector(".qa-tah-s");
        if (st) st.textContent = on ? T("مفعّل", "On") : T("معطّل", "Off");
    }
    function toggleBgPlay() {
        sys.setPref("quran_bg_playback", sys.pref("quran_bg_playback") !== true);
        paintBgBtn();
        if (APL.toast) APL.toast(sys.pref("quran_bg_playback") === true ? T("التلاوة هتكمل في الخلفية", "Recitation keeps playing in the background") : T("التلاوة هتقف لما تخرج من الصفحة", "Recitation stops when you leave the page"), true);
    }

    /* Initialize Audio element */
    function initAudio() {
        if (!audioEl) audioEl = makeAudio();
        applyVol(audioEl);
        return audioEl;
    }

    function makeAudio() {
        var a = new Audio();
        a.preload = "auto";

        function tryFallback(reason) {
            if (fallbackTried || !audioEl || !audioEl.src) return false;
            fallbackTried = true;
            var cur = audioEl.src;
            var target = "";
            if (cur.indexOf("https://everyayah.com/data/") !== -1) {
                target = cur.replace("https://everyayah.com/data/", "https://mirrors.quranicaudio.com/everyayah/");
                setPreferredMirror();
            } else if (cur.indexOf("https://mirrors.quranicaudio.com/everyayah/") !== -1) {
                target = cur.replace("https://mirrors.quranicaudio.com/everyayah/", "https://everyayah.com/data/");
                preferredBase = "";
                if (preferredBaseTimer) { clearTimeout(preferredBaseTimer); preferredBaseTimer = null; }
            }
            if (target && target !== cur) {
                console.warn("[QuranAudio] Fallback triggered (" + reason + ") -> " + target);
                audioEl.src = target; markSrc();
                try { audioEl.load(); } catch (e) {}
                var p = audioEl.play();
                /* 14 Dec 2026 (infinall): a fallback that failed too was swallowed, so the player sat on its
                   spinner for ever with nothing said. It says so now, and stops loading. */
                if (p && p.catch) p.catch(function (err2) {
                    isLoading = false;
                    isPlaying = false;
                    updateControlsUI();
                    toastErr((APL.lang === "ar" ? "تعذّر تشغيل التلاوة: " : TX("Could not start the recitation: ")) +
                             String((err2 && (err2.name || err2.message)) || "unknown"));
                });
                return true;
            }
            return false;
        }

        a.addEventListener("playing", function () {
            if (a !== audioEl) return;
            if (stallWatchdog) { clearTimeout(stallWatchdog); stallWatchdog = null; }
            fallbackTried = false;
            if (playGuard) { clearTimeout(playGuard); playGuard = null; }
            if (!chainTick) chainTick = setInterval(chainWatch, 50);
            isPlaying = true;
            isLoading = false;
            updateControlsUI();
        });
        a.addEventListener("pause", function () {
            if (a !== audioEl) return;
            if (chainQ.length) return;   /* the element stopped at its own end while the chain already plays the next ayah */
            if (boundaryPause) { boundaryPause = false; boundaryToken++; return; }   /* v8.9.90+: the pause is ours, at a surah edge: the advance timer set right after it must survive */
            if (endedAdvanceTimer) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
            if (chainTick) { clearInterval(chainTick); chainTick = null; }   /* no 50 ms watcher while paused; "playing" starts it again */
            /* 14 Dec 2026 (infinall): a pause during loading left the 12s stall watchdog armed and isLoading true,
               so twelve seconds later it swapped the source and called play() again - the recitation came back on
               its own after the viewer had stopped it. Stopping stops everything that was waiting on the load. */
            if (stallWatchdog) { clearTimeout(stallWatchdog); stallWatchdog = null; }
            isLoading = false;
            isPlaying = false;
            updateControlsUI();
        });
        a.addEventListener("loadstart", function () {
            if (a !== audioEl) return;
            srcStampAtLoad = srcStamp;
            isLoading = true;
            updateControlsUI();
            if (stallWatchdog) clearTimeout(stallWatchdog);
            stallWatchdog = setTimeout(function () {
                if (isLoading && audioEl && audioEl.src && !fallbackTried && !audioEl.paused) {
                    tryFallback("12s stall watchdog");
                }
            }, 12000);
        });
        a.addEventListener("waiting", function () {
            if (a !== audioEl) return;
            if (stallWatchdog) clearTimeout(stallWatchdog);
            stallWatchdog = setTimeout(function () {
                if (audioEl && !fallbackTried && !audioEl.paused) {
                    tryFallback("waiting stall");
                }
            }, 10000);
        });
        a.addEventListener("canplay", function () {
            if (a !== audioEl) return;
            if (stallWatchdog) { clearTimeout(stallWatchdog); stallWatchdog = null; }
            isLoading = false;
            updateControlsUI();
            preloadAhead();
        });
        a.addEventListener("canplaythrough", function () {
            if (a !== audioEl || curWanted) return;
            curWanted = true;      /* the file is buffered: fetching it again for decoding now comes from the cache and does not slow the stream */
            preloadAhead();
        });
        a.addEventListener("ended", function () {
            if (a !== audioEl || chainQ.length) return;
            /* 18 Dec 2026 (worklist 23): the element is shared, so a late «ended» queued by the previous file arrived
               after the next one had already started and advanced the new surah. A source change bumps the stamp and
               stamps the clock; an end from before that change, or one landing right after a swap, is not ours. */
            if (srcStamp !== srcStampAtLoad) return;
            if (srcSetAt && (Date.now() - srcSetAt) < 800) return;
            var srEnd = surahRec();
            if (srEnd && !srEnd.rifat) {
                /* timed whole-surah reciter: the boundary watcher normally advances a little early (gapless).
                   If we got here, the file truly ended without the watcher firing (throttled timer, hidden tab) -
                   cancel it and advance the shared way, or the recitation stops dead at every surah end. */
                clearSurahBoundary();
                onAudioEnded();
                return;
            }
            /* the real end of the file (never an estimated duration): start the chain from here if the next ayah is decoded */
            var ncE = nextCoords(curSurah, curAyah, mushafActive ? "continuous" : curMode);
            if (ncE && chainOk() && bufFor(ncE) && chainSchedule(ncE, getCtx().currentTime + 0.005)) return;
            onAudioEnded();
        });
        a.addEventListener("timeupdate", function () {
            if (a !== audioEl) return;
            if (surahRec()) surahTick();
        });
        a.addEventListener("error", function () {
            if (a !== audioEl) return;
            if (stallWatchdog) { clearTimeout(stallWatchdog); stallWatchdog = null; }
            if (playBlobFor && audioEl.src.indexOf("blob:") === 0) {
                /* the downloaded copy would not play: use the real address instead */
                var realUrl = playBlobFor; playBlobFor = "";
                audioEl.src = realUrl; markSrc(); try { audioEl.load(); } catch (e0) {}
                var pr = audioEl.play(); if (pr && pr.catch) pr.catch(function () {});
                return;
            }
            if (tryFallback("audio error")) return;
            fallbackTried = false;
            /* v8.7.89: a network drop gets up to 3 quiet retries of the same ayah (after 3, 8 and 15 s) before the failure message */
            var rk = curSurah + ":" + curAyah;
            if (errRetry.key !== rk) { errRetry.key = rk; errRetry.n = 0; }
            if (errRetry.n < 3 && (isOpen || mushafActive || bgKeep())) {
                var rd = [3000, 8000, 15000][errRetry.n++];
                if (errRetry.timer) clearTimeout(errRetry.timer);
                errRetry.timer = setTimeout(function () {
                    errRetry.timer = null;
                    if (curSurah + ":" + curAyah !== rk || (!isOpen && !mushafActive && !bgKeep())) return;
                    playCurrentAyah();
                }, rd);
                return;
            }
            isLoading = false;
            isPlaying = false;
            updateControlsUI();
            var ec = audioEl && audioEl.error ? " (" + audioEl.error.code + ")" : "";
            if (APL.toast) APL.toast((APL.lang === "ar" ? "تعذر تشغيل تلاوة الآية من المصدر" : TX("Failed to stream ayah audio")) + ec, true);
        });
        return a;
    }

    var errRetry = { key: "", n: 0, timer: null };
    function onAudioEnded() {
        errRetry.n = 0;
        clearSurahBoundary();
        if (endedAdvanceTimer) clearTimeout(endedAdvanceTimer);
        var gapDelay = (!mushafActive && blockN(curMode)) ? gapMs() : 0;
        gapNow = gapDelay > 0;
        if (gapNow) updateControlsUI();
        endedAdvanceTimer = setTimeout(function () {
            endedAdvanceTimer = null;
            if (!isOpen && !mushafActive && !bgKeep()) return;
            var sNum = parseInt(curSurah, 10) || 1;
            var aNum = parseInt(curAyah, 10) || 1;
            var mode = mushafActive ? "continuous" : curMode;
            gapNow = false;
            if (rifatRec()) {
                /* v8.9.9: Muhammad Rifat plays whole surahs — continuous walks the 31 available surahs, repeat replays this one */
                var sN0 = parseInt(curSurah, 10) || 1;
                var modeR = mushafActive ? "continuous" : curMode;
                var nxs0 = (modeR === "repeat_surah" || modeR === "repeat_verse") ? sN0 : rifatNext(sN0);
                if (!nxs0) {
                    isPlaying = false; haltChain(); setMushaf(false); updateControlsUI();
                } else {
                    curSurah = nxs0; curAyah = 1;
                    sys.setPref("quran_audio_surah", curSurah);
                    sys.setPref("quran_audio_ayah", curAyah);
                    loadAndPlayCurrent();
                }
            } else if (mode === "repeat_verse") {
                playCurrentAyah();
            } else if (blockN(mode) && linkRun && linkRun.s === sNum && aNum >= linkRun.from && aNum <= linkRun.to) {
                /* linking: the previous block and the new one play once together, then the next block starts */
                if (aNum < linkRun.to) { curAyah = aNum + 1; sys.setPref("quran_audio_ayah", curAyah); loadAndPlayCurrent(); }
                else {
                    var lr = linkRun; linkRun = null;
                    if (lr.next > getSurahObj(sNum).verses) {
                        isPlaying = false; haltChain(); updateControlsUI();
                        if (APL.toast) APL.toast(T("تم الانتهاء من التحفيظ", "Memorisation finished"), true);
                    } else {
                        blockStart = lr.next; blockPass = 0; curAyah = lr.next;
                        sys.setPref("quran_audio_ayah", curAyah); updateControlsUI(); loadAndPlayCurrent();
                    }
                }
            } else if (blockN(mode)) {
                linkRun = null;
                var inBlk = blockStart && blockSurah === sNum && aNum >= blockStart && aNum < blockStart + blockN(mode);
                if (!inBlk) { blockStart = aNum; blockSurah = sNum; blockPass = 0; blockFirst = aNum; }
                var nb = nextCoords(sNum, aNum, mode);
                if (!nb) {
                    isPlaying = false; haltChain(); updateControlsUI();
                    if (APL.toast) APL.toast(T("تم الانتهاء من التحفيظ", "Memorisation finished"), true);
                } else {
                    var bEnd = Math.min(blockStart + blockN(mode) - 1, getSurahObj(sNum).verses);
                    var doLink = false;
                    if (aNum >= bEnd) {
                        if (nb.a === blockStart) blockPass++;
                        else if (tahChain === true && blockStart - blockN(mode) >= (blockFirst || 1) && blockStart > 1) {
                            /* the new block is learnt: play it together with the one before, once, then go on */
                            linkRun = { s: sNum, from: blockStart - blockN(mode), to: bEnd, next: bEnd + 1 };
                            nb = { s: sNum, a: linkRun.from }; doLink = true;
                        } else { blockStart = nb.a; blockPass = 0; }
                    }
                    updateControlsUI();
                    curSurah = nb.s; curAyah = nb.a;
                    sys.setPref("quran_audio_surah", curSurah);
                    sys.setPref("quran_audio_ayah", curAyah);
                    loadAndPlayCurrent();
                }
            } else if (mode === "repeat_surah") {
                var surahObj = getSurahObj(sNum);
                if (aNum < surahObj.verses) {
                    stepAyah(1);
                } else {
                    curSurah = sNum;
                    curAyah = 1;
                    loadAndPlayCurrent();
                }
            } else if (mode === "continuous") {
                var sObj = getSurahObj(sNum);
                if (aNum < sObj.verses) {
                    stepAyah(1);
                } else if (sNum < 114) {
                    curSurah = sNum + 1;
                    curAyah = 1;
                    loadAndPlayCurrent();
                } else {
                    isPlaying = false;
                    haltChain();
                    setMushaf(false);
                    updateControlsUI();
                }
            } else {
                isPlaying = false;
                haltChain();
                updateControlsUI();
            }
        }, (gapNow ? gapDelay : 0) + (preloadedFor(nextCoords(curSurah, curAyah, mushafActive ? "continuous" : curMode)) ? 0 : 50));
    }

    /* Fetch Verse Text & Tafsir */
    function loadVerseData(surah, ayah, cb) {
        var key = surah + ":" + ayah;
        var cv = lruGet(verseCache, verseOrder, key);
        var ct = lruGet(tafsirCache, tafsirAyahOrder, key);
        if (cv && ct) {
            if (cb) cb(cv, ct);
            return;
        }

        loadOfflineVerseAndTafsir(surah, ayah, function (vText, tText) {
            if (vText) lruSet(verseCache, verseOrder, key, vText, 50);
            if (tText) lruSet(tafsirCache, tafsirAyahOrder, key, tText, 50);

            /* v0.2.0: the online Muyassar fallback (quranenc.com) was removed. Abrar is an offline app and the
               Muyassar text ships in data/tafsir-muyassar/, so a network round trip on a missing verse bought
               nothing and contradicted the offline promise. */

            if (cb) cb(verseCache[key] || "", tafsirCache[key] || "");
        });
    }

    function tafsirKind() { return sys.pref("quran_audio_tafsir_kind") === "saadi" ? "saadi" : "muyassar"; }   /* v8.9.85: al-Muyassar (KFGQPC) is the default under the ayah; al-Saadi is the optional long tafsir - both local */
    function loadOfflineVerseAndTafsir(surah, ayah, cb) {
        var vText = "", tText = "";
        var tfKind = tafsirKind(), sKey = tfKind + ":" + surah;
        var cachedSurahTafsir = lruGet(tafsirSurahCache, tafsirOrder, sKey);
        if (cachedSurahTafsir) {
            var tf = cachedSurahTafsir[String(ayah)];
            if (tf) {
                tText = String(tf).replace(/\{[0-9]+\}\s*/g, "").replace(/\{([^}]+)\}/g, "$1").trim();
            }
            loadOfflineVerseText(surah, ayah, function (vt) {
                cb(vt || "", tText);
            });
            return;
        }
        var tfUrl = (tfKind === "saadi" ? "data/tafsir/" : "data/tafsir-muyassar/") + surah + ".json";
        var tfDone = function (resp) {      /* v1.0.24: one body for a packed file and for an XHR */
            if (resp && resp.ayahs) {
                lruSet(tafsirSurahCache, tafsirOrder, sKey, resp.ayahs, 2);
                var tf = resp.ayahs[String(ayah)];
                if (tf) {
                    tText = String(tf).replace(/\{[0-9]+\}\s*/g, "").replace(/\{([^}]+)\}/g, "$1").trim();
                }
            }
            loadOfflineVerseText(surah, ayah, function (vt) {
                vText = vt || "";
                cb(vText, tText);
            });
        };
        if (APL.dataPack && APL.dataPack.has(tfUrl)) { APL.dataPack.get(tfUrl, function (e, d) { tfDone(e ? null : d); }); return; }
        var xhrT = new XMLHttpRequest();
        xhrT.open("GET", tfUrl, true);
        xhrT.responseType = "json";
        xhrT.onload = function () { tfDone(xhrT.status === 200 ? xhrT.response : null); };
        xhrT.onerror = function () {
            loadOfflineVerseText(surah, ayah, function (vt) {
                cb(vt || "", "");
            });
        };
        /* a local read that stalls must end in the same place as one that fails, not wait for ever (round 19) */
        xhrT.timeout = 15000;
        xhrT.ontimeout = xhrT.onerror;
        xhrT.send();
    }

    function loadOfflineVerseText(surah, ayah, cb) {
        if (metaData) {
            getVerseFromJuz(surah, ayah, cb);
            return;
        }
        var metaDone = function (resp) {
            if (resp) { metaData = resp; getVerseFromJuz(surah, ayah, cb); } else { cb(""); }
        };
        if (APL.dataPack && APL.dataPack.has("data/quran/meta.json")) { APL.dataPack.get("data/quran/meta.json", function (e, d) { metaDone(e ? null : d); }); return; }
        var xhrM = new XMLHttpRequest();
        xhrM.open("GET", "data/quran/meta.json", true);
        xhrM.responseType = "json";
        xhrM.onload = function () { metaDone(xhrM.status === 200 ? xhrM.response : null); };
        xhrM.onerror = function () { cb(""); };
        xhrM.timeout = 15000;
        xhrM.ontimeout = xhrM.onerror;
        xhrM.send();
    }

    function getVerseFromJuz(surah, ayah, cb) {
        try {
            var surahMeta = metaData.surahs[surah - 1];
            var globalIdx = surahMeta[1] + (ayah - 1);
            var juzNum = 1;
            for (var i = 0; i < metaData.juz.length - 1; i++) {
                if (metaData.juz[i] <= globalIdx && globalIdx < metaData.juz[i + 1]) {
                    juzNum = i + 1;
                    break;
                }
            }
            var cachedJuz = lruGet(juzCache, juzOrder, juzNum);
            if (cachedJuz) {
                var vInJuz = globalIdx - metaData.juz[juzNum - 1];
                cb(cachedJuz.verses[vInJuz] || "");
                return;
            }
            var padJuz = juzNum < 10 ? "0" + juzNum : String(juzNum);
            var juzUrl = "data/quran/juz/" + padJuz + ".json";
            var juzDone = function (resp) {
                if (resp) {
                    lruSet(juzCache, juzOrder, juzNum, resp, 3);
                    var vInJuz = globalIdx - metaData.juz[juzNum - 1];
                    cb(resp.verses[vInJuz] || "");
                } else {
                    cb("");
                }
            };
            if (APL.dataPack && APL.dataPack.has(juzUrl)) { APL.dataPack.get(juzUrl, function (e, d) { juzDone(e ? null : d); }); return; }
            var xhrJ = new XMLHttpRequest();
            xhrJ.open("GET", juzUrl, true);
            xhrJ.responseType = "json";
            xhrJ.onload = function () { juzDone(xhrJ.status === 200 ? xhrJ.response : null); };
            xhrJ.onerror = function () { cb(""); };
            xhrJ.timeout = 15000;
            xhrJ.ontimeout = xhrJ.onerror;
            xhrJ.send();
        } catch (e) { cb(""); }
    }

    /* Playback Operations */
    /* ---- ayah preloading ---- */
    function nextCoords(sNum, aNum, mode) {
        sNum = parseInt(sNum, 10) || 1; aNum = parseInt(aNum, 10) || 1;
        if (mode === "repeat_verse" || mode === "off") return null;
        var so = getSurahObj(sNum);
        var bn = blockN(mode);
        if (bn) {
            var bs = (blockStart && blockSurah === sNum && aNum >= blockStart && aNum < blockStart + bn) ? blockStart : aNum;
            var be = Math.min(bs + bn - 1, so.verses);
            if (aNum < be) return { s: sNum, a: aNum + 1 };
            var tt = tahTimes();
            if (tt && blockPass + 1 >= tt) return be < so.verses ? { s: sNum, a: be + 1 } : null;   /* N passes done: the next block, or stop at the end of the surah */
            return { s: sNum, a: bs };
        }
        if (aNum < so.verses) return { s: sNum, a: aNum + 1 };
        if (mode === "repeat_surah") return { s: sNum, a: 1 };
        if (sNum < 114) return { s: sNum + 1, a: 1 };
        return null;
    }
    function preloadedFor(c) {
        var e = c && preMap[buildAudioUrl(activeRecKey(), c.s, c.a)];
        return !!(e && e.ab);
    }
    function revokeObj(u) { if (u) { try { URL.revokeObjectURL(u); } catch (e) {} } }
    function dropEntry(k) {
        var e = preMap[k];
        if (!e) return;
        if (e.xhr) { try { e.xhr.abort(); } catch (x) {} }
        e.ab = null; e.buf = null;
        delete preMap[k];
    }
    /* v8.7.61: the next ayahs are downloaded as plain files (XHR) and the ONE audio element plays them when their turn comes.
       v8.7.60 loaded them into extra audio elements; a TV can have a single hardware audio decoder, so extra elements may leave the real one silent.
       v8.7.62: each downloaded ayah is also decoded to an AudioBuffer, so the next ayah can be started on the audio clock at the exact end of the current one
       (no gap from reloading the player between ayahs). If Web Audio is not available the element path above is used. */
    function getCtx() {
        if (ctx !== null) return ctx || null;
        try {
            var AC = window.AudioContext || window.webkitAudioContext;
            ctx = AC ? new AC() : false;
        } catch (e) { ctx = false; }
        return ctx || null;
    }
    /* v8.9.108 (review 1): the TV closes the AudioContext when it sleeps. resume() does nothing on a closed
       context, and a context that stays closed in `ctx` can never decode again, so the gapless chain died for
       good. A closed context is dropped and rebuilt on the next call; the gain node belonged to the old one. */
    function wakeCtx() {
        var c = getCtx();
        if (c && c.state === "closed") {
            haltChain();          /* its sources can never fire onended */
            chainGain = null;
            ctx = null;
            c = getCtx();
        }
        if (c && c.state === "suspended" && c.resume) { try { c.resume(); } catch (e) {} }
    }
    function preloadAhead() {
        if (!audioEl) return;
        if (surahRec()) return;   /* whole-surah reciter: there are no per-ayah files to fetch */
        var want = [], c = { s: curSurah, a: curAyah }, mode = mushafActive ? "continuous" : curMode, i, k;
        if (curWanted && !chainQ.length) want.push(buildAudioUrl(activeRecKey(), curSurah, curAyah));
        for (i = 0; i < PRELOAD_AHEAD; i++) {
            c = nextCoords(c.s, c.a, mode);
            if (!c) break;
            want.push(buildAudioUrl(activeRecKey(), c.s, c.a));
        }
        for (k in preMap) { if (want.indexOf(k) < 0) dropEntry(k); }
        want.forEach(function (url) {
            if (preMap[url]) return;
            var entry = { ab: null, buf: null, xhr: null };
            preMap[url] = entry;
            try {
                var x = new XMLHttpRequest();
                x.open("GET", url, true);
                x.responseType = "arraybuffer";
                x.timeout = 30000;
                x.onload = function () {
                    entry.xhr = null;
                    if (preMap[url] !== entry) return;
                    if (x.status === 200 && x.response && x.response.byteLength > 0) {
                        entry.ab = x.response;
                        var cx = getCtx();
                        if (cx && entry.ab.byteLength < 600000) {
                            try {
                                var copy = entry.ab.slice(0);
                                /* 17 Dec 2026 (performance batch, item 5): once the decoded buffer exists the raw ArrayBuffer was
                                   still held on the entry, so every preloaded ayah kept both copies (the report put the decoded
                                   set at ~45 MB). The raw copy is dropped as soon as the decode lands; if the decode fails it
                                   stays, because that is the only copy the player can fall back to. */
                                var pr = cx.decodeAudioData(copy, function (buf) { if (preMap[url] === entry) { entry.buf = buf; entry.ab = null; } }, function () {});
                                if (pr && pr.catch) pr.catch(function () {});
                            } catch (e) {}
                        }
                    } else { delete preMap[url]; }
                };
                x.onerror = x.ontimeout = function () { entry.xhr = null; if (preMap[url] === entry) delete preMap[url]; };
                x.send();
                entry.xhr = x;
            } catch (e) { delete preMap[url]; }
        });
    }
    function clearPreloads() {
        for (var k in preMap) dropEntry(k);
        preMap = {};
    }

    /* ---- gapless hand-over (Web Audio) ----
       While an ayah plays from the element and the next one is decoded, the next one is started on the audio clock at the end of the current one.
       From then on every following ayah is chained the same way (each is scheduled to start exactly when the previous buffer ends). */
    var ctx = null;           /* AudioContext, or false when unavailable */
    var chainQ = [];          /* scheduled buffers: { src, c, when, end, timer } */
    var chainTick = null;
    var curWanted = false;    /* the ayah playing from the element may also be downloaded and decoded (to know its exact length) */
    var chainResume = false;  /* playback was paused while chained: resuming replays the current ayah with the element */
    function haltChain() {
        var had = chainQ.length > 0;
        chainQ.forEach(function (q) {
            if (q.timer) clearTimeout(q.timer);
            q.src.onended = null;
            try { q.src.stop(0); } catch (e) {}
            try { q.src.disconnect(); } catch (e) {}
        });
        chainQ = [];
        if (chainTick) { clearInterval(chainTick); chainTick = null; }
        return had;
    }
    function pauseEl() {
        if (chainQ.length) chainResume = true;
        haltChain();
        if (audioEl) { try { audioEl.pause(); } catch (e) {} }
    }
    function chainOk() {
        var cx = getCtx();
        return !!(cx && cx.state === "running" && !surahRec() && (mushafActive || curMode === "continuous" || curMode === "repeat_surah"));
    }
    function bufFor(c) {
        var e = c && preMap[buildAudioUrl(activeRecKey(), c.s, c.a)];
        return e && e.buf ? e.buf : null;
    }
    /* v8.9.98 (his 52160810): chained ayahs play through Web Audio, where the element's volume
       does not reach - the recitation-volume buttons only affected the first ayah. Route the
       chain through one master gain that follows the same quran_vol setting. */
    var chainGain = null;
    function gainNode(cx) {
        if (!chainGain) { chainGain = cx.createGain(); chainGain.gain.value = curVol(); chainGain.connect(cx.destination); }
        return chainGain;
    }
    function chainSchedule(c, when) {
        var cx = getCtx(), buf = bufFor(c);
        if (!cx || !buf) return false;
        var src = cx.createBufferSource();
        src.buffer = buf;
        src.connect(gainNode(cx));
        try { src.start(when); } catch (e) { return false; }
        var q = { src: src, c: c, when: when, end: when + buf.duration, timer: null };
        q.timer = setTimeout(function () { chainEnter(q); }, Math.max(0, (when - cx.currentTime) * 1000));
        src.onended = function () {
            /* the last scheduled buffer finished and nothing follows: go on the normal way */
            if (chainQ.length && chainQ[chainQ.length - 1] === q) { chainQ = []; onAudioEnded(); }
        };
        chainQ.push(q);
        return true;
    }
    function chainEnter(q) {
        if (chainQ.indexOf(q) < 0) return;
        q.timer = null;
        while (chainQ.length && chainQ[0] !== q) chainQ.shift();
        curSurah = q.c.s; curAyah = q.c.a;
        chainResume = false;
        sys.setPref("quran_audio_surah", curSurah);
        sys.setPref("quran_audio_ayah", curAyah);
        isPlaying = true; isLoading = false;
        if (isOpen) {
            renderHeader();
            renderVerseArea();
            var reqId = ++verseReq;
            loadVerseData(curSurah, curAyah, function () { if (reqId === verseReq) renderVerseArea(); });
        }
        updateControlsUI();
        if (mushafActive && mushafCb) { try { mushafCb(curSurah, curAyah, true); } catch (e) {} }
        preloadAhead();
        var nc = nextCoords(curSurah, curAyah, mushafActive ? "continuous" : curMode);
        if (nc && chainQ.length === 1) chainSchedule(nc, q.end);
    }
    /* While an ayah plays from the element and both it and the next one are decoded, the next one is started on the audio clock a few
       milliseconds before the current one ends (the length comes from the decoded copy, never from the element's estimate).
       The element then finishes its own silent tail; the audio output is not left idle. */
    /* v8.9.108 (review 1): the one place that notices a dead chain. If the context is no longer running while
       ayahs are still queued on it, the queue is dropped and the current ayah is restarted from the element, so
       the recitation comes back instead of staying silent behind a screen that says it is playing. */
    function chainWatchdog() {
        if (!chainQ.length) return "";
        var c = (ctx && ctx !== false) ? ctx : null, st = (c && c.state) ? String(c.state) : "";
        if (st === "running") return "";
        haltChain();
        chainResume = true;
        if (isPlaying) { try { playCurrentAyah(); } catch (e) {} }
        return st || "gone";
    }
    function chainWatch() {
        if (chainQ.length || !audioEl || !isPlaying || !curWanted || !chainOk()) return;
        var cb = bufFor({ s: curSurah, a: curAyah });
        if (!cb) return;
        var rem = cb.duration - audioEl.currentTime;
        if (rem > 1.0 || rem < -0.3) return;
        var nc = nextCoords(curSurah, curAyah, mushafActive ? "continuous" : curMode);
        if (!nc || !bufFor(nc)) return;
        chainSchedule(nc, getCtx().currentTime + Math.max(0, rem - 0.02));
    }
    function setMushaf(on) {
        if (mushafActive === !!on) return;
        mushafActive = !!on;
        if (!mushafActive) clearPreloads();
        if (mushafCb) { try { mushafCb(curSurah, curAyah, mushafActive); } catch (e) {} }
    }

    /* v8.7.87 (a hypothesis, not a boost): the first ayah after the page opens is the only one that starts the audio output from cold; later ayahs find it running.
       A 0.9 s near-silent 40 Hz tone (about -62 dB, ramped) starts at the recite command, before the ayah is fetched. It changes no volume or gain of the recitation. */
    var warmDone = false;
    function warmOutput() {
        if (warmDone) return;
        warmDone = true;
        try {
            var c = getCtx();
            if (!c) return;
            wakeCtx();
            var t0 = c.currentTime, o = c.createOscillator(), g = c.createGain();
            o.type = "sine"; o.frequency.value = 40;                       /* sub-bass, far below what TV speakers play */
            g.gain.setValueAtTime(0, t0);
            g.gain.linearRampToValueAtTime(0.0008, t0 + 0.06);              /* about -62 dB, with ramps so it cannot click */
            g.gain.setValueAtTime(0.0008, t0 + 0.75);
            g.gain.linearRampToValueAtTime(0, t0 + 0.85);
            o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.9);
        } catch (eW) {}
    }
    var abortRetry = 0;
    function playCurrentAyah() {
        /* 13 Dec 2026 (panel, verified): the retry counter used to be cleared here, at the top of every attempt,
           so the retry below could never count past its first try and the counter would have reset itself on
           every retry anyway. It is cleared when a play() actually starts (see the playPromise below). */
        warmOutput();
        initAudio();
        /* v8.7.61: stop the radio / recording only when one is really running. radio.stop() stops the background
           engine's radio too; doing that for every ayah could cut audio that had just started. */
        try { if (APL.radio && APL.radio.stop && APL.radio.isPlaying && APL.radio.isPlaying()) APL.radio.stop(); } catch (eR) {}
        try { if (APL.audioPack && APL.audioPack.stop && APL.audioPack.isPlaying && APL.audioPack.isPlaying()) APL.audioPack.stop(); } catch (eP) {}

        curSurah = parseInt(curSurah, 10) || 1;
        curAyah = parseInt(curAyah, 10) || 1;

        var srec = surahRec();
        if (srec) { surahPlayCurrent(srec); return; }   /* whole-surah reciter: continuous-file engine */

        var src = buildAudioUrl(activeRecKey(), curSurah, curAyah);
        var pre = preMap[src];
        var useSrc = src;
        fallbackTried = false;
        haltChain(); chainResume = false; curWanted = false; wakeCtx();
        /* the element always plays the real address (a downloaded copy played from a blob: URL may be cut short on some TV players); the downloaded copy is only decoded for the chain */
        playBlobFor = "";
        audioEl.src = useSrc; markSrc();
        try { audioEl.load(); } catch (e) {}
        isLoading = true;
        updateControlsUI();
        if (playGuard) { clearTimeout(playGuard); playGuard = null; }
        if (mushafActive) {
            playGuard = setTimeout(function () {
                playGuard = null;
                if (mushafActive && !isPlaying) toastErr(APL.lang === "ar" ? "التلاوة لسه ما بدأتش (الصوت بيتحمّل أو الشبكة بطيئة)" : TX("Recitation has not started yet (audio still loading or slow network)"));
            }, 10000);
        }

        var playPromise = audioEl.play();
        if (playPromise && playPromise.catch) {
            /* a play() that starts clears the retry budget: the count below is per interruption, not per session */
            if (playPromise.then) playPromise.then(function () { abortRetry = 0; }, function () {});
            playPromise.catch(function (err) {
                console.warn("[QuranAudio] Playback interrupted:", err);
                /* 13 Dec 2026 (panel, verified): isLoading was cleared five lines above the test that read it, so
                   `isLoading` was always false there and the Tizen AbortError retry - the whole reason this branch
                   exists - never ran. The state is captured before it is cleared now. */
                var wasLoading = isLoading;
                isLoading = false;
                isPlaying = false;
                updateControlsUI();
                if (err && err.name === "AbortError") {
                    /* a newer load replaced this one - or the TV aborted play() right after load() (seen on Tizen):
                       that second case left the player dead at every surah change. Retry bounded. */
                    if ((abortRetry|0) < 2 && wasLoading) {
                        abortRetry++;
                        setTimeout(function () { if (!isPlaying) playCurrentAyah(); }, 350);
                        return;
                    }
                    if (mushafActive) toastErr(APL.lang === "ar" ? "\u062a\u0639\u0630\u0651\u0631 \u0628\u062f\u0621 \u0627\u0644\u062a\u0644\u0627\u0648\u0629 - \u0627\u0636\u063a\u0637 \u062a\u0634\u063a\u064a\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649" : TX("Could not start the recitation (the TV stopped it) - press play again"));
                    return;
                }
                if (mushafActive) {
                    var why = (err && (err.name || err.message)) ? String(err.name || err.message) : "unknown";
                    toastErr((APL.lang === "ar" ? "تعذّر تشغيل التلاوة: " : TX("Could not start the recitation: ")) + why);
                }
            });
        }
    }

    function loadAndPlayCurrent() {
        curSurah = parseInt(curSurah, 10) || 1;
        curAyah = parseInt(curAyah, 10) || 1;
        sys.setPref("quran_audio_surah", curSurah);
        sys.setPref("quran_audio_ayah", curAyah);
        if (isOpen) {
            renderHeader();
            renderVerseArea();
            var reqId = ++verseReq;
            loadVerseData(curSurah, curAyah, function () {
                if (reqId === verseReq) {
                    renderVerseArea();
                }
            });
        }
        if (mushafActive && mushafCb && !rifatRec()) { try { mushafCb(curSurah, curAyah, true); } catch (e) {} }   /* v8.9.9: no ayah highlight for Muhammad Rifat */
        playCurrentAyah();
    }

    function togglePlay() {
        initAudio();
        if (endedAdvanceTimer) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
        if (isPlaying) {
            pauseEl();
            isPlaying = false;
            updateControlsUI();
        } else {
            if (chainResume || !audioEl.src || audioEl.ended || audioEl.error) {
                playCurrentAyah();
            } else {
                audioEl.play().catch(function () {
                    playCurrentAyah();
                });
            }
        }
    }

    function stepAyah(dir) {
        blockStart = 0;   /* a manual step starts a new block here */
        if (rifatRec()) {
            /* v8.9.9: Muhammad Rifat has no ayah sync — prev/next walk the 31 available surahs */
            var dR = parseInt(dir, 10) || 1;
            var nxR = dR > 0 ? rifatNext(parseInt(curSurah, 10) || 1) : rifatPrev(parseInt(curSurah, 10) || 1);
            if (!nxR) {
                isPlaying = false;
                updateControlsUI();
                if (APL.toast) APL.toast(dR > 0 ? "نهاية المصحف الشريف" : "بداية المصحف الشريف", true);
                return;
            }
            curSurah = nxR; curAyah = 1;
            loadAndPlayCurrent();
            return;
        }
        var sNum = parseInt(curSurah, 10) || 1;
        var aNum = parseInt(curAyah, 10) || 1;
        var dNum = parseInt(dir, 10) || 1;
        var surahObj = getSurahObj(sNum);
        var nextAyah = aNum + dNum;
        if (nextAyah >= 1 && nextAyah <= surahObj.verses) {
            curSurah = sNum;
            curAyah = nextAyah;
            loadAndPlayCurrent();
        } else if (dNum > 0 && sNum < 114) {
            curSurah = sNum + 1;
            curAyah = 1;
            loadAndPlayCurrent();
        } else if (dNum < 0 && sNum > 1) {
            curSurah = sNum - 1;
            curAyah = getSurahObj(curSurah).verses;
            loadAndPlayCurrent();
        } else {
            isPlaying = false;
            updateControlsUI();
            if (APL.toast) APL.toast(dNum > 0 ? "نهاية المصحف الشريف" : "بداية المصحف الشريف", true);
        }
    }

    function cycleRepeatMode() {
        var modes = ["continuous", "repeat_verse", "repeat_surah", "off"];
        if (modes.indexOf(curMode) < 0) curMode = "continuous";
        var idx = modes.indexOf(curMode);
        curMode = modes[(idx + 1) % modes.length];
        sys.setPref("quran_audio_mode", curMode);
        updateControlsUI();
        var label = "تشغيل متواصل";
        if (curMode === "repeat_verse") label = "تكرار الآية الحالية";
        else if (curMode === "repeat_surah") label = "تكرار السورة كاملة";
        else if (curMode === "off") label = "إيقاف التكرار";
        /*: the activation hint names the function and its state (~2.5s toast) */
        if (APL.toast) APL.toast(T("وضع التكرار: ", "Repeat mode: ") + label, true);
    }

    /* Build DOM styled exactly as image-1.png */
    function buildUI() {
        if (rootEl) return rootEl;

        if (!overlayEl) {
            overlayEl = document.createElement("div");
            overlayEl.id = "quran-audio-overlay";
            overlayEl.className = "quran-audio-overlay";
            overlayEl.addEventListener("click", function () {
                if (!activeModal) closePage();
            });
            document.body.appendChild(overlayEl);
        }

        rootEl = document.createElement("div");
        rootEl.id = "quran-audio-page";
        rootEl.className = "quran-audio-screen";

        /* --- Header Row with 3 pill buttons (ordered right-to-left as image-1.png) --- */
        var headRow = document.createElement("div");
        headRow.className = "qa-top-bar";

        // Right button (in RTL): Search (البحث في الآيات)
        btnSearch = document.createElement("button");
        btnSearch.type = "button";
        btnSearch.className = "qa-pill qa-pill--search";
        btnSearch.innerHTML = '<svg class="qa-pill-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><span class="qa-pill-txt">البحث في الآيات</span>';
        btnSearch.addEventListener("click", openSearchModal);

        // Center button: Reciter (اسم القارئ)
        btnReciter = document.createElement("button");
        btnReciter.type = "button";
        btnReciter.className = "qa-pill qa-pill--reciter";
        btnReciter.innerHTML = '<svg class="qa-pill-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/></svg><span class="qa-pill-txt"></span>';
        btnReciter.addEventListener("click", openReciterPicker);

        // Left button: Surah (سورة ...)
        btnSurah = document.createElement("button");
        btnSurah.type = "button";
        btnSurah.className = "qa-pill qa-pill--surah";
        btnSurah.innerHTML = '<svg class="qa-pill-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 6h10M6 10h10M6 14h6"/></svg><span class="qa-pill-txt"></span>';
        btnSurah.addEventListener("click", openSurahPicker);

        // Radio button: Egyptian Quran Radio from Cairo (إذاعة القرآن الكريم من القاهرة)
        btnRadio = document.createElement("button");
        btnRadio.type = "button";
        btnRadio.className = "qa-pill qa-pill--radio";
        btnRadio.title = T("إذاعة القرآن الكريم من القاهرة", "Quran Radio, Cairo");   /* 19.2/5: was Arabic in the code, so it stayed Arabic in English and French */
        btnRadio.innerHTML = '<svg class="qa-pill-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg><span class="qa-pill-txt">إذاعة القرآن</span><span class="qa-live-dot"></span>';
        btnRadio.addEventListener("click", function () {
            if (APL.radio) {
                var r = APL.radio;
                var st = r.state ? r.state() : {};
                var active = r.isPlaying() || st.playing || st.starting || (r.wanted && r.wanted());
                if (active) {
                    r.stop();
                    updateRadioPill();
                    if (APL.toast) APL.toast(APL.lang === "ar" ? "تم إيقاف إذاعة القرآن الكريم فوراً" : TX("Quran Radio stopped"), true);
                } else {
                    if (audioEl) {
                        pauseEl();
                        isPlaying = false;
                        updateControlsUI();
                    }
                    var rpr = r.play();
                    if (rpr && rpr.then) rpr.then(function () { updateRadioPill(); }); else updateRadioPill();   /* v8.9.97: play() may not return a promise */
                }
            }
        });

        // In RTL flexbox: 1st is on the right, 2nd is in center, 3rd is surah, 4th is radio
        headRow.appendChild(btnSearch);
        headRow.appendChild(btnReciter);
        headRow.appendChild(btnSurah);
        headRow.appendChild(btnRadio);
        rootEl.appendChild(headRow);

        /* --- Middle Verse Area --- */
        var verseWrap = document.createElement("div");
        verseWrap.className = "qa-center-area";

        verseTextEl = document.createElement("div");
        verseTextEl.className = "qa-verse-main";

        tafsirTextEl = document.createElement("div");
        tafsirTextEl.className = "qa-tafsir-main";

        verseWrap.appendChild(verseTextEl);
        verseWrap.appendChild(tafsirTextEl);
        verseWrapEl = verseWrap;
        rootEl.appendChild(verseWrap);

        /* v0.2.0: the licence asks for the credit to be shown, so it sits on this screen, right under the
           translation it belongs to - not only on the options screen behind it. */
        enCreditEl = document.createElement("div");
        enCreditEl.className = "qa-en-credit";
        enCreditEl.textContent = "";
        enCreditEl.style.display = "none";
        rootEl.appendChild(enCreditEl);

        /* --- Bottom Player Controls Bar (clean 5 icons matching image-1.png) --- */
        var ctrlBar = document.createElement("div");
        ctrlBar.className = "qa-bottom-bar";

        // Repeat mode
        btnMode = document.createElement("button");
        btnMode.type = "button";
        btnMode.className = "qa-btn qa-btn--mode";
        btnMode.title = T("وضع التكرار", "Repeat mode");   /* 19.2/5 */
        btnMode.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg><span class="qa-badge"></span>';
        btnMode.addEventListener("click", cycleRepeatMode);

        // Memorisation (tahfeez)
        btnTah = document.createElement("button");
        btnTah.type = "button";
        btnTah.className = "qa-btn qa-btn--tah";
        btnTah.title = T("تحفيظ: تكرار مجموعة آيات", "Memorise: repeat a block of verses");
        btnTah.innerHTML = '<span class="qa-tah-t">' + T("تحفيظ", "Memorise") + '</span><span class="qa-tah-s"></span>';
        btnTah.addEventListener("click", openTahfeez);
        btnRep = document.createElement("button");
        btnRep.type = "button";
        btnRep.className = "qa-btn qa-btn--tah qa-btn--rep";
        btnRep.title = T("عدد مرات التكرار", "Number of repeats");
        btnRep.innerHTML = '<span class="qa-tah-t">' + T("التكرار", "Repeats") + '</span><span class="qa-tah-s"></span>';
        btnRep.addEventListener("click", cycleTimes);

        // Previous
        btnPrev = document.createElement("button");
        btnPrev.type = "button";
        btnPrev.className = "qa-btn qa-btn--prev";
        btnPrev.title = "الآية السابقة";
        btnPrev.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M6 6h2.5v12H6zm3.5 6 9 6V6z"/></svg>';
        btnPrev.addEventListener("click", function () { stepAyah(-1); });

        // Play / Pause
        btnPlay = document.createElement("button");
        btnPlay.type = "button";
        btnPlay.className = "qa-btn qa-btn--play";
        btnPlay.title = "تشغيل / إيقاف مؤقت";
        btnPlay.innerHTML = '<svg class="qa-play-ic" viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
        btnPlay.addEventListener("click", togglePlay);

        // Next
        btnNext = document.createElement("button");
        btnNext.type = "button";
        btnNext.className = "qa-btn qa-btn--next";
        btnNext.title = "الآية التالية";
        btnNext.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="m5.5 18 9-6-9-6v12zM15.5 6H18v12h-2.5z"/></svg>';
        btnNext.addEventListener("click", function () { stepAyah(1); });

        // Recitation volume (v8.9.97). Background play stays in the ... menu only (his 52164355).
        var spk = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M3 9v6h4l5 4V5L7 9H3z"/></svg>';
        btnVolDn = document.createElement("button");
        btnVolDn.type = "button";
        btnVolDn.className = "qa-btn qa-btn--tah qa-btn--vol";
        btnVolDn.title = T("خفض صوت التلاوة", "Recitation volume down");
        btnVolDn.innerHTML = spk + '<span class="qa-vol-s">\u2212</span><span class="qa-vol-p"></span>';
        btnVolDn.addEventListener("click", function () { stepVol(-1); });
        btnVolUp = document.createElement("button");
        btnVolUp.type = "button";
        btnVolUp.className = "qa-btn qa-btn--tah qa-btn--vol";
        btnVolUp.title = T("رفع صوت التلاوة", "Recitation volume up");
        btnVolUp.innerHTML = spk + '<span class="qa-vol-s">+</span><span class="qa-vol-p"></span>';
        btnVolUp.addEventListener("click", function () { stepVol(1); });
        paintVolBtns();

        // More Options
        btnMore = document.createElement("button");
        btnMore.type = "button";
        btnMore.className = "qa-btn qa-btn--more";
        btnMore.title = "خيارات إضافية";
        btnMore.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/><circle cx="5" cy="12" r="2.2"/></svg>';
        btnMore.addEventListener("click", openMoreOptions);

        ctrlBar.appendChild(btnMode);
        ctrlBar.appendChild(btnTah);
        ctrlBar.appendChild(btnRep);
        /* v8.9.89: in the Arabic layout Next sits left of Play and Previous right of it (the icons are mirrored there); English keeps Previous | Play | Next */
        ctrlBar.appendChild(isRtlBar() ? btnNext : btnPrev);
        ctrlBar.appendChild(btnPlay);
        ctrlBar.appendChild(isRtlBar() ? btnPrev : btnNext);
        ctrlBar.appendChild(btnVolDn);
        ctrlBar.appendChild(btnVolUp);
        ctrlBar.appendChild(btnMore);
        rootEl.appendChild(ctrlBar);

        /* --- Modal Backdrop Overlay for Pickers --- */
        modalOverlay = document.createElement("div");
        modalOverlay.className = "qa-modal-box";
        modalOverlay.addEventListener("click", function (e) {
            if (e.target === modalOverlay) closeModal();
        });

        modalContent = document.createElement("div");
        modalContent.className = "qa-modal-inner";
        modalOverlay.appendChild(modalContent);
        rootEl.appendChild(modalOverlay);

        document.body.appendChild(rootEl);
        qaWatch(rootEl);
        return rootEl;
    }

    function renderHeader() {
        if (!btnSurah || !btnReciter) return;
        var sObj = getSurahObj(curSurah);
        var rObj = getReciterObj(curReciter);

        /* 2 Jan 2027 (main, separator rule): a dash right before a number reads as a minus or a stray mark.
           The type and the verse count are two facts, so they are separated by a comma. */
        var surahLabel = "سورة " + sObj.name_ar + " (" + sObj.type + "، " + toEastern(sObj.verses) + " آية)";
        btnSurah.querySelector(".qa-pill-txt").textContent = surahLabel;
        btnReciter.querySelector(".qa-pill-txt").textContent = rObj.name_ar;
    }

    var enSurahCache = {}, enSurahOrder = [], enLoading = {};
    /* v0.2.0: the English line under the ayah is bundled and offline. Translation by Talal Itani,
       ClearQuran.com, CC BY-ND 4.0 (credit on the options screen, the About screen and app/LICENSES.md).
       This replaced an online fetch of Saheeh International from QuranEnc, which could not be shipped. */
    function enLine(surah, ayah) {
        if (!showTafsir) return "";
        var c = enSurahCache[surah];
        if (c) return c[ayah] || "";
        if (!enLoading[surah]) {
            enLoading[surah] = true;
            var fin = function (ok) {
                qaTimeout(function () { enLoading[surah] = false; }, ok ? 0 : 20000);   /* a failed surah is retried after 20 s */
            };
            var enDone = function (d) {      /* v1.0.24: one body for a packed file and for an XHR */
                var src = d && d.ayahs, m = {}, k;
                if (src && typeof src === "object") {
                    for (k in src) if (Object.prototype.hasOwnProperty.call(src, k)) m[k] = String(src[k]);
                    enSurahCache[surah] = m; enSurahOrder.push(surah);
                    if (enSurahOrder.length > 3) delete enSurahCache[enSurahOrder.shift()];
                    fin(true);
                    if (isOpen && curSurah === surah) renderVerseArea();
                } else { fin(false); }
            };
            var enUrl = "data/tafsir-en/" + surah + ".json";
            if (APL.dataPack && APL.dataPack.has(enUrl)) { APL.dataPack.get(enUrl, function (e, d) { enDone(e ? null : d); }); return ""; }
            var xhr = new XMLHttpRequest();
            xhr.open("GET", enUrl, true);
            xhr.timeout = 8000;
            xhr.onload = function () {
                var d = null;
                try { d = JSON.parse(xhr.responseText); } catch (e0) { d = null; }
                enDone(d);
            };
            xhr.onerror = function () { fin(false); };
            xhr.ontimeout = function () { fin(false); };
            try { xhr.send(); } catch (e) { fin(false); }
        }
        return "";
    }

    function renderVerseArea() {
        if (!verseTextEl || !tafsirTextEl) return;
        if (widgetSlot) qaTimeout(placeWidget, 0);
        var key = curSurah + ":" + curAyah;
        var vText = verseCache[key] || "جاري تحميل نص الآية الكريمة…";
        var tText = tafsirCache[key] || "";
        /* v8.7.87: in English mode the line under the ayah is the English translation, never the Arabic tafsir.
           v0.2.0: the translation is a bundled file per surah (Talal Itani, ClearQuran.com), so it works offline;
           one file per surah is kept in memory, and until it is read the line is simply hidden. */
        var enMode = APL.lang !== "ar";
        if (enMode) { tText = enLine(curSurah, curAyah); tafsirTextEl.style.direction = "ltr"; tafsirTextEl.style.textAlign = "center"; }
        else { tafsirTextEl.style.direction = ""; tafsirTextEl.style.textAlign = ""; }

        var ayahSign = " ﴿" + toEastern(curAyah) + "﴾";
        verseTextEl.innerHTML = esc(vText) + '<span class="qa-ayah-sign">' + ayahSign + '</span>';

        if (enCreditEl) {
            if (enMode && showTafsir && tText) { enCreditEl.textContent = "Translation by Talal Itani, ClearQuran.com"; enCreditEl.style.display = "block"; }
            else { enCreditEl.style.display = "none"; enCreditEl.textContent = ""; }
        }
        if (showTafsir && tText) {
            tafsirTextEl.style.display = "block";
            tafsirTextEl.textContent = tText;
        } else if (!showTafsir || enMode) {
            tafsirTextEl.style.display = "none";
        } else {
            tafsirTextEl.style.display = "block";
            tafsirTextEl.textContent = "جاري تحميل التفسير…";
        }
        fitVerse();
        qaTimeout(fitVerse, 120);
    }
    /* v8.7.87: the card has a fixed height: a long ayah shrinks its own font to fit (never below 22 px; then the tafsir gives way) instead of growing the card and pushing the widget row away */
    function fitVerse() {
        if (!verseTextEl || !verseWrapEl || !isOpen) return;
        try {
            var fs = 38;
            verseTextEl.style.fontSize = fs + "px";
            tafsirTextEl.style.webkitLineClamp = "";
            while (fs > 22 && verseWrapEl.scrollHeight > verseWrapEl.clientHeight + 1) { fs -= 2; verseTextEl.style.fontSize = fs + "px"; }
            if (verseWrapEl.scrollHeight > verseWrapEl.clientHeight + 1) tafsirTextEl.style.webkitLineClamp = "1";
            if (verseWrapEl.scrollHeight > verseWrapEl.clientHeight + 1 && tafsirTextEl.style.display !== "none") { tafsirTextEl.style.display = "none"; }
        } catch (e) {}
    }

    function updateRadioPill() {
        if (!btnRadio || !APL.radio) return;
        var st = APL.radio.state();
        var isLive = st.playing;
        var isStart = st.starting;
        btnRadio.classList.toggle("is-active", isLive || isStart);
        var txt = btnRadio.querySelector(".qa-pill-txt");
        if (txt) {
            txt.textContent = isStart ? "جاري الاتصال…" : (isLive ? "إذاعة القرآن · مباشر" : "إذاعة القرآن");
        }
    }

    function updateControlsUI() {
        if (!btnPlay || !btnMode) return;

        if (isLoading) {
            btnPlay.innerHTML = '<div class="qa-spin"></div>';
        } else if (isPlaying) {
            btnPlay.innerHTML = '<svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
        } else {
            btnPlay.innerHTML = '<svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
        }

        btnMode.classList.toggle("is-active", curMode !== "off");
        var badge = btnMode.querySelector(".qa-badge");
        if (badge) {
            if (curMode === "repeat_verse") badge.textContent = "١";
            else if (curMode === "repeat_surah") badge.textContent = "س";
            else if (curMode === "continuous") badge.textContent = "∞";
            else badge.textContent = "";
        }
        if (btnTah) {
            var tOn = blockN(curMode) > 0, tS = btnTah.querySelector(".qa-tah-s"), tt2 = tahTimes();
            btnTah.classList.toggle("is-active", tOn);
            if (btnRep) {
                var rS2 = btnRep.querySelector(".qa-tah-s");
                btnRep.classList.toggle("is-active", tOn);
                if (rS2) rS2.textContent = tt2 ? timesTxt(tt2) : T("للأبد", "Always");
            }
            if (tS && tOn && (gapNow || linkRun)) { tS.textContent = gapNow ? T("ردّد الآن", "Your turn") : T("ربط", "Linking"); }
            else if (tS) tS.textContent = tOn ? (numT(blockN(curMode)) + (tt2 ? " · " + numT(Math.min(blockPass + 1, tt2)) + "/" + numT(tt2) : " · ∞")) : "";
        }
        updateRadioPill();
    }

    /* v8.7.93: the repeat count as its own button beside Memorise; same pref as the popup, so both stay in sync */
    function cycleTimes() {
        var opts = [0, 2, 3, 5, 7, 10, 15, 20], i = opts.indexOf(tahTimes());
        var n = opts[(i + 1) % opts.length];
        sys.setPref("quran_audio_times", n);
        blockPass = 0;
        updateControlsUI();
        if (APL.toast) APL.toast(n ? T("التكرار: ", "Repeats: ") + timesTxt(n) : T("التكرار: بلا توقف", "Repeats: until you stop it"), true);
    }

    function esc(s) {
        return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    /* Modal dialogs */
    function closeModal() {
        var wasBg = activeModal === "bg";
        activeModal = null;
        lpCancel(); lpItem = -1; lpFired = false;
        if (wasBg) applyBg();
        document.body.classList.remove("qa-modal-on");
        if (modalOverlay) modalOverlay.classList.remove("is-open");
        focusArea = "player";
        updateFocus();
    }

    function openSurahPicker() {
        activeModal = "surah";
        buildUI();
        modalContent.innerHTML = "";
        modalContent.className = "qa-modal-inner qa-modal-inner--rec qa-modal-inner--" + activeModal;
        document.body.classList.add("qa-modal-on");

        var head = document.createElement("div");
        head.className = "qa-modal-header";
        head.innerHTML = '<div><h3>اختر سورة من المصحف الشريف</h3><div class="qa-modal-subhead">تنقل بالأسهم واضغط OK للاختيار والاستماع</div></div><button type="button" class="qa-modal-x">إغلاق</button>';
        head.querySelector(".qa-modal-x").addEventListener("click", closeModal);
        modalContent.appendChild(head);

        var activeBanner = document.createElement("div");
        activeBanner.className = "qa-active-banner";
        activeBanner.id = "qa-surah-banner";
        activeBanner.innerHTML = '<div class="qa-ab-tag">السورة المحددة بالريموت:</div>' +
            '<div class="qa-ab-name" id="qa-sb-title"></div>' +
            '<div class="qa-ab-meta" id="qa-sb-meta"></div>' +
            '<div class="qa-ab-hint">اضغط زر [ OK ] لتشغيل السورة والاستماع فوراً ◀</div>';
        modalContent.appendChild(activeBanner);

        var list = document.createElement("div");
        list.className = "qa-surah-grid";
        surahPickList = rifatRec() ? SURAHS.filter(function (s) { return rifatHas(s.id); }) : SURAHS;   /* v8.9.9: Rifat offers only the 31 recorded surahs */

        for (var i = 0; i < surahPickList.length; i++) {
            (function (s) {
                var item = document.createElement("div");
                item.className = "qa-surah-item" + (s.id === curSurah ? " is-active" : "");
                item.tabIndex = 0;
                item.innerHTML = '<span class="qa-item-num">' + toEastern(s.id) + '</span><span class="qa-item-name">' + s.name_ar + '</span><span class="qa-item-meta">' + s.type + ' · ' + toEastern(s.verses) + ' آية</span>';
                item.addEventListener("click", function () {
                    curSurah = parseInt(s.id, 10) || 1;
                    curAyah = 1;
                    closeModal();
                    loadAndPlayCurrent();
                    if (APL.toast) APL.toast(APL.lang === "ar" ? "سورة " + s.name_ar : TX("Surah ") + NM(s), true);
                });
                list.appendChild(item);
            })(surahPickList[i]);
        }

        modalContent.appendChild(list);
        modalOverlay.classList.add("is-open");
        modalFocusIdx = 0;
        for (var fi = 0; fi < surahPickList.length; fi++) if (surahPickList[fi].id === curSurah) { modalFocusIdx = fi; break; }
        focusArea = "modal";
        scrollModalItemIntoView();
        qaTimeout(scrollModalItemIntoView, 60);
    }

    function openReciterPicker() {
        activeModal = "reciter";
        buildUI();
        modalContent.innerHTML = "";
        modalContent.className = "qa-modal-inner qa-modal-inner--rec qa-modal-inner--" + activeModal;
        document.body.classList.add("qa-modal-on");

        var head = document.createElement("div");
        head.className = "qa-modal-header";
        head.innerHTML = '<div><h3>' + T("اختر القارئ (" + toEastern(RECITERS.length) + " قارئ معتمد)", "Choose a reciter (" + RECITERS.length + " approved reciters)") + '</h3><div class="qa-modal-subhead">' + T("تنقل بالأسهم واضغط OK للاختيار والاستماع، واضغط OK مطولاً لإضافة القارئ للمفضلة ♥", "Move with the arrows, OK to choose and listen, long-press OK to favorite ♥") + '</div></div><button type="button" class="qa-modal-x">إغلاق</button>';
        head.querySelector(".qa-modal-x").addEventListener("click", closeModal);
        modalContent.appendChild(head);

        var activeBanner = document.createElement("div");
        activeBanner.className = "qa-active-banner";
        activeBanner.id = "qa-reciter-banner";
        activeBanner.innerHTML = '<div class="qa-ab-tag">القارئ المحدد بالريموت:</div>' +
            '<div class="qa-ab-name" id="qa-rb-title"></div>' +
            '<div class="qa-ab-meta" id="qa-rb-meta"></div>' +
            '<div class="qa-ab-hint">اضغط زر [ OK ] لتشغيل القارئ والاستماع فوراً ◀</div>';
        modalContent.appendChild(activeBanner);

        var list = document.createElement("div");
        list.className = "qa-reciter-grid";

        var curIdx = 0;
        for (var i = 0; i < RECITERS.length; i++) {
            if (RECITERS[i].key === curReciter) curIdx = i;
            (function (r, idx) {
                var item = document.createElement("div");
                item.className = "qa-reciter-item" + (r.key === curReciter ? " is-active" : "");
                item.tabIndex = 0;
                var isFav = favReciters.indexOf(r.key) !== -1;
                item.innerHTML = '<div class="qa-rec-info"><span class="qa-item-num">' + toEastern(idx + 1) + '</span><span class="qa-rec-name">' + r.name_ar + '</span>' + (r.rifat ? '<span class="qa-rec-badge">' + T("٣١ سورة فقط", "31 surahs only") + '</span>' : "") + '</div><button type="button" class="qa-fav' + (isFav ? " is-fav" : "") + '">♥</button>';
                item.addEventListener("click", function (e) {
                    if (e.target.classList.contains("qa-fav")) {
                        toggleFavReciter(r.key, e.target);
                        e.stopPropagation();
                        return;
                    }
                    curReciter = r.key;
                    sys.setPref("quran_audio_reciter", curReciter);
                    if (!r.rifat) sys.setPref("quran_audio_reciter_mushaf", r.key);   /* v8.9.9: the Mushaf keeps the last non-Rifat reciter */
                    closeModal();
                    renderHeader();
                    playCurrentAyah();
                    if (APL.toast) APL.toast(APL.lang === "ar" ? "القارئ: " + r.name_ar : TX("Reciter: ") + (r.name_en || r.name_ar), true);
                });
                list.appendChild(item);
            })(RECITERS[i], i);
        }

        modalContent.appendChild(list);
        modalOverlay.classList.add("is-open");
        try { if (APL.glassAfter) APL.glassAfter(null); } catch (eG) {}
        focusArea = "modal";
        modalFocusIdx = curIdx;
        scrollModalItemIntoView();
        qaTimeout(scrollModalItemIntoView, 60);
    }

    function toggleFavReciter(key, btn) {
        var idx = favReciters.indexOf(key);
        if (idx !== -1) {
            favReciters.splice(idx, 1);
            btn.classList.remove("is-fav");
        } else {
            favReciters.push(key);
            btn.classList.add("is-fav");
        }
        sys.setPref("quran_audio_fav_reciters", favReciters);
    }

    function openSearchModal() {
        activeModal = "search";
        buildUI();
        modalContent.innerHTML = "";
        modalContent.className = "qa-modal-inner qa-modal-inner--rec qa-modal-inner--" + activeModal;
        document.body.classList.add("qa-modal-on");

        var head = document.createElement("div");
        head.className = "qa-modal-header";
        head.innerHTML = '<h3>البحث الفوري في نصوص الآيات</h3><button type="button" class="qa-modal-x">إغلاق</button>';
        head.querySelector(".qa-modal-x").addEventListener("click", closeModal);
        modalContent.appendChild(head);

        var searchBox = document.createElement("div");
        searchBox.className = "qa-search-container";
        searchBox.innerHTML = '<input type="text" class="qa-search-inp" placeholder="اكتب كلمة أو جزءاً من الآية للبحث..." autofocus><div class="qa-search-results"></div>';
        modalContent.appendChild(searchBox);

        var inp = searchBox.querySelector(".qa-search-inp");
        var resList = searchBox.querySelector(".qa-search-results");

        inp.addEventListener("input", function () {
            if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(function () {
                var q = inp.value.trim();
                if (q.length < 2) {
                    resList.innerHTML = '<div class="qa-search-msg">أدخل كلمتين على الأقل لبدء البحث الفوري</div>';
                    return;
                }
                executeSearch(q, resList);
            }, 220);
        });

        modalOverlay.classList.add("is-open");
        focusArea = "modal";
        qaTimeout(function () { inp.focus(); }, 120);
    }

    function executeSearch(query, container) {
        if (!searchData || !metaData) {
            container.innerHTML = '<div class="qa-search-msg">جاري تحميل فهرس وبيانات البحث…</div>';
            if (searchInFlight) return;
            searchInFlight = true;
            var needed = 2;
            function checkDone() {
                needed--;
                if (needed === 0) {
                    searchInFlight = false;
                    if (searchData && metaData) executeSearch(query, container);
                    else container.innerHTML = '<div class="qa-search-msg">تعذر تحميل بيانات البحث — البحث محتاج تنزيل الفهرس مرة واحدة</div>';
                }
            }
            if (!searchData) {
                var searchDone = function (resp) {      /* v1.0.24: one body for a packed file and for an XHR */
                    if (resp && resp.search) {
                        searchData = resp.search;
                        normalizedSearchData = [];
                        for (var si = 0; si < searchData.length; si++) {
                            normalizedSearchData.push(normalizeArabic(searchData[si]));
                        }
                    }
                    checkDone();
                };
                if (APL.dataPack && APL.dataPack.has("data/quran/search.json")) {
                    APL.dataPack.get("data/quran/search.json", function (e, d) { searchDone(e ? null : d); });
                } else {
                    var xhrS = new XMLHttpRequest();
                    xhrS.open("GET", "data/quran/search.json", true);
                    xhrS.responseType = "json";
                    xhrS.onload = function () { searchDone(xhrS.status === 200 ? xhrS.response : null); };
                    xhrS.onerror = checkDone;
                    xhrS.timeout = 15000;
                    xhrS.ontimeout = checkDone;
                    xhrS.send();
                }
            } else {
                needed--;
            }
            if (!metaData) {
                var metaDone2 = function (resp) {
                    if (resp) { metaData = resp; }
                    checkDone();
                };
                if (APL.dataPack && APL.dataPack.has("data/quran/meta.json")) {
                    APL.dataPack.get("data/quran/meta.json", function (e, d) { metaDone2(e ? null : d); });
                } else {
                    var xhrM = new XMLHttpRequest();
                    xhrM.open("GET", "data/quran/meta.json", true);
                    xhrM.responseType = "json";
                    xhrM.onload = function () { metaDone2(xhrM.status === 200 ? xhrM.response : null); };
                    xhrM.onerror = checkDone;
                    xhrM.timeout = 15000;
                    xhrM.ontimeout = checkDone;
                    xhrM.send();
                }
            } else {
                needed--;
            }
            return;
        }

        if (!normalizedSearchData && searchData) {
            normalizedSearchData = [];
            for (var k = 0; k < searchData.length; k++) {
                normalizedSearchData.push(normalizeArabic(searchData[k]));
            }
        }

        var cleanQ = normalizeArabic(query);
        var matches = [];

        for (var i = 0; i < normalizedSearchData.length; i++) {
            if (normalizedSearchData[i].indexOf(cleanQ) !== -1) {
                var sId = 1, aId = 1;
                for (var s = 0; s < metaData.surahs.length; s++) {
                    var start = metaData.surahs[s][1];
                    var cnt = metaData.surahs[s][2];
                    if (start <= i && i < start + cnt) {
                        sId = s + 1;
                        aId = i - start + 1;
                        break;
                    }
                }
                matches.push({ surah: sId, ayah: aId, text: searchData[i] });
                if (matches.length >= 600) break;
            }
        }

        if (matches.length === 0) {
            container.innerHTML = '<div class="qa-search-msg">لم يتم العثور على نتائج مطابقة</div>';
            return;
        }

        /* v8.7.88: the first 30 matches show, but the ayah the listener is on always shows too (first, marked) when it matches, even if it is beyond the 30th */
        var shown = matches.slice(0, 30), curAt = -1, mm;
        for (mm = 0; mm < matches.length; mm++) if (matches[mm].surah === (parseInt(curSurah, 10) || 1) && matches[mm].ayah === (parseInt(curAyah, 10) || 1)) { curAt = mm; break; }
        if (curAt >= 30) shown.unshift(matches[curAt]);
        matches = shown;
        container.innerHTML = "";
        for (var m = 0; m < matches.length; m++) {
            (function (match) {
                var isCur = match.surah === (parseInt(curSurah, 10) || 1) && match.ayah === (parseInt(curAyah, 10) || 1);
                var row = document.createElement("div");
                row.className = "qa-sr-item" + (isCur ? " is-current" : "");
                row.tabIndex = 0;
                var sObj = getSurahObj(match.surah);
                row.innerHTML = '<div class="qa-sr-bar"><span class="qa-sr-name">سورة ' + sObj.name_ar + '</span><span class="qa-sr-num">الآية ' + toEastern(match.ayah) + (isCur ? (APL.lang !== "ar" ? " · current" : " · الحالية") : "") + '</span></div><div class="qa-sr-body">' + esc(match.text) + '</div>';
                row.addEventListener("click", function () {
                    curSurah = parseInt(match.surah, 10) || 1;
                    curAyah = parseInt(match.ayah, 10) || 1;
                    closeModal();
                    loadAndPlayCurrent();
                });
                container.appendChild(row);
            })(matches[m]);
        }
    }

    /* v8.7.92: Memorise (تحفيظ): start verse + block size + repeat count, then Start */
    function openTahfeez() {
        activeModal = "tahfeez";
        buildUI();
        var so = getSurahObj(parseInt(curSurah, 10) || 1), maxV = so.verses || 1;
        var st = Math.min(Math.max(parseInt(curAyah, 10) || 1, 1), maxV);
        var sizeV = blockN(curMode) || 3, timesV = tahTimes();
        modalContent.innerHTML = "";
        modalContent.className = "qa-modal-inner qa-modal-inner--rec qa-modal-inner--tahfeez";
        document.body.classList.add("qa-modal-on");
        var head = document.createElement("div");
        head.className = "qa-modal-header";
        head.innerHTML = '<h3>' + T("تحفيظ: تكرار مجموعة آيات", "Memorise: repeat a block of verses") + '</h3><button type="button" class="qa-modal-x">\u2715</button>';
        head.querySelector(".qa-modal-x").addEventListener("click", closeModal);
        modalContent.appendChild(head);
        var intro = document.createElement("div");
        intro.className = "qa-tah-intro";
        intro.textContent = T("اختار أول آية، وعدد الآيات، وكام مرة تتكرر.", "Choose the first verse, how many verses, and how many repeats.");
        modalContent.appendChild(intro);
        var sum = document.createElement("div");
        sum.className = "qa-tah-sum";
        modalContent.appendChild(sum);
        var opts = document.createElement("div");
        opts.className = "qa-more-list";
        function row(lbl, html) { var r = document.createElement("div"); r.className = "qa-more-row"; r.innerHTML = '<span class="qa-more-lbl">' + lbl + '</span>' + html; opts.appendChild(r); return r; }
        var rS = row(T("أول آية:", "First verse:"), '<div class="qa-spd-pills"><button type="button" class="qa-spd-btn" data-d="-10">−10</button><button type="button" class="qa-spd-btn" data-d="-1">−1</button><span class="qa-tah-val"></span><button type="button" class="qa-spd-btn" data-d="1">+1</button><button type="button" class="qa-spd-btn" data-d="10">+10</button></div>');
        var sizes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], sh = "";
        for (var a = 0; a < sizes.length; a++) sh += '<button type="button" class="qa-spd-btn" data-n="' + sizes[a] + '">' + (sizes[a] ? numT(sizes[a]) : T("إيقاف", "Off")) + '</button>';
        var rN = row(T("عدد الآيات:", "Number of verses:"), '<div class="qa-spd-pills">' + sh + '</div>');
        var times = [0, 2, 3, 5, 7, 10, 15, 20], th = "";
        for (var c = 0; c < times.length; c++) th += '<button type="button" class="qa-spd-btn" data-t="' + times[c] + '">' + (times[c] ? timesTxt(times[c]) : T("للأبد", "Always")) + '</button>';
        var rT = row(T("عدد مرات التكرار:", "Number of repeats:"), '<div class="qa-spd-pills">' + th + '</div>');
        var gaps = [0, "len", 3, 5, 6, 7, 9, 10], gh = "";
        for (var g = 0; g < gaps.length; g++) gh += '<button type="button" class="qa-spd-btn" data-g="' + gaps[g] + '">' + (gaps[g] === 0 ? T("بدون", "None") : (gaps[g] === "len" ? T("بقدر الآية", "As long as the verse") : numT(gaps[g]) + T(" ثواني", " sec"))) + '</button>';
        var rG = row(T("وقفة تردّد فيها بعد القارئ:", "Pause to repeat after the reciter:"), '<div class="qa-spd-pills">' + gh + '</div>');
        var rC = row(T("ربط المجموعة بالتي قبلها:", "Link each block to the one before:"), '<div class="qa-spd-pills"><button type="button" class="qa-spd-btn" data-c="0">' + T("لا", "No") + '</button><button type="button" class="qa-spd-btn" data-c="1">' + T("نعم", "Yes") + '</button></div>');
        var gapV = tahGap; if (gapV !== "len") gapV = parseFloat(gapV) > 0 ? parseFloat(gapV) : 0;
        var chainV = tahChain === true;
        function paint() {
            rS.querySelector(".qa-tah-val").textContent = T("الآية ", "Verse ") + numT(st) + T(" من ", " of ") + numT(maxV);
            var AR_ = APL.lang === "ar", en = Math.min(maxV, st + (sizeV || 1) - 1), rng = (en > st ? numT(st) + "\u2013" + numT(en) : numT(st));
            var tw = !timesV ? "" : (AR_ ? timesTxt(timesV) : timesV + " times");
            if (!sizeV) sum.textContent = T("التحفيظ متوقف، والتلاوة بتكمل عادي.", "Memorise is off. The recitation plays on as usual.");
            else sum.textContent = (en > st ? T("الآيات ", "Verses ") + rng.replace("\u2013", T(" إلى ", " to ")) : T("الآية ", "Verse ") + rng) + ": " + (timesV ? T("تتكرر ", "repeat ") + tw + T(" ثم تكمل", ", then continue") : T("تتكرر بلا توقف", "repeat until you stop it"));
            if (sizeV && gapV) sum.textContent += T(". بعد كل آية وقفة ", ". After each verse, a pause ") + (gapV === "len" ? T("بقدر الآية", "as long as the verse") : numT(gapV) + T(" ثواني", " sec")) + T(" تردّد فيها", " to repeat it");
            if (sizeV && chainV && timesV) sum.textContent += T(". وبعدها تُربط بالتي قبلها", ". Then it is linked to the previous block");
            var b = rN.querySelectorAll(".qa-spd-btn"), i;
            for (i = 0; i < b.length; i++) b[i].classList.toggle("is-on", Number(b[i].getAttribute("data-n")) === (sizeV || 0));
            b = rT.querySelectorAll(".qa-spd-btn");
            for (i = 0; i < b.length; i++) b[i].classList.toggle("is-on", Number(b[i].getAttribute("data-t")) === timesV);
            b = rG.querySelectorAll(".qa-spd-btn");
            for (i = 0; i < b.length; i++) b[i].classList.toggle("is-on", String(b[i].getAttribute("data-g")) === String(gapV));
            b = rC.querySelectorAll(".qa-spd-btn");
            for (i = 0; i < b.length; i++) b[i].classList.toggle("is-on", (b[i].getAttribute("data-c") === "1") === chainV);
        }
        var bs = rS.querySelectorAll(".qa-spd-btn"), k;
        for (k = 0; k < bs.length; k++) bs[k].addEventListener("click", function () { st = Math.min(maxV, Math.max(1, st + Number(this.getAttribute("data-d")))); paint(); });
        bs = rN.querySelectorAll(".qa-spd-btn");
        for (k = 0; k < bs.length; k++) bs[k].addEventListener("click", function () { sizeV = Number(this.getAttribute("data-n")); paint(); });
        bs = rT.querySelectorAll(".qa-spd-btn");
        for (k = 0; k < bs.length; k++) bs[k].addEventListener("click", function () { timesV = Number(this.getAttribute("data-t")); paint(); });
        bs = rG.querySelectorAll(".qa-spd-btn");
        for (k = 0; k < bs.length; k++) bs[k].addEventListener("click", function () { var v = this.getAttribute("data-g"); gapV = v === "len" ? "len" : Number(v); paint(); });
        bs = rC.querySelectorAll(".qa-spd-btn");
        for (k = 0; k < bs.length; k++) bs[k].addEventListener("click", function () { chainV = this.getAttribute("data-c") === "1"; paint(); });
        var doneRow = document.createElement("div");
        doneRow.style.cssText = "display:flex;justify-content:center;padding-top:10px";
        var go = document.createElement("button");
        go.type = "button";
        go.className = "qa-more-done-btn";
        go.textContent = T("ابدأ", "Start");
        go.addEventListener("click", function () {
            sys.setPref("quran_audio_times", timesV);
            tahGap = gapV; tahChain = chainV;
            closeModal();
            if (!sizeV) {
                curMode = "continuous"; sys.setPref("quran_audio_mode", curMode);
                updateControlsUI();
                if (APL.toast) APL.toast(T("تم إيقاف التحفيظ", "Memorisation is off"), true);
                return;
            }
            curMode = "block" + sizeV; sys.setPref("quran_audio_mode", curMode);
            blockStart = st; blockFirst = st; linkRun = null; blockSurah = parseInt(curSurah, 10) || 1; blockPass = 0;
            curAyah = st; sys.setPref("quran_audio_ayah", curAyah);
            updateControlsUI();
            if (APL.toast) APL.toast(T("تحفيظ: من الآية ", "Memorise: from verse ") + numT(st) + " \u00b7 " + numT(sizeV) + (timesV ? " \u00d7" + numT(timesV) : ""), true);
            loadAndPlayCurrent();
        });
        doneRow.appendChild(go);
        opts.appendChild(doneRow);
        modalContent.appendChild(opts);
        paint();
        modalOverlay.classList.add("is-open");
        focusArea = "modal";
        modalFocusIdx = modalContent.querySelectorAll(".qa-surah-item, .qa-reciter-item, .qa-sr-item, .qa-spd-btn, .qa-tgl, .qa-more-done-btn").length - 1;
        scrollModalItemIntoView();
    }

    /* v8.7.94: the listening page's own background: "" = its fixed picture, "home" = the same as Home, or one packaged picture */
    function bgPref() { var v = sys.pref("quran_bg"); return typeof v === "string" ? v : ""; }
    function bgUrlFor(v) {
        var W = APL.wallpapers, fixed = "images/quran-bg.webp";
        if (!v || !W) return fixed;
        if (v === "home") return (W.current && W.current()) || fixed;
        var l = W.list ? W.list() : [];
        for (var i = 0; i < l.length; i++) if (l[i].file.slice(-v.length) === v) return l[i].file;
        return fixed;
    }
    function applyBg(v) {
        if (v === undefined) v = bgPref();
        var u = bgUrlFor(v);
        if (overlayEl) {
            if (!v || u === "images/quran-bg.webp") overlayEl.style.removeProperty("background");
            else overlayEl.style.setProperty("background", "linear-gradient(to bottom, rgba(0,0,0,0.30), rgba(0,0,0,0.52)), url('" + String(u).replace(/'/g, "%27") + "') center / cover no-repeat, #0b0b0d", "important");
        }
        try { if (APL.glass && APL.glass.setSource) APL.glass.setSource(u); } catch (eG) {}
        return u;
    }
    function bgName(v) {
        if (!v) return T("ثابتة (الحالية)", "Fixed (current)");
        if (v === "home") return T("زي الرئيسية", "Same as Home");
        var c = APL.wallpapers && APL.wallpapers.choices ? APL.wallpapers.choices() : [];
        for (var i = 0; i < c.length; i++) if (c[i][0] === v) return c[i][1];
        return T("ثابتة (الحالية)", "Fixed (current)");
    }
    if (APL.wallpapers && APL.wallpapers.onChange) APL.wallpapers.onChange(function () { if (isOpen && bgPref() === "home" && activeModal !== "bg") applyBg(); });
    function openBgPicker() {
        activeModal = "bg";
        buildUI();
        modalContent.innerHTML = "";
        modalContent.className = "qa-modal-inner qa-modal-inner--rec qa-modal-inner--bg";
        document.body.classList.add("qa-modal-on");
        var head = document.createElement("div");
        head.className = "qa-modal-header";
        head.textContent = T("خلفية صفحة الاستماع", "Listening page background");
        modalContent.appendChild(head);
        var prev = document.createElement("div");
        prev.className = "qa-bg-prev";
        prev.innerHTML = '<div class="qa-bg-thumb"></div><div class="qa-bg-pname"></div>';
        modalContent.appendChild(prev);
        var list = document.createElement("div");
        list.className = "qa-bg-list";
        var W = APL.wallpapers, items = [["", bgName("")], ["home", bgName("home")]].concat(W && W.choices ? W.choices() : []), cur = bgPref();
        for (var i = 0; i < items.length; i++) {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "qa-spd-btn qa-bg-item" + (items[i][0] === cur ? " is-on" : "");
            b.setAttribute("data-bg", items[i][0]);
            b.textContent = items[i][1];
            b.addEventListener("click", function () {
                var v = this.getAttribute("data-bg");
                sys.setPref("quran_bg", v);
                if (APL.toast) APL.toast(bgName(v), true);
                closeModal();
            });
            list.appendChild(b);
        }
        modalContent.appendChild(list);
        var doneBtn = document.createElement("button");
        doneBtn.type = "button";
        doneBtn.className = "qa-more-done-btn";
        doneBtn.textContent = T("رجوع", "Back");
        doneBtn.addEventListener("click", closeModal);
        modalContent.appendChild(doneBtn);
        modalOverlay.classList.add("is-open");
        focusArea = "modal";
        modalFocusIdx = 0;
        for (i = 0; i < items.length; i++) if (items[i][0] === cur) { modalFocusIdx = i; break; }
        scrollModalItemIntoView();
    }
    function previewBg(v) {
        var u = applyBg(v), th = modalContent.querySelector(".qa-bg-thumb"), nm = modalContent.querySelector(".qa-bg-pname");
        if (th) th.style.backgroundImage = "url('" + String(u).replace(/'/g, "%27") + "')";
        if (nm) nm.textContent = bgName(v);
    }

    function applyNight() { var on = sys.pref("quran_night") === true; try { if (rootEl) rootEl.classList.toggle("qa-night", on); } catch (eN) {} try { document.body.classList.toggle("qa-night-on", on && !!(rootEl && rootEl.classList.contains("is-open"))); } catch (eB) {} }
    function openMoreOptions() {
        activeModal = "more";
        buildUI();
        modalContent.innerHTML = "";
        modalContent.className = "qa-modal-inner qa-modal-inner--rec qa-modal-inner--" + activeModal;
        document.body.classList.add("qa-modal-on");

        var head = document.createElement("div");
        head.className = "qa-modal-header";
        head.innerHTML = '<h3>خيارات مشغل القرآن الكريم</h3><button type="button" class="qa-modal-x">إغلاق</button>';
        head.querySelector(".qa-modal-x").addEventListener("click", closeModal);
        modalContent.appendChild(head);

        var opts = document.createElement("div");
        opts.className = "qa-more-list";

        /* v8.9.97: stop-the-recitation timer (separate from the TV sleep timer in the control center) */
        var slRow = document.createElement("div");
        slRow.className = "qa-more-row";
        var slOpts = [0, 15, 30, 45, 60], slHtml = "";
        for (var si = 0; si < slOpts.length; si++) {
            slHtml += '<button type="button" class="qa-spd-btn' + (slOpts[si] === qSleepMin ? ' is-on' : '') + '" data-sl="' + slOpts[si] + '">' + (slOpts[si] ? slOpts[si] + T(" د", " min") : T("بدون", "Off")) + '</button>';
        }
        slRow.innerHTML = '<span class="qa-more-lbl">' + T("إيقاف التلاوة بعد:", "Stop recitation after:") + '</span><div class="qa-spd-pills">' + slHtml + '</div>';
        var slBtns = slRow.querySelectorAll(".qa-spd-btn");
        for (var sj = 0; sj < slBtns.length; sj++) {
            slBtns[sj].addEventListener("click", function () {
                setQuranSleep(parseInt(this.getAttribute("data-sl"), 10) || 0);
                for (var k = 0; k < slBtns.length; k++) slBtns[k].classList.toggle("is-on", (parseInt(slBtns[k].getAttribute("data-sl"), 10) || 0) === qSleepMin);
            });
        }
        opts.appendChild(slRow);

        // Tafsir toggle
        var tfRow = document.createElement("div");
        tfRow.className = "qa-more-row";
        var tglBtn = document.createElement("button");
        tglBtn.type = "button";
        tglBtn.className = "qa-tgl" + (showTafsir ? " is-on" : "");
        tglBtn.textContent = showTafsir ? T("مفعّل", "On") : T("معطّل", "Off");
        tglBtn.addEventListener("click", function () {
            showTafsir = !showTafsir;
            sys.setPref("quran_audio_tafsir", showTafsir);
            tglBtn.className = "qa-tgl" + (showTafsir ? " is-on" : "");
            tglBtn.textContent = showTafsir ? T("مفعّل", "On") : T("معطّل", "Off");
            renderVerseArea();
            if (APL.toast) APL.toast(APL.lang === "ar" ? (showTafsir ? "تم تفعيل التفسير" : "تم إخفاء التفسير") : TX(showTafsir ? "English translation is on" : "English translation is hidden"), true);
        });
        var tfLbl = document.createElement("span");
        tfLbl.className = "qa-more-lbl";
        tfLbl.textContent = "إظهار التفسير أسفل الآية:";
        if (APL.lang !== "ar") tfLbl.textContent = "Show the English translation under the verse:";
        tfRow.appendChild(tfLbl);
        tfRow.appendChild(tglBtn);
        opts.appendChild(tfRow);

        /* v8.9.96 (his 50703800): the recitation keeps playing in the background by default; this switch turns that off when he wants */
        var bgRow = document.createElement("div");
        bgRow.className = "qa-more-row";
        var bgTgl = document.createElement("button");
        bgTgl.type = "button";
        function bgPaint() { var on = sys.pref("quran_bg_playback") === true; bgTgl.className = "qa-tgl" + (on ? " is-on" : ""); bgTgl.textContent = on ? T("مفعّل", "On") : T("معطّل", "Off"); }
        bgPaint();
        bgTgl.addEventListener("click", function () {
            sys.setPref("quran_bg_playback", sys.pref("quran_bg_playback") !== true);
            bgPaint(); paintBgBtn();
            if (APL.toast) APL.toast(sys.pref("quran_bg_playback") === true ? T("التلاوة هتكمل في الخلفية", "Recitation keeps playing in the background") : T("التلاوة هتقف لما تخرج من اللانشر", "Recitation stops when you leave the launcher"), true);
        });
        var bgLbl = document.createElement("span");
        bgLbl.className = "qa-more-lbl";
        bgLbl.textContent = T("تشغيل التلاوة في الخلفية:", "Keep playing in the background:");
        bgRow.appendChild(bgLbl);
        bgRow.appendChild(bgTgl);
        opts.appendChild(bgRow);
        /* v8.9.97 (his 52061180): night listening mode. Dims the page and warms the verse text so the screen is easy on the eyes in a dark room; playback is untouched. */
        var ngRow = document.createElement("div");
        ngRow.className = "qa-more-row";
        var ngTgl = document.createElement("button");
        ngTgl.type = "button";
        function ngPaint() { var on = sys.pref("quran_night") === true; ngTgl.className = "qa-tgl" + (on ? " is-on" : ""); ngTgl.textContent = on ? T("مفعّل", "On") : T("معطّل", "Off"); }
        ngPaint();
        ngTgl.addEventListener("click", function () {
            sys.setPref("quran_night", sys.pref("quran_night") !== true);
            ngPaint(); applyNight();
            if (APL.toast) APL.toast(sys.pref("quran_night") === true ? T("وضع الاستماع الليلي شغّال", "Night listening mode is on") : T("وضع الاستماع الليلي مقفول", "Night listening mode is off"), true);
        });
        var ngLbl = document.createElement("span");
        ngLbl.className = "qa-more-lbl";
        ngLbl.textContent = T("وضع الاستماع الليلي (شاشة هادية):", "Night listening mode (dimmed screen):");
        ngRow.appendChild(ngLbl);
        ngRow.appendChild(ngTgl);
        opts.appendChild(ngRow);
        if (APL.lang === "ar") {
            /* v8.9.85: the tafsir under the ayah is al-Muyassar by default; al-Saadi (full, local) is the long option */
            var crAr = document.createElement("div");
            crAr.className = "qa-more-credit";
            var kindCredit = function () {
                return tafsirKind() === "saadi"
                    ? "التفسير المطوّل: تيسير الكريم الرحمن في تفسير كلام المنان للسعدي، محفوظ محلياً على الجهاز."
                    : "التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف (موسوعة القرآن الكريم)، محفوظ محلياً على الجهاز.";
            };
            var kindRow = document.createElement("div");
            kindRow.className = "qa-more-row";
            var kindLbl = document.createElement("span");
            kindLbl.className = "qa-more-lbl";
            kindLbl.textContent = "التفسير:";
            kindRow.appendChild(kindLbl);
            var kindWrap = document.createElement("div");
            kindWrap.className = "qa-spd-pills";
            var kindDefs = [["muyassar", "الميسر (مختصر)"], ["saadi", "السعدي (مطوّل)"]];
            var kindBtns = [];
            kindDefs.forEach(function (kd) {
                var b = document.createElement("button");
                b.type = "button";
                b.className = "qa-spd-btn" + (tafsirKind() === kd[0] ? " is-on" : "");
                b.textContent = kd[1];
                b.addEventListener("click", function () {
                    sys.setPref("quran_audio_tafsir_kind", kd[0]);
                    tafsirCache = {}; tafsirAyahOrder = [];   /* the per-ayah cache holds the other tafsir's text */
                    for (var kb = 0; kb < kindBtns.length; kb++) kindBtns[kb].classList.toggle("is-on", kindBtns[kb] === b);
                    crAr.textContent = kindCredit();
                    if (curSurah) { loadVerseData(curSurah, curAyah, function () { renderVerseArea(); }); }
                    if (APL.toast) APL.toast("التفسير: " + kd[1], true);
                });
                kindBtns.push(b);
                kindWrap.appendChild(b);
            });
            kindRow.appendChild(kindWrap);
            opts.appendChild(kindRow);
            crAr.textContent = kindCredit();
            opts.appendChild(crAr);
        }
        if (APL.lang !== "ar") {
            var crNote = document.createElement("div");
            crNote.className = "qa-more-credit";
            crNote.textContent = "English translation: The Qur'an in English, Translation by Talal Itani, ClearQuran.com (Allah Edition), licensed CC BY-ND 4.0. The wording is unchanged and the text is stored in the app, so it works offline. The verse tafsir window shows the same translation; Tafsir al-Saadi (Arabic) is also on the device.";
            opts.appendChild(crNote);
        }

        var bgRow = document.createElement("div");
        bgRow.className = "qa-more-row";
        var bgLbl = document.createElement("span");
        bgLbl.className = "qa-more-lbl";
        bgLbl.textContent = T("الخلفية:", "Background:");
        var bgBtn = document.createElement("button");
        bgBtn.type = "button";
        bgBtn.className = "qa-tgl is-on qa-bg-open";
        bgBtn.textContent = bgName(bgPref());
        bgBtn.addEventListener("click", openBgPicker);
        bgRow.appendChild(bgLbl);
        bgRow.appendChild(bgBtn);
        opts.appendChild(bgRow);

        // Done button row
        var doneRow = document.createElement("div");
        doneRow.style.display = "flex";
        doneRow.style.justifyContent = "center";
        doneRow.style.paddingTop = "10px";
        var doneBtn = document.createElement("button");
        doneBtn.type = "button";
        doneBtn.className = "qa-more-done-btn";
        doneBtn.textContent = T("حفظ وإغلاق", "Save and close");
        doneBtn.addEventListener("click", closeModal);
        doneRow.appendChild(doneBtn);
        opts.appendChild(doneRow);

        modalContent.appendChild(opts);
        modalOverlay.classList.add("is-open");
        focusArea = "modal";

        var spdBtns = opts.querySelectorAll(".qa-spd-btn");
        modalFocusIdx = 1;
        for (var b = 0; b < spdBtns.length; b++) {
            if (spdBtns[b].classList.contains("is-on")) {
                modalFocusIdx = b;
                break;
            }
        }

        scrollModalItemIntoView();
    }

    /* TV Remote Navigation Handler */
    function onKeyDown(e) {
        if (!isOpen) return;

        var code = e.keyCode;

        // Volume Up, Volume Down, Mute: pass directly to system without blocking!
        if (code === 447 || code === 448 || code === 449) {
            return;
        }

        // Block propagation so background launcher / prayer screen NEVER receives keys while this window is open
        if (e.stopPropagation) e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();

        var tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : "";
        var isInput = tag === "INPUT" || tag === "TEXTAREA";

        if (isInput) {
            // Space (32) and Backspace (8) belong to text editing: never intercept them!
            if (code === 32 || code === 8) {
                return;
            }
            // Down Arrow (40): move from input field to first search result item
            if (code === 40 || code === (K && K.DOWN)) {
                var items = modalContent.querySelectorAll(".qa-sr-item");
                if (items && items.length > 0) {
                    e.target.blur();
                    modalFocusIdx = 0;
                    scrollModalItemIntoView();
                    e.preventDefault();
                    if (e.stopPropagation) e.stopPropagation();
                    return;
                }
            }
            // Enter key (13): finish typing and jump into search results
            if (code === 13 || code === (K && K.ENTER)) {
                var firstItem = modalContent.querySelector(".qa-sr-item");
                if (firstItem) {
                    e.target.blur();
                    modalFocusIdx = 0;
                    scrollModalItemIntoView();
                    e.preventDefault();
                    if (e.stopPropagation) e.stopPropagation();
                    return;
                }
            }
            // Return / Back key: first press blurs input (dismisses on-screen keyboard); second press closes modal
            if (code === (K && K.RETURN) || code === (K && K.ESC) || code === 27 || code === 10009) {
                if (document.activeElement === e.target) {
                    e.target.blur();
                    e.preventDefault();
                    if (e.stopPropagation) e.stopPropagation();
                    return;
                }
                if (activeModal) closeModal();
                else closePage();
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                return;
            }
            // Let normal character typing pass
            return;
        }

        // Global Media keys
        // Play / Pause / Toggle
        if (code === (K && K.MEDIA_PLAY) || code === (K && K.MEDIA_PLAY_PAUSE) || code === 415 || code === 10252 || code === 19 /* Pause */ || code === 32 /* Space */ || code === 463) {
            togglePlay();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            return;
        }
        // Stop key (413): pauses and resets audio without dismissing the player UI
        if (code === (K && K.MEDIA_STOP) || code === 413) {
            if (endedAdvanceTimer) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
            wasPlayingBeforeAlert = false;
            if (audioEl) {
                pauseEl();
                try { audioEl.currentTime = 0; } catch (eStop) {}
            }
            isPlaying = false;
            isLoading = false;
            updateControlsUI();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            return;
        }
        // Fast-Forward / Next
        if (code === (K && K.MEDIA_FAST_FORWARD) || code === 417) {
            stepAyah(1);
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            return;
        }
        // Rewind / Prev
        if (code === (K && K.MEDIA_REWIND) || code === 412) {
            stepAyah(-1);
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            return;
        }

        // Back / Return key
        if (code === (K && K.RETURN) || code === (K && K.ESC) || code === 27 || code === 10009 || code === 8) {
            if (activeModal) {
                closeModal();
            } else {
                closePage();
            }
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            return;
        }

        /* v8.9.9 reciter picker: OK activates on key-UP; holding OK 600ms toggles the favorite instead.
           The owner's remote sends no keyup, so a press alone never chose a reciter (measured: one OK
           keydown left the picker open with 43 rows and the current reciter unchanged). The press now
           chooses on its own after 420ms unless a repeat arrives first, which marks a hold and leaves the
           600ms favorite timer to do its work. A remote that does send keyup still chooses on the keyup. */
        if (activeModal === "reciter") {
            var lpEnter = (code === 13 || code === 65385 || code === 29443 || code === (K && K.ENTER));
            if (lpEnter) {
                if (e.repeat) {
                    pickCancel();
                } else {
                    lpCancel();
                    pickCancel();
                    lpFired = false;
                    lpItem = modalFocusIdx;
                    pickTimer = setTimeout(function () {
                        pickTimer = null;
                        if (lpFired) return;
                        var rows = modalContent.querySelectorAll(".qa-reciter-item");
                        if (rows && rows[lpItem]) rows[lpItem].click();
                        lpItem = -1;
                    }, 420);
                    lpTimer = setTimeout(function () {
                        lpTimer = null;
                        lpFired = true;
                        var items = modalContent.querySelectorAll(".qa-reciter-item");
                        var it = items && items[lpItem];
                        if (it && RECITERS[lpItem]) {
                            var fav = it.querySelector(".qa-fav");
                            toggleFavReciter(RECITERS[lpItem].key, fav);
                            var on = fav && fav.classList.contains("is-fav");
                            if (APL.toast) APL.toast(on ? T("أُضيف إلى المفضلة ♥", "Added to favorites ♥") : T("أُزيل من المفضلة", "Removed from favorites"), true);
                        }
                    }, 600);
                }
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                return;
            }
        }

        if (activeModal) {
            handleModalNavigation(code, e);
            return;
        }

        if (code === (K && K.LEFT) || code === 37) {
            if (focusArea === "player") {
                // LTR player order: Mode(0) -> Prev(1) -> Play(2) -> Next(3) -> More(4)
                focusIdx = Math.max(0, focusIdx - 1);
                updateFocus();
            } else if (focusArea === "top") {
                // RTL top bar: Search(0, right) -> Reciter(1) -> Surah(2) -> Radio(3, left)
                topFocusIdx = Math.min(3, topFocusIdx + 1);
                updateFocus();
            }
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else if (code === (K && K.RIGHT) || code === 39) {
            if (focusArea === "player") {
                focusIdx = Math.min(9, focusIdx + 1);
                updateFocus();
            } else if (focusArea === "top") {
                topFocusIdx = Math.max(0, topFocusIdx - 1);
                updateFocus();
            }
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else if (code === (K && K.UP) || code === 38) {
            if (focusArea === "bar") {
                /* 14 Dec 2026 (owner): Up from the bar comes back to the button the viewer left, not to the top bar
                   and not to the first button of the row (measured before: 12 -> 0). */
                focusArea = "player";
                if (typeof qaLastPlayerIdx === "number" && qaLastPlayerIdx >= 0) focusIdx = qaLastPlayerIdx;
                updateFocus();
            } else if (focusArea === "player") {
                focusArea = "top";
                if (focusIdx <= 0) topFocusIdx = 3; // Mode -> Radio (left)
                else if (focusIdx <= 4) topFocusIdx = 2; // Memorise/Repeats/Prev/Play -> Surah
                else if (focusIdx <= 5) topFocusIdx = 1; // Next -> Reciter
                else topFocusIdx = 0; // Speed/More -> Search (right)
                updateFocus();
            }
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else if (code === (K && K.DOWN) || code === 40) {
            if (focusArea === "top") {
                focusArea = "player";
                if (topFocusIdx === 3) focusIdx = 0; // Radio -> Mode
                else if (topFocusIdx === 2) focusIdx = 3; // Surah -> Prev
                else if (topFocusIdx === 1) focusIdx = 4; // Reciter -> Play
                else focusIdx = 6; // Search -> Background
                updateFocus();
            } else if (focusArea === "player") {
                /* 14 Dec 2026 (owner, measured): Down on the player row did nothing at all - the bar under this
                   page could not be reached with the arrow, and the page read as a dead end. It goes to the bar's
                   FIRST button, the rule every other screen follows, and Up comes back to the row. */
                try { qaSync(); } catch (eS2) {}
                var fb = -1, bi;
                for (bi = 0; bi < qaNav.tiles.length; bi++) {
                    var bt = qaNav.tiles[bi];
                    if (bt && bt.closest && bt.closest(".ah-nav")) { fb = bi; break; }
                }
                if (fb >= 0) { qaLastPlayerIdx = focusIdx; focusArea = "bar"; qaNav.focus(fb); }
            }
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else {
            var isEnterKey = (code === 13 || code === 65385 || code === 29443 || code === (K && K.ENTER));
            if (isEnterKey) {
                if (pillTarget()) pillPress(); else activateFocusedItem();
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
        }
    }

    var qaLastPlayerIdx = -1;   /* the player button the cursor left when it went down to the bar */
    var surahPickList = null;   /* the surah picker's current rows (31 for Muhammad Rifat, otherwise all 114) */

    /* keyup completes the reciter picker's OK press: a short press chooses the reciter, a long one already favorited */
    function onKeyUp(e) {
        if (!isOpen) return;
        var code = e.keyCode;
        /* the reciter pill: held past the boundary favourites it, anything shorter opens the picker */
        var pillEnter = (code === 13 || code === 65385 || code === 29443 || code === (K && K.ENTER));
        if (pillEnter && pillDownAt && !activeModal) {
            var heldMs = Date.now() - pillDownAt;
            pillCancel();
            pillDownAt = 0; pillLastAt = 0;
            if (heldMs >= 500) pillFavToggle(); else pillShortAction();
            return;
        }
        if (activeModal !== "reciter") { lpCancel(); pickCancel(); return; }
        var lpEnter = (code === 13 || code === 65385 || code === 29443 || code === (K && K.ENTER));
        if (!lpEnter) return;
        pickCancel();
        if (lpTimer) {
            lpCancel();
            if (!lpFired && lpItem >= 0) {
                var items = modalContent.querySelectorAll(".qa-reciter-item");
                if (items && items[lpItem]) items[lpItem].click();
            }
            lpItem = -1;
        }
        e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
    }

    /* Programmatic scrolling guaranteeing 100% visible movement on TV */
    function handleModalNavigation(code, e) {
        /* v8.9.97: "forward" follows the layout: LEFT in RTL (Arabic), RIGHT in LTR (English); the same rule as the player row */
        var rtlM = isRtlBar(), isLeft = (code === (K && K.LEFT) || code === 37), isRight = (code === (K && K.RIGHT) || code === 39);
        var isFwd = rtlM ? isLeft : isRight, isBack = rtlM ? isRight : isLeft;
        var items = modalContent.querySelectorAll(".qa-surah-item, .qa-reciter-item, .qa-sr-item, .qa-spd-btn, .qa-tgl, .qa-more-done-btn");
        if (!items || !items.length) return;

        if (activeModal === "more") {
            var nP = modalContent.querySelectorAll("[data-sl]").length, nI = items.length;
            if (code === (K && K.DOWN) || code === 40) {
                if (modalFocusIdx < nP) modalFocusIdx = nP;   /* stop-timer pills -> first toggle */
                else modalFocusIdx = Math.min(nI - 1, modalFocusIdx + 1);
                scrollModalItemIntoView();
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                return;
            } else if (code === (K && K.UP) || code === 38) {
                if (modalFocusIdx > nP) modalFocusIdx--;
                else if (modalFocusIdx === nP) {
                    var spdBtns = modalContent.querySelectorAll(".qa-spd-btn");
                    var targetIdx = 1;
                    for (var b = 0; b < spdBtns.length; b++) {
                        if (spdBtns[b].classList.contains("is-on")) {
                            targetIdx = b;
                            break;
                        }
                    }
                    modalFocusIdx = targetIdx;
                }
                scrollModalItemIntoView();
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                return;
            } else if (isFwd) {
                if (modalFocusIdx < nP - 1) {
                    modalFocusIdx++;
                    scrollModalItemIntoView();
                }
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                return;
            } else if (isBack) {
                if (modalFocusIdx > 0 && modalFocusIdx < nP) {
                    modalFocusIdx--;
                    scrollModalItemIntoView();
                }
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
                return;
            } else {
                var isEnter = (code === 13 || code === 65385 || code === 29443 || code === (K && K.ENTER));
                if (isEnter) {
                    if (items[modalFocusIdx]) items[modalFocusIdx].click();
                    e.preventDefault();
                    if (e.stopPropagation) e.stopPropagation();
                    return;
                }
            }
        }

        if (activeModal === "tahfeez" && (code === 40 || code === 38)) {
            /* up and down move between the rows, to the button nearest in position */
            var tItems = modalContent.querySelectorAll(".qa-spd-btn, .qa-more-done-btn"), rowsT = [], rk = [], q, cur = modalFocusIdx;
            for (q = 0; q < tItems.length; q++) {
                var rw = tItems[q].closest ? (tItems[q].closest(".qa-more-row") || tItems[q].parentNode) : tItems[q].parentNode.parentNode;
                var ri = rowsT.indexOf(rw); if (ri < 0) { rowsT.push(rw); ri = rowsT.length - 1; }
                rk.push(ri);
            }
            var tr = rk[cur] + (code === 40 ? 1 : -1);
            if (tr >= 0 && tr < rowsT.length) {
                var cx0 = tItems[cur].getBoundingClientRect(), mx = cx0.left + cx0.width / 2, bq = -1, bdd = 1e9;
                for (q = 0; q < tItems.length; q++) {
                    if (rk[q] !== tr) continue;
                    var rr = tItems[q].getBoundingClientRect(), dd = Math.abs(rr.left + rr.width / 2 - mx);
                    if (dd < bdd) { bdd = dd; bq = q; }
                }
                if (bq >= 0) modalFocusIdx = bq;
            }
            scrollModalItemIntoView();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
            return;
        }
        var step = (activeModal === "surah" ? 4 : (activeModal === "reciter" ? 2 : 1));

        if (code === (K && K.DOWN) || code === 40) {
            modalFocusIdx = Math.min(items.length - 1, modalFocusIdx + step);
            scrollModalItemIntoView();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else if (code === (K && K.UP) || code === 38) {
            modalFocusIdx = Math.max(0, modalFocusIdx - step);
            scrollModalItemIntoView();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else if (isFwd) {
            modalFocusIdx = Math.min(items.length - 1, modalFocusIdx + 1);
            scrollModalItemIntoView();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else if (isBack) {
            modalFocusIdx = Math.max(0, modalFocusIdx - 1);
            scrollModalItemIntoView();
            e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        } else {
            var isEnter = (code === 13 || code === 65385 || code === 29443 || code === (K && K.ENTER) || code === (K && K.MEDIA_PLAY) || code === (K && K.MEDIA_PLAY_PAUSE));
            if (isEnter) {
                if (items[modalFocusIdx]) items[modalFocusIdx].click();
                e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
        }
    }

    function scrollModalItemIntoView() {
        var items = modalContent.querySelectorAll(".qa-surah-item, .qa-reciter-item, .qa-sr-item, .qa-spd-btn, .qa-tgl, .qa-more-done-btn");
        if (!items || !items.length) return;

        if (modalFocusIdx < 0) modalFocusIdx = 0;
        if (modalFocusIdx >= items.length) modalFocusIdx = items.length - 1;

        var targetItem = items[modalFocusIdx];
        if (!targetItem) return;
        for (var i = 0; i < items.length; i++) items[i].classList.remove("is-focused");
        markAudioFocus(targetItem);

        try {
            targetItem.focus();
        } catch (e) {}

        if (activeModal === "bg" && targetItem.getAttribute("data-bg") !== null) previewBg(targetItem.getAttribute("data-bg"));
        // Update live banner for active modal
        if (activeModal === "surah") {
            var s = (surahPickList || SURAHS)[modalFocusIdx];
            if (s) {
                var sTitle = document.getElementById("qa-sb-title");
                var sMeta = document.getElementById("qa-sb-meta");
                if (sTitle) sTitle.textContent = APL.lang === "ar" ? "سورة " + s.name_ar : TX("Surah ") + NM(s);
                if (sMeta) {
                    if (rifatRec()) {
                        sMeta.textContent = APL.lang === "ar"
                            ? "سورة " + toEastern(s.id) + " من " + toEastern(RIFAT_SURAHS.length) + " سورة متاحة · " + s.type + " · " + toEastern(s.verses) + " آية"
                            : "Surah " + s.id + " of " + RIFAT_SURAHS.length + " available · " + (s.type === "مكية" ? "Meccan" : "Medinan") + " · " + s.verses + " verses";
                    } else {
                        sMeta.textContent = "رقم " + toEastern(s.id) + " من ١١٤ · " + s.type + " · " + toEastern(s.verses) + " آية";
                    }
                }
            }
        } else if (activeModal === "reciter") {
            var r = RECITERS[modalFocusIdx];
            if (r) {
                var rTitle = document.getElementById("qa-rb-title");
                var rMeta = document.getElementById("qa-rb-meta");
                if (rTitle) rTitle.textContent = APL.lang === "ar" ? r.name_ar : (r.name_en || r.name_ar);
                if (rMeta) rMeta.textContent = T("القارئ رقم " + toEastern(modalFocusIdx + 1) + " من " + toEastern(RECITERS.length) + " قارئاً معتمداً", "Reciter no. " + (modalFocusIdx + 1) + " of " + RECITERS.length + " approved reciters");
            }
        }

        // Direct programmatic scroll on the scrolling container
        var container = modalContent.querySelector(".qa-surah-grid, .qa-reciter-grid, .qa-search-results");
        if (container) {
            try {
                var cRect = container.getBoundingClientRect();
                var tRect = targetItem.getBoundingClientRect();
                var diff = tRect.top - cRect.top;
                var delta = diff - (container.clientHeight / 2) + (targetItem.offsetHeight / 2);
                container.scrollTop += delta;
            } catch (err) {
                var itemTop = targetItem.offsetTop;
                var itemH = targetItem.offsetHeight || 55;
                var contH = container.clientHeight || 480;
                var desiredScroll = itemTop - (contH / 2) + (itemH / 2);
                if (desiredScroll < 0) desiredScroll = 0;
                container.scrollTop = desiredScroll;
            }
        }

        // Native scrollIntoView fallback
        if (typeof targetItem.scrollIntoViewIfNeeded === "function") {
            try { targetItem.scrollIntoViewIfNeeded(true); } catch (e) {}
        } else if (typeof targetItem.scrollIntoView === "function") {
            try {
                targetItem.scrollIntoView({ block: "center", behavior: "auto" });
            } catch (e) {
                try { targetItem.scrollIntoView(false); } catch (e2) {}
            }
        }
    }

    function markAudioFocus(el) {
        /* Use the same ring owner as Home and the Mushaf, even though the player handles its own keys. */
        if (APL.setFocus) APL.setFocus(el);
        else el.classList.add("is-focused");
    }
    function clearAudioFocus() {
        [rootEl, modalOverlay].forEach(function (container) {
            if (!container) return;
            var rings = container.querySelectorAll(".is-focused");
            for (var i = 0; i < rings.length; i++) rings[i].classList.remove("is-focused");
        });
    }
    function updateFocus() {
        if (!rootEl) return;
        var allBtns = rootEl.querySelectorAll(".qa-pill, .qa-btn");
        for (var i = 0; i < allBtns.length; i++) allBtns[i].classList.remove("is-focused");

        if (focusArea === "top") {
            // 0=search (right), 1=reciter (center-right), 2=surah (center-left), 3=radio (left)
            var topBtns = [btnSearch, btnReciter, btnSurah, btnRadio];
            if (topBtns[topFocusIdx]) {
                markAudioFocus(topBtns[topFocusIdx]);
                try { topBtns[topFocusIdx].focus(); } catch (e) {}
            }
        } else if (focusArea === "player") {
            var playerBtns = [btnMode, btnTah, btnRep, isRtlBar() ? btnNext : btnPrev, btnPlay, isRtlBar() ? btnPrev : btnNext, btnVolDn, btnVolUp, btnMore];
            if (playerBtns[focusIdx]) {
                markAudioFocus(playerBtns[focusIdx]);
                try { playerBtns[focusIdx].focus(); } catch (e) {}
            }
        }
        /* the tile list follows the ring: whichever control is focused is the one the nav reports */
        try { qaSync(); } catch (eQ) {}
    }

    function activateFocusedItem() {
        if (focusArea === "top") {
            var topBtns = [btnSearch, btnReciter, btnSurah, btnRadio];
            if (topBtns[topFocusIdx]) topBtns[topFocusIdx].click();
        } else if (focusArea === "player") {
            var playerBtns = [btnMode, btnTah, btnRep, isRtlBar() ? btnNext : btnPrev, btnPlay, isRtlBar() ? btnPrev : btnNext, btnVolDn, btnVolUp, btnMore];
            if (playerBtns[focusIdx]) playerBtns[focusIdx].click();
        }
    }

    /* Open / Close Page */
    /* v8.7.14: the full-screen prayer widget under the player card (same widget as the Home "full view"), refreshed while the page is open */
    var widgetSlot = null;
    function placeWidget() {
        if (!widgetSlot || !rootEl) return;
        try {
            /* v8.7.86: the slot sits under the card, takes the height its panes need, and is scaled down to fit above the bottom edge (never clipped) */
            var r = rootEl.getBoundingClientRect(), kk = (document.body.offsetWidth ? document.body.getBoundingClientRect().width / document.body.offsetWidth : 1) || 1, vh = (window.innerHeight || document.documentElement.clientHeight) / kk;
            r = { bottom: r.bottom / kk };
            var node = widgetSlot.firstChild, top = Math.round(r.bottom + 24), margin = Math.round(vh * 0.03);
            /* v8.7.89: the transform is no longer reset to "none" before measuring (offsetHeight ignores transforms): the reset and the later
               re-scale made the widget jump between two sizes every time it was rebuilt, which the TV showed as shaking. Only changed values are written. */
            if (widgetSlot.style.top !== top + "px") widgetSlot.style.top = top + "px";
            var h = node ? node.offsetHeight : 0, room = vh - margin - top;
            if (h > 0 && room > 0) {
                /* 13 Dec 2026 (owner): the cap was 0.85, so the whole strip was drawn at 85% and every 28px
                   inside it reached the screen as 23.8px - measured. It is allowed its full size now, and is
                   only scaled when it genuinely does not fit above the bottom edge. */
                var sc = Math.min(1, room / h);
                var tf = "scale(" + sc.toFixed(3) + ")";
                widgetSlot.style.transformOrigin = "50% 0";
                if (widgetSlot.style.transform !== tf) widgetSlot.style.transform = tf;
            }
        } catch (e) {}
    }
    /* v8.9.93: on the TV (Chromium 76) text painted with a gradient clipped to the glyphs (background-clip:text) plus a drop-shadow filter can paint a dark box.
       Inside the widget under the listening card every such text gets a plain solid colour (the middle of its own gradient) and no filter. */
    function mixCol(a, b) {
        var m = function (c) { var x = String(c).match(/[\d.]+/g); return x ? [+x[0], +x[1], +x[2]] : null; }, p = m(a), q = m(b);
        if (!p || !q) return p ? a : b;
        return "rgb(" + Math.round((p[0] + q[0]) / 2) + "," + Math.round((p[1] + q[1]) / 2) + "," + Math.round((p[2] + q[2]) / 2) + ")";
    }
    function solidifyWidget() {
        if (!widgetSlot) return;
        try {
            var all = widgetSlot.getElementsByTagName("*"), i, e, cs, bc, bi, cols, c;
            for (i = 0; i < all.length; i++) {
                e = all[i]; cs = getComputedStyle(e);
                bc = cs.webkitBackgroundClip || cs.backgroundClip;
                if (bc === "text") {
                    bi = cs.backgroundImage || ""; cols = bi.match(/rgba?\([^)]+\)/g) || [];
                    c = cols.length > 1 ? mixCol(cols[0], cols[cols.length - 1]) : (cols[0] || "#fff");
                    e.style.setProperty("background-image", "none", "important");
                    e.style.setProperty("-webkit-background-clip", "border-box", "important");
                    e.style.setProperty("-webkit-text-fill-color", c, "important");
                    e.style.setProperty("color", c, "important");
                }
                if (cs.webkitFilter && cs.webkitFilter !== "none") e.style.setProperty("-webkit-filter", "none", "important");
            }
        } catch (eS) {}
    }
    function refreshWidget() {
        if (!isOpen || sys.pref("qaPrayerWidget") === false) { removeWidget(); return; }
        var node = APL.homeStatus && APL.homeStatus.wideNode ? APL.homeStatus.wideNode() : null;
        if (!node) { if (widgetSlot) widgetSlot.style.display = "none"; return; }
        if (!widgetSlot) {
            widgetSlot = document.createElement("div");
            widgetSlot.className = "qa-widget-slot";
            document.body.appendChild(widgetSlot);
        }
        /* v8.9.85: the occasions column in the bar covers the next three - the single countdown cell was dropped as a duplicate */
        try { if (!node.querySelector(".statusx__row--occ")) addEventRow(node); } catch (eEv) {}
        /* v8.7.89: rebuilt only when the content really changed. Every 15 seconds the whole widget used to be thrown away and built again, and for a few frames
           the new one had no frosted pane (plain transparent) and sat at the wrong scale: the flicker and the shake seen on the TV. */
        var sig = node.innerHTML;
        if (widgetSlot.firstChild && widgetSlot.__sig === sig) { widgetSlot.style.display = "block"; placeWidget(); return; }
        widgetSlot.__sig = sig;
        widgetSlot.style.display = "block";
        widgetSlot.innerHTML = "";
        widgetSlot.appendChild(node);
        try { if (APL.homeStatus && APL.homeStatus.qaClock) APL.homeStatus.qaClock(); } catch (eCk) {}   /* v8.9.85: the clock joins the bar at once, not on the next Home refresh */
        placeWidget(); solidifyWidget();
        try { if (APL.glass && APL.glass.paint) APL.glass.paint(); } catch (eGl) {}   /* the pane goes back in the same frame */
        setTimeout(placeWidget, 450); setTimeout(placeWidget, 1100); setTimeout(solidifyWidget, 300); setTimeout(solidifyWidget, 1200);
    }
    /* v8.7.88: one more cell in the widget row: the days left to the next Islamic occasion. The dates come from the Hijri calendar code in islamic.js (computed, with the
       user's own month corrections); a date that is only calculated is shown with a "~". Nothing here is typed in by hand. */
    function addEventRow(node) {
        var top = node.querySelector ? node.querySelector(".sx-top") : null, o = null, list, st = null, i;
        if (!top || !APL.islamic || !APL.islamic.occasions) return;
        o = APL.islamic.occasions();
        list = (o && o.all) || [];
        for (i = 0; i < list.length; i++) { if (list[i].ev && list[i].ev.key !== "white" && list[i].ev.key !== "monthu") { st = list[i]; break; } }
        if (!st) return;
        var big, unit = "";
        if (st.kind === "soon") { big = APL.digits(String(st.days)); unit = APL.t("days"); }
        else if (st.kind === "today") big = APL.t("Today");
        else if (st.kind === "tonight") big = APL.t("Tonight");
        else { big = APL.digits(String(st.left)); unit = APL.t("days left"); }
        var row = document.createElement("div");
        row.className = "statusx__row statusx__row--event";
        row.innerHTML = '<div class="qa-ev__name"></div><div class="qa-ev__val"><span class="qa-ev__num"></span><span class="qa-ev__unit"></span></div><div class="qa-ev__date"></div>';
        row.querySelector(".qa-ev__name").textContent = st.name;
        row.querySelector(".qa-ev__num").textContent = big;
        row.querySelector(".qa-ev__unit").textContent = unit;
        row.querySelector(".qa-ev__date").textContent = (st.exact ? "" : "~ ") + APL.digits(String(st.dateText || ""));
        top.appendChild(row);
    }
    function removeWidget() {
        if (APL.timers && APL.timers.cancel) APL.timers.cancel("qa_widget");
        /* v8.9.85: the clock lives inside the bar while the page is open - take it out before the slot goes, or it is removed with it */
        try { var st = widgetSlot && widgetSlot.querySelector(".status"); if (st) document.body.appendChild(st); } catch (eSt) {}
        if (widgetSlot && widgetSlot.parentNode) widgetSlot.parentNode.removeChild(widgetSlot);
        widgetSlot = null;
    }
    function armWidget() {
        if (sys.pref("qaPrayerWidget") === false) return;
        refreshWidget();
        if (APL.timers && APL.timers.every) APL.timers.every("qa_widget", 15000, refreshWidget);
        window.setTimeout(placeWidget, 400);
    }

    /* The player keeps its own ring and its own keys; this only keeps the Nav's tile list equal to what is really
       on the page: the controls it shows, whatever is carrying the ring right now, and the bar the page is drawn
       over (its own widget sits on that bar, so the bar is part of this screen). Measured after: 23 tiles, 0 of
       them 0x0, 11 of them bar buttons, and the ring's element is always one of them. */
    function qaSync() {
        if (!qaNav || !rootEl) return;
        var list = rootEl.querySelectorAll(".qa-pill, .qa-btn"), out = [], i, j, lr;
        for (i = 0; i < list.length; i++) {
            lr = list[i].getBoundingClientRect();
            if (!lr.width || !lr.height) continue;                    /* a control this page is not showing is not a stop */
            if (getComputedStyle(list[i]).visibility === "hidden") continue;
            out.push(list[i]);
        }
        var ring = rootEl.querySelector(".is-focused") || (modalOverlay ? modalOverlay.querySelector(".is-focused") : null);
        if (ring && out.indexOf(ring) < 0) out.push(ring);
        var bars = document.querySelectorAll(".ah-nav .ah-nav__item");
        for (j = 0; j < bars.length; j++) {
            var br = bars[j].getBoundingClientRect();
            if (!br.width || !br.height) continue;
            if (getComputedStyle(bars[j]).visibility === "hidden") continue;
            out.push(bars[j]);
        }
        qaNav.setTiles(out, true, true);
        /* setTiles sweeps the old ring off the page's tiles; the player's ring is its own, so it is put back on the
           element that had it. Measured before this line: the page opened with 23 tiles and 0 rings. */
        if (ring) { try { if (APL.setFocus) APL.setFocus(ring); else ring.classList.add("is-focused"); } catch (eR) {} }
        qaNav.index = -1;
        for (i = 0; i < qaNav.tiles.length; i++) if (qaNav.tiles[i] && qaNav.tiles[i].classList && qaNav.tiles[i].classList.contains("is-focused")) { qaNav.index = i; break; }
    }
    function openPage(surah, ayah, reciter) {
        /* one screen open at a time, the same rule every other screen follows: the listening page is opened
           from the mushaf, the prayer page and the home tile, and without this the page underneath stayed
           open with its nav below ours - one Back returned to a screen it thought it had closed, and the
           radio could keep playing under it */
        if (APL.closeScreens) APL.closeScreens("listening");
        tahGap = 0; tahChain = false; linkRun = null; gapNow = false;
        if (surah) curSurah = parseInt(surah, 10) || 1;
        if (ayah) curAyah = parseInt(ayah, 10) || 1;
        if (reciter) curReciter = reciter;
        if (APL.tip) APL.tip("tipTahfeez", "تلميح: زر التحفيظ بيكرر مجموعة آيات عشان تحفظها", "Tip: the Memorise button repeats a block of verses to help you learn them", 3500);

        setMushaf(false);
        buildUI();
        if (activeModal) closeModal();
        isOpen = true;
        if (overlayEl) overlayEl.classList.add("is-open");
        rootEl.classList.add("is-open");
        document.body.classList.add("quran-audio-active");
        /* v8.9.126: the glass is switched on a beat after the card has finished opening. The backdrop behind it
           (.quran-audio-overlay, the listening page's own picture) is blurred for real at that point - one static
           pass, nothing animating, so the pane can never lag a frame the way the old sliced pane did in 8.9.113. */
        if (glassTimer) { clearTimeout(glassTimer); glassTimer = 0; }
        glassTimer = setTimeout(function () {
            glassTimer = 0;
            if (isOpen) document.body.classList.add("qa-glass");
        }, 360);
        applyNight();
        applyBg();   /* the card's frosted pane is baked from the page's own picture */

        if (!qaNav) {
            /* 14 Dec 2026 (owner, measured): this was a bare object with handleKey and rawArrowKeys - no tiles, no
               root, no geometry(), no focus() - so the page read as "0 focusable elements" and a probe that asked
               the app where the cursor was threw (n.focus is not a function, n.geometry is not a function). It is
               a real APL.Nav now, like every other screen. Its keys stay its own: the Nav hands each key to the
               player's handler and consumes it, so the shared rules never move this page's ring. */
            qaNav = new APL.Nav({
                root: rootEl,
                rawArrowKeys: true,
                onSelect: function (i, el) { if (el) { try { el.click(); } catch (e) {} } },
                onKey: function (code, e) { try { onKeyDown(e); } catch (eK) {} return true; }
            });
        }
        qaNav.root = rootEl;
        try { qaSync(); } catch (eQS) {}
        if (APL.pushNav) APL.pushNav(qaNav);

        renderHeader();
        renderVerseArea();
        updateControlsUI();

        var reqId = ++verseReq;
        loadVerseData(curSurah, curAyah, function () {
            if (reqId === verseReq) {
                renderVerseArea();
            }
        });

        focusArea = "player";
        focusIdx = 4; // on Play button
        updateFocus();

        if (APL.lifecycle && APL.lifecycle.scopeFor && qaNav) {
            var S = APL.lifecycle.scopeFor(qaNav, "quran-audio");
            S.on(window, "keydown", onKeyDown, true);
            S.on(window, "keyup", onKeyUp, true);
        } else {
            window.removeEventListener("keydown", onKeyDown, true);
            window.addEventListener("keydown", onKeyDown, true);
            window.removeEventListener("keyup", onKeyUp, true);
            window.addEventListener("keyup", onKeyUp, true);
        }

        armWidget();
        if (leftPlaying && isPlaying && !surah && !ayah && !reciter) { leftPlaying = false; updateControlsUI(); return; }   /* back on the page while it still plays: do not restart the ayah */
        leftPlaying = false;
        playCurrentAyah();
    }

    /* v8.7.87: leaving the listening page does not stop a recitation that is playing (or paused only for an adhan). It stops only when the user pauses
       it on the page, or when other audio (adhan, radio, a recording, another app) takes over through pause(). leftPlaying remembers that. */
    var leftPlaying = false;
    /* v8.9.96: background playback is on by default now; a one-time switch for installs that still carry the old saved "off" */
    try { if (!sys.pref("quran_bg_mig")) { sys.setPref("quran_bg_playback", true); sys.setPref("quran_bg_mig", 1); } } catch (eBg) {}
    function bgKeep() { return !!(sys.pref("quran_bg_playback") || leftPlaying); }
    function closePage() {
        tahGap = 0; tahChain = false; linkRun = null; gapNow = false;
        leftPlaying = !!(isPlaying || wasPlayingBeforeAlert);
        isOpen = false;
        warmDone = false;
        removeWidget();
        activeModal = null;
        if (!bgKeep()) wasPlayingBeforeAlert = false;
        /* 13 Dec 2026 (review): the pending advance to the next ayah was cancelled on the way out. Leaving
           during the gap between two ayahs - the usual moment to press Back - therefore stopped the recitation
           instead of letting it carry on in the background. The advance is kept whenever background playback
           is wanted; the timer itself already re-checks bgKeep() before it plays anything. */
        if (endedAdvanceTimer && !bgKeep()) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
        clearAudioFocus();
        if (qaNav && APL.popNav) APL.popNav(qaNav);
        document.body.classList.remove("qa-modal-on");
        if (modalOverlay) modalOverlay.classList.remove("is-open");
        if (rootEl) rootEl.classList.remove("is-open");
        if (overlayEl) overlayEl.classList.remove("is-open");
        document.body.classList.remove("quran-audio-active");
        document.body.classList.remove("qa-glass");
        if (glassTimer) { clearTimeout(glassTimer); glassTimer = 0; }
        document.body.classList.remove("qa-night-on");
        try { if (APL.glass && APL.glass.setSource) APL.glass.setSource(""); } catch (eG2) {}
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("keyup", onKeyUp, true);
        qaStopWatch();
        qaClearTimers();
        lpCancel(); lpItem = -1; lpFired = false;
        if (stallWatchdog) { clearTimeout(stallWatchdog); stallWatchdog = null; }
        if (bgKeep()) {
            return;
        }
        clearSurahBoundary();
        clearPreloads();
        if (audioEl) {
            pauseEl();
            try {
                audioEl.removeAttribute("src");
                audioEl.load();
            } catch (e) {}
        }
        isPlaying = false;
    }

    // Tizen / Browser Lifecycle: pause audio when app loses focus or is hidden
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            /* v8.9.97: going to the background with background playback on: keep the audio engine awake (a suspended Web Audio context silences the gapless chain) */
            if ((isPlaying || wasPlayingBeforeAlert) && sys.pref("quran_bg_playback") === true) { try { wakeCtx(); } catch (eW) {} }
            if (isOpen && isPlaying) {
                if (sys.pref("quran_bg_playback") !== true) {
                    wasPlayingBeforeHidden = true;
                    if (audioEl) pauseEl();
                    isPlaying = false;
                    updateControlsUI();
                }
            }
        } else {
            // Returning from background
            if (isOpen && wasPlayingBeforeHidden) {
                wasPlayingBeforeHidden = false;
                if (audioEl) {
                    var pv = null;
                    try { if (chainResume) { playCurrentAyah(); pv = null; } else pv = audioEl.play(); } catch (ePv) {}
                    if (pv && pv.then) pv.then(function () { isPlaying = true; updateControlsUI(); }, function () { isPlaying = false; updateControlsUI(); });
                    else { isPlaying = true; updateControlsUI(); }
                }
            }
        }
    });

    window.addEventListener("pagehide", function () {
        if (isOpen && isPlaying) {
            if (sys.pref("quran_bg_playback") !== true) {
                if (audioEl) pauseEl();
                isPlaying = false;
                updateControlsUI();
            }
        }
    });

    function checkAlertAdhanSync() {
        if (!isPlaying && !wasPlayingBeforeAlert) return;
        var alertActive = false;
        if (APL.prayerAlert && APL.prayerAlert.isPlaying && APL.prayerAlert.isPlaying()) {
            alertActive = true;
        }
        if (alertActive && isPlaying && !wasPlayingBeforeAlert) {
            APL.quranAudio.pauseForAlert();
        } else if (!alertActive && wasPlayingBeforeAlert) {
            APL.quranAudio.resumeAfterAlert();
        }
    }

    if (APL.timers && APL.timers.every) {
        APL.timers.every("quran-audio-alert-sync", 1500, checkAlertAdhanSync, { hidden: true });
        APL.timers.every("quran-audio-chain-watch", 5000, chainWatchdog, { hidden: true });
    }

    /* Public API */
    APL.quranAudio = {
        open: openPage,
        close: closePage,
        isOpen: function () { return isOpen; },
        isPlaying: function () { return isPlaying; },
        /* the Home pill and the control centre name the reader instead of saying "the radio" */
        reciterNames: function () { var r = getReciterObj(activeRecKey()); return { ar: (r && r.name_ar) || "", en: (r && r.name_en) || "" }; },
        clock: function () { try { return audioEl ? Math.round(audioEl.currentTime * 1000) : -1; } catch (e) { return -1; } },
        play: loadAndPlayCurrent,
        pause: function () {
            leftPlaying = false;
            if (endedAdvanceTimer) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
            if (audioEl) pauseEl();
        },
        pauseForAlert: function () {
            if (!isPlaying) return Promise.resolve(false);
            wasPlayingBeforeAlert = true;
            if (endedAdvanceTimer) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
            if (audioEl) pauseEl();
            return Promise.resolve(true);
        },
        resumeAfterAlert: function () {
            if (!wasPlayingBeforeAlert) return Promise.resolve(false);
            if (!audioEl || !audioEl.src) { wasPlayingBeforeAlert = false; return Promise.resolve(false); }
            if (!isOpen && !mushafActive && !bgKeep()) { wasPlayingBeforeAlert = false; return Promise.resolve(false); }
            /* the intent is cleared only after play() really succeeded; up to 3 tries, 800 ms apart */
            /* 14 Dec 2026: the old body wrote `p = null` in the catch as well as on the chained path, so a
               play() that THREW read as "started, nothing to await" and the function reported playing while
               nothing was playing. The three outcomes are told apart now: threw -> retry, chained -> playing,
               a promise -> wait for it. */
            function attempt(n) {
                if (!wasPlayingBeforeAlert) return Promise.resolve(false);   /* Stop / close in between */
                var p = null, chained = false, threw = false;
                try { if (chainResume) { playCurrentAyah(); chained = true; } else p = audioEl.play(); }
                catch (e) { threw = true; }
                var failed = function () {
                    if (n >= 3) { wasPlayingBeforeAlert = false; isPlaying = false; updateControlsUI(); return false; }
                    return new Promise(function (res) { setTimeout(res, 800); }).then(function () { return attempt(n + 1); });
                };
                if (threw) return Promise.resolve().then(failed);
                if (chained) { wasPlayingBeforeAlert = false; isPlaying = true; updateControlsUI(); return Promise.resolve(true); }
                if (!p || !p.then) {
                    wasPlayingBeforeAlert = false; isPlaying = true; updateControlsUI(); return Promise.resolve(true);
                }
                return p.then(function () {
                    wasPlayingBeforeAlert = false; isPlaying = true; updateControlsUI(); return true;
                }, failed);
            }
            return attempt(1);
        },
        togglePlay: togglePlay,
        nextAyah: function () { stepAyah(1); },
        prevAyah: function () { stepAyah(-1); },
        setReciter: function (k) { curReciter = k; renderHeader(); playCurrentAyah(); },
        setSurah: function (s) { curSurah = parseInt(s, 10) || 1; curAyah = 1; loadAndPlayCurrent(); },
        setAyah: function (a) { curAyah = parseInt(a, 10) || 1; loadAndPlayCurrent(); },
        setMode: function (m) { curMode = m; updateControlsUI(); },
        getReciters: function () { return RECITERS; },
        getSurahs: function () { return SURAHS; },
        /* Mushaf recitation (long OK on an ayah): plays from that ayah in the listening page's reciter, continuous, preloading 2 ahead */
        mushafPlay: function (surah, ayah) {
            initAudio(); wakeCtx();
            curSurah = parseInt(surah, 10) || 1;
            curAyah = parseInt(ayah, 10) || 1;
            mushafActive = true;
            sys.setPref("quran_audio_surah", curSurah);
            sys.setPref("quran_audio_ayah", curAyah);
            if (mushafCb) { try { mushafCb(curSurah, curAyah, true); } catch (e) {} }
            playCurrentAyah();
        },
        mushafStop: function () {
            if (endedAdvanceTimer) { clearTimeout(endedAdvanceTimer); endedAdvanceTimer = null; }
            if (playGuard) { clearTimeout(playGuard); playGuard = null; }
            var was = mushafActive;
            if (was) { if (audioEl) { pauseEl(); } isPlaying = false; setMushaf(false); }
            return was;
        },
        mushafActive: function () { return mushafActive; },
        onMushaf: function (fn) { mushafCb = fn; },
        preloadInfo: function () { return { ahead: PRELOAD_AHEAD, urls: Object.keys(preMap).map(function (k) { return k.split('/').pop() + (preMap[k].buf ? ':decoded' : (preMap[k].ab ? ':downloaded' : ':loading')); }), elements: 1, chained: chainQ.length, decoded: Object.keys(preMap).filter(function (k) { return !!preMap[k].buf; }).length }; },
        getState: function () {
            return {
                isOpen: isOpen,
                isPlaying: isPlaying,
                isLoading: isLoading,
                surah: curSurah,
                ayah: curAyah,
                reciter: curReciter,
                mode: curMode
            };
        }
    };

    /* the listening page is a screen like any other: in the one-screen register (js/navigation.js), so
       open() closes what is under it and APL.closeScreens() can close it */
    if (APL.registerScreen) APL.registerScreen("listening", APL.quranAudio);

    if (APL.radio && typeof APL.radio.onChange === "function") {
        APL.radio.onChange(function () {
            if (isOpen && btnRadio) updateRadioPill();
        });
    }

    if (APL.lifecycle && typeof APL.lifecycle.onTrim === "function") {
        APL.lifecycle.onTrim(function (why) {
            verseCache = {};
            verseOrder = [];
            tafsirCache = {};
            tafsirOrder = [];
            tafsirSurahCache = {};
            tafsirSurahOrder = [];
            juzCache = {};
            juzOrder = [];
        });
    }
})(window);
