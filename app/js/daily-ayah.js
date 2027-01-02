/* ============================================================
   daily-ayah.js — «آية اليوم» for the Home screen.

   The Home screen carries one verse with its reference, and the text comes
   from the same Quran data the Mushaf draws (app/data/ayah-daily.json, made by
   tools/make-daily-ayah.py from app/data/quran). No free-form wisdom text and
   no unverified quote reaches the screen: the only content here is a verse and
   "سورة <name>: <ayah>".

   The pick is the day number, so every TV shows the same verse on the same day
   and it changes at midnight without a timer of its own.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    var list = null, loading = false, tried = false, waiting = [];

    function path() {
        try { return global.APL_ASSET ? global.APL_ASSET("data/ayah-daily.json") : "data/ayah-daily.json"; }
        catch (e) { return "data/ayah-daily.json"; }
    }

    function fire() {
        var cbs = waiting;
        waiting = [];
        cbs.forEach(function (f) { try { f(list); } catch (e) {} });
    }

    function load(cb) {
        if (list && list.length) { if (cb) { try { cb(list); } catch (e) {} } return; }
        /* one attempt only: a failed read must never turn into a fetch loop (it froze the whole
           screen behind a pending request on a device that could not read the file) */
        if (tried) { if (cb) { try { cb(list); } catch (e) {} } return; }
        if (cb) waiting.push(cb);
        if (loading) return;
        loading = true;
        try {
            var x = new global.XMLHttpRequest();
            x.open("GET", path(), true);
            x.onreadystatechange = function () {
                if (x.readyState !== 4) return;
                loading = false;
                try {
                    var d = JSON.parse(x.responseText || "[]");
                    if (d && d.length) list = d;
                } catch (e) { list = null; }
                if (!list) tried = true;
                fire();
            };
            x.onerror = function () { loading = false; tried = true; fire(); };
            /* round 23: a read that stalls left loading = true for ever - no ayah, no retry, and every later caller
               queued behind it. The timeout ends it the same way a failure does. */
            x.timeout = 15000;
            x.ontimeout = x.onerror;
            x.send();
        } catch (e) { loading = false; tried = true; fire(); }
    }

    function dayIndex(when) {
        var t = (when === undefined) ? Date.now() : ((when instanceof global.Date) ? when.getTime() : Number(when));
        return Math.floor(t / 86400000);
    }

    function forDay(n) {
        if (!list || !list.length) return null;
        var i = Math.abs(Math.floor(Number(n) || 0)) % list.length;
        return list[i];
    }

    APL.dailyAyah = {
        load: load,
        list: function () { return list; },
        dayIndex: dayIndex,
        forDay: forDay,
        today: function (when) { return forDay(dayIndex(when)); },
        markup: function (v) {
            if (!v) return "";
            var ref = v.ref;
            /* §16.66 (settled 11 Dec): the ayah MARK ﴿٧﴾ keeps Arabic-Indic because it is part of
               the revealed text; the source line «سورة إبراهيم: 7» is a label, so its number is
               Latin like every other interface number.
               v1.44 (D41): in English the label is English too. «سورة الإسراء: 80» under an English
               «Verse of the day» was the last Arabic line on an otherwise English screen. The surah
               names come from APL.surahNameEn (js/surah-names.js), the same list the mushaf uses - no second copy.
               French has no surah-name list yet, so French keeps the Arabic reference (the owner's
               call). The test is written as «not Arabic and not French» on purpose: this repo forbids
               comparing a language to "en", because that sends every other language into the Arabic
               branch. */
            /* 14 Dec 2026 (owner, on the French Home shot): «سورة القصص: 24» was the last Arabic line on a
               French screen. French has no surah-name list of its own, and the English one is the standard
               transliteration, so French uses the same names with «Sourate» and French spacing before the
               colon - one list, no second copy. */
            /* 2 Jan 2027: the names are in the bundle (js/surah-names.js) - the mushaf reader is lazy now, and this
               card is drawn before anyone has opened it. */
            if (APL.lang !== "ar" && APL.surahNameEn && v.s) {
                ref = (APL.lang === "fr" ? "Sourate " : "Surah ") + APL.surahNameEn(Number(v.s)) + (APL.lang === "fr" ? " : " : ": ") + v.a;
            }
            return '<div class="sx-ev sx-ayah"><div class="sx-ayah__t">' + v.text +
                '</div><div class="sx-ayah__s">' + ref + '</div></div>';
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
if (typeof module !== "undefined" && module.exports) { module.exports.APL = (typeof window !== "undefined" ? window : globalThis).APL; }
