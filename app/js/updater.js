/* ============================================================
   updater.js (Abrar) — «فيه نسخة جديدة» (v1.0.3, owner 13 Dec 2026)

   What this does: on the first open of the app it reads app/version.json from the repository's main
   branch over HTTPS and compares it with the version this package was built with. If a newer one is
   published, Settings › About grows one row: «فيه نسخة جديدة vX» with the release page behind «فتح».

   What it deliberately does NOT do:
     - no polling: one request per app open, and a second call reuses the answer
     - no message on failure: a TV with no internet is silent, not scolded
     - no install of its own: a Tizen app cannot replace its own package (no root, no partner certificate), so the
       row's action hands the update to TV-Store on the TV, on Abrar's own page there, and one OK press installs it
       with the same certificate. That is the only door a sideloaded app has on a TV without root.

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

    /* 28 Dec 2026: the update that runs on the TV itself.
       A sideloaded app cannot install a package: the TV's only door for one is its developer connection (sdbd),
       and driving that needs the signing key and the install token, which only Apps2Samsung's TV-Store holds on
       the TV, in its own private folder. TV-Store does accept being opened on one app's page, so the update
       happens on the screen: it downloads, signs with the same certificate (the settings are kept) and installs.
       One OK press there - no computer, no USB drive, and no browser page, which a TV cannot download from anyway. */
    var TVSTORE_APP = "A2STVStore.Store", TVSTORE_PKG = "abrarsalah";
    /* cb(ok): ok=false means TV-Store is not on this TV. */
    function openStore(cb) {
        cb = cb || function () {};
        var t;
        try { t = global.tizen; } catch (e) { t = null; }
        try {
            if (t && t.application && t.application.launchAppControl && t.ApplicationControl && t.ApplicationControlData) {
                var ctl = new t.ApplicationControl("http://tizen.org/appcontrol/operation/default", null, null, null,
                                                   [new t.ApplicationControlData("app", [TVSTORE_PKG])]);
                t.application.launchAppControl(ctl, TVSTORE_APP,
                    function () { cb(true); }, function () { cb(false); }, function () {});
                return true;
            }
            if (t && t.application && t.application.launch) {
                t.application.launch(TVSTORE_APP, function () { cb(true); }, function () { cb(false); });
                return true;
            }
        } catch (e2) {}
        cb(false);
        return false;
    }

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
        /* 28 Dec 2026: a Tizen app still cannot replace its own package (no root, no partner certificate), so the
           install happens on the TV through TV-Store, on Abrar's own page there. */
        install: function (cb) { return Promise.resolve(openStore(cb)); },
        openStore: openStore
    };
})(window);
