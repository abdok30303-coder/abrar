/* Loaded after the bundle by tests/doors-scroll.test.js: opens the hadith doors page and measures the
   scroller at the three interface text sizes. The window keeps the height the page gives it, the grid
   scrolls inside it, and every one of the twenty chapters must be reachable with the arrows. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "DOORS-FAIL throw:" + ((e && e.message) || e); }); }, 5000);

    var LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40;

    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fire(code) {
        var e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true });
        try { Object.defineProperty(e, "keyCode", { get: function () { return code; } }); } catch (e1) {}
        try { Object.defineProperty(e, "which", { get: function () { return code; } }); } catch (e2) {}
        (document.body || document).dispatchEvent(e);
    }

    async function run() {
        var why = [];
        /* round 102: the probe runs straight after build.js, so it can beat the app's own boot and report
           'no-page' about one run in three - a flaky gate, not a flaky app. Wait for the modules first. */
        for (var w = 0; w < 100 && !(window.APL && APL.prayerPage && APL.prayerPage.openRiyad); w++) await pause(200);
        if (!window.APL || !APL.prayerPage || !APL.prayerPage.openRiyad) { document.title = "DOORS-FAIL no-page"; return; }
        APL.prayerPage.open();
        await pause(700);
        APL.prayerPage.openRiyad();
        /* 2 Jan 2027: js/riyad.js is lazy now, and openRiyad() asks for it and draws again when it arrives - so the
           grid can appear after the first paint. Wait for the twenty tiles instead of a fixed 1200 ms, then take the
           elements again: the redraw replaces them, and the old references would measure a detached node. */
        for (var w2 = 0; w2 < 40; w2++) {
            if (document.querySelectorAll(".adhh-grid--hk .adhh-tile").length === 20) break;
            await pause(200);
        }
        await pause(600);

        var sc = document.querySelector(".adhh-scroll"), grid = document.querySelector(".adhh-grid--hk");
        var tiles = [].slice.call(document.querySelectorAll(".adhh-grid--hk .adhh-tile"));
        if (!sc || !grid) { document.title = "DOORS-FAIL no-grid"; return; }
        if (tiles.length !== 20) { document.title = "DOORS-FAIL tiles=" + tiles.length; return; }
        var nav = APL.topNav();
        if (!nav) { document.title = "DOORS-FAIL no-nav"; return; }

        function cur() { var f = document.querySelector(".is-focused"); return f ? tiles.indexOf(f) : -1; }
        async function settleHeight(el, ms) {
            var last = -1, t0 = Date.now();
            while (Date.now() - t0 < ms) {
                var h = Math.round(el.getBoundingClientRect().height);
                if (h > 0 && h === last) return;
                last = h;
                await pause(60);
            }
        }

        var sizes = [["100", ""], ["125", "big-text"], ["150", "font-150"]], report = [], wins = [], grids = [];
        for (var i = 0; i < sizes.length; i++) {
            document.body.classList.remove("big-text", "font-150");
            if (sizes[i][1]) document.body.classList.add(sizes[i][1]);
            /* 2 Jan 2027: 320 ms was enough on an idle machine and not under load - the scroller had not been
               re-laid out when its height was measured (win=0 at 125/150%) and the ring was pressed before the
               grid settled, so the same code passed and failed on the same commit. The probe waits for the
               height to stop changing instead of for a fixed time. */
            await settleHeight(sc, 900);

            var cs = getComputedStyle(sc);
            if (cs.overflowY !== "auto" && cs.overflowY !== "scroll") why.push(sizes[i][0] + "% overflow=" + cs.overflowY);
            /* the invariant is that the window is the height the page gives it and does NOT grow with the
               content: the same number at all three sizes, and smaller than the grid once the grid is taller */
            var win = Math.round(sc.getBoundingClientRect().height);
            wins.push(win);

            nav.focus(19);
            await pause(260);
            var max = Math.round(sc.scrollHeight - sc.clientHeight), top = Math.round(sc.scrollTop);
            grids.push(Math.round(sc.scrollHeight));
            if (top !== max) why.push(sizes[i][0] + "% scrollTop=" + top + " max=" + max);
            var rb = tiles[19].getBoundingClientRect().bottom, sb = sc.getBoundingClientRect().bottom;
            if (rb > sb + 1) why.push(sizes[i][0] + "% last bottom " + Math.round(rb) + " > " + Math.round(sb));

            /* every chapter by the arrows alone: four rows, each swept one way and back, then down */
            var seen = {};
            nav.focus(0);
            await pause(140);
            seen[0] = 1;
            for (var row = 0; row < 4; row++) {
                for (var j = 0; j < 4; j++) { fire(LEFT); await pause(150); var a = cur(); if (a >= 0) seen[a] = 1; }
                for (var k = 0; k < 4; k++) { fire(RIGHT); await pause(120); }
                if (row < 3) { fire(DOWN); await pause(200); var b = cur(); if (b >= 0) seen[b] = 1; }
            }
            var reached = Object.keys(seen).length;
            if (reached !== 20) why.push(sizes[i][0] + "% reached=" + reached);

            /* and the bar is still reachable downwards from the last row */
            nav.focus(19);
            await pause(160);
            fire(DOWN);
            await pause(220);
            var f = document.querySelector(".is-focused");
            if (!f || tiles.indexOf(f) >= 0) why.push(sizes[i][0] + "% down-from-last is not the bar");

            report.push(sizes[i][0] + "% win=" + win + " scroll=" + top + "/" + max + " reached=" + reached);
        }
        document.body.classList.remove("big-text", "font-150");
        /* one window height for all three sizes, and the grid taller than it at 125 and 150 */
        if (wins[0] !== wins[1] || wins[0] !== wins[2]) why.push("window grew: " + wins.join("/"));
        if (!(grids[1] > wins[1] && grids[2] > wins[2])) why.push("grid not taller than the window: " + grids.join("/"));
        document.title = (why.length ? "DOORS-FAIL " : "DOORS-OK ") + report.join(" | ") +
            (why.length ? " WHY " + why.slice(0, 5).join(" ; ") : "");
    }
});
