/* ============================================================
   sources.js (Abrar) — REMOVED. HDMI inputs, the source picker and the
   HDMI cover layer belong to a launcher. Abrar keeps the empty answers
   the rest of the code may still ask for.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    APL.sources = {
        homeTiles: function () { return []; },
        isOpen: function () { return false; },
        open: function () {},
        close: function () {},
        openHdmi: function () {},
        hdmiPorts: function () { return []; }
    };
})(window);
