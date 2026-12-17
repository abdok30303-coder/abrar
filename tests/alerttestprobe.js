/* Loaded after the bundle by tests/alert-test-row.test.js. It walks the Settings screen with remote keys to
   the «تجربة صوت التنبيه» row in «الصوت والتنبيهات» and presses OK: the trial must play the alert's own file
   through the alert's own element, stop on a second press, stop when its clip ends, and never be recorded as
   an alert that fired. The title carries the result because the app rewrites the digits of the body. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "AT-FAIL throw:" + ((e && e.message) || e); }); }, 5000);

    var UP = 38, DOWN = 40, LEFT = 37, RIGHT = 39, ENTER = 13;
    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fire(code) {
        var e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true });
        try { Object.defineProperty(e, "keyCode", { get: function () { return code; } }); } catch (e1) {}
        try { Object.defineProperty(e, "which", { get: function () { return code; } }); } catch (e2) {}
        (document.body || document).dispatchEvent(e);
    }
    async function key(code) { fire(code); await pause(code === ENTER ? 220 : 40); }
    async function waitFor(fn, ms) {
        var t = Date.now();
        while (Date.now() - t < ms) { if (fn()) return true; await pause(25); }
        return !!fn();
    }
    function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
    function rows() { return all(".abset .abset__row"); }
    function rowEl() { return document.querySelector(".abset .abset__row.is-focused"); }
    function secEl() { return document.querySelector(".abset .abset__sec.is-focused"); }
    function secNames() { return all(".abset .abset__sec").map(function (e) { return (e.textContent || "").trim(); }); }
    function secIdx() { var f = secEl(); return f ? secNames().indexOf((f.textContent || "").trim()) : -1; }
    function labelOf(el) { var l = el && el.querySelector(".abset__lbl"); return l ? (l.textContent || "").trim() : ""; }
    function valueOf(el) { var v = el && el.querySelector(".abset__val"); return v ? (v.textContent || "").trim() : ""; }
    function audioEl() { return document.querySelector("audio"); }
    function state() { try { return APL.prayerAlert.testSoundState(); } catch (e) { return { playing: false, key: "", file: "" }; } }
    function lastAlert() { try { return JSON.stringify((APL.prayerAlert.alarmDiag && APL.prayerAlert.alarmDiag()) || null); } catch (e) { return ""; } }

    async function goToSound() {
        /* the section list holds the cursor when Settings opens; walk it by name, not by a fixed index */
        var target = secNames().indexOf("الصوت والتنبيهات");
        if (target < 0) { window.__why = "no section named الصوت والتنبيهات: " + secNames().join("|"); return false; }
        /* the cursor opens on the section list; if something else has it, UP walks back to the list */
        for (var g = 0; g < 3 && !secEl(); g++) { await key(UP); await waitFor(secEl, 400); }
        for (var i = 0; i < 12 && secIdx() !== target; i++) {
            await key(DOWN);
            await waitFor(function () { return secIdx() === target; }, 300);
        }
        window.__why = "secIdx=" + secIdx() + " target=" + target + " focused=" + ((document.querySelector(".is-focused") || {}).className || "");
        /* a section is picked with OK - that is what draws its rows in the panel beside the list */
        await key(ENTER);
        await waitFor(function () { return all(".abset .abset__row").length > 0; }, 800);
        window.__why = "secIdx=" + secIdx() + " target=" + target + " focused=" + ((document.querySelector(".is-focused") || {}).className || "");
        /* the cursor is now either already in the rows or still on the list; LEFT brings it into the rows
           (in RTL the list sits to the right of them) */
        for (var e = 0; e < 2 && !rowEl(); e++) { await key(LEFT); await waitFor(rowEl, 600); }
        return !!rowEl() && labelOf(rows()[0]) === "تنبيه الأذان";
    }
    async function goToRow(name, first) {
        /* the panel of the section that is selected is the one to walk: if the cursor is not in it, LEFT
           brings it in from the list (in RTL the list sits to the right of the rows) */
        for (var t = 0; t < 3 && (!rowEl() || labelOf(rowEl()) === ""); t++) { await key(LEFT); await waitFor(rowEl, 600); }
        if (labelOf(rowEl()) !== first) { await key(LEFT); await waitFor(rowEl, 600); }
        for (var i = 0; i < 10 && labelOf(rowEl()) !== name; i++) { await key(DOWN); await waitFor(rowEl, 400); }
        return labelOf(rowEl()) === name;
    }

    async function run() {
        var out = {};
        if (!window.APL || !APL.abrarSettings || !APL.prayerAlert) { document.title = "AT-FAIL no-settings"; return; }
        APL.abrarSettings.open();
        await pause(1800);
        if (!document.querySelector(".abset")) { document.title = "AT-FAIL settings never opened"; return; }
        if (!(await goToSound())) { document.title = "AT-FAIL could not reach the Sound section: " + (window.__why || ""); return; }
        if (!(await goToRow("تجربة صوت التنبيه", "تنبيه الأذان"))) { document.title = "AT-FAIL the trial row is not in the section: " + JSON.stringify({ at: labelOf(rowEl()), all: rows().map(labelOf), sec: secIdx(), why: window.__why || "" }); return; }
        out.valueIdle = valueOf(rowEl());
        var before = lastAlert();

        /* 1. OK starts the alert's own clip */
        await key(ENTER);
        await waitFor(function () { return state().playing; }, 2500);
        var st = state(), a = audioEl();
        out.started = st.playing;
        out.key = st.key;
        out.file = st.file;
        out.src = a ? String(a.currentSrc || a.src || "") : "";
        out.paused = a ? a.paused : null;
        out.valuePlaying = valueOf(rowEl());
        if (!out.started) { document.title = "AT-FAIL OK did not start the trial " + JSON.stringify(out); return; }
        if (!/sounds\/prayer\/(fajr|dhuhr|asr|maghrib|isha)\.mp3/.test(out.src)) { document.title = "AT-FAIL the trial does not play a prayer alert file " + JSON.stringify(out); return; }
        if (out.src.indexOf(st.key) === -1) { document.title = "AT-FAIL the trial plays a different prayer's file " + JSON.stringify(out); return; }
        if (out.paused) { document.title = "AT-FAIL the element was never played " + JSON.stringify(out); return; }
        if (out.valuePlaying === out.valueIdle) { document.title = "AT-FAIL the row says nothing while it plays " + JSON.stringify(out); return; }

        /* 2. OK again stops it */
        await key(ENTER);
        await waitFor(function () { return !state().playing; }, 2000);
        out.stopped = !state().playing;
        out.pausedAfter = audioEl() ? audioEl().paused : null;
        out.valueStopped = valueOf(rowEl());
        if (!out.stopped || !out.pausedAfter) { document.title = "AT-FAIL the second OK did not stop it " + JSON.stringify(out); return; }
        if (out.valueStopped === out.valuePlaying) { document.title = "AT-FAIL the row still says it is playing " + JSON.stringify(out); return; }

        /* 3. it stops by itself when its clip ends, and it is not recorded as an alert that fired */
        await key(ENTER);
        await waitFor(function () { return state().playing; }, 2500);
        if (!state().playing) { document.title = "AT-FAIL the trial did not restart " + JSON.stringify(out); return; }
        var a2 = audioEl();
        try { a2.dispatchEvent(new Event("ended")); } catch (e) { document.title = "AT-FAIL no ended event " + ((e && e.message) || e); return; }
        await waitFor(function () { return !state().playing; }, 2000);
        out.selfStopped = !state().playing;
        out.lastAlertUnchanged = (lastAlert() === before);
        if (!out.selfStopped) { document.title = "AT-FAIL the trial did not stop when its clip ended " + JSON.stringify(out); return; }
        if (!out.lastAlertUnchanged) { document.title = "AT-FAIL the trial was recorded as an alert " + JSON.stringify(out); return; }

        document.title = "AT-OK " + JSON.stringify(out);
    }
});
