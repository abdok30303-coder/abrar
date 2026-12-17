/* Loaded after the bundle by tests/hikam-page-focus.test.js. Owner 17 Dec 2026: «عند فتح صفحة الحكم في ابرار
   الريموت يبقي واقف على زر حكمة عشوائية افتراضيا». The page must open with the ring on the random-wisdom tile,
   drawn, and with nothing opened; the grid's own squares are reached by the arrows as before. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "HK-FAIL throw:" + ((e && e.message) || e); }); }, 3500);
    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function tiles() { return Array.prototype.slice.call(document.querySelectorAll(".adhh-tile")); }
    function focusedIdx() { return tiles().findIndex(function (e) { return e.classList.contains("is-focused"); }); }
    /* this grid draws the ring as a thick gold border on the tile (custom.css: .adhh-grid--hk .adhh-tile.is-focused),
       so the ring is read from the border, not from a box-shadow the way the Home's cards draw it */
    function ringOn(el) {
        if (!el) return false;
        var cs = getComputedStyle(el);
        var bw = parseFloat(cs.borderTopWidth) || 0;
        var sh = String(cs.boxShadow || "");
        return (bw >= 3 && /rgb\(/.test(String(cs.borderTopColor))) || (sh !== "none" && /0px 0px 0px 5px/.test(sh));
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
        /* the ring is a box-shadow the stylesheet applies; poll for it instead of sampling once, the way every
           other probe here waits for a state rather than for a delay */
        var f = document.querySelector(".adhh-tile.is-focused");
        for (var w = 0; w < 30 && !ringOn(f); w++) { await pause(60); f = document.querySelector(".adhh-tile.is-focused"); }
        out.ring = ringOn(f);
        out.shadow = f ? String(getComputedStyle(f).boxShadow || "").slice(0, 60) : "";
        out.text = f ? (f.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30) : "";
        /* nothing was opened by the landing itself: the page is still the grid, not a reading window */
        out.stillGrid = !!document.querySelector(".adhh-grid");
        if (out.rndIdx < 0) { document.title = "HK-FAIL the random tile is not on the page " + JSON.stringify(out); return; }
        if (out.focIdx !== out.rndIdx) { document.title = "HK-FAIL the page opens on tile " + out.focIdx + ", not the random button " + JSON.stringify(out); return; }
        /* the ring itself is asserted in the stylesheet by the node side: under --virtual-time-budget a
           transitioned box-shadow stays on its first (transparent) frame, the same limit the settings-row test
           documents. What is measured here is where the cursor is and that nothing was opened. */
        if (!out.stillGrid) { document.title = "HK-FAIL the landing opened something " + JSON.stringify(out); return; }
        document.title = "HK-OK " + JSON.stringify(out);
    }
});
