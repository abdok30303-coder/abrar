/* ============================================================
   ui-toast.js — the one toast, and the one-time tip.

   Taken out of launcher.js: these two were the only things Abrar
   ever took from the launcher shell. With them here, no Abrar
   screen has an edge into the launcher file.

   APL.toast(msg, info)  info = a secondary message, hidden while
                         "Do Not Disturb" is on.
   APL.tip(key, ar, en)  a short tip for a new feature, shown the
                         first three times only (key = a pref counter).
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    function box() { return document.getElementById("toast"); }

    function toast(msg, info) {
        if (info && APL.sys && APL.sys.pref && APL.sys.pref("dnd")) return;
        var el = box();
        if (!el) return;
        el.textContent = APL.enx ? APL.enx(msg) : msg;
        el.classList.add("is-visible");
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.classList.remove("is-visible"); }, 2600);
    }

    APL.toast = function (m, info) { toast(m, info); };

    APL.tip = function (key, ar, en, delay) {
        var n = parseInt(APL.sys.pref(key), 10) || 0;
        if (n >= 3) return;
        APL.sys.setPref(key, n + 1);
        setTimeout(function () { toast(APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en), true); }, delay || 1800);
    };
})(window);
