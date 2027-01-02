/* ============================================================
   load-fail.js — one failure surface for every lazy module.

   2 Jan 2027 (main's measurement, every lazy file answered 404): five of the seven lazy modules failed SILENTLY.
   js/riyad.js said «تعذّر تحميل الصفحة · الملف ناقص أو التحميل وقف» and that was the only one. The rest either
   did nothing at all (js/tasbih.js, js/tasbih-engine.js, js/quran-audio.js, js/qa-mi-timings.js - the press was
   dead and the app stayed on Home) or, worse, showed a screen that looked finished (js/adhkar-more.js: five
   sections instead of twenty-seven, with «جارٍ فتح الأذكار…» still on it). Zero JS errors in every case: a silent
   failure, which is worse than a crash.

   This file is the one place that says so. It is in the bundle (2 KB) so it is always there when a lazy file is
   not:

     APL.loadFail.load(["js/tasbih-engine.js", "js/tasbih.js"], openNow)
        loads in order; the first failure, or a load still running after 8 s, puts a message on the screen with
        the file's name and a retry on OK. Nothing waits for ever and nothing fails without a word.
     APL.loadFail.show(file, retry)   the message alone (a caller that loads its own way)
     APL.loadFail.hide()              take it down (a successful load or a Back does this)

   The message is a fixed box above the bottom bar: it does not take the remote, the screen behind it still
   navigates, OK retries and Back dismisses. When the missing file is put back, the next press loads it and the
   screen opens - no restart (js/lazy-load.js keeps a failed path retryable).
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    var doc = global.document;

    var WATCHDOG_MS = 8000;      /* a load still running after this is a failure the viewer is told about */
    var box = null, keyH = null, retryFn = null;

    function lang() { return APL.lang === "ar" ? "ar" : (APL.lang === "fr" ? "fr" : "en"); }
    function T(a, e, f) { var l = lang(); return l === "ar" ? a : (l === "fr" ? (f || e) : e); }

    var CSS =
        "#apl-loadfail{position:fixed;left:50%;bottom:128px;transform:translateX(-50%);z-index:9400;max-width:1120px;" +
        "padding:18px 36px;border-radius:18px;background:rgba(20,15,11,.95);color:#fff;text-align:center;" +
        "box-shadow:0 0 0 2px rgba(217,161,132,.6),0 12px 34px rgba(0,0,0,.6);font-size:26px;line-height:1.45}" +
        "#apl-loadfail .lf-t{font-size:30px;font-weight:700;color:#f2d9c7}" +
        "#apl-loadfail .lf-s{margin-top:6px;font-size:24px;opacity:.95}" +
        "#apl-loadfail .lf-f{margin-top:4px;font-size:19px;opacity:.55;direction:ltr;unicode-bidi:embed}" +
        /* 1280x720: the box keeps one line per part instead of growing over the grid it is describing */
        "@media (max-height:800px){#apl-loadfail{bottom:96px;padding:12px 24px;font-size:20px}" +
        "#apl-loadfail .lf-t{font-size:23px}#apl-loadfail .lf-s{font-size:19px}#apl-loadfail .lf-f{font-size:15px}}";

    function ensureCss() {
        if (!doc || doc.getElementById("apl-loadfail-css")) return;
        var s = doc.createElement("style");
        s.id = "apl-loadfail-css";
        s.textContent = CSS;
        (doc.head || doc.documentElement).appendChild(s);
    }

    function hide() {
        retryFn = null;
        if (keyH) { try { doc.removeEventListener("keydown", keyH, true); } catch (e) {} keyH = null; }
        if (box) { try { if (box.parentNode) box.parentNode.removeChild(box); } catch (e2) {} box = null; }
    }

    function onKey(ev) {
        var k = ev.keyCode || ev.which;
        /* OK / Enter: try the load again. Back: put the message away and let the viewer carry on. */
        if (k === 13 || k === 29443) {
            try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
            var r = retryFn; hide();
            if (r) { try { r(); } catch (e2) {} }
            return;
        }
        if (k === 461 || k === 8 || k === 27) {
            try { ev.stopPropagation(); } catch (e) {}
            hide();
        }
    }

    function show(file, retry) {
        if (!doc || !doc.body) return;
        ensureCss();
        if (!box) {
            box = doc.createElement("div");
            box.id = "apl-loadfail";
            box.setAttribute("role", "status");
            doc.body.appendChild(box);
        }
        var name = String(file || "").replace(/^js\//, "");
        box.innerHTML =
            '<div class="lf-t">' + T("\u062A\u0639\u0630\u0651\u0631 \u062A\u062D\u0645\u064A\u0644 \u062C\u0632\u0621 \u0645\u0646 \u0627\u0644\u062A\u0637\u0628\u064A\u0642",
                "Part of the app didn't load", "Une partie de l'app ne s'est pas charg\u00E9e") + '</div>' +
            '<div class="lf-s">' + T("\u0627\u0644\u0645\u0644\u0641 \u0646\u0627\u0642\u0635 \u0623\u0648 \u0627\u0644\u062A\u062D\u0645\u064A\u0644 \u0648\u0642\u0641 \u2014 \u062F\u0648\u0633 OK \u0644\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u062A\u0627\u0646\u064A",
                "A file is missing or loading stopped \u2014 press OK to try again",
                "Un fichier manque ou le chargement s'est arr\u00EAt\u00E9 \u2014 appuyez sur OK pour r\u00E9essayer") + '</div>' +
            (name ? '<div class="lf-f">' + name + '</div>' : '');
        retryFn = (typeof retry === "function") ? retry : null;
        if (!keyH) { keyH = onKey; try { doc.addEventListener("keydown", keyH, true); } catch (e3) {} }
    }

    /* Load these files in order, then open. A failure - or a load still running after 8 s - puts the message up
       with a retry, so no press is dead and no screen waits for ever. Files already loaded are instant
       (js/lazy-load.js answers true from its own table). */
    function load(files, onOk) {
        if (!files || !files.length) { if (onOk) { try { onOk(); } catch (e) {} } return; }
        if (!APL.lazyLoad) { show(files[0], null); return; }
        var i = 0;
        function step() {
            if (i >= files.length) {
                hide();
                if (onOk) { try { onOk(); } catch (e) {} }
                return;
            }
            var f = files[i++], spoke = false, timer = 0;
            function again() { i = 0; step(); }
            timer = global.setTimeout(function () {
                if (spoke) return;
                spoke = true;
                show(f, again);
            }, WATCHDOG_MS);
            APL.lazyLoad(f, function (ok) {
                if (spoke) {
                    /* the watchdog spoke first: a late arrival is still good news - carry on with the chain */
                    if (ok) { hide(); step(); }
                    return;
                }
                spoke = true;
                try { global.clearTimeout(timer); } catch (e) {}
                if (!ok) { show(f, again); return; }
                step();
            });
        }
        step();
    }

    APL.loadFail = {
        load: load,
        show: show,
        hide: hide,
        isShown: function () { return !!box; },
        text: function () { return box ? String(box.textContent || "") : ""; },
        _watchdogMs: WATCHDOG_MS
    };
})(window);
