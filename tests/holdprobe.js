/* Loaded after the bundle by tests/hadith-hold.test.js: drives a held OK on the hadith reader.

   The set sends a hold as a stream of repeated ENTER presses, and the reader has to tell that stream
   apart from a tap. This probe presses the way the two kinds of set send it:

     A  repeats that carry the browser's own repeat flag (a Chromium-based set)
     B  repeats that carry no flag at all, every ~120ms (a set that does not mark its autorepeat)

   In both cases the panel must open, the hadith must not move at any moment during the hold, and the
   panel must stay open while the finger is still down. Then a single press must still move to the next
   hadith, with no panel.

   It writes its result into the title: "HOLD-OK {json}" or "HOLD-FAIL <why>".
*/
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "HOLD-FAIL throw:" + ((e && e.message) || e); }); }, 5000);

    var ENTER = 13, RIGHT = 39;

    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fire(code, repeat) {
        var e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, repeat: !!repeat });
        try { Object.defineProperty(e, "keyCode", { get: function () { return code; } }); } catch (e1) {}
        try { Object.defineProperty(e, "which", { get: function () { return code; } }); } catch (e2) {}
        (document.body || document).dispatchEvent(e);
    }
    function fireUp(code) {
        var e = new KeyboardEvent("keyup", { bubbles: true, cancelable: true });
        try { Object.defineProperty(e, "keyCode", { get: function () { return code; } }); } catch (e1) {}
        try { Object.defineProperty(e, "which", { get: function () { return code; } }); } catch (e2) {}
        (document.body || document).dispatchEvent(e);
    }
    function panel() { return document.querySelector(".rd-mean"); }
    function head() { var h = document.querySelector(".rd-head"); return h ? h.textContent : ""; }
    function body() { var t = document.querySelector(".rd-text"); return t ? t.textContent : ""; }
    function sig() { return head() + "|" + body(); }
    function glosses() { return document.querySelectorAll(".rd-mean__grow").length; }
    function commentary() { var t = document.querySelector(".rd-mean__t"); return t ? t.textContent : ""; }
    function rail() { return !!document.querySelector(".rd-rail"); }

    async function waitFor(fn, ms) {
        var t0 = Date.now();
        while (Date.now() - t0 < (ms || 6000)) { if (fn()) return true; await pause(50); }
        return false;
    }

    /* one held press: the first press, then a repeat every 120ms until the hold passes 900ms */
    async function hold(flagged) {
        var samples = [], openedAt = 0, base = sig();
        fire(ENTER, false);
        var t0 = Date.now(), i = 0;
        while (Date.now() - t0 < 900) {
            await pause(120);
            fire(ENTER, flagged);
            i++;
            samples.push(sig() === base ? "same" : "MOVED");
            if (!openedAt && panel()) openedAt = Date.now() - t0;
        }
        return { base: base, samples: samples, moved: samples.indexOf("MOVED") > -1, open: !!panel(), openedAt: openedAt };
    }

    async function closePanel() {
        if (!panel()) return;
        await pause(600);            /* the panel ignores the press that opened it for 400ms */
        fire(ENTER, false);
        await pause(250);
    }

    async function run() {
        /* round 102: the probe is appended straight after build.js, so it used to run before the app had booted and
           report "no-page" about one run in three - a flaky release gate, not a flaky app. It waits for the modules
           now, up to 20 s, and only then calls it a failure. */
        for (var w = 0; w < 100 && !(window.APL && APL.prayerPage && APL.prayerPage.openRiyad && APL.riyad); w++) await pause(200);
        if (!window.APL || !APL.prayerPage || !APL.prayerPage.openRiyad || !APL.riyad) { document.title = "HOLD-FAIL no-page"; return; }
        APL.prayerPage.open();
        await pause(700);
        APL.prayerPage.openRiyad();
        await pause(1200);
        /* an unseeded profile opens on the first-run or what's-new screen: its own OK clears it */
        if (!document.querySelector(".adhh-grid--hk .adhh-tile")) {
            fire(ENTER, false);
            await pause(600);
            APL.prayerPage.openRiyad();
            await pause(1200);
        }
        if (!document.querySelector(".adhh-grid--hk")) { document.title = "HOLD-FAIL no-doors"; return; }

        /* the door that holds the focus, then the first hadith in it: the doors page opens a chapter's LIST,
           and the list's own OK opens the hadith. Both presses are the remote's, not the app's API. */
        fire(ENTER, false);
        if (!await waitFor(function () { return !!document.querySelector(".rd-list"); }, 8000)) { document.title = "HOLD-FAIL no-door-list"; return; }
        await pause(400);
        fire(ENTER, false);
        if (!await waitFor(function () { return !!document.querySelector(".rd-text"); }, 8000)) { document.title = "HOLD-FAIL no-reader"; return; }
        await pause(400);

        /* a hadith whose text fits the screen: then a single press must move on, not scroll */
        for (var k = 0; k < 12 && rail(); k++) { fire(RIGHT, false); await pause(320); }
        if (rail()) { document.title = "HOLD-FAIL no-short-hadith"; return; }

        var out = {};

        /* A: a set that flags its repeats */
        var A = await hold(true);
        out.A = { open: A.open, moved: A.moved, openedAt: A.openedAt, glosses: glosses(), commentary: commentary().length, hint: (document.querySelector(".rd-mean__hint") || {}).textContent || "" };
        if (!A.open) { document.title = "HOLD-FAIL A: a held OK opened nothing " + JSON.stringify(out); return; }
        if (A.moved) { document.title = "HOLD-FAIL A: the hadith moved during the hold " + JSON.stringify(out); return; }
        if (sig() !== A.base) { document.title = "HOLD-FAIL A: the hadith moved before the panel opened"; return; }
        await closePanel();
        if (panel()) { document.title = "HOLD-FAIL A: the panel did not close"; return; }

        /* B: a set that does not flag its repeats */
        var B = await hold(false);
        out.B = { open: B.open, moved: B.moved, openedAt: B.openedAt, glosses: glosses(), commentary: commentary().length };
        if (!B.open) { document.title = "HOLD-FAIL B: an unflagged repeat stream opened nothing " + JSON.stringify(out); return; }
        if (B.moved) { document.title = "HOLD-FAIL B: the hadith moved during the hold " + JSON.stringify(out); return; }
        await closePanel();
        if (panel()) { document.title = "HOLD-FAIL B: the panel did not close"; return; }

        /* C: a plain tap still moves to the next hadith, with no panel */
        var before = sig();
        fire(ENTER, false);
        /* 1400ms: a set that has reported releases earlier in this same session waits one more window before
           it gives up on a release that never comes, so the tap lands a little later - it must still land */
        await pause(1400);
        out.C = { panel: !!panel(), moved: sig() !== before, rail: rail() };
        if (panel()) { document.title = "HOLD-FAIL C: a tap opened the panel"; return; }
        if (!out.C.moved) { document.title = "HOLD-FAIL C: a tap did not move to the next hadith " + JSON.stringify(out); return; }

        /* D: a set that DOES send keyup - the tap acts on the release, so the hadith moves at once instead of
              waiting out the 550ms hold window. Nothing is configured for it: the release is the signal. */
        var beforeD = sig(), tD = Date.now(), movedAt = -1;
        fire(ENTER, false);
        await pause(120);
        fireUp(ENTER);
        while (Date.now() - tD < 700) {
            await pause(30);
            if (sig() !== beforeD) { movedAt = Date.now() - tD; break; }
        }
        out.D = { movedAt: movedAt, panel: !!panel() };
        if (out.D.panel) { document.title = "HOLD-FAIL D: a released tap opened the panel " + JSON.stringify(out); return; }
        if (movedAt < 0) { document.title = "HOLD-FAIL D: a released tap did not move on " + JSON.stringify(out); return; }
        if (movedAt > 300) { document.title = "HOLD-FAIL D: the release path took " + movedAt + "ms, not the keyup path"; return; }

        /* E: a set that sends ONE press and a release, with no autorepeat at all. This is the case the owner hit
              on the published 1.0.28 («ضغطه طويله على حديث مش بتطلع شرحه»): the tap's timer moved the hadith on
              at 550ms and the release was ignored. The release now carries the decision. */
        await pause(600);
        if (panel()) { fire(ENTER, false); await pause(300); }
        var beforeE = sig();
        fire(ENTER, false);
        await pause(800);
        var movedDuringE = sig() !== beforeE;
        fireUp(ENTER);
        await pause(400);
        out.E = { open: !!panel(), moved: movedDuringE || sig() !== beforeE, commentary: commentary().length };
        if (!out.E.open) { document.title = "HOLD-FAIL E: one press and a release opened nothing " + JSON.stringify(out); return; }
        if (out.E.moved) { document.title = "HOLD-FAIL E: the hadith moved during a held press " + JSON.stringify(out); return; }

        document.title = "HOLD-OK " + JSON.stringify(out);
    }
});
