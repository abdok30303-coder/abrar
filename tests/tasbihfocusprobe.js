/* Loaded after the bundle by tests/home-first-focus-tasbih.test.js. Owner 17 Dec 2026: «لما نفتح ابرار يبقي
   الريموت واقف بشكل افتراضي على زر السبحة بس من غير ميفتحها». After boot the ring must be on «السبحة» in the
   bottom bar with Home open and the tasbih closed; a normal return to Home (open from another screen) must land
   where it always did - on the day's verse - so the rule is the first open only. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "TF-FAIL throw:" + ((e && e.message) || e); }); }, 4000);
    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function focused() {
        var f = document.querySelector(".is-focused");
        if (!f) return null;
        return { nav: f.getAttribute("data-nav"), inBar: !!f.closest(".ah-nav"), text: (f.textContent || "").trim().slice(0, 24), cls: String(f.className) };
    }
    function ringShown() {
        var f = document.querySelector(".is-focused");
        if (!f) return false;
        var cs = getComputedStyle(f);
        var sh = String(cs.boxShadow || "");
        /* the ring is the two-stop shadow the app draws: a 2px inner stop and the gold band outside it. Round G1 made
           that band the 4px the owner's rule asks for, so the outer stop is 6px (it was 5px for a 3px band). The
           colour is read from the theme token, so the shape is what is asserted here, not one hex value.
           2 Jan 2027 (owner's nav redesign): the BAR's focus is no longer the ring pair - it is a filled gold rect
           with a single 4px dark edge (box-shadow 0 0 0 4px). Both shapes are the app's own mark, so the bar item is
           accepted when it carries a 4px edge AND a real fill; every other element still needs the ring pair. */
        window.__ringShadow = sh;
        var inBar = !!(f.closest && f.closest(".ah-nav, .abset__nav"));
        if (inBar) {
            var bg = String(cs.backgroundColor || "");
            var filled = bg && bg !== "transparent" && !/rgba\(0, 0, 0, 0\)/.test(bg);
            return sh !== "none" && /0px 0px 0px 4px/.test(sh) && filled;
        }
        return sh !== "none" && /0px 0px 0px 6px/.test(sh);
    }
    async function run() {
        var out = {};
        await pause(1200);
        out.boot = focused();
        out.ring = ringShown();
        out.homeOpen = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen());
        out.tasbihOpen = !!(window.APL && APL.tasbih && APL.tasbih.isOpen && APL.tasbih.isOpen());
        if (!out.boot || out.boot.nav !== "tasbih") { document.title = "TF-FAIL the first open does not land on «السبحة» " + JSON.stringify(out); return; }
        if (!out.boot.inBar) { document.title = "TF-FAIL «السبحة» was focused outside the bar " + JSON.stringify(out); return; }
        if (!out.ring) { document.title = "TF-FAIL the ring is not drawn on it " + JSON.stringify(out) + " shadow=" + String(window.__ringShadow).slice(0, 120); return; }
        if (!out.homeOpen) { document.title = "TF-FAIL the screen is not Home " + JSON.stringify(out); return; }
        if (out.tasbihOpen) { document.title = "TF-FAIL the tasbih opened by itself " + JSON.stringify(out); return; }

        /* a normal return to Home must not land on the bar */
        APL.abrarHome.close();
        await pause(300);
        APL.abrarHome.open();
        await pause(900);
        out.reopen = focused();
        if (!out.reopen || out.reopen.inBar) { document.title = "TF-FAIL the rule leaked into normal navigation " + JSON.stringify(out); return; }
        document.title = "TF-OK " + JSON.stringify(out);
    }
});
