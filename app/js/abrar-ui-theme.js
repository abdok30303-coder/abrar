/* ============================================================================================
   abrar-ui-theme.js · design/themes · Muse, 14 Dec 2026
   The four looks live in css/abrar-themes.css, keyed on <html data-theme="...">. This file owns the
   choice: it reads the pref, writes the attribute on the document element, and re-applies it when
   the pref changes - no reload, and the same path at boot and from Settings.
   Pref: uiTheme = glass | mashrabiya | night | sepia | nightink | lite   (lite is the default for a new
   install since 17 Dec 2026; an install that already had a theme keeps it)
   ============================================================================================ */
(function (global) {
    var APL = global.APL = global.APL || {};
    var KEY = "uiTheme";
    var LIST = [
        { key: "glass",      ar: "زجاج وذهب",  en: "Glass & gold",  fr: "Verre et or",   swatch: "linear-gradient(90deg,#0A1020,#F5C842)" },
        { key: "mashrabiya", ar: "مشربية",     en: "Mashrabiya",    fr: "Moucharabieh",  swatch: "linear-gradient(90deg,#04140D,#C9A227)" },
        { key: "night",      ar: "مسجد ليلي",  en: "Night mosque",  fr: "Mosquée de nuit", swatch: "linear-gradient(90deg,#060B24,#DCE6F5)" },
        { key: "sepia",      ar: "ورق ومصحف",  en: "Parchment",     fr: "Parchemin",     swatch: "linear-gradient(90deg,#221A12,#D08A5A)" },
        /* 14 Dec 2026 (owner): «حبر الليل» - ink #0D0F0B, copper #C6A15B, ivory #F2EDE3. A fifth look, so the
           four that shipped keep their values and the owner's palette is one choice away. */
        { key: "nightink",   ar: "حبر الليل",  en: "Night ink",     fr: "Encre de nuit", swatch: "linear-gradient(90deg,#0D0F0B,#C6A15B)" },
        /* 17 Dec 2026 (owner): «خلي الثيم الافتراضي يكون ثيم خفيف مش زجاجي تقيل». The same Abrar identity with the
           glass's cost taken out - no backdrop-filter, no blur filters, one shadow - and it is what a NEW install
           opens on. Every other look stays in the list exactly as it was, and an install that already chose one
           keeps it (js/system.js pins the old default for a prefs file that never named a theme). */
        { key: "lite",       ar: "خفيف",       en: "Lite",          fr: "Léger",         swatch: "linear-gradient(90deg,#0A1020,#F5C842)" }
    ];
    var cur = "nightink";   /* 17 Dec 2026 (owner asked Claude, Claude decided): a new install starts on «حبر الليل» - one accent on a dark ground, ivory 16.51:1 and copper 7.93:1. A saved choice is never touched. */
    function known(k) { for (var i = 0; i < LIST.length; i++) if (LIST[i].key === k) return true; return false; }
    function store() { return APL.sys || global.sys || null; }   /* the pref store is APL.sys in this build */
    function stored() { try { var s = store(); return String((s && s.pref(KEY)) || "nightink"); } catch (e) { return "lite"; } }
    function apply() {
        var k = stored();
        if (!known(k)) k = "nightink";           /* an older build's value lands on the default, never nowhere */
        cur = k;
        try { global.document.documentElement.setAttribute("data-theme", k); } catch (e) {}
    }
    /* 2 Jan 2027 (main, measured by Raad's group): a theme name that is not one of the six («calm», from an older
       build's pref or written straight onto <html>) was ACCEPTED - the attribute went up as written, every variable
       fell back to its default, and the screen sat on a look nobody chose. The attribute is now checked against
       LIST wherever it comes from: an unknown name is replaced by the saved theme (or the default) and the bad
       pref is cleared, so it cannot come back on the next start. */
    function sanitize() {
        try {
            var doc = global.document, dom = doc.documentElement.getAttribute("data-theme");
            if (dom && known(dom)) { cur = dom; return; }
            var k = stored();
            if (!known(k)) {
                k = "nightink";
                try { var s = store(); if (s && s.setPref) s.setPref(KEY, k); } catch (e2) {}
            }
            cur = k;
            if (dom !== k) doc.documentElement.setAttribute("data-theme", k);
        } catch (e) {}
    }
    APL.uiThemeSanitize = sanitize;
    APL.uiTheme = function () { return cur; };
    APL.uiThemes = function () { return LIST; };
    APL.setUiTheme = function (k) {
        if (!known(k)) k = "glass";
        try { var s = store(); if (s && s.setPref) s.setPref(KEY, k); } catch (e) {}
        apply();
    };
    apply();
    try { var s = store(); if (s && s.onPref) s.onPref(KEY, apply); } catch (e) {}
    try { global.document.addEventListener("DOMContentLoaded", apply); } catch (e) {}
    /* a value written onto <html> after boot (an old build, a stray script, a hand) is caught here - one observer,
       it only fires when the attribute changes */
    try {
        if (global.MutationObserver && global.document.documentElement) {
            new global.MutationObserver(sanitize).observe(global.document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        }
    } catch (eMO) {}
    try { global.addEventListener("load", apply); } catch (e) {}
})(window);
