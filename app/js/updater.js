/* ============================================================
   updater.js (Abrar) — «فيه نسخة جديدة» (v1.0.3, owner 13 Dec 2026)

   What this does: on the first open of the app it reads app/version.json from the repository's main
   branch over HTTPS and compares it with the version this package was built with. If a newer one is
   published, Settings › About grows one row: «فيه نسخة جديدة vX» with the release page behind «فتح».

   What it deliberately does NOT do:
     - no polling: one request per app open, and a second call reuses the answer
     - no message on failure: a TV with no internet is silent, not scolded
     - no install: a Tizen app cannot replace its own package without root, so the row tells the
       viewer there is a new version and opens the page; the install is theirs (USB / Apps2Samsung)

   The version and the row are the whole feature. Nothing here runs on the Home screen or delays it:
   the request is fired from the Settings panel and the answer only marks that panel stale.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    var VERSION_URL = "https://raw.githubusercontent.com/abdok30303-coder/abrar/main/app/version.json";
    var RELEASE_BASE = "https://github.com/abdok30303-coder/abrar/releases/tag/v";

    var running = "";
    try { running = String((global.APL_BUILD && global.APL_BUILD.version) || ""); } catch (e) {}

    var st = { checked: false, status: "idle", available: false, version: "", url: "", notes: "" }, waiting = null;

    function cmp(a, b) {
        var x = String(a || "0").split("."), y = String(b || "0").split("."), i, d;
        for (i = 0; i < 4; i++) { d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0); if (d) return d > 0 ? 1 : -1; }
        return 0;
    }

    function settle(v, notes) {
        var valid = /^\d+(\.\d+){1,3}$/.test(v || "") && /^\d+(\.\d+){1,3}$/.test(running);
        st.status = valid ? (cmp(v, running) > 0 ? "available" : "current") : "failed";
        if (st.status === "available") {
            st.version = v; st.available = true; st.url = RELEASE_BASE + v; st.notes = String(notes || "");
        } else { st.version = ""; st.available = false; st.url = ""; st.notes = ""; }
        return st;
    }

    /* one request per app open; every caller shares the same promise */
    function check() {
        if (waiting) return waiting;
        if (st.checked) return Promise.resolve(st);
        st.checked = true;
        st.status = "checking";
        waiting = new Promise(function (resolve) {
            try {
                var x = new XMLHttpRequest();
                x.open("GET", VERSION_URL + "?t=" + Date.now(), true);
                x.timeout = 8000;
                x.onload = function () {
                    if (x.status !== 200) { resolve(settle("")); return; }
                    try {
                        var j = JSON.parse(x.responseText);
                        resolve(settle(String((j && j.version) || ""), j && j.notes));
                    } catch (e) { resolve(settle("")); }
                };
                /* offline, blocked or slow: no message anywhere - the row simply does not appear */
                x.onerror = x.ontimeout = function () { resolve(settle("")); };
                x.send();
            } catch (e) { resolve(settle("")); }
        });
        return waiting;
    }

    APL.updater = {
        check: check,
        /* what the About row reads: no answer yet, no row */
        state: function () {
            return { checked: st.checked, status: st.status, available: st.available, version: st.version, url: st.url, notes: st.notes, running: running };
        },
        /* phase 2 (a root install, prepared and off by default) is not built yet: this stays a no-op */
        install: function () { return Promise.resolve(false); }
    };
})(window);
