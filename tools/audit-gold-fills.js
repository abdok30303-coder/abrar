/* tools/audit-gold-fills.js — the fourth gold rule, in the page.
   The owner's rule: gold marks the cursor, and a MEASURE is never the cursor. So any element
   that shows a value (progress, volume, percent, ratio, gauge) must not carry a gold fill —
   background-color, background-image or box-shadow — however the gold was produced.
   Run it on a rendered screen and read document.title:
     chrome --headless=new --virtual-time-budget=26000 --dump-dom "URL#route" | grep -o '<title>[^<]*'
   The title is "GOLDFILL" + JSON: [{el, prop, value}], one row per gold measure found. */
(function () {
    "use strict";
    var MEASURE = /(^|[-_])(bar|track|progress|prog|vol|volume|pct|percent|gauge|ratio|fill|meter|slider)([-_]|$)/i;
    function goldish(s) {
        var m = String(s || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g) || [], i, p;
        for (i = 0; i < m.length; i++) {
            p = m[i].match(/\d+/g).map(Number);
            if (p[0] > 150 && p[1] > 105 && p[2] < 140 && p[0] - p[2] > 55 && p[1] - p[2] > 40) return m[i];
        }
        return "";
    }
    function scan() {
        var all = document.querySelectorAll("body *"), out = [], i, e, cs, parts, k, g;
        for (i = 0; i < all.length; i++) {
            e = all[i];
            if (!e.className || typeof e.className !== "string") continue;
            if (!MEASURE.test(e.className)) continue;
            if (!e.getClientRects().length) continue;
            cs = getComputedStyle(e);
            parts = { "background-color": cs.backgroundColor, "background-image": cs.backgroundImage, "box-shadow": cs.boxShadow };
            for (k in parts) {
                if (!Object.prototype.hasOwnProperty.call(parts, k)) continue;
                if (parts[k] === "none") continue;
                g = goldish(parts[k]);
                if (g) out.push({ el: e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0], prop: k, value: g });
            }
        }
        return out;
    }
    function tick() { try { document.title = "GOLDFILL" + JSON.stringify(scan()); } catch (e) { document.title = "GOLDFILLERR" + e.message; } }
    window.addEventListener("load", function () { setTimeout(tick, 600); setInterval(tick, 800); });
})();
