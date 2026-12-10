/* ============================================================
   background-engine.js (Abrar) — REMOVED. This was the link to the root
   daemon that played the adhan in the background through Vetro. A store
   app has no daemon: the prayer alert is a Tizen system alarm that starts
   Abrar at the prayer time (js/prayer-alert.js, alarmSyncSystem), and the
   app itself plays the adhan. Every name the rest of the code asks for is
   still here and answers "not available", so nothing throws.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    function no() { return Promise.resolve(false); }
    function empty() { return Promise.resolve({}); }
    APL.bgAudio = {
        available: no,
        install: no,
        ensureRunning: no,
        health: empty,
        diagnostic: function () { return Promise.resolve("Abrar has no background daemon: the prayer alert is a system alarm."); },
        state: function () { return { ok: false, why: "no daemon in Abrar" }; },
        lastFired: function () { return Promise.resolve(null); },
        log: function () { return Promise.resolve([]); },
        soundsOk: no,
        playAlert: no,
        playAlertIn: no,
        stop: no,
        syncPrayerSchedule: no,
        syncTaskSchedule: no
    };
})(window);
