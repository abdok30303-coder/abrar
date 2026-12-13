/* ============================================================
   diag.js — a start-up that doesn't finish is said on screen.

   Loaded first. It notes the script errors, and if the Home Screen
   hasn't appeared after 20 s on screen (APL_BOOT_OK, set by
   launcher.js), it shows them with the version and the screen,
   instead of leaving a black screen nobody can explain. Back closes it.
   ============================================================ */
(function (global) {
    "use strict";

    // v3.3.3 safe mode: 3 start-ups in a row that never reached the Home Screen
    try {
        var bf = parseInt(global.localStorage.getItem("apl.bootFails") || "0", 10) || 0;
        global.APL_SAFE = bf >= 3;
        /* v8.9.96: a prelaunch (hidden) start is not a failed start, so it counts only once the page is really visible */
        var bfCount = function () { try { global.localStorage.setItem("apl.bootFails", String((parseInt(global.localStorage.getItem("apl.bootFails") || "0", 10) || 0) + 1)); } catch (e0) {} };
        if (!global.document || !global.document.hidden) bfCount();
        else {
            var bfVis = function () { if (!global.document.hidden) { global.document.removeEventListener("visibilitychange", bfVis, false); bfCount(); } };
            global.document.addEventListener("visibilitychange", bfVis, false);
        }
        var okWatch = global.setInterval(function () {
            if (global.APL_BOOT_OK) { global.clearInterval(okWatch); try { global.localStorage.setItem("apl.bootFails", "0"); } catch (e) {} }
        }, 2000);
    } catch (e) {}
    var errors = [], reps = [];
    function note(text) {   /* v8.9.97: a repeating error is counted once, so 8 copies of it cannot hide a different one */
        var m = String(text).slice(0, 220), i;
        for (i = 0; i < errors.length; i++) if (errors[i] === m || errors[i].indexOf(m + " (x") === 0) { reps[i] = (reps[i] || 1) + 1; errors[i] = m + " (x" + reps[i] + ")"; return; }
        if (errors.length < 8) { errors.push(m); reps[errors.length - 1] = 1; }
    }
    global.addEventListener("error", function (e) {
        var where = e.filename ? " (" + String(e.filename).split("/").pop() + ":" + e.lineno + ")" : "";
        note((e.message || "error") + where);
    });
    global.addEventListener("unhandledrejection", function (e) {
        var r = e.reason;
        note("promise: " + (r && r.message ? r.message : r));
    });

    function t(text, vars) { return global.APL && global.APL.t ? global.APL.t(text, vars) : text.replace(/\{(\w+)\}/g, function (m, k) { return vars && k in vars ? vars[k] : m; }); }
    function screen() {
        try {
            var p = global.webapis && global.webapis.productinfo;
            return p ? (p.getRealModel ? p.getRealModel() : p.getModel()) + ", " + p.getFirmware() : "";
        } catch (e) { return ""; }
    }

    // Only the time on screen counts: started in the background (at power-on), the launcher is frozen
    /* 13 Dec 2026 (owner): two conditions, and either one is enough to say the start did not land:
       the flag APL_BOOT_OK (set when the splash goes away) never came, OR the splash is still on screen
       after the same 20 s. The second guard is what catches a start that set the flag and then failed to
       paint over it. */
    function splashUp() {
        try {
            var b = global.document.getElementById("boot");
            if (!b) return false;
            if (b.classList && b.classList.contains("is-hidden")) return false;
            var cs = global.getComputedStyle(b);
            return cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity) !== 0;
        } catch (e) { return false; }
    }
    /* 13 Dec 2026 (review item 11): the "panel goes away by itself" timer lived inside the watch callback,
       so takeDown() - which runs when the viewer presses Back - could not clear it. It kept ticking once a
       second for the life of the app, and if the app started later it called takeDown() again on a screen
       the viewer had already dismissed. The handle lives out here and takeDown() clears it. */
    var shownFor = 0, byeTimer = null, watch = setInterval(function () {
        if (global.APL_BOOT_OK && !splashUp()) { clearInterval(watch); return; }
        /* 13 Dec 2026 (owner): a slow network is not a failure. Once the splash has said "the network is slow"
           (APL_BOOT_SLOW, set at 10 s), the guard waits a full minute before calling it dead - the viewer is
           being told what is happening, and the app may still land. */
        var limit = global.APL_BOOT_SLOW ? 60 : 20;
        if (document.hidden || !document.body || ++shownFor < limit) return;
        clearInterval(watch);
        show();
        /* 13 Dec 2026 (owner): the panel was drawn and nothing removed it - if the start landed a second
           later, the failure screen sat on top of a working app until the viewer pressed Back. It goes
           away by itself as soon as the start has really landed. */
        byeTimer = setInterval(function () {
            if (global.APL_BOOT_OK && !splashUp()) { clearInterval(byeTimer); byeTimer = null; takeDown(); }
        }, 1000);
    }, 1000);

    var fatalBox = null;
    function takeDown() {
        if (byeTimer) { clearInterval(byeTimer); byeTimer = null; }
        try { if (fatalBox && fatalBox.parentNode) fatalBox.parentNode.removeChild(fatalBox); } catch (eT) {}
        fatalBox = null;
    }
    function show() {
        var version = (global.APL_UPDATE && global.APL_UPDATE.running) || (global.APL_BUILD && global.APL_BUILD.version) || "?";
        var box = document.createElement("div");
        box.style.cssText = "position:fixed;left:120px;right:120px;top:120px;z-index:2147483647;padding:40px 48px;border-radius:28px;" +
            "background:#1c1c1e;color:#fff;font:28px/1.45 sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.6)";
        var title = document.createElement("div");
        title.style.cssText = "font-size:40px;font-weight:700;margin-bottom:18px";
        title.textContent = t("Abrar couldn't start");
        var body = document.createElement("div");
        body.textContent = t("Please send a photo of this screen in a GitHub issue, so it can be fixed.");
        var details = document.createElement("pre");
        details.style.cssText = "margin:24px 0 0;white-space:pre-wrap;font:22px/1.4 monospace;color:#c7c7cc";
        details.textContent = "Abrar " + version + ((global.APL_BUILD && global.APL_BUILD.commit) ? " (" + global.APL_BUILD.commit + ")" : "") + (screen() ? " · " + screen() : "") + "\n" +
            (errors.length ? errors.join("\n") : t("No script error was captured before the timeout."));
        box.appendChild(title);
        box.appendChild(body);
        box.appendChild(details);
        document.body.appendChild(box);
        fatalBox = box;
        document.addEventListener("keydown", function close(e) {
            if (e.keyCode === 10009 || e.keyCode === 27) { takeDown(); document.removeEventListener("keydown", close); }
        });
    }
})(window);
