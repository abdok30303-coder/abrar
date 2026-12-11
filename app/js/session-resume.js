/* ============================================================
   session-resume.js — reopen the screen the reader was on.

   The TV tears a web app's webview down when it is left for an input or another app, and the app
   then starts again on its Home Screen. This keeps one small record of the last screen that was
   really on the glass and reopens it on the next cold start, quietly: no toast, no new row on the
   Home Screen, and «متابعة من حيث توقفت» stays the mushaf's own saved position (design round 6).

   Rules, all of them deliberate:
   - Only the screens a reader spends time on are recorded. Home is not one of them, and a screen
     that is not in this list is never restored.
   - The record expires after 12 hours: a TV switched on the next morning starts on Home, not on
     last night's settings page.
   - It is one shot. The record is removed the moment it is read, so a second start does not reopen
     the same screen again.
   - Anything that goes wrong (an unreadable record, a screen whose module is missing, a screen that
     throws on open) leaves the Home Screen in place: this is a convenience, never a startup path the
     app depends on.
   - It never fights a screen that is already open - the adhan card a prayer alarm opens, or a page
     the app was launched for - and it never opens on top of one.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    if (!APL) return;

    var KEY = "apl.lastScreen";
    var MAX_AGE_MS = 12 * 3600000;

    /* the screens worth coming back to, and the one call that opens each */
    var SCREENS = {
        prayer: function () { if (APL.prayerPage && APL.prayerPage.open) APL.prayerPage.open(); },
        mushaf: function () { if (APL.quran && APL.quran.open) APL.quran.open(); },
        adhkar: function () { if (APL.prayerPage && APL.prayerPage.openAdhkar) APL.prayerPage.openAdhkar(); },
        hadith: function () { if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad(); },
        tasbih: function () { if (APL.openTasbih) APL.openTasbih(); },
        radio: function () { if (APL.abrarRadio && APL.abrarRadio.open) APL.abrarRadio.open(); },
        calc: function () { if (APL.abrarCalc && APL.abrarCalc.open) APL.abrarCalc.open(); },
        settings: function () { if (APL.abrarSettings && APL.abrarSettings.open) APL.abrarSettings.open(); }
    };

    function note(id) {
        id = String(id || "");
        if (!SCREENS[id]) return;
        try { global.localStorage.setItem(KEY, JSON.stringify({ s: id, t: Date.now() })); } catch (e) {}
    }

    function forget() { try { global.localStorage.removeItem(KEY); } catch (e) {} }

    function saved() {
        var raw = null;
        try { raw = global.localStorage.getItem(KEY); } catch (e) { return null; }
        if (!raw) return null;
        var v = null;
        try { v = JSON.parse(raw); } catch (e) { return null; }
        if (!v || !SCREENS[v.s]) return null;
        if (!(v.t > 0) || (Date.now() - v.t) > MAX_AGE_MS) return null;
        return v.s;
    }

    /* something is already on the glass: the adhan card, a page the app was launched for, a modal */
    function busy() {
        try {
            if (global.APL_ADHAN_OPEN) return true;
            return !!global.document.querySelector(".mq.is-open, .aplpage.is-open, .abset.is-open, .adhan-card, .ab-screen.is-open:not(.ab-home)");
        } catch (e) { return false; }
    }

    function resume() {
        var id = saved();
        if (!id) return false;
        forget();                      /* one shot, whether or not the open below works */
        if (busy()) return false;
        try {
            SCREENS[id]();
            return true;
        } catch (e) {
            /* the Home Screen is already open underneath: nothing to undo, nothing to say */
            try { if (global.console && global.console.error) global.console.error("sessionResume: " + (e && e.message)); } catch (eL) {}
            return false;
        }
    }

    APL.sessionResume = { note: note, resume: resume, saved: saved, forget: forget };
})(window);
