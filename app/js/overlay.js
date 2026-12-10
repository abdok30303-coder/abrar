/* ============================================================
   overlay.js (Abrar) — REMOVED. The overlay was the native helper that
   drew the Control Center over video and held the Home key through Vetro.
   A standalone app needs none of it.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    APL.overlay = {
        isInstalled: function () { return false; },
        start: function () {},
        setTheme: function () {},
        openSamsungHome: function () {},
        setUpButtons: function () {}
    };
})(window);
