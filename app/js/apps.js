/* ============================================================
   apps.js (Abrar) — Abrar is an app, not a launcher: it does not read
   the TV's installed apps, does not draw tiles for them and never
   launches anything. This file keeps the APL.* names other files
   still reference, as empty answers.
   ============================================================ */
(function (global) {
    "use strict";
    global.APL = global.APL || {};
    global.APL.loadApps = function () { return Promise.resolve([]); };
    global.APL.cachedApps = function () { return null; };
    global.APL.systemApps = function () { return []; };
    global.APL.isInstalled = function () { return false; };
    global.APL.webApps = function () { return []; };
    global.APL.openUrl = function () { return Promise.reject(new Error("Abrar does not open other apps")); };
    global.APL.launchApp = function () { return Promise.reject(new Error("Abrar does not open other apps")); };
    global.APL.launchDeepLink = function () { return Promise.reject(new Error("Abrar does not open other apps")); };
    global.APL.launchTizenTube = function () { return Promise.reject(new Error("Abrar does not open other apps")); };
    global.APL.openYouTube = function () { return Promise.reject(new Error("Abrar does not open other apps")); };
    global.APL.playSongStream = function () { return Promise.reject(new Error("not available")); };
    global.APL.songPlayerOpen = function () { return false; };
    global.APL.TIZENTUBE_ART = { tile: "" };
    global.APL.FAVORITES = [];
})(window);
