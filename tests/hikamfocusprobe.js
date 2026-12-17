/* Loaded after the bundle by tests/hikam-page-focus.test.js. Owner 17 Dec 2026: «عند فتح صفحة الحكم في ابرار
   الريموت يبقي واقف على زر حكمة عشوائية افتراضيا». The page must open with the ring on the random-wisdom tile,
   drawn, and with nothing opened; the grid's own squares are reached by the arrows as before. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "HK-FAIL throw:" + ((e && e.message) || e); }); }, 3500);
    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function tiles() { return Array.prototype.slice.call(document.querySelectorAll(".adhh-tile")); }
    function focusedIdx() { return tiles().findIndex(function (e) { return e.classList.contains("is-focused"); }); }
    function ringOn(el) {
        if (!el) return false;
        var sh = String(getComputedStyle(el).boxShadow || "");
        return sh !== "none" && /0px 0px 0px 5px/.test(sh);
    }
    async function run() {
        var out = {};
        APL.prayerPage.open();
        await pause(600);
        APL.prayerPage.openHekam();
        await pause(2200);
        out.count = tiles().length;
        out.rndIdx = tiles().findIndex(function (e) { return e.classList.contains("adhh-tile--rnd"); });
        out.focIdx = focusedIdx();
        var f = document.querySelector(".adhh-tile.is-focused");
        out.ring = ringOn(f);
        out.text = f ? (f.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30) : "";
        /* nothing was opened by the landing itself: the page is still the grid, not a reading window */
        out.stillGrid = !!document.querySelector(".adhh-grid");
        if (out.rndIdx < 0) { document.title = "HK-FAIL the random tile is not on the page " + JSON.stringify(out); return; }
        if (out.focIdx !== out.rndIdx) { document.title = "HK-FAIL the page opens on tile " + out.focIdx + ", not the random button " + JSON.stringify(out); return; }
        if (!out.ring) { document.title = "HK-FAIL the ring is not drawn on the random button " + JSON.stringify(out); return; }
        if (!out.stillGrid) { document.title = "HK-FAIL the landing opened something " + JSON.stringify(out); return; }
        document.title = "HK-OK " + JSON.stringify(out);
    }
});
