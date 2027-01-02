/* ============================================================
   abrar-chrome.js — the bar every Abrar screen carries.

   Same bar as the Home screen, on every page: «أبرار» on the right, the city,
   the Gregorian date, the clock and the Hijri date in the middle, and one
   «خيارات» on the left (plus «رجوع» when the screen is a level deep). One
   builder so no screen invents its own, and one date line (barParts) so the
   same moment never prints two ways.
   ============================================================ */
(function (global) {
    /* a space that cannot collapse between Arabic-Indic digits */
    function nbsp(t) { return String(t).replace(/[\s\u00A0]+/g, "\u00A0"); }

    "use strict";
    var APL = global.APL;
    if (!APL) return;

    /* v1.41: no star beside the name. Gold means one thing in this app - an indicator - and a gold
       mark on every screen spends that meaning on decoration. The name is enough. */
    var MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>';

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    /* v1.41: the city clock hands the bar a 12-hour reading with its period. French reads 24 hours, so
       the period is dropped and the hour is rebuilt; a reading that already has no period is left alone. */
    function use24() { try { return !!(APL.sys && APL.sys.pref && APL.sys.pref("clockFormat") === "24"); } catch (e) { return false; } }
    function to24(s) {
        var m = /^(\d{1,2}):(\d{2})\s*(\S+)?$/.exec(String(s || "").trim());
        if (!m || !m[3]) return s;
        var h = Number(m[1]) % 12;
        if (/^(pm|\u0645)$/i.test(m[3])) h += 12;
        return pad(h) + ":" + m[2];
    }
    /* v1.46 (owner 12 Dec 2026): the bar was printing the DEVICE clock next to the CITY's prayer times -
       «١٠:٤٢» beside «أذان الظهر ١٢:١٤» - because it asked APL.cityClock.now(), which the clock module
       never had. The bar reads the city's wall clock now, and when the city's zone differs from the TV's
       it says so once: «١١:٤٢ ص · بتوقيت مكة». Same zone -> nothing is added, the bar is unchanged. */
    /* v1.46 (main 12 Dec 2026): a silent catch in the boot path or the clock is why a broken screen looks
       like a working one. These do not rewrite every catch in the file - only the ones on the path that
       matters: if something fails there, one line lands in the error log with the place it happened. */
    function logCatch(where, e) {
        try {
            if (global.APL_ERRLOG && global.APL_ERRLOG.push) {
                global.APL_ERRLOG.push("caught", (e && e.message) ? e.message : String(e || "error"), "abrar-chrome.js: " + where);
            }
        } catch (x) {}
    }

    function cityZone() {
        try { if (APL.prayer && APL.prayer.tz) return APL.prayer.tz() || undefined; } catch (e) {}
        try { return (APL.cityClock && APL.cityClock.zone) ? APL.cityClock.zone() : undefined; } catch (e2) { return undefined; }
    }
    function cityNow() {
        /* a caller that already has the city clock (a test, or a build that provides now()) wins */
        try {
            if (APL.cityClock && APL.cityClock.now) {
                var n0 = APL.cityClock.now();
                if (n0) return { h: n0.h, mi: n0.mi, dow: n0.dow, time: n0.time || n0.t || "" };
            }
        } catch (e0) {}
        var z = cityZone();
        try {
            if (APL.cityClock && APL.cityClock.parts) {
                var q = APL.cityClock.parts(z, new Date());
                return { h: q.h, mi: q.mi, dow: q.dow, time: pad(q.h) + ":" + pad(q.mi) };
            }
        } catch (e) { logCatch("cityNow", e); }
        return null;
    }
    /* the city's offset now, against the TV's: 0 means the two agree and nothing is said */
    function cityDrift() {
        try {
            var off = APL.cityClock.offset(cityZone(), new Date());
            return Math.round((off + new Date().getTimezoneOffset() * 60000) / 60000);
        } catch (e) { return 0; }
    }
    function cityLabel() {
        try { return (APL.prayer && APL.prayer.cityName && APL.prayer.cityName()) || ""; } catch (e) { return ""; }
    }
    function driftNote() {
        if (!cityDrift()) return "";
        var n = cityLabel();
        /* «مكة المكرمة» -> «مكة»: the note is one small phrase beside the clock, not a second city name */
        var short = String(n).split(/\s+/)[0] || n;
        if (!n) return "";
        /* 14 Dec 2026 (#4): L(ar, en) answers in English for every language that is not Arabic, so the French
           bar read «14:53 \u2022 Makkah time». The note is composed around the city name, so it cannot be a key in
           the French table - French gets its own phrase here. */
        if (APL.lang === "fr") return "  heure de " + short;   /* 2 Jan 2027 (main): no bullet beside digits - two spaces, the splitter's own mark */
        return L("  \u0628\u062a\u0648\u0642\u064a\u062a " + short, "  " + short + " time");
    }

    function parts() {
        var cc = APL.cityClock, out = { clock: "", date: "", hijri: "", city: "", dow: "" };
        try { out.city = (APL.prayer && APL.prayer.cityName && APL.prayer.cityName()) || ""; } catch (e) {}
        if (cityNow()) out.clock = barClock();   /* «١١:٤٢ ص» plus the note when the city's zone differs */
        if (out.clock && use24()) out.clock = to24(out.clock);
        /* the bar never asks a screen for its fields: if the clock module gives no date, the bar makes one */
        if (!out.date) {
            try {
                if (APL.islamic && APL.islamic.gregorian) {
                    var g = APL.islamic.gregorian(new Date());
                    out.date = (g && g.date) || "";
                }
            } catch (e) {}
        }
        if (!out.date) {
            var dd = new Date();
            out.date = String(dd.getDate()) + "/" + String(dd.getMonth() + 1) + "/" + dd.getFullYear();
        }
        if (!out.clock) {
            var d = new Date(), h = d.getHours(), m = d.getMinutes();
            var h12 = h % 12; if (!h12) h12 = 12;
            out.clock = String(h12) + ":" + pad(m) + (h < 12 ? L(" ص", " AM") : L(" م", " PM"));
        }
        try { out.hijri = (APL.prayer && APL.prayer.hijri && APL.prayer.hijri()) || ""; } catch (e) {}
        /* v1.41: the day by name in the city's own week - «الجمعة» - not a number to decode at three metres */
        try {
            var dow = null, cn2 = cityNow();
            if (cn2 && typeof cn2.dow === "number") dow = cn2.dow;
            if (dow === null) dow = new Date().getDay();
            var DOW_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
            var DOW_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
            out.dow = L(DOW_AR[dow], DOW_EN[dow]);
        } catch (e) { out.dow = ""; }
        return out;
    }

    /* ===== one line for every top bar (design round 10, Muse) =====
       The Home Screen and the shared bar were printing the same moment two different ways: Home
       «مكة المكرمة • ١٢ ديسمبر ٢٠٢٦ • ٢:٠٨ ص • ٣ رجب ١٤٤٨هـ», the other screens «… · السبت · … · ٣ رجب
       ١٤٤٨ هـ · ١:٠٨ص». Different separator, the weekday in one and not the other, a space inside «هـ»
       in one, none before «ص» in the other. Home's line is the reference, so it lives here now and both
       bars read it: city • date • clock • hijri, Arabic-Indic digits, «هـ» attached. */
    var MON_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    var MON_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var MON_FR = ["janvier", "f\u00e9vrier", "mars", "avril", "mai", "juin", "juillet", "ao\u00fbt", "septembre", "octobre", "novembre", "d\u00e9cembre"];

    function barZone() {
        try { return (APL.cityClock && APL.cityClock.zone) ? APL.cityClock.zone() : undefined; } catch (e) { return undefined; }
    }
    function barNum(s) { try { return APL.digits ? APL.digits(String(s)) : String(s); } catch (e) { return String(s); } }

    /* «2:08 م» - the rule the Home clock used, in one place. The city clock module is not always there
       (and is empty before a city is set), so the bar falls back to the device clock rather than printing
       an empty box: the bar must never ask a screen for its fields. */
    /* 12 Dec 2026 (client's set, proved by the numbers): the bar read «7:43 م · بتوقيت مكة» while the
       city's own clock was 8:44 - the device was an hour behind the city, and the badge said the time was
       the city's. The cause is here: when the city clock had nothing to give, this fell back to the
       DEVICE's hours and still printed the city badge. The device clock is not a fallback for a line that
       claims the city's time; with no city clock the bar prints no time at all. */
    /* 2 Jan 2027 (main): the clock is a VALUE first and a string second. barClockNow() answers
       { h, mi, pm, ok } and barClock() only formats it - so no caller has to read the printed text back to
       find out what time it shows (a badge word with a «م» in it turned 2:01 ص into 2:01 م once already). */
    function barClockNow() {
        var t = "", n = cityNow(), h = null, mi = 0, m;
        if (n) t = n.time || "";
        if (t) {
            m = /^(\d{1,2}):(\d{2})/.exec(t);
            if (m) { h = +m[1]; mi = +m[2]; }
        }
        if (h === null) {
            try {
                var c = APL.cityClock;
                if (c && c.parts) { var q = c.parts(barZone(), new Date()); h = q.h; mi = q.mi; }
            } catch (e) {}
        }
        if (h === null) return { h: null, mi: 0, pm: false, ok: false };
        return { h: h, mi: mi, pm: h >= 12, ok: true };
    }
    function barClock() {
        var v = barClockNow();
        if (!v.ok) return barNum("--:--") + driftNote();
        if (use24()) return barNum(pad(v.h) + ":" + pad(v.mi)) + driftNote();
        var h12 = v.h % 12; if (!h12) h12 = 12;
        return barNum(h12 + ":" + pad(v.mi)) + " " + (v.h < 12 ? L("ص", "AM") : L("م", "PM")) + driftNote();
    }
    /* ---- one clock for the whole app (main, 1 Jan 2027) ----
       Every screen that prints a date takes it from these two functions, so no screen can compute its own day:
         appToday()  the CITY's civil date and weekday - what a Gregorian calendar says where the user is
         appHijri()  the Hijri date of that same civil day, advanced one day once today's maghrib has passed
                     (the Islamic day begins at maghrib - the owner's 14 Dec rule, kept)
       The advance moves the Hijri ONLY. A civil day changes at midnight, never at maghrib. */
    function appToday() {
        try {
            var c = APL.cityClock;
            /* the same zone the bar's clock uses (cityZone, not barZone: barZone is unset until a screen sets it,
               and an unset zone silently answered the DEVICE's day - «١ يناير» beside a Makkah clock reading 00:57) */
            var z = (typeof cityZone === "function") ? cityZone() : barZone();
            if (c && c.parts) { var q = c.parts(z, new Date()); return { y: q.y, mo: q.mo, d: q.d, dow: q.dow, h: q.h, mi: q.mi, s: q.s }; }
        } catch (e) {}
        var d = new Date();
        return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), dow: d.getDay(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() };
    }
    function afterMaghrib() {
        try {
            var I = APL.islamic;
            if (!I || !I.today || !I.todayAfterMaghrib) return false;
            return (I.todayAfterMaghrib() - I.today()) > 0;
        } catch (e) { return false; }
    }
    function appHijri() {
        try {
            var I = APL.islamic, t = appToday();
            if (!I || !I.toHijri || !I.jdn) return null;
            var j = I.jdn(t.y, t.mo, t.d) + (afterMaghrib() ? 1 : 0);
            var g = I.ymd(j);
            return I.toHijri(g.y, g.m, g.d);
        } catch (e) { return null; }
    }
    function appTodayJdn() {
        try { var t = appToday(); return APL.islamic.jdn(t.y, t.mo, t.d); } catch (e) { return null; }
    }
    function barDate() {
        var day, mon, year, dow;
        try {
            var c = APL.cityClock;
            /* 14 Dec 2026 (owner, on his TV): the bar used to print the day's name, and it printed the wrong
               one («الأربعاء ١٤ ديسمبر ٢٠٢٦» on a Monday). The name is back, and it comes from the SAME parts
               call as the date - the city's own clock answers y/mo/d and the weekday of that same instant -
               so the name and the date can never disagree again. */
            /* 14 Dec 2026 (hunter, measured at 6:47pm): the bar read «الاثنين ١٤ ديسمبر ٢٠٢٦ • ٦ رجب ١٤٤٨هـ» - the
               Gregorian day and the weekday from the city's clock, the Hijri date from APL.prayer.hijri(), which
               moves a day at maghrib. Two sources for «today» in one line. The date follows the Hijri's own day
               now: when the Hijri advances, the Gregorian date and its name advance with it. */
            /* 1 Jan 2027 (main, after Raad's group found three dates on one screen): the +1 day that followed the
               Hijri across maghrib moved the GREGORIAN date and its name too, and stacked on a city clock that
               may already be past midnight - the bar printed «الجمعة ١ يناير» while the prayer panel beside it
               printed «السبت ٢ يناير». A civil day changes at midnight and at no other time, so this is the
               city's own y/m/d/weekday with no shift; the maghrib advance lives in the Hijri date alone. */
            var aq = appToday();
            if (aq) { day = aq.d; mon = aq.mo; year = aq.y; dow = aq.dow; }
        } catch (e) {}
        if (day === undefined) { var d = when || new Date(); day = d.getDate(); mon = d.getMonth() + 1; year = d.getFullYear(); dow = d.getDay(); }
        var dn = (typeof dow === "number") ? (APL.lang === "ar" ? DAY_AR[dow] : (APL.lang === "fr" ? DAY_FR : DAY_EN)[dow]) : "";
        if (APL.lang === "ar") {
            /* v1.41: a hard space, or Arabic-Indic digits swallow the gap and «١٢ديسمبر٢٠٢٦» reads as one word */
            return (dn ? dn + " " : "") + barNum(day + "\u00A0" + MON_AR[mon - 1] + "\u00A0" + year);
        }
        /* 14 Dec 2026 (owner): the long date did not fit the bar beside «Retour» and ended in an ellipsis -
           a date nobody can read. Outside Arabic the bar prints the short form with no year: «lun. 14 déc.» /
           «Mon 14 Dec». The full date is still what every other screen prints through dayLine(). */
        var dowA = (typeof dow === "number") ? (APL.lang === "fr" ? DOW_FR_A[dow] : DOW_EN_A[dow]) : "";
        return (dowA ? dowA + " " : "") + day + " " + (APL.lang === "fr" ? MON_FR_A : MON_EN_A)[mon - 1];

    }
    /* design round 28 (Muse 26): a day that is not today needs the same line every other screen prints -
       «السبت • ١٢ ديسمبر ٢٠٢٦» - from one place, so the prayer page can never show «أمس» once and a raw
       ISO date on the next press. */
    var DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    /* the short forms the bar prints outside Arabic (owner, 14 Dec 2026) */
    var DOW_FR_A = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
    var DOW_EN_A = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var MON_FR_A = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    var MON_EN_A = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var DAY_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
    function dayLine(iso) {
        var d = null;
        try {
            var q = String(iso || "").split("-");
            if (q.length === 3) d = new Date(Number(q[0]), Number(q[1]) - 1, Number(q[2]));
        } catch (e) { d = null; }
        if (!d || isNaN(d.getTime())) return "";
        var wd = d.getDay(), day = d.getDate(), mon = d.getMonth() + 1, year = d.getFullYear();
        /* 2 Jan 2027 (main, measured at 3 m on the TV): «السبت ٢ • يناير ٢٠٢٧» - the bullet between the weekday and
           the day reorders under bidi and lands between the day number and the month, where it reads as a zero.
           A date is not the place for decoration: a plain space, in every date format. */
        if (APL.lang === "ar") return DAY_AR[wd] + " " + barNum(day + "\u00A0" + MON_AR[mon - 1] + "\u00A0" + year);
        return (APL.lang === "fr" ? DAY_FR : DAY_EN)[wd] + " " + day + " " +
            (APL.lang === "fr" ? MON_FR : MON_EN)[mon - 1] + " " + year;
    }

    function barHijri() {
        var s = "";
        /* 1 Jan 2027 (main): the bar's Hijri date is the Hijri of the SAME civil day the bar prints - appHijri()
           builds it from appToday() and advances it after maghrib, so the two halves of the line describe one day */
        try { var h = appHijri(); if (h && APL.islamic && APL.islamic.hijriText) s = APL.islamic.hijriText(h) || ""; } catch (eH) { s = ""; }
        if (!s) { try { if (APL.prayer && APL.prayer.hijri) s = APL.prayer.hijri() || ""; } catch (e) { s = ""; } }
        if (!s) return s;
        /* outside Arabic the Hijri date carries no «H» / «AH» marker: «6 Rajab 1448» */
        if (APL.lang !== "ar") return s.replace(/\s*(A\.?H\.?|H\.?)\s*$/, "");
        /* «٣ رجب ١٤٤٨ هـ» -> «٣ رجب ١٤٤٨هـ»: the suffix is normalised once, never doubled */
        return barNum(String(s).replace(/\s*(هـ|AH)\s*$/i, "").replace(/\s+$/, "")) + "\u0647\u0640";
    }
    /* 13 Dec 2026 (owner): the top bar carries the city, the date and the clock and nothing else. The
       one warning that matters - that the times are worked out on the device - sits under the times
       themselves on the prayer screen (js/prayer-page.js). Nothing here reads the network any more. */
    /* the bar's temperature: the number only, in the same digit set as the clock, and gone (not empty) when
       there is no reading. weather.js fetches in the background, so the bar polls the reading it already holds
       every 30 seconds instead of asking the screen to reload. */
    function wxReading() {
        try {
            var w = APL.weather && APL.weather.get ? APL.weather.get() : null;
            if (!w || w.temp === undefined || w.temp === null) return null;
            if (APL.weather.failed && APL.weather.failed()) return null;
            return w;
        } catch (e) { return null; }
    }
    function wxIcon(code, day) {
        var clear = (code === 0 || code === 1) && day;
        if (clear) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/></svg>';
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10.2a3.8 3.8 0 0 0 .3-7.6A5.4 5.4 0 0 0 7 9.6 3.6 3.6 0 0 0 7 18z"/></svg>';
    }
    function wxPaint(node) {
        if (!node) return;
        var w = wxReading();
        if (!w) { node.classList.add("is-off"); return; }
        node.classList.remove("is-off");
        var day = true;
        try { var h = new Date().getHours(); day = h >= 6 && h < 19; } catch (eD) {}
        var svg = node.querySelector("svg"), b = node.querySelector("b");
        if (svg) svg.outerHTML = wxIcon(w.code | 0, day);
        if (b) b.textContent = (APL.digits ? APL.digits(String(Math.round(w.temp))) : String(Math.round(w.temp)));
    }
    function wxTick() {
        try { [].slice.call(document.querySelectorAll(".ah-top__wx")).forEach(wxPaint); } catch (e) {}
    }
    try { global.setInterval(wxTick, 30000); } catch (eI) {}
    /* 14 Dec 2026: this file is two closures - wxTick lives in the first one, so it is published here, where
       it is in scope, and the Home screen's own top bar calls it after it builds the node. */
    try { APL.paintWeather = wxTick; } catch (ePW) {}
    function barParts() {
        var city = "";
        try { city = (APL.prayer && APL.prayer.cityName && APL.prayer.cityName()) || ""; } catch (e) {}
        return { city: city, date: barDate(), clock: barClock(), clockNow: barClockNow(), hijri: barHijri() };
    }

    var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>';

    /* ---- the countdown to the next Islamic occasion, in the bar (owner, 18 Dec; Claude's decision, 18 Dec 05:16) ----
       The bar used to carry the app's name. It now carries «رمضان بعد ٣٤ يومًا و٥ ساعات» while an occasion is
       within 120 days, and falls back to the name when there is none, when the date cannot be worked out, or
       when the clock is outside the app's table - a failure shows the name, never a wrong countdown.
       Claude's rules, implemented as decided: floor the remainder; a unit whose value is zero is not shown; the
       target is local midnight of the occasion's day; no clock format (never 05:30); one line; Arabic-Indic digits
       in Arabic only, by a hand table (never Intl, which Tizen may not carry); Arabic counts 1 by word, 2 dual,
       3-10 plural, 11+ singular accusative; French singular for 0 and 1; seconds only in the last minute. */
    var CD_MAX = 120 * 86400;
    var CD_AR_D = ["\u0660", "\u0661", "\u0662", "\u0663", "\u0664", "\u0665", "\u0666", "\u0667", "\u0668", "\u0669"];
    function cdNum(n, lang) {
        var t = String(n);
        return lang === "ar" ? t.replace(/[0-9]/g, function (d) { return CD_AR_D[+d]; }) : t;
    }
    var CD_AR = {
        day: { one: "يوم واحد", two: "يومين", few: "أيام", many: "يومًا" },
        hour: { one: "ساعة واحدة", two: "ساعتين", few: "ساعات", many: "ساعة" },
        minute: { one: "دقيقة واحدة", two: "دقيقتين", few: "دقائق", many: "دقيقة" },
        second: { one: "ثانية واحدة", two: "ثانيتين", few: "ثوانٍ", many: "ثانية" }
    };
    var CD_W = { day: ["day", "days"], hour: ["hour", "hours"], minute: ["minute", "minutes"], second: ["second", "seconds"] };
    var CD_W_FR = { day: ["jour", "jours"], hour: ["heure", "heures"], minute: ["minute", "minutes"], second: ["seconde", "secondes"] };
    function cdPart(lang, unit, n) {
        if (lang === "ar") {
            var a = CD_AR[unit];
            if (n === 1) return a.one;
            if (n === 2) return a.two;
            return cdNum(n, "ar") + " " + (n <= 10 ? a.few : a.many);
        }
        var w = (lang === "fr" ? CD_W_FR : CD_W)[unit];
        return n + " " + (n <= 1 ? w[0] : w[1]);
    }
    function cdJoin(lang, a, b) {
        if (!b) return a;
        return a + (lang === "ar" ? " و" : (lang === "fr" ? " et " : " and ")) + b;
    }
    function cdSpan(days, now, lang, short) {
        /* days is a whole number of civil days (main, 1 Jan 2027), so a day count is printed as that count and
           nothing else: 1 Jan -> 8 Feb reads «٣٨ يومًا» at any hour. Hours and minutes are only used once the
           occasion is today, where the clock still matters. */
        if (days >= 1) return cdPart(lang, "day", days);
        var rem = 86400 - (now.h * 3600 + now.mi * 60 + now.s);
        if (rem <= 0) return "";
        var d = 0, h = Math.floor(rem % 86400 / 3600), m = Math.floor(rem % 3600 / 60), sec = rem % 60;
        if (h >= 1) return short ? cdPart(lang, "hour", h) : cdJoin(lang, cdPart(lang, "hour", h), m ? cdPart(lang, "minute", m) : "");
        if (m >= 1) return cdPart(lang, "minute", m);
        return cdPart(lang, "second", sec || 1);
    }
    function cdLang() { return APL.lang === "ar" ? "ar" : (APL.lang === "fr" ? "fr" : "en"); }
    function cdLabel(short) {
        try {
            var I = APL.islamic;
            if (!I || !I.occasions) return "";
            var o = I.occasions(), lang = cdLang(), i, st, list;
            var tJ = appTodayJdn(), tNow = appToday();
            var groups = [o.core || [], o.all || []];
            for (var g = 0; g < groups.length; g++) {
                list = groups[g];
                for (i = 0; i < list.length; i++) {
                    st = list[i];
                    if (!st || typeof st.start !== "number") continue;
                    /* 1 Jan 2027 (main): the countdown is the distance between two GREGORIAN dates read on the
                       same clock - «١ يناير ← ٨ فبراير = ٣٨ يوم» - not a Hijri day count minus the clock's
                       time of day, which read two days short in the evening. */
                    var days = (tJ === null) ? st.days : (st.start - tJ);
                    if (typeof days !== "number" || days < 0 || days > 120) continue;
                    var nm = (st.ev && st.ev.names) ? st.ev.names[lang === "ar" ? 0 : (lang === "fr" ? 2 : 1)] : st.name;
                    if (!nm) continue;
                    if (days <= 0) return nm + (lang === "ar" ? " اليوم" : (lang === "fr" ? " aujourd'hui" : " today"));
                    var sp = cdSpan(days, tNow, lang, short);
                    if (sp) return nm + (lang === "ar" ? " بعد " : (lang === "fr" ? " dans " : " in ")) + sp;
                }
            }
            return "";
        } catch (e) { return ""; }
    }

    /* opts.back: a sub-screen hands the bar the way out, and the bar puts «رجوع» first on the left */
    /* 2 Jan 2027 (measured, fr prayer screen 1920x1080): the French bar is the longest of the three - the
       countdown «Ramadan dans 37 jours» is 64px wider than English's and 141 wider than Arabic's - and on a
       sub-screen (which also carries «رجوع» and «خيارات») the centre was 825px against the 994 it needs, so the
       Gregorian date printed 83px of 158 («sam…») and the Hijri 102px of 195 («24 Ra…»). Arabic and English are
       not cut (0 CUT each, measured), so this is not a language rule: after the bar is on screen it measures
       itself, and if a date is being cut it gives up the timezone label first («heure de Makkah» repeats the city
       «Makkah» printed beside it) and measures again. Nothing is removed unless the row is actually cutting. */
    function fitTopBar(bar) {
        try {
            if (!bar || !bar.parentNode) return;
            var dates = [].slice.call(bar.querySelectorAll(".ah-top__date"));
            if (!dates.length) return;
            function cut() { return dates.some(function (d) { return d.scrollWidth > d.clientWidth + 1; }); }
            if (!cut()) return;
            var tz = bar.querySelector(".ah-top__tz");
            if (tz && tz.style.display !== "none") { tz.style.display = "none"; }
        } catch (e) {}
    }
    function scheduleFit(bar) {
        try {
            if (window.requestAnimationFrame) window.requestAnimationFrame(function () { fitTopBar(bar); });
            window.setTimeout(function () { fitTopBar(bar); }, 150);
        } catch (e) {}
    }
    function topBar(opts) {
        var bar = el("div", "ah-top");
        var right = el("div", "ah-top__side");
        /* 18 Dec 2026 (owner, at 150%): a sub-screen's bar also carries the screen's name and «رجوع», and with
           the full countdown («رمضان بعد ٥١ يومًا و٤ ساعات») the two dates were cut to «الجمعة ١٨ ديسمبر ٢٠…».
           A bar with a way back and a title takes the countdown's short form - the occasion and its days, no
           hours - so the bar holds every word it prints. */
        var cdText = cdLabel(!!(opts && (opts.back || opts.title)));
        var brand = el("div", "ah-brand" + (cdText ? " ah-brand--cd" : ""), "<span>" + (cdText || L("أبرار", "Abrar")) + "</span>");
        right.appendChild(brand);
        /* 18 Dec 2026 (owner, measured at 150%): the screen's own name was appended to the brand side, so on
           the radio screen «الراديو» printed INSIDE the date strip, between the city and the Gregorian date.
           It rides with the buttons at the far left now, outside the date block, where a title belongs. */
        bar.appendChild(right);

        var mid = el("div", "ah-top__center");
        /* v0.2.1: the shared bar prints the same line as the Home Screen, from barParts() */
        var p = barParts();
        if (p.city) mid.appendChild(el("span", "ah-top__city", p.city));
        if (p.city && p.date) mid.appendChild(el("span", "ah-top__dot"));
        /* v1.41: the date is three spans, not one string. With Arabic-Indic digits the space between «11»
           and «ديسمبر» collapsed in the bar and the date read as one word; separate boxes with a real gap
           cannot collapse, and the order stays right-to-left inside the flex row. */
        /* design row 33: ONE element per date block. v1.41 split the date into three boxes because a
           space next to Arabic-Indic digits collapsed and the date read as one word; a non-breaking
           space in one text node fixes the same thing without three elements that shift differently
           from the hijri line beside them. */
        if (p.date) mid.appendChild(el("span", "ah-top__date", nbsp(String(p.date))));
        if (p.date) mid.appendChild(el("span", "ah-top__dot"));
        /* The clock is number then period, and in RTL that pair flips on its own: the weak number is laid
           LTR and the Arabic «م» jumps to its right, so the bar read «م 12:14». Two spans in an RTL flex box
           put the digits on the right and the period on their left, the way it reads, on every TV. */
        var clk = el("span", "ah-top__clock");
        /* the number and the period come from the value the bar just formatted (clockNow), never from
           re-reading the printed text: clockParts(p.clock) was the fragile path main flagged */
        var cnow = p.clockNow || null;
        var cp;
        if (cnow && cnow.ok) {
            var hh = use24() ? cnow.h : (cnow.h % 12 || 12);
            cp = { num: (use24() ? pad(hh) : String(hh)) + ":" + pad(cnow.mi), period: use24() ? "" : (cnow.h < 12 ? L("ص", "AM") : L("م", "PM")) };
            clk.setAttribute("data-h", String(cnow.h));
            clk.setAttribute("data-mi", String(cnow.mi));
            clk.setAttribute("data-pm", cnow.pm ? "1" : "0");
        } else cp = clockParts(p.clock);
        /* D14: the bar's clock was the only number in the Arabic interface still written in Latin digits,
           while the date beside it was Arabic-Indic. It is born in the chosen set, like every other number. */
        clk.appendChild(el("span", "ah-top__clocknum", (APL.digits ? APL.digits(cp.num) : cp.num)));
        if (cp.period) clk.appendChild(el("span", "ah-top__clockperiod", cp.period));
        mid.appendChild(clk);
        /* Muse, 14 Dec 2026 (owner): the temperature rides beside the clock in the bar - no card, no border,
           and no focus. It is a span, nothing registers it in the nav, and with no reading it is display:none
           rather than a dash. */
        /* 15 Dec 2026 (owner, measured at 1920 in fr): a sub-screen bar carries a screen title AND the back
           button on top of the shared line, and the French radio line ran 47px under «Retour». The owner's rule
           is that the space comes from the icons, the padding or a shorter date, never from the type - so the
           temperature chip, which the Home bar already shows, is not built on a bar that has a way back. */
        if (!(opts && opts.back)) try {
            var wxEl = el("span", "ah-top__wx is-off", wxIcon(0, true) + "<b></b>");
            mid.appendChild(wxEl);
            wxPaint(wxEl);
        } catch (eWX) {}
        /* the city badge is not part of the clock: it rides beside it in its own box, so the clock stays
           «٣:٢٠ م» and the badge stays readable (measured: the whole line, badge and all, was landing in
           the clock's number box and the period vanished) */
        var badgeTxt = "";
        try {
            var segs = String(p.clock || "").split(/[\u00B7\u2022]|\s{2,}/);
            if (segs.length > 1) badgeTxt = segs.slice(1).join(" \u00B7 ").trim();
        } catch (eB) {}
        if (badgeTxt) mid.appendChild(el("span", "ah-top__tz", badgeTxt));
        if (p.clock && p.hijri) mid.appendChild(el("span", "ah-top__dot"));
        if (p.hijri) mid.appendChild(el("span", "ah-top__date", p.hijri));
        /* 12 Dec 2026 (owner): a help screen is not a prayer time. «بدون اتصال · الأوقات تقديرية»
           has nothing to qualify on a screen that only explains keys, so the caller can leave it out. */
        bar.appendChild(mid);

        var left = el("div", "ah-top__side");
        if (opts && opts.title) left.appendChild(el("span", "ah-top__page", opts.title));
        if (opts && typeof opts.back === "function") {
            var bk = el("div", "ah-ico", BACK + '<span class="ah-ico__t">' + L("رجوع", "Back") + "</span>");
            bk.setAttribute("role", "button");
            bk.addEventListener("click", opts.back);
            left.appendChild(bk);
        }
        var opt = el("div", "ah-ico", MENU + '<span class="ah-ico__t">' + L("خيارات", "Options") + "</span>");
        opt.setAttribute("role", "button");
        /* 12 Dec 2026 (measured): «خيارات» opened the app menu with an EMPTY list - a dark panel over the
           whole screen with no row in it, on every screen that carries this bar. It opens the app's own
           side drawer now, the same door Home's «خيارات» opens (js/abrar-drawer.js). */
        opt.addEventListener("click", function () {
            try { if (APL.abrarDrawer && APL.abrarDrawer.open) { APL.abrarDrawer.open(opt); return; } } catch (e) {}
            try { if (APL.contextMenu) APL.contextMenu.open(opt, []); } catch (e2) {}
        });
        left.appendChild(opt);
        bar.appendChild(left);
        scheduleFit(bar);
        return bar;
    }

    /* «12:14 م» -> { num: "12:14", period: "م" }. The period is the last space-separated token of the TIME,
       so «AM»/«PM» and the Arabic «ص»/«م» all split the same way.

       12 Dec 2026 (Claude's review): the bar started carrying «١١:٤٢ ص · بتوقيت مكة» and the last token of
       that whole string is «مكة», so the bar printed «١١:٤٢ ص · بتوقيت» and the period read «مكة» - the
       badge we added broke the clock. Everything after the «·» separator belongs to the badge, not to the
       time, and the period is read from what is left. The same fix covers 24-hour, which has no period. */
    function clockParts(s) {
        var t = String(s == null ? "" : s);
        t = t.split(/[\u00B7\u2022]/)[0].trim();   /* «11:42 ص · بتوقيت مكة» -> «11:42 ص» */
        var i = t.lastIndexOf(" ");
        if (i < 0) return { num: t, period: "" };
        var last = t.slice(i + 1).trim();
        /* only a period token is a period: a stray word (a city, a badge) stays with the number */
        if (!/^(ص|م|AM|PM|am|pm)$/.test(last)) return { num: t, period: "" };
        return { num: t.slice(0, i).trim(), period: last };
    }

    /* D15: the tasbih screen is not in the bundle - it is loaded on demand (js/tasbih.js, with its engine),
       the way the Home tile does it. Every bottom-bar entry called APL.tasbih.open() directly, so on a
       fresh start the module was not there yet and the entry did nothing at all: a dead tab. One opener,
       used by every entry, loads it first and then opens it. */
    function openTasbih() {
        /* the engine and the screen are two files: with only the screen loaded (the idle preload can land one and
           not the other) APL.tasbih existed, its open() did nothing without APL.tasbihEngine, and the press was
           silent - measured with js/tasbih-engine.js answered 404. Both are required before a press counts. */
        if (APL.tasbih && APL.tasbihEngine) {
            try { APL.tasbih.open(); } catch (eT) { tasbihFail(); }
            return true;
        }
        if (!APL.lazyLoad || !APL.loadFail) { tasbihFail(); return false; }
        /* 2 Jan 2027 (main): two files, one press. Both are named in the failure message and both are retried
           together, so a missing engine or a missing screen is a message on the screen, never a dead tab. */
        APL.loadFail.load(["js/tasbih-engine.js", "js/tasbih.js"], function () {
            if (APL.tasbih && APL.tasbihEngine) {
                try { APL.tasbih.open(); return; } catch (eO) { tasbihFail(); return; }
            }
            tasbihFail();
        });
        return true;
    }
    /* Claude's review, 12 Dec 2026 (item 5): a lazy module that never arrives used to leave the press
       with nothing at all - the same silent dead tap as the calculators. A failed load says so. */
    function tasbihFail() {
        if (APL.loadFail) { APL.loadFail.show("js/tasbih.js", function () { openTasbih(); }); return; }
        if (APL.toast) APL.toast(L("تعذّر فتح هذه الصفحة", "Couldn't open this page"), true);
    }
    APL.openTasbih = openTasbih;

    /* design round 21 (owner priority: the first open of each screen): the tasbih's two files were
       fetched and evaluated on the first press of «السبحة» - 321ms measured, about 160ms of it that
       load. They are fetched while the TV sits on the Home Screen instead, from an idle callback so
       Home's own paint is not delayed, and openTasbih() then finds the module already there. */
    function preloadTasbih() {
        if (APL.tasbih || !APL.lazyLoad) return;
        APL.lazyLoad("js/tasbih-engine.js", function () {
            if (APL.tasbih) return;
            APL.lazyLoad("js/tasbih.js", function () {});
        });
    }
    /* design round 27: the hadith screen lazy-loads js/riyad.js on its first press (310ms measured, the
       slowest screen left). The script is fetched on idle here; its 1.6 MB data file is NOT - that read
       and its unpack are the trade the owner has to make, not something to spend a TV's memory on
       unasked. */
    function preloadRiyad() {
        if (APL.riyad || !APL.lazyLoad) return;
        APL.lazyLoad("js/riyad.js", function () {});
    }
    /* 2 Jan 2027 (main): the listening screen and its ayah timings are 294 KB of source (191 KB + 103 KB) that a
       viewer who never presses «الاستماع» never reads. Both are out of the bundle and load from the package's own
       files, the same way the tasbih and the hadith do. They are NOT preloaded on idle: main's measurement showed the
       idle preload put the same 295 KB back inside the first third of a second, so the weight never actually left the
       start - only the first paint got the benefit. A cold press costs ~100 ms (measured) and that is the trade: the
       bytes wait until a viewer asks for the screen. A failed load says so instead of a dead tab. */
    function openListen() {
        if (APL.quranAudio) { APL.quranAudio.open(); return true; }
        if (!APL.lazyLoad || !APL.loadFail) { listenFail(); return false; }
        /* 2 Jan 2027 (main): the first file's result was thrown away, so a missing js/qa-mi-timings.js still went on
           to load the screen and the press did nothing at all. Both files are checked now, both are named in the
           message, and OK retries the pair. */
        APL.loadFail.load(["js/qa-mi-timings.js", "js/quran-audio.js"], function () {
            if (APL.quranAudio && APL.quranAudio.open) {
                try { APL.quranAudio.open(); return; } catch (e) { listenFail(); return; }
            }
            listenFail();
        });
        return true;
    }
    function listenFail() {
        if (APL.loadFail) { APL.loadFail.show("js/quran-audio.js", function () { openListen(); }); return; }
        if (APL.toast) APL.toast(L("تعذّر فتح هذه الصفحة", "Couldn't open this page"), true);
    }
    APL.openListen = openListen;

    /* 2 Jan 2027 (main's order): js/quran.js is 134,780 bytes and it is the mushaf reader. The Arabic Home never
       needs it (its card reads the surah name, which is in the bundle now); an English or French Home reads the
       name from APL.SN_EN. So the reader leaves the bundle and arrives on the first press, with the same failure
       surface as every other lazy screen - a press that cannot load says so and OK retries.
       open(page) opens the reader; openVerse(s, a) jumps to a verse; resume() goes back to the saved position. */
    function openQuran(a, b) {
        var run = function () {
            if (!APL.quran) { quranFail(); return; }
            try {
                if (b !== undefined && APL.quran.atVerse) { APL.quran.atVerse(a, b); return; }
                if (a === "resume" && APL.quran.resume) { APL.quran.resume(); return; }
                APL.quran.open(a);
            } catch (e) { quranFail(); }
        };
        if (APL.quran) { run(); return true; }
        if (!APL.lazyLoad || !APL.loadFail) { quranFail(); return false; }
        APL.loadFail.load(["js/quran.js"], run);
        return true;
    }
    function quranFail() {
        if (APL.loadFail) { APL.loadFail.show("js/quran.js", function () { openQuran(); }); return; }
        if (APL.toast) APL.toast(L("تعذّر فتح هذه الصفحة", "Couldn't open this page"), true);
    }
    APL.openQuran = openQuran;
    /* 2 Jan 2027 (measured): the adhkar screen's first open waited 896 ms for js/adhkar-more.js - the grid itself
       builds in 16 ms once the file is there. The file is fetched while the TV sits on the Home Screen, from an
       idle callback, exactly like the tasbih and the hadith above. */
    function preloadAdhkar() {
        if (!APL.lazyLoad) return;
        try { if (APL.adhkarLib && APL.adhkarLib.length) return; } catch (e) {}
        APL.lazyLoad("js/adhkar-more.js", function () {});
    }
    try {
        if (global.requestIdleCallback) {
            global.requestIdleCallback(preloadTasbih, { timeout: 6000 });
            global.requestIdleCallback(preloadRiyad, { timeout: 8000 });
            /* 2 Jan 2027 (main's measurement): this fired at 151 ms and pulled 282 KB of js/adhkar-more.js into the
               middle of the first paint. The preload is worth keeping (it saves 124 ms on the adhkar's first open),
               so it is DELAYED instead of dropped: nothing starts before the Home Screen has been quiet for 2.5 s. */
            global.setTimeout(function () {
                if (global.requestIdleCallback) global.requestIdleCallback(preloadAdhkar, { timeout: 6000 });
                else preloadAdhkar();
            }, 2500);
        } else {
            global.setTimeout(preloadTasbih, 2500);
            global.setTimeout(preloadRiyad, 3000);
            global.setTimeout(preloadAdhkar, 3500);
        }
    } catch (e) { global.setTimeout(preloadTasbih, 2500); global.setTimeout(preloadRiyad, 3000); global.setTimeout(preloadAdhkar, 3500); }
    /* 12 Dec 2026 (owner): a button in the shared top bar was reachable by a mouse and by nothing else -
       the remote's arrows never landed on it, on any screen that carries this bar. The owner's rule: every
       top-bar control that DOES something is a tile the remote can reach, and it comes LAST in the list, so
       walking the screen does not start on the bar. A screen calls this with its own tile list and its root
       just before setTiles. */
    function withBarTiles(list, root) {
        try {
            if (!root) return list;
            var btns = root.querySelectorAll(".ah-top .ah-ico[role=button]");
            for (var i = 0; i < btns.length; i++) {
                (function (b) {
                    list.push({ el: b, run: function () { try { b.click(); } catch (e) {} } });
                })(btns[i]);
            }
        } catch (e) {}
        return list;
    }
    /* the bar is built at boot, when js/islamic.js may not have loaded yet - so the countdown is filled in by the
       app's own ticks (the Home Screen's one-second ticker and this file's 30 s wxTick). No timer of its own: a
       repeating timer in app code keeps a Node process alive and hung two release gates (see data-pack.js). */
    function updateCountdown() {
        var bar = document.querySelector(".ah-top .ah-brand");
        if (!bar) return;
        var sp = bar.querySelector("span");
        if (!sp) return;
        var t = cdLabel();
        if (!t) return;
        if (!bar.classList.contains("ah-brand--cd")) bar.classList.add("ah-brand--cd");
        if (sp.textContent === t) return;
        sp.textContent = t;
        /* Claude's rule for a name too long for the bar: drop the smaller unit («٣٤ يومًا» without the hours),
           and if it still does not fit show the app's name - never an ellipsis, which can cut a number. */
        if (!cdFits(sp, bar)) {
            var s2 = cdLabel(true);
            sp.textContent = s2 || L("أبرار", "Abrar");
            if (!s2) bar.classList.remove("ah-brand--cd");
        }
    }
    function cdFits(sp, brand) {
        try {
            var barEl = brand.parentNode;                      /* .ah-top, not the brand box: the brand is a small flex item */
            while (barEl && barEl.className.indexOf("ah-top") < 0 && barEl !== document.body) barEl = barEl.parentNode;
            if (!barEl || barEl === document.body) return true;
            var dateEl = barEl.querySelector(".ah-top__center");
            var room = barEl.clientWidth - (dateEl ? dateEl.getBoundingClientRect().width : 0) - 24;
            return sp.getBoundingClientRect().width <= room;
        } catch (e) { return true; }
    }
    APL.abrarChrome = {
        wxTick: wxTick, topBar: topBar, clockParts: clockParts, openTasbih: openTasbih, barParts: barParts, dayLine: dayLine,
        updateCountdown: updateCountdown, withBarTiles: withBarTiles,
        appToday: appToday, appHijri: appHijri, appTodayJdn: appTodayJdn, clockNow: barClockNow };
})(window);

/* ============================================================
   The two bars on a launcher page (Adhkar, Hadith, Tasbih, Mushaf).
   §16.8: the top bar and the bottom bar sit in the same place on all nine
   screens. Those four pages keep the launcher's own layout and remote order,
   so the bars are added around them, not in place of anything:
     - they are fixed at 60 and 924, above the page, and the page gets
       `.has-abrar-bars` (padding-top/bottom) so no content hides under them;
     - their items are appended to the page's own Nav tile list, so the remote
       reaches them after the page content and nothing else changes.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL || !APL.abrarChrome) return;

    var ITEMS = [
        { ar: "الرئيسية", icon: "home", en: "Home", go: function () { if (APL.abrarHome) APL.abrarHome.open(); } },
        { ar: "الصلاة", icon: "prayer", en: "Prayer", go: function () { if (APL.prayerPage) APL.prayerPage.open(); } },
        { ar: "المصحف", icon: "mushaf", en: "Mushaf", go: function () { if (APL.openQuran) APL.openQuran(); else if (APL.quran) APL.quran.open(); } },
        /* 13 Dec 2026 (owner): the listening page, next to the Mushaf */
        { ar: "الاستماع", icon: "headphones", en: "Listen", go: function () { if (APL.openListen) APL.openListen(); } },
        { ar: "الأذكار", icon: "adhkar", en: "Adhkar", go: function () { if (APL.prayerPage) APL.prayerPage.openAdhkar(); } },
        { ar: "السبحة", icon: "beads", en: "Tasbih", go: function () { if (APL.openTasbih) APL.openTasbih(); } },
        { ar: "الحديث", icon: "hadith", en: "Hadith", go: function () { if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad(); } },
        /* 14 Dec 2026 (owner): «الحكم» is in the bar on the Home, and this bar - the one every other screen
           carries - was one item short of it, so the Home showed the ten-item bar on top of its own eleven
           and «الحكم» looked like it had been removed. Both bars carry it now, after «الحديث». */
        { ar: "الحكم", icon: "hekam", en: "Wisdom", go: function () { if (APL.prayerPage && APL.prayerPage.openHekam) APL.prayerPage.openHekam(); } },
        { ar: "الراديو", icon: "radio", en: "Radio", go: function () { if (APL.abrarRadio) APL.abrarRadio.open(); } },
        { ar: "الحسابات", icon: "calc", en: "Calculators", go: function () { if (APL.abrarCalc && APL.abrarCalc.open) APL.abrarCalc.open(); } },   /* owner, 12 Dec 2026: the bar carries a short label; «Calculators» needed 195px in a 192px cell, and the screen holds tools (inheritance, zakat, qada, kaffara, prayer tracking), not only calculators. The screen title keeps the full name. */
        { ar: "الإعدادات", icon: "settings", en: "Settings", go: function () { if (APL.abrarSettings) APL.abrarSettings.open(); } }
    ];
    var L = function (ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); };
    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

    var cur = null;
    /* 14 Dec 2026 (owner: «ساعات البار بيختفي»): a window that brings its own bars (the tasbih) attaches
       over the page's bars, and when it closed it detached them - the page underneath was still open with
       no bars at all. Measured: adhkar sections -> ENTER a section -> RETURN left the adhkar page open and
       the two bars gone from the document. The set that was on screen is kept here and put back. */
    var prevSet = null;

    function hook(nav, extras) {
        if (!nav || nav.__abrarHooked) { if (nav) nav.__abrarExtras = extras; return; }
        nav.__abrarHooked = true;
        nav.__abrarExtras = extras;
        var origSet = nav.setTiles, origSel = nav.onSelect;
        nav.setTiles = function (tiles, keep) {
            origSet.call(nav, tiles.concat(nav.__abrarExtras || []), keep);
        };
        nav.onSelect = function (i, e) {
            var ex = nav.__abrarExtras || [];
            if (e && ex.indexOf(e) >= 0) { if (e.__run) e.__run(); return; }
            origSel.call(nav, i, e);
        };
    }

    /* opts: { current, back, nav, page } */
    function attachBars(opts) {
        opts = opts || {};
        prevSet = cur ? { current: cur.current, page: cur.page, nav: cur.nav, back: cur.back } : null;
        detachBars();
        var top = APL.abrarChrome.topBar({ back: opts.back });
        top.classList.add("ab-bar", "ab-bar--top");
        var bar = el("div", "ah-nav abset__nav ab-bar ab-bar--nav");
        var extras = [];
        [].slice.call(top.querySelectorAll(".ah-ico")).forEach(function (b) {
            b.__run = function () { b.click(); };
            extras.push(b);
        });
        ITEMS.forEach(function (it, i) {
            var item = el("div", "ah-nav__item", ((APL.navIcons || {})[it.icon] || ""));
            item.appendChild(el("span", "abset__navt", L(it.ar, it.en)));
            item.__run = it.go;
            item.addEventListener("click", it.go);
            bar.appendChild(item);
            extras.push(item);
        });
        document.body.appendChild(top);
        document.body.appendChild(bar);
        if (opts.page) {
            opts.page.classList.add("has-abrar-bars");
            /* the inset itself is CSS (.aplpage.has-abrar-bars): the launcher locks its padding with !important */
        }
        /* 14 Dec 2026 (independent checker, measured): the white «you are here» pill was missing on the tasbih
           and only appeared once a later tick called setBarCurrent again. setCurrent() starts with `if (!cur)
           return;` and cur was still null at this point - the bar was registered AFTER the mark was asked for.
           The set is registered first now, so the pill is on the bar from its first frame. */
        cur = { top: top, bar: bar, extras: extras, page: opts.page, nav: opts.nav, current: opts.current, back: opts.back };
        /* the screens under this set lose their pill while it is up, and get it back when it goes */
        try {
            var under = document.querySelectorAll(".ab-screen");
            for (var u2 = 0; u2 < under.length; u2++) if (APL.dropScreenCurrent) APL.dropScreenCurrent(under[u2]);
        } catch (eUn2) {}
        setCurrent(opts.current);
        /* v0.2.1 (AI round 11, session-resume): one place for every screen that brings these bars -
           prayer, adhkar, hadith, mushaf, tasbih - so a cold start can come back to it. */
        try { if (APL.sessionResume && opts.current) APL.sessionResume.note(opts.current); } catch (eSR) {}
        if (opts.nav) hook(opts.nav, extras);
        /* the Home screen's own bars must not show through a page that brings its own */
        document.body.classList.add("has-abrar-bars-page");
        return cur;
    }
    function setCurrent(key) {
        if (!cur) return;
        /* v1.41: the Mushaf reader opens over the page that attached these bars, and that page keeps calling
           setBarCurrent() on its own ticks — which cleared the cursor on the visible bar, so no item was lit
           on the Mushaf screen. Whoever owns the bars, the screen on top decides which item is current. */
        try { if (document.querySelector(".mq.is-open")) key = "mushaf"; } catch (e) {}
        var items = cur.bar.querySelectorAll(".ah-nav__item");
        for (var i = 0; i < items.length; i++) items[i].classList.toggle("is-current", ITEMS[i] && ITEMS[i].en.toLowerCase() === key);
    }
    /* put the set that was on screen before the window opened back, or nothing if there was none */
    function restoreBars() {
        var p = prevSet;
        prevSet = null;
        if (!p || !p.current) { detachBars(); return false; }
        attachBars(p);
        return true;
    }
    function detachBars() {
        if (!cur) return;
        try {
            var back2 = document.querySelectorAll(".ab-screen");
            for (var b2 = 0; b2 < back2.length; b2++) if (APL.restoreScreenCurrent) APL.restoreScreenCurrent(back2[b2]);
        } catch (eB2) {}
        try { cur.top.parentNode.removeChild(cur.top); } catch (e) {}
        try { cur.bar.parentNode.removeChild(cur.bar); } catch (e) {}
        if (cur.page) {
            cur.page.classList.remove("has-abrar-bars");

        }
        if (cur.nav) cur.nav.__abrarExtras = [];
        document.body.classList.remove("has-abrar-bars-page");
        cur = null;
    }
    /* ---------- 13 Dec 2026 (owner): one bar, one list.
       Calc, Khatma, Radio and Settings each carried their own copy of these nine items and marked the
       current one with a hardcoded index (7, 2, 6, 8) - so adding or reordering an item silently lit
       the wrong one on four screens. The list lives here now and a screen marks its item by key. */
    function navItems(currentKey) {
        return ITEMS.map(function (it) {
            var key = String(it.en).toLowerCase();
            return { ar: it.ar, en: it.en, icon: it.icon, key: key,
                     run: key === currentKey ? function () {} : it.go };
        });
    }
    /* opts: { current: "calculators", reg: function (el, run) {}, cls: "ah-nav abset__nav" } */
    /* 2 Jan 2027 (main's decision): the hadith screen's 201 ms freeze is its 1.6 MB data file, and the viewer's
       ring lands on the «الحديث» item before OK is pressed - so the read starts while the ring RESTS there for
       200 ms (not on the first touch: the ring sweeps the bar on the way to the radio, and 1.6 MB for a viewer
       heading elsewhere is not a trade worth making). Memory does not change: whoever opens the hadith loads that
       file anyway; only the moment moves. */
    var hadithWait = 0, hadithWatched = false, hadithArmed = false;
    /* the ring lands on the bar while the app is still building; only a real key press arms the prefetch, so
       nothing is fetched at start-up (main: no preload at start-up) */
    try { global.document.addEventListener("keydown", function () { hadithArmed = true; }, true); } catch (eArm) {}
    function preloadHadithData() {
        var go = function () { try { if (APL.riyad && APL.riyad.load) APL.riyad.load(function () {}); } catch (e) {} };
        try { if (APL.riyad) { go(); return; } } catch (eR) {}
        try { if (APL.lazyLoad) APL.lazyLoad("js/riyad.js", go); } catch (eL) {}
    }
    function watchHadithRing() {
        if (hadithWatched) return; hadithWatched = true;
        try {
            var orig = APL.setFocus;
            if (typeof orig !== "function") { hadithWatched = false; return; }
            APL.setFocus = function (el) {
                try {
                    var nav = el && el.getAttribute ? el.getAttribute("data-nav") : null;
                    if (nav === "hadith" && hadithArmed) {
                        if (!hadithWait) hadithWait = global.setTimeout(function () { hadithWait = 0; preloadHadithData(); }, 200);
                    } else if (hadithWait) { global.clearTimeout(hadithWait); hadithWait = 0; }
                } catch (eW) {}
                return orig.apply(this, arguments);
            };
        } catch (eI) { hadithWatched = false; }
    }
    function buildNav(opts) {
        opts = opts || {};
        watchHadithRing();
        var bar = document.createElement("div");
        bar.className = opts.cls || "ah-nav abset__nav";
        navItems(opts.current).forEach(function (it) {
            var item = document.createElement("div");
            /* 14 Dec 2026 (owner): the mark is declared, not painted, while the screen is still being
               built hidden - otherwise a closed screen's bar carried .is-current in the document and every
               count saw two answers. showScreen() turns the declaration into the white pill when the screen
               actually opens. */
            item.className = "ah-nav__item";
            /* 17 Dec 2026: the item's own name on the element, so a screen can put the cursor on one button
               by key («السبحة» on the first open of Home) instead of by its position in the row. */
            item.setAttribute("data-nav", it.key);
            if (it.key === opts.current) item.setAttribute("data-current", "1");
            item.setAttribute("role", "button");
            item.innerHTML = ((APL.navIcons || {})[it.icon] || "");
            var span = document.createElement("span");
            span.className = "abset__navt";
            span.textContent = L(it.ar, it.en);
            item.appendChild(span);
            item.addEventListener("click", it.run);
            if (opts.reg) opts.reg(item, it.run);
            bar.appendChild(item);
        });
        return bar;
    }
    APL.abrarChrome.navItems = navItems;
    APL.abrarChrome.buildNav = buildNav;
    APL.abrarChrome.attachBars = attachBars;
    APL.abrarChrome.detachBars = detachBars;
    APL.abrarChrome.restoreBars = restoreBars;
    APL.abrarChrome.setBarCurrent = setCurrent;
})(window);
