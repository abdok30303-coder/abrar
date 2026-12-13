/* Loaded after the bundle by tests/privacy-row.test.js: presses the «سياسة الخصوصية» row on the
   Settings screen and reports what it did. The TV's browser is a stub here: the test records the
   app-control the row sends and checks the address, then makes the screen offline and checks that the
   row says so instead of doing nothing. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "PRIV-FAIL throw:" + ((e && e.message) || e); }); }, 5000);

    var ENTER = 13, RIGHT = 39, DOWN = 40;
    var URL_OK = "https://abdok30303-coder.github.io/abrar-site/privacy.html";

    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fire(code) {
        var e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true });
        try { Object.defineProperty(e, "keyCode", { get: function () { return code; } }); } catch (e1) {}
        try { Object.defineProperty(e, "which", { get: function () { return code; } }); } catch (e2) {}
        (document.body || document).dispatchEvent(e);
    }
    async function key(code) { fire(code); await pause(code === ENTER ? 200 : 0); }
    function txt(el) { return el ? (el.textContent || "").trim() : ""; }

    async function run() {
        var why = [];
        if (!window.APL || !APL.abrarSettings) { document.title = "PRIV-FAIL no-settings"; return; }

        /* the TV's browser, recorded instead of opened */
        window.__LAUNCH = [];
        window.tizen = window.tizen || {};
        window.tizen.ApplicationControl = function (op, uri) { this.operation = op; this.uri = uri; };
        window.tizen.application.launchAppControl = function (ctrl, id, ok) {
            window.__LAUNCH.push({ op: ctrl && ctrl.operation, uri: ctrl && ctrl.uri });
            if (ok) ok();
        };
        var toasts = [];
        APL.toast = function (m) { toasts.push(String(m)); };

        /* design round 20: «لون النص» became a section of its own, so About is the eighth (index 7) */
        APL.abrarSettings.open(7);
        await pause(300);
        var secs = document.querySelectorAll(".abset .abset__sec");
        if (secs.length !== 8) why.push("sections=" + secs.length);
        var secName = txt(secs[7]);
        if (!/عن أبرار|About/.test(secName)) why.push("section6=" + secName);

        await key(ENTER);
        var rows = document.querySelectorAll(".abset .abset__row");
        /* 3 rows since v1.0.2: the complaint row joins the privacy row and the translation
           credit line, so the privacy row is no longer the first one. The probe walks to it by its
           label instead of assuming the cursor starts on it. */
        /* 4 rows since 1.0.7: the update-check row joins the complaint row, the privacy row and the credit
           line, and it is there in every outcome (a newer version, «أنت على أحدث إصدار», «تعذّر الفحص»). */
        if (rows.length !== 3 && rows.length !== 4) why.push("rows=" + rows.length);
        if (rows.length === 4) {
            var updateLabel = "";
            for (var u = 0; u < rows.length; u++) {
                var t4 = txt(rows[u].querySelector(".abset__lbl"));
                if (/تحديث أبرار|أنت على أحدث إصدار|فيه نسخة جديدة/.test(t4)) updateLabel = t4;
            }
            if (!updateLabel) why.push("no-update-row");
        }
        var row = document.querySelector(".abset .abset__row.is-focused");
        if (!row) { document.title = "PRIV-FAIL no-row-focus"; return; }
        var label = txt(row.querySelector(".abset__lbl"));
        for (var g = 0; g < 4 && !/Privacy policy|\u0633\u064a\u0627\u0633\u0629 \u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629/.test(label); g++) {
            await key(DOWN);
            await pause(150);
            row = document.querySelector(".abset .abset__row.is-focused");
            label = row ? txt(row.querySelector(".abset__lbl")) : "";
        }
        if (!/سياسة الخصوصية|Privacy policy/.test(label)) why.push("label=" + label);

        /* the row works: one app-control, the view operation, the policy's address.
           12 Dec 2026: OK runs a row now; RIGHT goes back to the section list (the list is on the right). */
        await key(ENTER);
        await pause(300);
        if (window.__LAUNCH.length !== 1) why.push("launch=" + window.__LAUNCH.length);
        else {
            var L = window.__LAUNCH[0];
            if (L.op !== "http://tizen.org/appcontrol/operation/view") why.push("op=" + L.op);
            if (L.uri !== URL_OK) why.push("uri=" + L.uri);
        }

        /* offline: it says so, and it does not try to open anything */
        if (APL.sys) APL.sys.network = { isConnected: function () { return false; } };
        await key(ENTER);
        await pause(300);
        if (window.__LAUNCH.length !== 1) why.push("offline-launch=" + window.__LAUNCH.length);
        if (!toasts.length) why.push("offline-no-message");
        else if (!/اتصال|internet|Internet|connexion/.test(toasts[0])) why.push("offline-msg=" + toasts[0]);

        document.title = (why.length ? "PRIV-FAIL " : "PRIV-OK ") +
            "sections=" + secs.length + " row='" + label + "' launches=" + window.__LAUNCH.length +
            " toast='" + (toasts[0] || "") + "'" + (why.length ? " WHY " + why.slice(0, 6).join(" ; ") : "");
    }
});
