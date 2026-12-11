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
   The modules are loaded from ONE file, js/app.bundle.js, whose order comes
   from js/build.js (tools/make-bundle.py).
   ============================================================ */
(function (global) {
    "use strict";

    var LOADER = 1;
    var BUILD = global.APL_BUILD || { version: "0", scripts: [], images: [] };

    /* A bundle left by an earlier version of the original project is dropped:
       it would replace this custom build with upstream code. */
    try { global.localStorage.removeItem("apl.bundle"); } catch (e) {}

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

    /* v0.2.0: one file, one path. js/app.bundle.js holds every module of js/build.js, in that order
       (tools/make-bundle.py). The separate copies of those modules are no longer inside the package:
       the package ships the bundle only, so there is nothing left to fall back to. If the bundle does
       not load, or loads but throws before its end marker, a plain error screen says which file failed
       instead of leaving a black screen. */
    var TIMEOUT_MS = 20000;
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
        } catch (eB) {}
    }
    if (BUILD.bundle) {
        var b = document.createElement("script"), settled = false, timer = 0;
        function bad(why) {
            if (settled) return; settled = true;
            if (timer) clearTimeout(timer);
            fail(BUILD.bundle, why);
            bootError(BUILD.bundle, why);
        }
        b.src = BUILD.bundle;
        b.onerror = function () { bad("failed to load"); };
        b.onload = function () {
            if (timer) clearTimeout(timer);
            try { global.APL_BOOT_MS = Math.round(global.performance.now()); } catch (e) {}
            /* a bundle that loads but throws before its end marker leaves a half-started launcher:
               onload fires either way, so check the marker the bundle writes at its last line. */
            if (!global.APL_BUNDLE_END) { bad("did not run to its end"); return; }
            settled = true;
        };
        timer = setTimeout(function () { bad("timed out"); }, TIMEOUT_MS);
        document.body.appendChild(b);
    } else {
        bootError("js/build.js", "no bundle named in the build manifest");
    }
})(window);
