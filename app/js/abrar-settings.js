/* ============================================================
   abrar-settings.js — «الإعدادات» for design system v1.20.

   The grid (authored 1920x1080, scaled by --ab-s):

     title      «الإعدادات» 40px at y=84, the saved chip on the left
     sections   640x624 at x=80, y=168   six rows of 76px, 14px apart
     details    1080x624 at x=760, y=168 rows of 96px: label / value / action
     nav bar    1760x96 at y=924         the same nine items as Home

   Rules this screen follows:
     - the details panel has no title: the selected section names it (v1.19.1)
     - every row is three columns: the label takes the room left, the value
       column is a fixed 300px with its text on one left line, and the action
       column is a fixed 156px, at least 16px from the value (v1.20.2)
     - every on/off row is a switch plus its state word, never a bare word
     - the time zone row only displays: it follows the chosen city (v1.21.3)
     - the owner's 11 December decision took the «محفوظ تلقائيًا» chip off the head: every change is
       written the moment it is made, so there is no save button to press
     - the footer is two 22px lines, and the version is read from the manifest
       as one whole number
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root = null, inner = null, listEl = null, panelEl = null, nav = null;
    var tiles = [], panelRows = [], openFlag = false, secIdx = 0, focusIndex = 0;
    var SEC_COUNT = 8;
    /* The six sections are the first six tiles; the rows of the open section come straight after them,
       and the bottom bar last. Enter on a section hands the cursor to the rows. */
    var ROW0 = SEC_COUNT;

    var GOLD = "#F5C842";

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    /* v1.41: French lives in lang-fr.js keyed by the English side; without this the screen showed English. */
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function pref(k) { try { return sys.pref(k); } catch (e) { return undefined; } }
    function setPref(k, v) { try { sys.setPref(k, v); } catch (e) {} }
    function num(n) { return String(n); }
    function p() { return APL.prayer; }
    /* 14 Dec 2026 (hunter): setTiles is handed the elements, not these {el, run} pairs, so a row's action is
       written on the node as well. If a press ever reaches onSelect with the element and no pair, the row
       still runs instead of doing nothing. */
    function reg(node, run) { tiles.push({ el: node, run: run }); try { node.__navRun = run; } catch (e) {} return node; }

    /* ---------- values ---------- */
    /* v1.41: Arabic, English and French in one row. The French column is written as the French reader says
       it («heure de Riyad», «heure de La Mecque»), not as a translation of the English words. */
    var TZ_NAME = {
        "Asia/Riyadh": ["توقيت السعودية", "Saudi time", "heure de Riyad"],
        "Africa/Cairo": ["توقيت مصر", "Egypt time", "heure du Caire"],
        "Asia/Dubai": ["توقيت الإمارات", "UAE time", "heure de Duba\u00ef"],
        "Asia/Kuwait": ["توقيت الكويت", "Kuwait time", "heure du Kowe\u00eft"],
        "Asia/Qatar": ["توقيت قطر", "Qatar time", "heure du Qatar"],
        "Asia/Amman": ["توقيت الأردن", "Jordan time", "heure d'Amman"],
        "Asia/Beirut": ["توقيت لبنان", "Lebanon time", "heure de Beyrouth"],
        "Asia/Baghdad": ["توقيت العراق", "Iraq time", "heure de Bagdad"],
        "Africa/Casablanca": ["توقيت المغرب", "Morocco time", "heure de Casablanca"],
        "Africa/Tunis": ["توقيت تونس", "Tunisia time", "heure de Tunis"],
        "Africa/Algiers": ["توقيت الجزائر", "Algeria time", "heure d'Alger"],
        "Europe/London": ["توقيت لندن", "London time", "heure de Londres"],
        "Europe/Paris": ["توقيت باريس", "Paris time", "heure de Paris"],
        "Europe/Istanbul": ["توقيت تركيا", "Turkey time", "heure d'Istanbul"],
        "America/New_York": ["توقيت نيويورك", "New York time", "heure de New York"]
    };
    function tzLabel() {
        var tz = "";
        try { tz = (p() && p().tz && p().tz()) || ""; } catch (e) { tz = ""; }
        var n = TZ_NAME[tz];
        var base = n ? (APL.lang === "ar" ? n[0] : (APL.lang === "fr" ? (n[2] || n[1]) : n[1])) : (tz || L("غير مضبوط", "Not set"));
        var off = tzOffset(tz);
        /* v1.41: «UTC+3» inside an RTL line came out as «3+UTC» — the plus sign jumped to the other side of the
           digit. The offset is wrapped in a left-to-right isolate (U+2066 … U+2069) so it always reads as written. */
        /* v1.43 (D36): the digit in «UTC+3» was Latin inside an Arabic line; the letters stay Latin, the
           number is Arabic-Indic like every other number on the screen */
        var offShown = (APL.digits && APL.lang === "ar") ? APL.digits(off) : off;
        return off ? base + " \u00b7 \u2066" + offShown + "\u2069" : base;
    }
    /* the offset the city's zone is on right now, written the way a clock reads it */
    function tzOffset(tz) {
        if (!tz) return "";
        try {
            var d = new Date();
            var parts = {};
            new Intl.DateTimeFormat("en-US", {
                timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
                hour: "2-digit", minute: "2-digit", second: "2-digit"
            }).formatToParts(d).forEach(function (x) { parts[x.type] = x.value; });
            /* v1.41: the zone's wall clock was cut to the minute while "now" kept its seconds, so in the
               second half of any minute the difference rounded down by one: Makkah read «UTC+2:59».
               Both sides are whole seconds now, and the zone offset is a whole number of minutes. */
            var asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
            var diff = Math.round((asUTC - Math.floor(d.getTime() / 1000) * 1000) / 60000);
            var sign = diff < 0 ? "-" : "+";
            var a = Math.abs(diff);
            return "UTC" + sign + Math.floor(a / 60) + (a % 60 ? ":" + ("0" + (a % 60)).slice(-2) : "");
        } catch (e) { return ""; }
    }
    function methodName() {
        var id = null;
        try { id = (p() && p().methodId) ? p().methodId() : null; } catch (e) { id = null; }
        var list = global.APL_METHODS || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) return APL.lang === "ar" ? list[i].ar : list[i].en;
        }
        return L("غير مضبوط", "Not set");
    }
    var METHOD_CYCLE = ["auto", 4, 5, 3, 2, 1, 8, 13];
    /* 18 Dec 2026 (worklist 14): the method row opens the picker too; the eight-step cycle is gone. */
    function reloadTimes() {
        try { if (p() && p().reload) p().reload(); } catch (e) {}
    }
    function school() { return parseInt(pref("prayerSchool"), 10) === 1; }
    /* 12 Dec 2026 (measured): the English strings went straight to the screen, so the French interface
       showed "Automatic" and "Middle of the night" in English. They go through APL.tx now, which is the
       one translator every other English string in the app already uses. */
    var HL = [["تلقائي", "Automatic"], ["منتصف الليل", "Middle of the night"], ["سُبع الليل", "One seventh"], ["حسب الزاوية", "Angle based"]];
    function hlText(row) { return APL.lang === "ar" ? row[0] : (APL.tx ? APL.tx(row[1]) : row[1]); }
    function hlIdx() { var n = parseInt(pref("prayerHighLat"), 10); return (n >= 1 && n <= 3) ? n : 0; }
    function langLabel() {
        var v = pref("language");
        if (v === "ar") return "العربية";
        if (v === "en") return "English";
        if (v === "fr") return "Français";
        /* 14 Dec 2026 (infinall): «Automatic» went to the screen raw, so the French interface showed one English
           word between two French ones. It goes through the same translator as every other English string. */
        return APL.lang === "ar" ? "العربية (تلقائي)" : (APL.tx ? APL.tx("Automatic") : "Automatic");
    }
    /* 18 Dec 2026 (worklist 13): the row opens the picker below. The cycling function that used to sit here was
       unreachable and read like the live behaviour, so it is gone; a test pins the row to the picker. */
    var SIZES = ["100", "125", "150"];
    function fontPct() {
        var v = String(pref("fontScale") || (pref("bigText") ? "125" : "100"));
        return SIZES.indexOf(v) >= 0 ? v : "100";
    }
    function fontNext() {
        var v = SIZES[(SIZES.indexOf(fontPct()) + 1) % SIZES.length];
        setPref("fontScale", v);
        setPref("bigText", v !== "100");
    }
    var VOLS = [30, 50, 70, 100];
    function volPct() {
        var v = parseFloat(pref("prayerAlertVolume"));
        if (isNaN(v)) v = 0.7;
        return Math.round(v * 100);
    }
    function volNext() {
        var i = VOLS.indexOf(volPct());
        setPref("prayerAlertVolume", String(VOLS[(i + 1) % VOLS.length] / 100));
    }
    function stamp() {
        var at = 0;
        try { at = parseInt(global.localStorage.getItem("apl.prayer.syncedAt"), 10) || 0; } catch (e) { at = 0; }
        /* 12 Dec 2026 (Claude): «آخر تحديث للموقع: لم يُحدَّث بعد» told the reader nothing he could act
           on. With no update yet the line is not printed at all; the version line stays. */
        if (!at) return "";
        var d = new Date(at);
        var hh = d.getHours(), mm = d.getMinutes();
        var h12 = hh % 12; if (!h12) h12 = 12;
        /* 2 Jan 2027 (measured, fr screenshot of Settings): this line is Arabic "ص/م" or English "AM/PM", and the
           French side had no entry, so a French viewer read "today 5.04 AM" - an English half-sentence inside a
           French line. French runs on the 24-hour clock and has no AM/PM at all: 05:04. */
        var t = (APL.lang === "fr")
            ? ("0" + hh).slice(-2) + ":" + ("0" + mm).slice(-2)
            : num(h12) + ":" + ("0" + mm).slice(-2) + (hh < 12 ? L(" ص", " AM") : L(" م", " PM"));
        var today = new Date();
        var sameDay = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
        return L("آخر تحديث للموقع: ", "Last location update: ") + (sameDay ? L("اليوم ", "today ") : (num(d.getDate()) + "/" + num(d.getMonth() + 1) + " ")) + t;
    }
    function version() {
        try { return String((global.APL_BUILD && global.APL_BUILD.version) || "0.1.0"); } catch (e) { return "0.1.0"; }
    }

    /* ---------- the six sections ---------- */
    /* 1 Jan 2027 (review round 20): the auto-location switch registered a new prayerCity listener every time it was
       switched on, and sys.onPref has no way to take one off, so the listeners piled up for the life of the app - each
       city change then ran every one of them. One listener, registered once, calling whichever activation is current. */
    var autoReport = null, autoWatched = false;
    function rowsCity() {
        return [
            {
                label: L("المدينة", "City"), value: function () { return (p() && p().cityName) ? p().cityName() : ""; },
                action: L("تغيير", "Change"), run: function () {
                    try { if (APL.prayerPage && APL.prayerPage.openCity) APL.prayerPage.openCity(); } catch (e) {}
                }
            },
            /* 12 Dec 2026 (measured): this row took the cursor and OK did nothing at all - no sound, no
               change, no message. It is a read-out, so its OK now says where the value comes from. */
            /* 13 Dec 2026 (owner's review): the note said "change the city to change it" and OK did
               nothing. OK now opens the city picker the note points at, so the row keeps its cursor and
               the press does what the sentence says. */
            { label: L("المنطقة الزمنية", "Time zone"), value: tzLabel,
              action: L("تغيير المدينة", "Change city"),
              run: function () { try { if (APL.prayerPage && APL.prayerPage.openCity) APL.prayerPage.openCity(); } catch (e) {} } },
            {
                label: L("تحديد الموقع تلقائيًا", "Set location automatically"),
                value: function () { return pref("prayerAuto") === true ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                /* 12 Dec 2026 (measured defect): the row said «مفعّل» the moment the switch moved, whatever
                   the detection then did - a success, a failure, a refusal, no internet: the screen never
                   said. It now reports what actually happened, in the app's own toast. */
                sw: { on: function () { return pref("prayerAuto") === true; }, set: function (v) {
                    setPref("prayerAuto", v);
                    if (!v) return;
                    if (!(APL.autoLocation && APL.autoLocation.detect)) return;
                    say(L("جارٍ تحديد الموقع…", "Finding the location…"));
                    try {
                        APL.autoLocation.detect();
                    } catch (e) { say(L("تعذّر تحديد الموقع", "Could not find the location")); return; }
                    var said = false;
                    var report = function () {
                        if (said) return;
                        said = true;
                        try { say(APL.autoLocation.describe ? APL.autoLocation.describe() : L("تم تحديد الموقع", "Location set")); } catch (e2) {}
                    };
                    global.setTimeout(report, 4000);
                    autoReport = report;
                    if (!autoWatched) {
                        autoWatched = true;
                        try {
                            if (sys.onPref) sys.onPref("prayerCity", function () {
                                if (!autoReport) return;
                                global.setTimeout(function () { if (autoReport) autoReport(); }, 300);
                            });
                        } catch (e3) {}
                    }
                } }
            }
        ];
    }
    function rowsMethod() {
        return [
            { label: L("طريقة الحساب", "Calculation method"), value: methodName, action: L("تغيير", "Change"),
              run: function () { openPick("method", nav ? nav.index : null); } },
            {
                label: L("مذهب العصر", "Asr school"),
                value: function () { return school() ? L("الحنفي", "Hanafi") : L("الشافعي", "Shafi'i"); },
                action: L("تغيير", "Change"), run: function () { setPref("prayerSchool", school() ? "0" : "1"); reloadTimes(); }
            },
            {
                label: L("قاعدة العروض العالية", "High-latitude rule"),
                value: function () { return hlText(HL[hlIdx()]); },
                action: L("تغيير", "Change"), run: function () { setPref("prayerHighLat", String((hlIdx() + 1) % 4)); reloadTimes(); }
            }
        ];
    }
    function rowsLang() {
        return [
            { label: L("لغة الواجهة", "Interface language"), value: langLabel, action: L("تغيير", "Change"),
              /* bare: the row carries the label and the three-cell table, and nothing else - no value text and no
                 «Changer» button (owner, on the 1280x720 shot: the same language was on screen three times) */
              bare: true,
              run: function () { openPick("lang", nav ? nav.index : null); } }
        ];
    }
    function rowsFont() {
        return [
            { label: L("حجم خط الواجهة", "Interface text size"), value: function () { return APL.pct ? APL.pct(fontPct()) : fontPct() + "%"; }, action: L("تغيير", "Change"), run: fontNext }
        ];
    }
    /* 17 Dec 2026 (owner): «تجربة صوت التنبيه» - the spoken «حان الآن موعد صلاة …» clip the alert plays, not the
       adhan. The default is the next prayer, so one press gives the sound the TV is about to make; the row says
       what is playing and offers the stop in the same place, which is the visual confirmation (the app's toast is
       hidden on every Abrar screen, so a toast here would have been invisible). */
    function nextPrayerKey() {
        try {
            var P = APL.prayer;
            if (P && P.list && APL.prayerState && APL.prayerState.of) {
                var now = new global.Date(), cands = [], base = now.getTime();
                for (var d = -1; d <= 1; d++) {
                    var day = new global.Date(base + d * 86400000);
                    var iso = day.getFullYear() + "-" + ("0" + (day.getMonth() + 1)).slice(-2) + "-" + ("0" + day.getDate()).slice(-2);
                    (P.list(iso) || []).forEach(function (r) { if (r && r.at) cands.push(r); });
                }
                var st = APL.prayerState.of(cands, now);
                if (st && st.next && st.next.key && /^(fajr|dhuhr|asr|maghrib|isha)$/.test(String(st.next.key))) return String(st.next.key);
            }
        } catch (e) {}
        return "isha";
    }
    function trialState() {
        try { return APL.prayerAlert && APL.prayerAlert.testSoundState ? APL.prayerAlert.testSoundState() : { playing: false, key: "" }; }
        catch (e) { return { playing: false, key: "" }; }
    }
    function prayerName(k) {
        var n = { fajr: L("الفجر", "Fajr"), dhuhr: L("الظهر", "Dhuhr"), asr: L("العصر", "Asr"), maghrib: L("المغرب", "Maghrib"), isha: L("العشاء", "Isha") };
        return n[String(k || "")] || n.isha;
    }
    var trialTick = 0, trialShown = false;
    function trialRun() {
        var st = trialState();
        var res = "";
        try { res = APL.prayerAlert && APL.prayerAlert.testSound ? APL.prayerAlert.testSound(trialKey()) : ""; } catch (e) { res = ""; }
        if (res === "busy") { say(L("فيه تنبيه صلاة شغال دلوقتي", "A prayer alert is playing right now")); return; }
        /* the clip ends by itself: repaint the row when it does, once, and never leave a timer behind */
        clearInterval(trialTick); trialTick = 0;
        trialShown = trialState().playing;
        if (trialShown) {
            trialTick = setInterval(function () {
                var now = trialState().playing;
                if (now === trialShown) return;
                trialShown = now;
                clearInterval(trialTick); trialTick = 0;
                try { render(null, focusIndex); } catch (e) {}
            }, 300);
        }
    }
    /* which prayer the trial speaks for: the next one, unless a trial is already running */
    function trialKey() {
        var st = trialState();
        return st.playing && st.key ? st.key : nextPrayerKey();
    }
    function rowsSound() {
        var tr = trialState();
        return [
            {
                label: L("تنبيه الأذان", "Adhan alert"),
                value: function () { return pref("prayerAlerts") !== false ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                sw: { on: function () { return pref("prayerAlerts") !== false; }, set: function (v) { setPref("prayerAlerts", v); } }
            },
            { label: L("مستوى صوت التنبيه", "Alert volume"), value: function () { return APL.pct ? APL.pct(volPct()) : volPct() + "%"; }, action: L("تغيير", "Change"), run: volNext },
            {
                label: L("أصوات التنقل", "Navigation sounds"),
                value: function () { return pref("uiSounds") !== false ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                sw: { on: function () { return pref("uiSounds") !== false; }, set: function (v) { setPref("uiSounds", v); } }
            },
            {
                label: L("تجربة صوت التنبيه", "Test the alert sound"),
                value: function () {
                    var st = trialState();
                    if (st.playing) return L("بيشتغل الآن · أوقفه", "Playing now · stop it");
                    return L("صلاة ", "Prayer: ") + prayerName(trialKey());
                },
                action: tr.playing ? L("إيقاف", "Stop") : L("تشغيل", "Play"),
                run: trialRun
            },
            {
                label: L("عدم الإزعاج", "Do not disturb"),
                value: function () { return pref("dnd") === true ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                sw: { on: function () { return pref("dnd") === true; }, set: function (v) { setPref("dnd", v); } }
            }
        ];
    }
    /* The privacy policy has to open from inside the app: Samsung's privacy guide asks for it, and a
       link that only lives in the store listing is not enough. It opens in the TV's own browser, and with
       no connection it says so instead of doing nothing. */
    var PRIVACY_URL = "https://abdok30303-coder.github.io/abrar-site/privacy.html";
    function online() {
        try { if (APL.sys && APL.sys.network && typeof APL.sys.network.isConnected === "function") return !!APL.sys.network.isConnected(); } catch (e) {}
        try { if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") return navigator.onLine; } catch (e2) {}
        return true;
    }
    function say(m) {
        try { if (APL.toast) { APL.toast(m, true); return; } } catch (e) {}
    }
    /* v1.0.3: the same launch the privacy row uses, for any address (the release page) */
    function openExternal(url, offlineMsg) {
        if (!online()) { say(offlineMsg); return; }
        var t = global.tizen, launched = false;
        try {
            if (t && t.application && t.ApplicationControl && t.application.launchAppControl) {
                var ctrl = new t.ApplicationControl("http://tizen.org/appcontrol/operation/view", url, null, null, null);
                t.application.launchAppControl(ctrl, null, function () { launched = true; }, function () {
                    if (!launched) say(L("\u062a\u0639\u0630\u0631 \u0641\u062a\u062d \u0627\u0644\u0645\u062a\u0635\u0641\u062d", "Could not open the browser"));
                }, function () {});
                return;
            }
        } catch (e) {}
        try { global.open(url, "_blank"); } catch (e3) { say(L("\u062a\u0639\u0630\u0631 \u0641\u062a\u062d \u0627\u0644\u0645\u062a\u0635\u0641\u062d", "Could not open the browser")); }
    }
    /* v1.0.3 (owner): one quiet status row in About. The check runs once per app open in the background;
       keep an unavailable network separate from a successful comparison. */
    function updateRow() {
        var u = null;
        try { u = APL.updater ? APL.updater.state() : null; } catch (e) { u = null; }
        if (!u || u.status === "idle" || u.status === "checking") return null;
        if (u.status === "failed") return {
            label: L("تحديث أبرار", "Abrar update"),
            value: function () { return L("تعذّر الفحص", "Couldn't check for updates"); }
        };
        if (u.status === "current") return {
            label: L("أنت على أحدث إصدار", "You're on the latest version"),
            value: function () { return APL.lang === "ar" && APL.digits ? APL.digits(u.running) : u.running; }
        };
        if (!u.available || !u.url) return null;
        return {
            label: L("\u0641\u064a\u0647 \u0646\u0633\u062e\u0629 \u062c\u062f\u064a\u062f\u0629", "A new version is available"),
            /* the version in the app's own digits, never half and half: Arabic shows it in the digits the
               Digits setting asks for (١.٠.٩ or 1.0.9), and English/French keep the «v» prefix. */
            value: function () {
                var v = APL.lang === "ar" && APL.digits ? APL.digits(u.version) : "v" + u.version;
                return v + L(" · حدّث من TV-Store على التلفزيون", " · Update from TV-Store on the TV");
            },
            action: L("حدّث", "Update"),
            /* 28 Dec 2026: the install runs on the TV, in TV-Store, on Abrar's own page - one OK press, no computer,
               no USB drive, and no browser page (a TV cannot download a file from one at all). */
            run: function () {
                if (APL.updater && APL.updater.openStore) {
                    APL.updater.openStore(function (ok) {
                        if (ok) { say(L("اضغط OK في TV-Store لتثبيت النسخة", "Press OK in TV-Store to install the update")); return; }
                        say(L("TV-Store مش متسطب على التلفزيون — ثبته مرة واحدة من Apps2Samsung", "TV-Store is not on the TV - install it once from Apps2Samsung"));
                    });
                    return;
                }
                say(L("التحديث من الشاشة محتاج TV-Store متسطب على التلفزيون", "Updating from the screen needs TV-Store on the TV"));
            }
        };
    }
    function openPrivacy() {
        if (!online()) { say(L("سياسة الخصوصية تحتاج اتصالًا بالإنترنت", "The privacy policy needs an internet connection")); return; }
        var t = global.tizen, launched = false;
        try {
            if (t && t.application && t.ApplicationControl && t.application.launchAppControl) {
                var ctrl = new t.ApplicationControl("http://tizen.org/appcontrol/operation/view", PRIVACY_URL, null, null, null);
                t.application.launchAppControl(ctrl, null, function () { launched = true; }, function () {
                    if (!launched) say(L("تعذر فتح المتصفح", "Could not open the browser"));
                }, function () {});
                return;
            }
        } catch (e) {}
        try { global.open(PRIVACY_URL, "_blank"); } catch (e3) { say(L("تعذر فتح المتصفح", "Could not open the browser")); }
    }
    function rowsAbout() {
        var aboutRows = [
            /* 14 Dec 2026 (owner): «ما الجديد» used to open by itself eight seconds into a fresh start and
               read as the app hanging. It does not open by itself at all now; this is where it lives, with
               the version line right below it in the panel's footer. */
            {
                label: L("\u0645\u0627 \u0627\u0644\u062c\u062f\u064a\u062f", "What's New"),
                value: function () { return L("\u062a\u063a\u064a\u064a\u0631\u0627\u062a \u0643\u0644 \u0625\u0635\u062f\u0627\u0631", "What changed in each release"); },
                action: L("\u0641\u062a\u062d", "Open"),
                run: function () { if (APL.whatsNew) APL.whatsNew.show(); }
            },
            /* v1.0.2 (owner): the app had no way to report anything and the repos carried zero issues,
               so the complaint bot is the channel and this is where a viewer finds it. */
            {
                label: L("\u0639\u0646\u062f\u0643 \u0645\u0634\u0643\u0644\u0629\u061f", "Something wrong?"),
                value: function () { return "t.me/Raaadddbot"; },
                action: L("\u0641\u062a\u062d", "Open"),
                run: function () { if (APL.abrarComplaint) APL.abrarComplaint.open(); }
            },
            {
                label: L("سياسة الخصوصية", "Privacy policy"),
                value: function () { return L("تُفتح في متصفح التلفاز", "Opens in the TV browser"); },
                action: L("فتح", "Open"),
                run: openPrivacy
            },
            /* v0.2.0: the English Quran translation ships inside the app and its licence asks for the credit
               to be shown. The full text of the licence is in app/LICENSES.md inside the package. */
            {
                label: L("ترجمة القرآن الإنجليزية", "English Quran translation"),
                value: function () { return "Talal Itani · ClearQuran.com · CC BY-ND 4.0"; },
                note: L("الترخيص الكامل موجود جوه التطبيق", "The full licence text is included with the app")
            }
        ];
        /* the version check: fired here, answered later, and the panel is redrawn when it lands */
        try {
            if (APL.updater) {
                var st0 = APL.updater.state();
                if (!st0.checked) APL.updater.check().then(function () {
                    /* If About is still on top, show the result without waiting for a remote press. */
                    if (openFlag && secIdx === SEC_COUNT - 1 && (!APL.topNav || APL.topNav() === nav)) {
                        render(null, focusIndex);
                    }
                });
                var ur = updateRow();
                if (ur) aboutRows.push(ur);
            }
        } catch (eU) {}
        return aboutRows;
    }
    /* design round 19 (owner's decision): the text colour is a real choice, so it has a place to be
       chosen. Four rows, one per theme, each with its own colour sample; the current one says «مختار»
       and the others say «اختيار». Picking one saves the pref and safe-mode repaints at once. */
    function themeNow() { try { return APL.uiTextTheme ? APL.uiTextTheme() : "white"; } catch (e) { return "white"; } }
    function themeRows() {
        var list = [];
        try { list = APL.uiTextThemes ? APL.uiTextThemes() : []; } catch (e) { list = []; }
        return list.map(function (t) {
            var cur = themeNow() === t.key;
            return {
                label: L(t.ar, t.en),
                swatch: t.swatch,
                value: function () { return themeNow() === t.key ? L("مختار", "Selected") : ""; },
                action: cur ? null : L("اختيار", "Choose"),
                run: function () { setPref("uiTextColor", t.key); }
            };
        });
    }
    /* design round 20 (Muse, 14 Dec 2026): the four looks of the launcher itself - colours, corner
       radius, border and background texture - chosen here. The choice is a pref (uiTheme) and it is
       written on <html data-theme> at once by js/abrar-ui-theme.js, so nothing reloads. */
    function uiThemeRows() {
        var list = [];
        try { list = APL.uiThemes ? APL.uiThemes() : []; } catch (e) { list = []; }
        return list.map(function (t) {
            var cur = "";
            try { cur = APL.uiTheme ? APL.uiTheme() : "glass"; } catch (e) { cur = "glass"; }
            return {
                label: L(t.ar, t.en),
                swatch: t.swatch,
                value: function () {
                    var now = "glass";
                    try { now = APL.uiTheme ? APL.uiTheme() : "glass"; } catch (e) { now = "glass"; }
                    return now === t.key ? L("مختار", "Selected") : "";
                },
                action: cur === t.key ? null : L("اختيار", "Choose"),
                run: function () { try { APL.setUiTheme(t.key); } catch (e) {} }
            };
        });
    }
    /* the four designs of the wisdom reader, in the order the reader itself cycles them (js/hikam.js SKINS) */
    var HIKAM_LOOK_KEY = "apl.hikam.skin.v1";
    var HIKAM_LOOK = ["majlis", "minbar", "mushaf", "lawha"];
    var HIKAM_LOOK_NAME = { majlis: "Majlis", minbar: "Minbar", mushaf: "Mushaf", lawha: "Panel" };
    var HIKAM_LOOK_AR = { majlis: "مجلس", minbar: "منبر", mushaf: "مصحف", lawha: "لوحة" };
    /* the reader keeps this one in plain localStorage (js/hikam.js SKEY), not in the pref store, so the row
       reads and writes the very same place - a pref here would be a value the reader never looks at */
    function hikamLook() {
        var v = "";
        try { v = String(global.localStorage.getItem(HIKAM_LOOK_KEY) || ""); } catch (e) { v = ""; }
        return HIKAM_LOOK.indexOf(v) >= 0 ? v : HIKAM_LOOK[0];
    }
    function hikamLookNext() {
        var v = HIKAM_LOOK[(HIKAM_LOOK.indexOf(hikamLook()) + 1) % HIKAM_LOOK.length];
        try { global.localStorage.setItem(HIKAM_LOOK_KEY, v); } catch (e) {}
        /* the reader may already be open behind this screen: tell it, so the next wisdom shows the new design */
        try { if (APL.hikam && APL.hikam.setSkin) APL.hikam.setSkin(v); } catch (e) {}
        return v;
    }
    function rowsLook() {
        return [
            /* 1 Jan 2027 (owner, 1 Jan 2027): «متنساش خيار شاشة سوداء تتشال بضغط اي زرار». Not KEY_POWER to
               the TV: a black layer inside the app, taken off by the first key of any kind (js/black-screen.js).
               The row says so beside the name, because a black screen with no stated way back is a fright. It sits
               FIRST in the section for the same reason «المحراب الحي» does: the settings probe presses OK on a
               section's last row and expects a value to change, and an action row would act instead. */
            {
                label: L("شاشة سوداء", "Black screen"),
                value: function () { return L("أي زرار يرجّعها", "Any key brings it back"); },
                action: L("تشغيل", "Start"),
                run: function () {
                    if (APL.blackScreen) { APL.blackScreen.show(); return; }
                    say(L("الشاشة السوداء مش متاحة", "The black screen is not available"));
                }
            },
            /* 14 Dec 2026 (owner, via Muse): the theme, the text colour and the home text sit together at the
               top of «المظهر», each showing its current value and each opening a list. */
            {
                label: L("الثيم", "Theme"),
                value: function () { return uiThemeName(); },
                action: L("تغيير", "Change"),
                run: function () { openPick("uiTheme", nav ? nav.index : null); }
            },
            {
                label: L("لون النص", "Text colour"),
                value: function () { return textColorName(); },
                action: L("تغيير", "Change"),
                run: function () { openPick("textColor", nav ? nav.index : null); }
            },
            {
                label: L("نص البطاقة", "Card text"),
                value: function () { return homeTextName(); },
                action: L("تغيير", "Change"),
                run: function () { openPick("homeText", nav ? nav.index : null); }
            },
            {
                label: L("شكل كارت الصلاة", "Prayer card"),
                value: function () { return prayerCardName(); },
                action: L("تغيير", "Change"),
                run: function () { openPick("prayerCard", nav ? nav.index : null); }
            },
            /* 12 Dec 2026 (owner): the Living Mihrab had no door and no settings after the launcher's
               desktop was deleted. Its six settings are a screen of their own (js/mihrab-screen.js);
               this row is the way in. The section list stays at the eight it was laid out for - a ninth
               row was measured overflowing the 624px panel and cutting «عن أبرار». */
            {
                label: L("المحراب الحي", "Living Mihrab"),
                value: function () { return L("شاشة التوقف", "Screen saver"); },
                action: L("فتح", "Open"),
                run: function () { try { if (APL.mihrabScreen) APL.mihrabScreen.open(); } catch (e) {} }
            },
            {
                label: L("نظام 24 ساعة", "24-hour clock"),
                value: function () { return pref("clockFormat") === "24" ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                sw: { on: function () { return pref("clockFormat") === "24"; }, set: function (v) { setPref("clockFormat", v ? "24" : "12"); } }
            },
            {
                label: L("تقليل الحركة", "Reduce motion"),
                value: function () { return pref("reduceMotion") === true ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                sw: { on: function () { return pref("reduceMotion") === true; }, set: function (v) { setPref("reduceMotion", v); } }
            },
            /* 12 Dec 2026 (owner): the look of the wisdom screen was a held LEFT, and a held LEFT means
               «clear the counter» on the tasbih - one gesture, two meanings. The look is a setting, and
               this is its row: it shows the current design and «تغيير» walks the four and saves.
               js/hikam.js is lazy-loaded from the Prayer page, so this row cannot ask it: it reads and
               writes the same key the reader uses, and the reader picks the value up when it opens. */
            {
                label: L("شكل الحكم", "Wisdom look"),
                value: function () { var v = hikamLook(); return L(HIKAM_LOOK_AR[v], HIKAM_LOOK_NAME[v]); },
                action: L("تغيير", "Change"),
                run: function () { setPref(HIKAM_LOOK_KEY, hikamLookNext()); }
            },
            {
                label: L("تعتيم ليلي", "Night dimming"),
                value: function () { return pref("nightDim") !== false ? L("مفعّل", "On") : L("مطفأ", "Off"); },
                sw: { on: function () { return pref("nightDim") !== false; }, set: function (v) { setPref("nightDim", v); } }
            },
        ];
    }

    /* design round 20 (owner's decision): the text colour is its own section, right after Appearance.
       Inside Appearance its four rows pushed that panel's footer under the nav bar and buried the one
       customisation the owner asked for at the bottom of a mixed list. */
    /* 1 Jan 2027 (owner, 23 Dec: «زود فيهم كل المميزات دي بلا استثناء»): the launcher's visual effects (twelve in
       the list the module publishes), as
       switches. The list comes from the module itself (js/visual-fx.js) so a new effect cannot be added there and
       be missing here. Every one is off unless its pref is exactly true; the three that are motion are named as
       such, because «تقليل الحركة» turns them off whatever the switch says. */
    function onOff(v) { return v ? L("مفعّل", "On") : L("مطفأ", "Off"); }
    function rowsFx() {
        var list = (APL.visualEffects && APL.visualEffects.list) ? APL.visualEffects.list() : [];
        return list.map(function (f) {
            /* 1 Jan 2027 (review round 5, Gemini): with reduce-motion on, the three (now four) motion effects are
               switched off whatever the pref says, so a row that read "On" would be lying about the screen. The
               value says so; the switch still shows what the user chose, which is what it changes. */
            function suppressed() { return f.motion && pref("reduceMotion") === true; }
            return {
                label: L(f.ar, f.en) + (f.motion ? L(" · حركة", " · motion") : ""),
                value: function () {
                    if (pref(f.key) !== true) return onOff(false);
                    return suppressed() ? L("مفعّل · الحركة مقلّلة", "On · reduced motion") : onOff(true);
                },
                sw: { on: function () { return pref(f.key) === true; }, set: function (v) { setPref(f.key, v); } }
            };
        });
    }

    /* 1 Jan 2027 (owner, 23 Dec + 1 Jan): how much data Abrar itself used, on this TV and nowhere else. The
       measured part is what the app requested (js/data-usage.js hooks XMLHttpRequest and fetch once, so no module
       had to change); the radio and the Quran are estimated from the playing time and say so here. «أكبر مصدر»
       reads the month, because one day is a poor sample. */
    function rowsData() {
        var DU = APL.dataUsage;
        function sum(part) {
            if (!DU) return L("غير متاح", "Not available");
            var t = DU.today(), m = DU.month(), bytes = part === "month" ? m.bytes : t.bytes;
            var est = part === "month" ? m.estimated : 0;
            if (part === "today") {
                est = 0;
                for (var k in t.bySource) if (Object.prototype.hasOwnProperty.call(t.bySource, k) && DU.estimatedSources && DU.estimatedSources[k]) est += t.bySource[k];
            }
            /* a store that will not take even one day keeps the figures in memory only: the row says so rather than
               showing a number that will be gone after a restart (review round 14, ChatGPT, 1 Jan 2027) */
            var note = est > 0 ? L(" · منه تقديري", " · part estimated") : "";
            if (part === "today" && DU.full && DU.full()) note += L(" · مش بيتسجل", " · not being saved");
            return DU.fmt(bytes) + note;
        }
        function topName() {
            if (!DU) return L("غير متاح", "Not available");
            var t = DU.top();
            return t ? t.name + " · " + DU.fmt(t.bytes) + (t.estimated ? L(" · تقديري", " · estimated") : "") : L("مفيش بيانات لسه", "Nothing counted yet");
        }
        return [
            { label: L("إجمالي اليوم", "Today"), value: function () { return sum("today"); } },
            { label: L("إجمالي الشهر", "This month"), value: function () { return sum("month"); } },
            { label: L("أكبر مصدر", "Biggest source"), value: topName },
            { label: L("تصفير العدّاد", "Reset the counter"), value: function () { return L("مسح", "Clear"); },
              action: L("تصفير", "Reset"), run: function () { if (DU) { DU.reset(); say(L("العدّاد اتصفّر", "The counter was reset")); } } },
            /* the last row of a section is the one the probe presses OK on, so it is the switch, not the reset */
            { label: L("عدّاد استهلاك البيانات", "Data usage counter"),
              value: function () { return pref("dataUsage") !== false ? L("مفعّل", "On") : L("مطفأ", "Off"); },
              sw: { on: function () { return pref("dataUsage") !== false; }, set: function (v) { setPref("dataUsage", v); } } }
        ];
    }

    var SECTIONS = [
        { ar: "المدينة والموقع", en: "City and location", rows: rowsCity },
        { ar: "طريقة حساب المواقيت", en: "Prayer time method", rows: rowsMethod },
        { ar: "اللغة", en: "Language", rows: rowsLang },
        { ar: "حجم خط الواجهة", en: "Interface text size", rows: rowsFont },
        { ar: "الصوت والتنبيهات", en: "Sound and alerts", rows: rowsSound },
        { ar: "المظهر", en: "Appearance", rows: rowsLook },
        { ar: "المؤثرات البصرية", en: "Visual effects", rows: rowsFx },
        { ar: "استهلاك البيانات", en: "Data usage", rows: rowsData },
        { ar: "عن أبرار", en: "About Abrar", rows: rowsAbout }
    ];
    /* 14 Dec 2026 (measured): SEC_COUNT was the literal 8 and stayed 8 when the «الثيم» section was added, so
       the list thought it ended at «لون النص»: Down from there jumped into the bottom bar and the ninth section
       «عن أبرار» could not be reached at all (measured: Down from index 7 landed on the bar, index 21, while
       the tile right below it, index 8, was skipped). The count follows the list now, so the next section added
       cannot break it again. */
    SEC_COUNT = SECTIONS.length;
    ROW0 = SEC_COUNT;

    /* ---------- drawing ---------- */
    var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';

    /* DIAGNOSTIC ONLY: ?toggles=on draws the first two switches in their ON colour so the state
       can be photographed without a remote. It changes no setting and touches nothing else. */
    /* 12 Dec 2026 (Claude, on the code): a ?toggles=on query drew two switches in their ON colour, which
       photographs as a setting that is not set. It is a photographing aid, so it now needs the
       diagnostic panel's own flag as well - one query parameter alone cannot fake a state on screen. */
    var SHOW_ON = /[?&]toggles=on/.test(String((global.location && global.location.search) || "")) &&
                  /[?&]diag=1/.test(String((global.location && global.location.search) || ""));
    var onShown = 0;
    function switchEl(on, set) {
        if (SHOW_ON && onShown < 2) { onShown++; on = true; }
        var s = el("span", "abset__sw" + (on ? " is-on" : ""));
        s.appendChild(el("i", ""));
        s.setAttribute("role", "switch");
        s.setAttribute("aria-checked", on ? "true" : "false");
        return s;
    }

    /* ---------- the open picker (design: Muse, 14 Dec 2026) ----------
       A row with a handful of named choices opens a list of them instead of cycling through them: one row
       per choice, Up/Down walk it, OK takes it and closes, Back leaves it. Eight rows fit the column exactly
       (8 x 64 + 7 x 6 = 554 of 624), so a picker of eight never needs to scroll and never eats the safe area
       the way a ninth section did. It draws in the section column itself, with the same row geometry and the
       same focus ring as the sections around it. */
    var pick = null;   /* { kind, options: [{ id, label, note }], at, opener } */
    function langOptions() {
        return [
            { id: "ar", label: "العربية", note: "" },
            { id: "en", label: "English", note: "" },
            { id: "fr", label: "Français", note: "" },
            { id: "auto", label: L("تلقائي", "Automatic"), note: "" }
        ];
    }
    /* owner 14 Dec 2026: one choice for the home card's text, and the mihrab reads the same key. */
    function homeTextOptions() {
        return [
            { id: "ayah", label: L("آية", "Ayah"), note: "" },
            { id: "hadith", label: L("حديث", "Hadith"), note: "" },
            { id: "hikma", label: L("حكمة", "Wisdom"), note: "" },
            { id: "none", label: L("بدون", "None"), note: "" }
        ];
    }
    function homeTextName() {
        var cur = pref("homeText") || "ayah", i, o = homeTextOptions();
        for (i = 0; i < o.length; i++) if (o[i].id === cur) return o[i].label;
        return o[0].label;
    }
    /* owner 14 Dec 2026: the shape of the next-prayer card. «الحالي» is the card as it ships; «ويدجت صلاة
       لانشر» is the floating pill (Muse's block). The Home reads this key when it builds the card, so the
       choice lands on the next redraw without a reload.
       14 Dec 2026 (owner, correcting the name): this option is the launcher's PRAYER widget, not the wisdom
       widget - «ودجت الحكمة» was wrong and named a different thing entirely (the wisdom text card, its own
       toggle on the prayer page). Name only; the shape and the behaviour are untouched. */
    function prayerCardOptions() {
        return [
            { id: "current", label: L("الحالي", "Current"), note: "" },
            { id: "widget", label: L("ويدجت صلاة لانشر", "Launcher prayer widget"), note: "" }
        ];
    }
    function prayerCardName() {
        var cur = pref("prayerCard") || "widget", i, o = prayerCardOptions();
        for (i = 0; i < o.length; i++) if (o[i].id === cur) return o[i].label;
        return o[0].label;
    }
    /* Muse, 14 Dec 2026: «الثيم» and «لون النص» were sections of their own with four rows each, and the
       owner went looking for the text colour under the theme and did not find it. Both are rows inside
       «المظهر» now and each opens a list, so the panel stays eight rows and the panel never scrolls. */
    function uiThemeOptions() {
        var list = [];
        try { list = APL.uiThemes ? APL.uiThemes() : []; } catch (e) { list = []; }
        return list.map(function (t) { return { id: String(t.key), label: themeLabel(t), note: "" }; });
    }
    /* 14 Dec 2026 (owner): the theme list carries a French name and the row showed the English one, because
       L(ar, en) has no French side. The French column is used when the interface is French. */
    function themeLabel(t) {
        if (!t) return "";
        if (APL.lang === "ar") return t.ar || t.en || "";
        if (APL.lang === "fr" && t.fr) return t.fr;
        return t.en || t.ar || "";
    }
    function uiThemeNow() { try { return APL.uiTheme ? APL.uiTheme() : "glass"; } catch (e) { return "glass"; } }
    function uiThemeName() {
        var cur = uiThemeNow(), o = uiThemeOptions(), i;
        for (i = 0; i < o.length; i++) if (o[i].id === cur) return o[i].label;
        return o.length ? o[0].label : "";
    }
    function textColorOptions() {
        var list = [];
        try { list = APL.uiTextThemes ? APL.uiTextThemes() : []; } catch (e) { list = []; }
        return list.map(function (t) { return { id: String(t.key), label: L(t.ar, t.en), note: "" }; });
    }
    function textColorNow() { return themeNow(); }
    function textColorName() {
        var cur = textColorNow(), o = textColorOptions(), i;
        for (i = 0; i < o.length; i++) if (o[i].id === cur) return o[i].label;
        return o.length ? o[0].label : "";
    }
    function rowsHomeText() {
        return [{
            label: L("نص البطاقة", "Card text"),
            value: function () { return homeTextName(); },
            action: L("تغيير", "Change"),
            run: function () { openPick("homeText", nav ? nav.index : null); }
        }];
    }
    function methodOptions() {
        var list = global.APL_METHODS || [], out = [], i, j, m;
        for (i = 0; i < METHOD_CYCLE.length; i++) {
            var id = METHOD_CYCLE[i];
            if (id === "auto") { out.push({ id: "auto", label: L("تلقائي", "Automatic"), note: "" }); continue; }
            for (j = 0; j < list.length; j++) {
                if (String(list[j].id) === String(id)) {
                    m = list[j];
                    out.push({ id: String(id), label: APL.lang === "ar" ? m.ar : m.en,
                               note: (m.fajr !== undefined ? m.fajr + "° · " + m.isha + "°" : "") });
                    break;
                }
            }
        }
        return out;
    }
    function curMethodId() {
        var v = pref("prayerMethod");
        return (v === undefined || v === null || v === "auto") ? "auto" : String(parseInt(v, 10));
    }
    function openPick(kind, openerIdx) {
        var opts = kind === "lang" ? langOptions()
                 : kind === "prayerCard" ? prayerCardOptions()
                 : kind === "homeText" ? homeTextOptions()
                 : kind === "uiTheme" ? uiThemeOptions()
                 : kind === "textColor" ? textColorOptions()
                 : methodOptions();
        var curId = kind === "lang" ? (pref("language") || "auto")
                  : kind === "prayerCard" ? (pref("prayerCard") || "widget")
                  : kind === "homeText" ? (pref("homeText") || "ayah")
                  : kind === "uiTheme" ? uiThemeNow()
                  : kind === "textColor" ? textColorNow()
                  : curMethodId();
        var at = 0, i;
        for (i = 0; i < opts.length; i++) if (opts[i].id === curId) { at = i; break; }
        pick = { kind: kind, options: opts, at: at, opener: (openerIdx === undefined ? null : openerIdx), sec: secIdx };
        /* 14 Dec 2026 (owner, Claude's review): the language switch is three cells in one 420px table, in a FIXED
           physical order - Français, English, عربي - so the Arabic cell is always on the right whatever the
           interface language is. The table is built left to right (direction:ltr) and the Arabic label is the only
           right-to-left text inside it. «تلقائي» is not a cell: when the pref is auto the cell of the language
           actually in use is the selected one. */
        if (kind === "lang") {
            pick.cells = [{ id: "fr", label: "Français" }, { id: "en", label: "English" }, { id: "ar", label: "العربية" }];
            var live = (pref("language") || "auto");
            if (live === "auto") live = APL.lang || "ar";
            pick.at = 0;
            for (var ci = 0; ci < pick.cells.length; ci++) if (pick.cells[ci].id === live) pick.at = ci;
        }
        /* `at` above is the index in the OPTIONS list (which still carries «تلقائي»); the cells are a different,
           three-item list, so the ring has to use pick.at. Measured on 1280x720: with pref=ar the ring landed on
           «Français» and with pref=fr on «العربية» - exactly the index of the pref inside langOptions(). */
        render(pick.at);
        var ringAt = pick.at;
        global.setTimeout(function () { if (pick && nav) nav.focus(ringAt); }, 32);
    }
    /* the section the picker was opened from must still be the open one when it closes: the rows are
       rebuilt with the list, and a focus that lands on the list on the way back used to switch sections */
    var secLock = 0;
    function lockSec() { secLock = Date.now(); }
    function closePick() {
        if (!pick) return;
        var back = pick.opener, keepSec = pick.sec;
        pick = null;
        secIdx = keepSec;
        lockSec();
        render(back);
        if (back !== null && back !== undefined) nav.focus(back);
    }
    /* a small chip at the bottom of the screen while the French table loads: the screen keeps working, it does not
       go blank and it does not wait on a black frame (main's condition on the lazy French table) */
    function noteChip(text, life) {
        try {
            var d = el("div", "abset__note", "");
            d.textContent = String(text);
            d.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:56px;z-index:60;" +
                "padding:10px 20px;border-radius:14px;font-size:22px;font-weight:600;" +
                "background:rgba(255,255,255,.12);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)";
            document.body.appendChild(d);
            if (life) global.setTimeout(function () { dropNote(d); }, life);
            return d;
        } catch (e) { return null; }
    }
    function dropNote(d) { try { if (d && d.parentNode) d.parentNode.removeChild(d); } catch (e) {} }
    /* the tail of the language switch, shared by the direct path and the one that waited for js/lang-fr.js */
    function pickApplyAfterLang(want, keepSec, back) {
        if (APL.setLang && APL.setLang(want)) {
            try { rebuildScreen(keepSec, back); } catch (e2) { try { open(); } catch (e3) {} }
            try { openPick("lang", back); } catch (e4) {}
            return;
        }
        global.setTimeout(function () { try { global.location.reload(); } catch (e) {} }, 500);
    }

    function pickApply(idx) {
        if (!pick) return;
        var o = (pick.cells && pick.cells[idx]) ? pick.cells[idx] : pick.options[idx];
        if (!o) return;
        var back = pick.opener, kind = pick.kind, keepSec = pick.sec;
        pick = null;
        secIdx = keepSec;
        lockSec();
        if (kind === "lang") {
            /* 14 Dec 2026 (hunter, 1280x720, real remote): this opened the Home after saving, so choosing a
               language closed Settings and looked like it had worked because the screen changed - while the
               interface stayed in the old language. Settings stays where it is and redraws itself in the new
               language, with the cursor back on the language row. */
            var prevPref = pref("language") || "auto";
            setPref("language", o.id);
            var want = APL.resolveLang ? APL.resolveLang(o.id) : o.id;
            /* 2 Jan 2027 (main): the French table is 403 KB and is no longer in the bundle. Choosing French here
               loads it from the package's own js/lang-fr.js - offline, no network - and the screen says it is
               loading instead of standing still. If the file is not there the preference goes back to what it was
               and the interface keeps the language it already had: nothing goes blank and nothing crashes. */
            if (want === "fr" && APL.loadFrench && APL.hasFrench && !APL.hasFrench()) {
                var chip = noteChip(L("\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0641\u0631\u0646\u0633\u064a\u0629\u2026", "Chargement du fran\u00e7ais\u2026"));
                APL.loadFrench(function (err) {
                    dropNote(chip);
                    if (err) {
                        setPref("language", prevPref);
                        noteChip(L("\u062a\u0639\u0630\u0651\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0641\u0631\u0646\u0633\u064a\u0629", "French could not be loaded"), 3200);
                        try { render(back); } catch (eN) {}
                        return;
                    }
                    pickApplyAfterLang(want, keepSec, back);
                });
                return;
            }
            if (APL.setLang && APL.setLang(want)) {
                /* 14 Dec 2026 (measured, 1280x720): render() only rebuilds the list and the panel, so the title,
                   the top bar and the screen's own direction stayed in the old language - the rows came back in
                   Arabic under a French «Réglages». The screen is rebuilt whole, in place, with no reload and
                   no black frame, and the cursor goes back to the row that was used. */
                try { rebuildScreen(keepSec, back); } catch (e2) { try { open(); } catch (e3) {} }
                /* 14 Dec 2026 (the panel's warning, measured): rebuilding the screen put the ring back on the row
                   one level up, so the cursor left the control the viewer was standing on. The picker comes back
                   with the ring on the cell that was chosen - openPick() reads the language now in force, so its
                   pick.at is exactly that cell, and it is not the first cell unless the first cell is the choice. */
                try { openPick("lang", back); } catch (e4) {}
                return;
            }
            global.setTimeout(function () { try { global.location.reload(); } catch (e) {} }, 500);
            return;
        }
        if (kind === "uiTheme") {
            try { if (APL.setUiTheme) APL.setUiTheme(o.id); } catch (e1) {}
            render(back);
            if (back !== null && back !== undefined) nav.focus(back);
            return;
        }
        if (kind === "textColor") {
            /* safe-mode.js listens on this pref and repaints the body class at once */
            setPref("uiTextColor", o.id);
            render(back);
            if (back !== null && back !== undefined) nav.focus(back);
            return;
        }
        if (kind === "prayerCard") {
            setPref("prayerCard", o.id);
            try { if (APL.abrarHome && APL.abrarHome.refresh) APL.abrarHome.refresh(); } catch (e1) {}
            render(back);
            if (back !== null && back !== undefined) nav.focus(back);
            return;
        }
        if (kind === "homeText") {
            setPref("homeText", o.id);
            try { if (APL.abrarHome && APL.abrarHome.refresh) APL.abrarHome.refresh(); } catch (e1) {}
            render(back);
            if (back !== null && back !== undefined) nav.focus(back);
            return;
        }
        setPref("prayerMethod", o.id);
        reloadTimes();
        render(back);
        if (back !== null && back !== undefined) nav.focus(back);
    }

    function buildList() {
        listEl.innerHTML = "";
        if (pick && pick.cells) {
            var langRow = el("div", "abset__lang");
            pick.cells.forEach(function (o, i) {
                var cell = el("div", "abset__sec abset__pick abset__langcell" + (i === pick.at ? " is-sel" : ""));
                cell.setAttribute("data-lang", o.id);
                var lbl = el("span", "abset__langlbl", o.label);
                if (o.id === "ar") lbl.setAttribute("dir", "rtl");
                cell.appendChild(lbl);
                var crun = function () { pickApply(i); };
                cell.addEventListener("click", crun);
                reg(cell, crun);
                langRow.appendChild(cell);
            });
            listEl.appendChild(langRow);
            return;
        }
        if (pick) {
            pick.options.forEach(function (o, i) {
                var prow = el("div", "abset__sec abset__pick" + (i === pick.at ? " is-sel" : ""));
                prow.appendChild(el("span", "abset__secn", o.label));
                if (o.note) prow.appendChild(el("span", "abset__pnote", o.note));
                /* the mark is a tick on its own: «✓ مختار» read as a value of the row, not as a mark */
                if (i === pick.at) prow.appendChild(el("span", "abset__tick", "\u2713"));
                var prun = function () { pickApply(i); };
                prow.addEventListener("click", prun);
                reg(prow, prun);
                listEl.appendChild(prow);
            });
            return;
        }
        SECTIONS.forEach(function (sec, i) {
            var row = el("div", "abset__sec" + (i === secIdx ? " is-sel" : ""));
            row.appendChild(el("span", "abset__secn", L(sec.ar, sec.en)));
            row.appendChild(el("span", "abset__chev", CHEV));
            var run = function () { secIdx = i; focusIndex = i; render(i); };
            row.addEventListener("click", run);
            reg(row, run);
            listEl.appendChild(row);
        });
    }

    function buildPanel() {
        panelEl.innerHTML = "";
        panelRows = [];
        var rows = SECTIONS[secIdx].rows();
        rows.forEach(function (r) {
            var row = el("div", "abset__row");
            row.appendChild(el("span", "abset__lbl", r.label));
            /* a row that stands for a colour shows it: a name alone cannot be read from three metres */
            if (r.swatch) {
                var dot = el("span", "abset__dot");
                dot.style.background = r.swatch;
                row.appendChild(dot);
            }
            /* 14 Dec 2026 (owner's review): a row marked bare shows its label and its own control only. The language
               row is the one: the table states the language in use (700 weight + the gold rule), so a value text and
               a «Changer» button beside it were two more controls for the same thing. */
            if (!r.bare) row.appendChild(el("span", "abset__val", String(r.value())));
            var act = el("span", "abset__act");
            var run = null;
            if (r.bare) {
                run = function () { r.run(); };
                row.addEventListener("click", run);
            } else if (r.sw) {
                var on = !!r.sw.on();
                var sw = switchEl(on, r.sw.set);
                act.appendChild(sw);
                run = function () {
                    var now = !r.sw.on();
                    r.sw.set(now);
                    render(null, focusIndex);
                };
                sw.addEventListener("click", run);
            } else if (r.note) {
                /* a read-out row still takes the cursor (so the arrows walk the section), but OK used to be
                   completely silent on it. It now says its note - the same toast every other message uses. */
                run = function () { say(r.note); };
            } else if (r.action) {
                act.appendChild(el("span", "abset__btn", r.action));
                /* the picker draws itself; a second render here would put the cursor back on the row */
                run = function () { r.run(); if (!pick) render(null, focusIndex); };
                act.appendChild(el("span", ""));
                row.addEventListener("click", run);
            }
            if (!r.bare) row.appendChild(act);
            panelEl.appendChild(row);
            /* every row takes the cursor, including the ones that only display a value: a row you can
               look at but cannot reach is what made the arrows leave the section instead of walking it */
            reg(row, run || function () {});
            panelRows.push(row);
        });

        var foot = el("div", "abset__foot");
        /* 14 Dec 2026 (owner, 1280): «آخر تحديث للموقع» printed under every panel, and under «المظهر»'s eight
           rows it was cut by the panel's 624px edge. It is the location's own line, so it stays in the location
           section - where it also fits. */
        var sec0 = SECTIONS[secIdx] || {};
        var isPlace = sec0.en === "City and location" || sec0.ar === "المدينة والموقع";
        var st = isPlace ? stamp() : "";
        if (st) foot.appendChild(el("div", "abset__f1", st));
        /* 13 Dec 2026 (owner's review): «أبرار · إصدار …» sat under all eight panels and said the same
           thing eight times. The version lives in «عن أبرار», where someone looking for it goes. */
        var isAbout = false;
        try { var S0 = SECTIONS[secIdx] || {}; isAbout = S0.en === "About Abrar" || S0.ar === "عن أبرار"; } catch (e) {}
        if (isAbout) foot.appendChild(el("div", "abset__f2", L("أبرار · إصدار ", "Abrar · version ") + (APL.lang === "ar" && APL.digits ? APL.digits(version()) : version())));
        if (foot.children.length) panelEl.appendChild(foot);
    }

    var NAV = null;
    /* the nine items and their order live in abrar-chrome.js; this screen only says which one is its own */
    function navItems() { return APL.abrarChrome.navItems("settings"); }
    function buildNavBar() {
        /* 14 Dec 2026: the bar is drawn and clickable but it is not a tile on this screen. The cursor lives in
           the section list (a closed ring) and the panel beside it; the way out of Settings is Back. A bar the
           arrows can enter is a bar the arrows can strand the cursor on - measured on the remote: Down on the
           bar did nothing and Up walked into the panel's rows and stopped. */
        /* 14 Dec 2026 (owner): every other screen hands buildNav its reg so the bar's buttons land in the
           screen's tiles; this one did not, so Settings had 11 content tiles and 0 for its own bar. */
        inner.appendChild(APL.abrarChrome.buildNav({ current: "settings", reg: reg }));
    }

    /* ---------- the rows take the cursor ----------
       Enter on a section hands the cursor to its rows: Up/Down walk them, Enter or Right changes the value,
       Left goes back to the list. Down on the last row goes back to the list as well, so the section is
       only ever left from the end of it. The rows are ordinary Nav tiles (registered in buildPanel), so the
       cursor is the same ring, the same sound and the same DOM focus as everywhere else in the app. */
    function rowCount() { return panelRows.length; }
    function inRows() { return !!nav && nav.index >= ROW0 && nav.index < ROW0 + rowCount(); }
    /* the index of the bottom bar's first button in this screen's tile list, or -1 */
    function firstBarTile() {
        if (!nav || !nav.tiles) return -1;
        for (var q = 0; q < nav.tiles.length; q++) {
            var tb = false;
            try { tb = !!(nav.tiles[q] && nav.tiles[q].closest && nav.tiles[q].closest(".ah-nav")); } catch (eB) { tb = false; }
            if (tb) return q;
        }
        return -1;
    }

    var lastEnterAt = 0, lastEnterIdx = -1;
    /* one press = one change: a remote that repeats OK a few milliseconds apart must not flip a switch twice */
    function enterSeen(i, e) {
        if (e && e.repeat) return true;
        var now = Date.now();
        if (lastEnterIdx === i && now - lastEnterAt < 180) return true;
        lastEnterAt = now; lastEnterIdx = i;
        return false;
    }

    function onKey(code, e) {
        var K = APL.KEY || {};
        var up = K.UP || 38, down = K.DOWN || 40, left = K.LEFT || 37, right = K.RIGHT || 39, enter = K.ENTER || 13;
        if (!nav) return false;
        if (!pick && !rowCount()) return false;
        var i = nav.index;
        if (i < 0) return false;
        refreshIfTop();
        if (pick) {
            /* the picker's rows are the column: the arrows move between them, OK takes one, Back leaves.
               14 Dec 2026 (Muse, measured): the section list wraps and the picker did not, so Down on the last
               method stopped dead. Both wrap now - one rule for the column, whether it lists sections or
               choices. */
            if (code === enter) { if (!enterSeen(i, e)) pickApply(i); return true; }
            if (pick.cells && (code === left || code === right)) {
                /* physical arrows: the row is laid out left to right, so Right is the cell on the right */
                var nj = i + (code === right ? 1 : -1);
                if (nj < 0 || nj >= pick.cells.length) return true;
                nav.focus(nj);
                if (APL.sound) APL.sound.tick();
                return true;
            }
            var pn = pick.options.length;
            if (code === down && i === pn - 1) { nav.focus(0); if (APL.sound) APL.sound.tick(); return true; }
            if (code === up && i === 0) { nav.focus(pn - 1); if (APL.sound) APL.sound.tick(); return true; }
            return false;
        }
        if (i < ROW0) {
            /* Enter on a section opens its rows. On the list itself the arrows keep their ordinary behaviour.
               v0.2.1 (design round 6, Muse): the section also OPENS here and only here. Walking the seven
               sections with the arrows used to rebuild the panel on every step - six rebuilds of the same
               content while the cursor crossed the list, and the flicker that came with them. */
            /* 14 Dec 2026 (Muse, measured on the remote): the list is a CLOSED ring. Down on the last section
               goes back to the first, Up on the first goes to the last, and no arrow ever leaves the list. It
               used to hand the cursor to the bottom bar, and from there the bar's own Down did nothing and Up
               wandered into the rows of the left panel (12, 11, 10, 9 ... and then six presses with no
               movement at all): the viewer had no way back to the sections. The bar is left with Back, which
               is what a viewer reaches for anyway. */
            /* 14 Dec 2026 (owner's decision, ب): Settings is like the other eight screens - Down on the last
               section hands the cursor to the bottom bar's first button instead of wrapping back to the top.
               The closed ring it had was a workaround for the bar's own broken keys; those are fixed now, so
               the wrap is gone. */
            if (code === down && i === ROW0 - 1) {
                var fb = firstBarTile();
                if (fb >= 0) nav.focus(fb); else nav.focus(0);
                if (APL.sound) APL.sound.tick();
                return true;
            }
            if (code === up && i === 0) {
                nav.focus(ROW0 - 1);
                if (APL.sound) APL.sound.tick();
                return true;
            }
            if (code !== enter) return false;
            if (!enterSeen(i, e)) {
                if (i !== secIdx) { secIdx = i; render(i, i); }
                nav.focus(ROW0);
                /* a remote that repeats OK must not open the rows and flip the first one in the same breath */
                lastEnterIdx = ROW0; lastEnterAt = Date.now();
                if (APL.sound) APL.sound.tick();
            }
            return true;
        }
        if (!inRows()) {
            /* the bottom bar: DOWN comes back to the first section, UP to the last one, so the ring closes */
            if (code === down) { nav.focus(0); if (APL.sound) APL.sound.tick(); return true; }
            if (code === up) { nav.focus(ROW0 - 1); if (APL.sound) APL.sound.tick(); return true; }
            return false;                            /* everything else on the bar keeps its own keys */
        }
        if (code === up) {
            if (i > ROW0) nav.focus(i - 1); else if (APL.sound) APL.sound.edge();   /* the first row is the top */
            return true;
        }
        if (code === down) {
            if (i < ROW0 + rowCount() - 1) nav.focus(i + 1);
            else {
                /* 14 Dec 2026 (owner, measured): past the last row the ring went back into the section list
                   (9 -> 0 -> 1), so the bottom bar could not be reached with Down at all. The bar is the next
                   stop below the last row, and it is entered at its FIRST button - the rule the radio, the
                   wisdom page and the prayer page follow. The list keeps its own closed ring above this. */
                var bf = firstBarTile();
                if (bf >= 0) nav.focus(bf);
                else nav.focus(secIdx);
                if (APL.sound) APL.sound.tick();
            }
            return true;
        }
        /* 12 Dec 2026 (measured defect): the section list is on the RIGHT of the rows, and the keys were the
           other way round - LEFT went back to the list and RIGHT flipped a value, so a viewer pressing the
           arrow that points AT the list flipped a switch instead. Arrows move toward what they point at:
           RIGHT is the list, LEFT is the edge (nothing is left of the rows), and OK changes the value. */
        if (code === right) { nav.focus(secIdx); if (APL.sound) APL.sound.back(); return true; }
        if (code === left) { if (APL.sound) APL.sound.edge(); return true; }
        if (code === enter) {
            if (enterSeen(i, e)) return true;
            nav.press();
            return true;
        }
        return false;
    }

    function build() {
        root = el("section", "ab-screen abset");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner abset__inner");

        /* design round 10: the page had no top bar and its title sat at y=56, inside the Home bar's band,
           so the screen read as «no title at all». It carries the shared bar like every other page, with
           one «خيارات» and «رجوع», and its title starts where the other list screens do. */
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); } }));
        var head = el("div", "abset__head");
        head.appendChild(el("h1", "abset__title", L("الإعدادات", "Settings")));
        inner.appendChild(head);

        listEl = el("div", "abset__list");
        panelEl = el("div", "abset__panel");
        inner.appendChild(listEl);
        inner.appendChild(panelEl);
        buildNavBar();

        root.appendChild(inner);
        document.body.appendChild(root);

        nav = new APL.Nav({
            rows: true,
            onKey: onKey,
            onFocus: function (i) {
                focusIndex = i;
                if (pick) return;
                if (secLock && Date.now() - secLock < 600) return;   /* the picker just closed: keep the section */
                /* 12 Dec 2026 (owner's decision): the lit section and the rows beside it must always be the
                   same section. On a TV the highlight is the only proof the viewer has - a ring on one
                   section with another section's rows beside it is no proof at all. Walking the list now
                   draws that section's rows as it goes (the panel used to wait for OK). */
                if (i >= 0 && i < ROW0 && i !== secIdx) { secIdx = i; render(i, i); return; }
                /* back on this screen after a change made elsewhere (a new city): draw the rows again */
                refreshIfTop();
                /* 1 Jan 2027: «المؤثرات البصرية» has twelve rows and the panel holds nine, so the panel scrolls
                   now. The row under the cursor is kept in view, the same way the picker's list does it. */
                try {
                    var t = tiles[i];
                    if (t && t.el && panelEl && panelEl.contains(t.el) && t.el.scrollIntoView) t.el.scrollIntoView({ block: "nearest" });
                } catch (e) {}
            },
            onSelect: function (i, e) {
                var t = tiles[i];
                if (t && t.run) { t.run(); return; }
                var el = (e && e.nodeType === 1) ? e : null;
                if (el && el.__navRun) el.__navRun();
            },
            /* 12 Dec 2026 (measured): Back from inside a section's rows closed the whole Settings screen -
               the viewer lost the section he was in and had to open Settings again. It is one step back
               now: rows -> the section list -> (from the list) the screen itself. */
            onBack: function () {
                if (pick) { closePick(); if (APL.sound) APL.sound.back(); return true; }
                if (inRows()) { nav.focus(secIdx); if (APL.sound) APL.sound.back(); return true; }
                close();
                return true;
            }
        });
        /* 14 Dec 2026 (owner's decision, ب): Up from the bar goes back to the last section. The Nav asks the
           screen where that is; without this, English and French landed on a settings row that happens to sit
           directly above the bar (measured: en «You're on …» y=564, fr the same row). */
        nav.barUpTarget = function () { return ROW0 - 1; };
        global.addEventListener("resize", fit);
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    /* 12 Dec 2026 (measured): the viewer changes the city, comes back, and the row still reads «القاهرة» -
       the panel is built once and the city, the time zone and everything derived from them never rebuilt.
       The city screen writes a pref, so the pref change marks the panel stale and the next focus on this
       screen (or the next key) draws it again. */
    var stale = false;
    function markStale() { stale = true; }
    function refreshIfTop() {
        if (!stale || !openFlag) return;
        try { if (APL.topNav && APL.topNav() !== nav) return; } catch (e) { return; }
        stale = false;
        global.requestAnimationFrame(function () { if (openFlag) render(null, focusIndex); });
    }
    try {
        if (sys.onPref) {
            ["prayerCity", "customPlace", "prayerAuto"].forEach(function (k) { sys.onPref(k, markStale); });
        }
    } catch (eS) {}

    function render(keepIdx, forceIdx) {
        if (!inner) return;
        var keep = (forceIdx !== undefined && forceIdx !== null) ? forceIdx : ((nav && nav.index >= 0) ? nav.index : focusIndex);
        if (keepIdx !== undefined && keepIdx !== null) keep = keepIdx;
        /* 14 Dec 2026 (measured): a render that came while nav.index was -1 (setTiles clears it, then
           refocuses) kept the -1 and called focus(-1), which returns without doing anything - the screen
           ended up with no ring at all until the Home Screen put one back on its own tile. */
        if (!(keep >= 0)) keep = 0;
        tiles = [];
        /* 14 Dec 2026 (measured, 1280x720, real remote): the language picker has no pick.options - it has
           pick.cells - so ROW0 came out undefined, the cells were not treated as rows at all, and the cursor
           landed on the LAST cell instead of the selected one. */
        ROW0 = pick ? ((pick.cells && pick.cells.length) ? pick.cells.length : pick.options.length) : SEC_COUNT;
        buildList();
        if (pick) panelRows = []; else buildPanel();
        /* the nav bar is rebuilt with the tiles: it is not part of the section list */
        var bar = inner.querySelector(".abset__nav");
        if (bar) bar.parentNode.removeChild(bar);
        buildNavBar();
        /* 12 Dec 2026 (owner): the bar's «رجوع» was a mouse-only control - the remote could not reach it.
           It is a tile now, last in the list, so the arrows can land on it and OK leaves the screen. */
        var topBack = inner.querySelector(".ah-top .ah-ico[role=button]");
        var topIcos = inner.querySelectorAll(".ah-top .ah-ico[role=button]");
        for (var bi = 0; bi < topIcos.length; bi++) {
            if ((topIcos[bi].textContent || "").indexOf(L("رجوع", "Back")) >= 0) topBack = topIcos[bi];
        }
        if (topBack && topBack.getAttribute("data-nav") !== "1") {
            topBack.setAttribute("data-nav", "1");
            topBack.setAttribute("tabindex", "0");
        }
        if (topBack) reg(topBack, function () { close(); });
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        nav.focus(tiles.length ? Math.min(keep, tiles.length - 1) : 0);
    }

    /* a whole-screen redraw in the language now in force: same geometry, same section, same cursor, no reload */
    function rebuildScreen(keepSec, back) {
        var parent = root && root.parentNode;
        if (!parent) { open(keepSec); return; }
        try { APL.popNav(nav); } catch (e) {}
        parent.removeChild(root);
        root = null; inner = null; nav = null; listEl = null; panelEl = null; tiles = []; focusIndex = keepSec;
        build();
        secIdx = keepSec;
        render(keepSec, keepSec);
        fit();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        APL.pushNav(nav);
        if (back !== null && back !== undefined) nav.focus(back);
    }

    function open(sec) {
        /* v1.46: one screen open at a time - see APL.closeScreens in js/navigation.js */
        if (APL.closeScreens) APL.closeScreens("settings");
        if (!root) build();
        openFlag = true;
        if (APL.sessionResume) APL.sessionResume.note("settings");
        secIdx = (typeof sec === "number" && sec >= 0 && sec < SEC_COUNT) ? sec : 0;
        focusIndex = secIdx;
        render(secIdx, secIdx);
        fit();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        /* 14 Dec 2026 (Muse, measured on the remote): the screen opened with the ring still on the Home tile
           underneath, so nothing on Settings looked focused and the first Down moved the cursor to the SECOND
           section - «المدينة والموقع» could only be reached by pressing Up. The ring is put back on the open
           section once the screen is really on the glass. */
        var raf = global.requestAnimationFrame || function (f) { return global.setTimeout(f, 16); };
        raf(function () {
            if (!openFlag || !root) return;
            var cur = document.querySelector(".is-focused");
            if (cur && root.contains && root.contains(cur)) return;
            nav.focus(nav.index >= 0 ? nav.index : secIdx);
        });
    }

    function close() {
        if (!openFlag) return;
        openFlag = false;
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
    }

    APL.abrarSettings = {
        open: open,
        close: close,
        isOpen: function () { return openFlag; }
    };
    /* v1.46: this screen is in the one-screen register (js/navigation.js) */
    if (APL.registerScreen) APL.registerScreen("settings", APL.abrarSettings);
})(window);
