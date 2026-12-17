/* ============================================================
   boot.js — launcher start-up (local only, custom build).

   The original loader could run a version of the launcher downloaded
   from GitHub (a bundle kept in localStorage, images read from
   raw.githubusercontent.com). This custom build has NO automatic
   update and reads NOTHING from the network at start-up: the launcher
   always runs the code that is inside the installed .wgt.

   What is kept, unchanged, for the rest of the code:
     APL_ASSET(path)  → the path as it is (no rewriting to a web URL)
     APL_UPDATE       → the object js/system.js and js/diag.js read,
                        reporting the installed version only
   Scripts are still loaded in the order written by tools/make-build.py
   (js/build.js), so a missing file is reported by tools/verify.py.
   ============================================================ */
(function (global) {
    "use strict";

    /* v0.2.1: one place to time the start-up. A TV is slow and the only honest way to make Abrar
       start faster is to know which part of the start costs the time, so every stage drops a mark
       here (name, milliseconds since navigation start). tools/boot-timing.js reads them; Settings >
       Performance keeps its own APL_BOOT_MS/APL_READY_MS pair as before. The array is capped so a
       long session cannot grow it, and nothing else reads it. */
    var MARKS = global.__APL_MARKS = global.__APL_MARKS || [];
    global.APL_MARK = function (name) {
        try {
            if (MARKS.length > 80) return;
            MARKS.push([String(name), Math.round(global.performance.now())]);
        } catch (e) {}
    };
    global.APL_MARK("boot:script");

    var LOADER = 1;
    var BUILD = global.APL_BUILD || { version: "0", scripts: [], images: [] };

    /* A bundle left by an earlier version of the original project is dropped:
       it would replace this custom build with upstream code. */
    try { global.localStorage.removeItem("apl.bundle"); } catch (e) { logCatch("drop old bundle", e); }

    /* Every image is in the package: nothing is ever re-pointed to a web URL. */
    global.APL_ASSET = function (p) { return p; };
    global.APL_UPDATE = {
        LOADER: LOADER,
        cmp: function () { return 0; },
        installed: BUILD.version,
        running: BUILD.version,
        fromBundle: false,
        custom: true
    };

    /* v1.1.2: all scripts come in ONE file (js/app.bundle.js, made by tools/make-bundle.py):
       one request instead of ~50 one after the other. If the bundle cannot be loaded for any
       reason, the separate files are loaded one by one, in the same order, as before. */
    var list = BUILD.scripts || [], i = 0;
    var TIMEOUT_MS = 6000;
    var BUNDLE_TIMEOUT_MS = 12000;   /* 17 Dec 2026 (N1): the 2.9 MB bundle gets twice a single file's limit, then the separate files take over */
    /* Files the launcher cannot run without. If one of these fails or hangs, loading stops and a
       plain error screen says which file, instead of a black screen or a half-started launcher. */
    var CRITICAL = { "js/safe-store.js": 1, "js/i18n.js": 1, "js/system.js": 1, "js/navigation.js": 1, "js/apps.js": 1, "js/shell-widgets.js": 1 };
    /* v1.46 (main 12 Dec 2026): a silent catch in the boot path or the clock is why a broken screen looks
       like a working one. These do not rewrite every catch in the file - only the ones on the path that
       matters: if something fails there, one line lands in the error log with the place it happened. */
    function logCatch(where, e) {
        try {
            if (global.APL_ERRLOG && global.APL_ERRLOG.push) {
                global.APL_ERRLOG.push("caught", (e && e.message) ? e.message : String(e || "error"), "boot.js: " + where);
            }
        } catch (x) {}
    }

    function fail(src, why) {
        try { (global.APL_BOOT_FAILED = global.APL_BOOT_FAILED || []).push(src); } catch (eF) {}
        try { if (global.console && console.error) console.error("boot: " + why + " " + src); } catch (eC) {}
    }
    function bootError(src, why) {
        try {
            var d = document.createElement("div");
            d.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:#101418;color:#fff;font:32px sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:60px";
            d.innerHTML = "<div style='font-size:44px;margin-bottom:24px'>تعذر تشغيل أبرار</div><div>Abrar could not start</div><div style='margin-top:24px;font-size:26px;opacity:.75'></div>";
            d.lastChild.textContent = src + " (" + why + ") - " + (BUILD.version || "");
            document.body.appendChild(d);
        } catch (eB) { logCatch("bootError", eB); }
    }
    function separate() {
        if (separate.started) return; separate.started = true;   /* never twice */
        /* 0.2.46 (perf): the separate files are no longer shipped - the bundle is the only copy.
           With nothing to fall back to, say so on the screen instead of leaving a black TV. */
        if (!list.length || BUILD.separate === false) { bootError("js/app.bundle.js", "did not run to its end"); return; }
        var done = global.APL_BUNDLE_DONE || {};
        (function next() {
            while (i < list.length && done[list[i]]) i++;   /* already ran inside the half-loaded bundle: do not run again */
            if (i >= list.length) {
                try { global.APL_BOOT_SCRIPTS = { loaded: list.length, total: list.length, bundle: false }; } catch (eB) {}
                try { global.__APL_BOOT_OK = true; } catch (eO) {}
                return;
            }
            var s = document.createElement("script"), src = list[i++], once = false, timer = 0;
            function step(ok, why) {
                if (once) return; once = true;
                if (timer) clearTimeout(timer);
                if (ok) { next(); return; }
                fail(src, why);   /* cgn-18: a missing file used to pass in silence */
                if (CRITICAL[src]) { bootError(src, why); return; }
                next();
            }
            s.src = src;
            s.onload = function () { step(true); };
            s.onerror = function () { step(false, "failed to load"); };
            timer = setTimeout(function () { step(false, "timed out"); }, TIMEOUT_MS);
            document.body.appendChild(s);
        })();
    }
    if (BUILD.bundle) {
        var b = document.createElement("script");
        /* 17 Dec 2026 (review N1): the bundle is 2.9 MB and had an onerror but no timeout, and onload set
           __APL_BOOT_OK before checking the end marker - so a load that hung left a black screen for ever, and
           a bundle that stopped half-way was recorded as a good start. One path now, taken once: the end marker
           decides, a 12 s timer covers a hang, and a late onload after the fallback has started is ignored
           (otherwise the two initialise the launcher twice). */
        var bDone = false, bTimer = 0;
        function bundleFail(why) {
            if (bDone) return;
            bDone = true;
            if (bTimer) { clearTimeout(bTimer); bTimer = 0; }
            try { if (global.console && console.error) console.error("boot: app.bundle.js " + why + "; loading the separate files"); } catch (eC) {}
            separate();
        }
        b.src = BUILD.bundle;
        b.onerror = function () { bundleFail("failed to load"); };
        /* v1.2.101: time from the start of the page to the end of the bundle (shown in Settings > Performance > Error Report) */
        b.onload = function () {
            if (bDone) return;
            if (!global.APL_BUNDLE_END) { bundleFail("did not run to its end"); return; }
            bDone = true;
            if (bTimer) { clearTimeout(bTimer); bTimer = 0; }
            try { global.APL_BOOT_MS = Math.round(global.performance.now()); } catch (e) {}
            try { global.APL_BOOT_SCRIPTS = { loaded: list.length, total: list.length, bundle: true }; } catch (eB) {}
            try { global.__APL_BOOT_OK = true; } catch (eO) {}
        };
        bTimer = setTimeout(function () { bundleFail("timed out after " + BUNDLE_TIMEOUT_MS + " ms"); }, BUNDLE_TIMEOUT_MS);
        document.body.appendChild(b);
    } else {
        separate();
    }
})(window);
