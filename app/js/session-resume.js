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
        /* 2 Jan 2027: the mushaf reader is lazy now - resume through the one opener, which loads it (and says
           so if it cannot) instead of silently doing nothing when the module is not there yet. */
        mushaf: function () { if (APL.openQuran) APL.openQuran(); else if (APL.quran && APL.quran.open) APL.quran.open(); },
        adhkar: function () { if (APL.prayerPage && APL.prayerPage.openAdhkar) APL.prayerPage.openAdhkar(); },
        hadith: function () { if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad(); },
        /* 13 Dec 2026 (owner, measured twice on a clean profile): the tasbih reader was recorded and
           restored, so a cold start came up with the reader already open over the Home Screen, and it
           stayed there when the viewer changed screens. A reader is not a place to come back to: it is
           opened by a press and closed by Back. It is out of the list, and js/tasbih.js is in the
           one-screen register now, so another screen closes it. */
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

    /* something is already on the glass: the adhan overlay, a page the app was launched for, a modal.
       Round 31: the Home Screen is itself a `.ab-screen`, so it is excluded by identity - the same rule
       navigation.js uses in homeCovered(). Matching it by class made every cold start look busy, which
       ate the record and restored nothing. The two other guards this used to carry (APL_ADHAN_OPEN and a
       `.adhan-card`) do not exist anywhere in the app; the adhan overlay is `.adh.is-on`, and
       APL.adhanScreen.isOpen() is the call the overlay itself exposes. */
    function busy() {
        var d = global.document;
        try {
            if (global.APL && global.APL.adhanScreen && global.APL.adhanScreen.isOpen && global.APL.adhanScreen.isOpen()) return true;
            if (!d || !d.querySelectorAll) return false;
            if (d.querySelector && d.querySelector(".adh.is-on")) return true;
            var homeRoot = global.APL && global.APL.abrarHome && global.APL.abrarHome.root ? global.APL.abrarHome.root() : null;
            var open = d.querySelectorAll(".aplpage.is-open, .ab-screen.is-open, .mq.is-open, .cc.is-open");
            for (var i = 0; i < open.length; i++) if (open[i] !== homeRoot) return true;
            return false;
        } catch (e) { return false; }
    }

    /* 14 Dec 2026 (owner): «كل فتح للتطبيق يبدأ من الرئيسية». The restore is off, whatever the record says.
       The module stays - note() still writes the record and saved() still reads it - so the decision is one
       line here rather than a deletion that would have to be rebuilt if he changes his mind. */
    var RESTORE_ON_START = false;
    function resume() {
        if (!RESTORE_ON_START) return false;
        var id = saved();
        if (!id) return false;
        if (busy()) return false;      /* nothing to restore over: keep the record for the next start */
        forget();                      /* one shot from here, whether or not the open below works */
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
