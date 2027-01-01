/* ============================================================
   visual-fx.js - the launcher's ten visual effects, ported to Abrar (1 Jan 2027).

   Owner's order of 23 Dec: «زود فيهم كل المميزات دي بلا استثناء». The source is the launcher's js/visual-fx.js
   (8.9.378); the rules live in css/abrar-fx.css, ported in the same commit.

   What this file does and nothing else: it puts a class on <body> for every effect the user has turned on, and
   takes it off when the effect is off. The CSS does the rest. Every effect is off unless its pref is exactly
   true, so a fresh install looks exactly as it did before this file existed.

   Three effects are motion, and reduce-motion wins over them whatever the user chose: spring physics, the living
   mesh and the aurora glow. That is the launcher's own rule, kept.

   Dynamic Sky needs to know where in the day the prayer times put us. Abrar's own times are used (APL.prayer),
   with the launcher's hour fallback when they are not there yet, and the phase is re-read every minute.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    /* key, the body class it drives, and the name the settings screen shows */
    var FX = [
        { k: "fx_aurora_glow", c: "fx-aurora-glow", ar: "الهالة النورانية المتفاعلة مع التركيز", en: "Aurora focus glow" },
        { k: "fx_dynamic_sky", c: "fx-dynamic-sky", ar: "التدرج السماوي التفاعلي للصلوات", en: "Dynamic sky gradient" },
        { k: "fx_chamfer_glass", c: "fx-chamfer-glass", ar: "الزجاج المصقول الماسي المشطوف", en: "Chamfered diamond glass" },
        { k: "fx_royal_gilding", c: "fx-royal-gilding", ar: "التذهيب والزخرفة الملكية", en: "Royal Islamic gilding" },
        { k: "fx_living_mesh", c: "fx-living-mesh", ar: "الخلفيات الشفقية الحية", en: "Living mesh aurora" },
        { k: "fx_eastern_numerals", c: "fx-eastern-numerals", ar: "الأرقام المشرقية الفاخرة", en: "Eastern Arabic numerals" },
        { k: "fx_cinematic_mihrab", c: "fx-cinematic-mihrab", ar: "العمق السينمائي لمشاهد المحراب", en: "Cinematic mihrab depth" },
        { k: "fx_animated_weather", c: "fx-animated-weather", ar: "الأيقونات المناخية المصغرة النابضة", en: "Animated weather icons" },
        { k: "fx_spring_physics", c: "fx-spring-physics", ar: "الفيزياء الحركية الزنبركية للريموت", en: "Spring remote physics" },
        { k: "fx_edge_vignette", c: "fx-edge-vignette", ar: "تعتيم الحواف السينمائي", en: "Edge vignette" },
        { k: "fx_focus_shine", c: "fx-focus-shine", ar: "لمعة التركيز", en: "Focus shine" },
        { k: "fx_blur_bg", c: "fx-blur-bg", ar: "الخلفية الضبابية", en: "Blurred background" }
    ];
    /* the three that are motion, so reduce-motion turns them off whatever the user chose */
    /* 1 Jan 2027 (review round 4): the weather icons are an infinite animation too, so reduce-motion wins over
       them the same way it does over the other three. */
    var MOTION = { fx_spring_physics: 1, fx_living_mesh: 1, fx_aurora_glow: 1, fx_animated_weather: 1 };

    function pref(k) { try { return sys.pref(k); } catch (e) { return undefined; } }
    function setPref(k, v) { try { sys.setPref(k, v); } catch (e) {} }
    function reduceMotion() {
        try { return sys.pref("reduceMotion") === true || (document.body && document.body.classList.contains("reduce-motion")); } catch (e) { return false; }
    }

    function apply() {
        if (!document.body) return;
        var cl = document.body.classList, calm = reduceMotion();
        for (var i = 0; i < FX.length; i++) {
            var f = FX[i], on = pref(f.k) === true;
            if (on && calm && MOTION[f.k]) on = false;
            cl.toggle(f.c, on);
        }
        updateSky();
    }

    /* the phase of the day, from Abrar's own prayer times, and the launcher's hours when they are not there */
    function phase() {
        var now = new Date(), curMin = now.getHours() * 60 + now.getMinutes(), t = null;
        try { t = APL.prayer && APL.prayer.today ? APL.prayer.today() : null; } catch (e) { t = null; }
        function mins(s) { var p = String(s).split(":"); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
        if (t && t.fajr && t.dhuhr && t.asr && t.maghrib && t.isha) {
            var fajr = mins(t.fajr), sunrise = t.sunrise ? mins(t.sunrise) : fajr + 90,
                dhuhr = mins(t.dhuhr), asr = mins(t.asr), maghrib = mins(t.maghrib), isha = mins(t.isha);
            if (curMin >= fajr && curMin < sunrise) return "fajr";
            if (curMin >= sunrise && curMin < dhuhr) return "morning";
            if (curMin >= dhuhr && curMin < asr) return "dhuhr";
            if (curMin >= asr && curMin < maghrib) return "asr";
            if (curMin >= maghrib && curMin < isha) return "maghrib";
            if (curMin >= isha + 90 || curMin < Math.max(0, fajr - 30)) return "night";
            return "isha";
        }
        var h = curMin / 60;
        if (h >= 4.5 && h < 6.5) return "fajr";
        if (h >= 6.5 && h < 11.5) return "morning";
        if (h >= 11.5 && h < 15) return "dhuhr";
        if (h >= 15 && h < 17.5) return "asr";
        if (h >= 17.5 && h < 19.5) return "maghrib";
        if (h >= 19.5 && h < 22) return "isha";
        return "night";
    }

    function updateSky() {
        if (!document.body) return;
        if (pref("fx_dynamic_sky") !== true) { document.body.removeAttribute("data-sky-phase"); return; }
        var p = phase();
        if (document.body.getAttribute("data-sky-phase") !== p) document.body.setAttribute("data-sky-phase", p);
    }

    function init() {
        for (var i = 0; i < FX.length; i++) sys.onPref(FX[i].k, apply);
        sys.onPref("reduceMotion", apply);

        /* Eastern Numerals and the interface's own digit setting are the same choice seen twice: Abrar already
           converts every digit at the DOM from digitStyle (js/abrar-numerals.js), so the two are kept in step
           instead of fighting over the same numbers. */
        sys.onPref("fx_eastern_numerals", function (v) {
            var want = v ? "arabic" : "west";
            if (pref("digitStyle") !== want) setPref("digitStyle", want);
        });
        sys.onPref("digitStyle", function (v) {
            var want = v === "arabic";
            if (pref("fx_eastern_numerals") !== want) setPref("fx_eastern_numerals", want);
        });

        /* 1 Jan 2027 (review round 4): the two digit settings were only reconciled when one of them CHANGED, so a
           TV that had fx_eastern_numerals true and digitStyle "west" (or the other way round) kept both until the
           user touched one. They are put in step once, here, before anything is drawn. */
        try {
            var wantArabic = pref("fx_eastern_numerals") === true || pref("digitStyle") === "arabic";
            if (pref("fx_eastern_numerals") !== wantArabic) setPref("fx_eastern_numerals", wantArabic);
            if ((pref("digitStyle") === "arabic") !== wantArabic) setPref("digitStyle", wantArabic ? "arabic" : "west");
        } catch (e0) {}

        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
        else apply();

        if (APL.timers && APL.timers.every) APL.timers.every("dynamic_sky", 60000, updateSky);
        document.addEventListener("visibilitychange", function () { if (!document.hidden) updateSky(); });
    }

    APL.visualEffects = {
        apply: apply,
        list: function () { return FX.map(function (f) { return { key: f.k, cls: f.c, ar: f.ar, en: f.en, motion: !!MOTION[f.k] }; }); },
        phase: phase
    };
    init();
})(window);
