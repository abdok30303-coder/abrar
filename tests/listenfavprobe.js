/* Loaded after the bundle by tests/listen-reciter-fav.test.js: a held OK on the reciter pill favourites it. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "LF-FAIL throw:" + ((e && e.message) || e); }); }, 3500);
    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fire(code, rep) {
        var e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, repeat: !!rep });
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
    function favs() { try { return (APL.sys.pref("quran_audio_fav_reciters") || []).slice(); } catch (e) { return []; } }
    function pill() { return document.querySelector(".qa-pill--reciter"); }
    async function run() {
        var out = {};
        /* round 102: the probe runs straight after build.js, so it can beat the app's own boot and report
           'no-page' about one run in three - a flaky gate, not a flaky app. Wait for the modules first. */
        /* 2 Jan 2027: the listening screen is lazy - a press goes through APL.openListen(), which loads it */
        if (window.APL && APL.openListen) { try { APL.openListen(); } catch (eL) {} }
        for (var w = 0; w < 100 && !(window.APL && APL.quranAudio && APL.quranAudio.open); w++) await pause(200);
        if (!window.APL || !APL.quranAudio || !APL.quranAudio.open) { document.title = "LF-FAIL no-page"; return; }
        APL.quranAudio.open();
        await pause(2500);
        var p = pill();
        if (!p) { document.title = "LF-FAIL no reciter pill"; return; }
        /* the ring has to be on the reciter pill: Left/Right on the top bar moves between its four pills */
        /* Up leaves the player row for the top bar (Search first), then LEFT walks to the reciter pill */
        fire(38); await pause(250);
        var tries = 0;
        /* RTL top bar: Search(0) -> Reciter(1) -> Surah(2) -> Radio(3), so RIGHT walks toward the reciter */
        while (tries++ < 4 && !p.classList.contains("is-focused")) { fire(39); await pause(200); }
        out.focused = p.classList.contains("is-focused");
        if (!out.focused) { document.title = "LF-FAIL the reciter pill never took the ring"; return; }
        var rec = APL.sys.pref("quran_audio_reciter") || "";
        out.reciter = rec;
        var before = favs();
        out.favBefore = before.indexOf(rec) !== -1;

        /* 1. a held OK: repeats for ~900ms, no release, then release */
        fire(13); var t0 = Date.now();
        while (Date.now() - t0 < 900) { await pause(120); fire(13, false); }
        fireUp(13);
        await pause(400);
        var after = favs();
        out.favAfterHold = after.indexOf(rec) !== -1;
        out.pickerOpenAfterHold = !!document.querySelector(".qa-modal, .qa-reciter-grid");
        out.pillMarked = pill() ? pill().classList.contains("is-fav") : null;
        /* the confirmation is a chip inside the player, above its panel: the app toast is hidden on Abrar Home
           screens and would sit under this overlay, so a toast would have been an invisible confirmation. */
        var chip = document.querySelector(".qa-fav-chip");
        var panel = document.querySelector("#quran-audio-page") || document.querySelector(".quran-audio-screen");
        if (!chip) { document.title = "LF-FAIL no confirmation chip " + JSON.stringify(out); return; }
        var cr = chip.getBoundingClientRect(), pr = panel ? panel.getBoundingClientRect() : null;
        out.chipText = (chip.innerText || "").replace(/\s+/g, " ").trim();
        out.chipVisible = getComputedStyle(chip).visibility === "visible" && chip.classList.contains("is-on");
        out.chipAbovePanel = !!(cr && pr && cr.bottom <= pr.top);
        if (!out.chipVisible) { document.title = "LF-FAIL the confirmation chip is not visible " + JSON.stringify(out); return; }
        if (!/المفضلة|favourite/.test(out.chipText)) { document.title = "LF-FAIL the confirmation chip says nothing about favourites " + JSON.stringify(out); return; }
        if (!out.chipAbovePanel) { document.title = "LF-FAIL the confirmation chip covers the panel " + JSON.stringify(out); return; }
        if (out.favAfterHold === out.favBefore) { document.title = "LF-FAIL the hold did not change the favourite " + JSON.stringify(out); return; }
        if (out.pickerOpenAfterHold) { document.title = "LF-FAIL the hold also opened the picker " + JSON.stringify(out); return; }

        /* 2. a second hold puts it back: the same press works in both directions */
        fire(13); t0 = Date.now();
        while (Date.now() - t0 < 900) { await pause(120); fire(13, false); }
        fireUp(13);
        await pause(400);
        out.favAfterSecondHold = favs().indexOf(rec) !== -1;
        out.pillMarkedAfterSecondHold = pill() ? pill().classList.contains("is-fav") : null;
        if (out.favAfterSecondHold !== out.favBefore) { document.title = "LF-FAIL the second hold did not put it back " + JSON.stringify(out); return; }
        if (out.pillMarkedAfterSecondHold !== out.favAfterSecondHold) { document.title = "LF-FAIL the heart does not follow the favourite " + JSON.stringify(out); return; }

        /* 3. a short press: the picker opens and the favourite does not move */
        var favNow = favs();
        fire(13); await pause(120); fireUp(13); await pause(400);
        out.pickerOpenAfterTap = !!document.querySelector(".qa-modal, .qa-reciter-grid");
        out.favAfterTap = favs().indexOf(rec) !== -1;
        if (!out.pickerOpenAfterTap) { document.title = "LF-FAIL a short press did not open the picker " + JSON.stringify(out); return; }
        if (out.favAfterTap !== (favNow.indexOf(rec) !== -1)) { document.title = "LF-FAIL a short press changed the favourite " + JSON.stringify(out); return; }

        /* 4. a tap on a remote that repeats under the boundary: repeats for 300ms, release - still a short press */
        fire(13);
        var openNow = !!document.querySelector(".qa-modal, .qa-reciter-grid");
        if (openNow) { fire(27); await pause(400); }   /* close the picker the tap opened */
        var favBefore4 = favs().indexOf(rec) !== -1;
        fire(13); t0 = Date.now();
        while (Date.now() - t0 < 300) { await pause(80); fire(13, false); }
        fireUp(13);
        await pause(400);
        out.pickerOpenAfterShortRepeat = !!document.querySelector(".qa-modal, .qa-reciter-grid");
        out.favAfterShortRepeat = favs().indexOf(rec) !== -1;
        if (!out.pickerOpenAfterShortRepeat) { document.title = "LF-FAIL repeats under 500ms did not open the picker " + JSON.stringify(out); return; }
        if (out.favAfterShortRepeat !== favBefore4) { document.title = "LF-FAIL repeats under 500ms changed the favourite " + JSON.stringify(out); return; }

        /* the confirmation must go away on its own */
        await pause(2400);
        out.chipGone = !document.querySelector(".qa-fav-chip.is-on");
        if (!out.chipGone) { document.title = "LF-FAIL the confirmation chip stuck on screen " + JSON.stringify(out); return; }

        document.title = "LF-OK " + JSON.stringify(out);
    }
});
