/* Loaded after the bundle in the boot test. It says, in the page title, whether the app really
   started, whether every APL.<name> the source mentions exists, and whether pressing the header and
   bottom-bar buttons throws. It then presses every bottom-bar entry, one at a time, and counts how
   many of them actually opened a screen: an entry that opens nothing is a dead button on the TV.
   The title is used because the app rewrites the digits of the body. */
window.addEventListener("load", function () {
    setTimeout(function () {
        var why = [];
        if (typeof APL !== "object" || !APL) { why.push("noAPL"); document.title = "BOOT-FAIL " + why.join(","); return; }
        if (typeof APL.sys !== "object") why.push("sys=" + typeof APL.sys);
        if (typeof APL.prayer !== "object") why.push("prayer=" + typeof APL.prayer);
        else {
            var t = null;
            try { t = APL.prayer.todayTimes ? APL.prayer.todayTimes() : (APL.prayer.today ? APL.prayer.today() : null); } catch (e) {}
            var n = 0;
            if (t && typeof t === "object") Object.keys(t).forEach(function (k) { if (t[k] !== null && t[k] !== undefined && String(t[k]).length) n++; });
            if (n < 5) why.push("times=" + n);
        }
        /* every APL.x the source names must exist on the object after boot */
        var missing = (window.__API_REFS || []).filter(function (k) { return typeof APL[k] === "undefined"; });
        if (missing.length) why.push("missing:" + missing.slice(0, 12).join("+"));

        /* press what a person presses: the header icons and the dock, for errors */
        var pressed = 0;
        try {
            var els = document.querySelectorAll(".ah-ico, .ah-top [role=button], .ah-dock [role=button]");
            for (var i = 0; i < els.length && i < 30; i++) {
                try { els[i].dispatchEvent(new MouseEvent("click", { bubbles: true })); pressed++; } catch (e) { why.push("click:" + (e && e.message)); }
            }
        } catch (e2) { why.push("press:" + (e2 && e2.message)); }
        /* back to the home screen before the bottom bar is walked */
        try { if (APL.abrarHome && !APL.abrarHome.isOpen()) APL.abrarHome.open(); } catch (e3) {}

        /* the bottom bar, entry by entry: does it open a screen? */
        var navs = document.querySelectorAll(".ah-nav [role=button], .ab-nav [role=button]");
        var navTotal = navs.length, navOk = 0, navDead = [];
        function isOpen() {
            try { return document.querySelectorAll(".is-open").length > 0; } catch (e) { return false; }
        }
        var k = 0;
        (function nextNav() {
            if (k >= navTotal) { done(); return; }
            var el = navs[k++];
            var label = (el.textContent || el.getAttribute("aria-label") || ("#" + k)).trim().slice(0, 14);
            var before = document.querySelectorAll(".is-open").length;
            var errBefore = (window.__errs || []).length;
            try { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); } catch (e) { why.push("nav:" + label + ":" + (e && e.message)); }
            setTimeout(function () {
                var opened = isOpen() || document.querySelectorAll(".is-open").length !== before;
                if (!opened) navDead.push(label);
                else navOk++;
                if ((window.__errs || []).length > errBefore) why.push("naverr:" + label + ":" + (window.__errs || [])[(window.__errs || []).length - 1]);
                nextNav();
            }, 700);
        })();

        function done() {
            var errs = (window.__errs || []);
            if (errs.length) why.push("errors:" + errs.slice(0, 4).join(" | "));
            if (navTotal === 0) why.push("no-nav");
            else if (navOk < navTotal) why.push("dead:" + navDead.join(","));
            document.title = (why.length ? "BOOT-FAIL " : "BOOT-OK ") + "pressed=" + pressed +
                " nav=" + navOk + "/" + navTotal + (why.length ? " WHY " + why.join(" ; ") : "");
        }
    }, 5000);
});
