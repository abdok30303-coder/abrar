/* tools/audit-gold-surfaces.js — every gold thing on a rendered screen, with its function.
   The law (v1.36 §16.28): gold has four jobs only — the focus ring, the active nav pill, one
   solid primary action, and the ayah marks on mushaf paper. Functional gold text, decorative
   gold stars and a second solid button are violations. This lists what is actually on screen
   so the count is a measurement, not an opinion. Read document.title: "GOLDS" + JSON. */
(function () {
    "use strict";
    function goldish(s) {
        var m = String(s || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g) || [], i, p, a;
        for (i = 0; i < m.length; i++) {
            p = m[i].match(/[\d.]+/g).map(Number);
            a = p.length > 3 ? p[3] : 1;
            if (a < 0.2) continue;
            if (p[0] > 150 && p[1] > 105 && p[2] < 140 && p[0] - p[2] > 55 && p[1] - p[2] > 40) return m[i];
        }
        return "";
    }
    function vis(e) {
        var r = e.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) return false;
        var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!hit && (hit === e || e.contains(hit));
    }
    function cls(e) { return e.tagName.toLowerCase() + "." + String(e.className || "").split(" ").slice(0, 2).join("."); }
    function scan() {
        var all = document.querySelectorAll("body *"), out = [], i, e, cs, r, g, kind;
        for (i = 0; i < all.length; i++) {
            e = all[i];
            if (!e.getClientRects().length || !vis(e)) continue;
            cs = getComputedStyle(e);
            r = e.getBoundingClientRect();
            g = goldish(cs.backgroundColor) || goldish(cs.backgroundImage);
            if (g) { out.push({ el: cls(e), kind: "fill", w: Math.round(r.width), h: Math.round(r.height), v: g }); continue; }
            if (cs.boxShadow !== "none" && goldish(cs.boxShadow)) { out.push({ el: cls(e), kind: "ring", w: Math.round(r.width), h: Math.round(r.height), v: goldish(cs.boxShadow) }); continue; }
            if (e.children.length === 0 && goldish(cs.color)) { out.push({ el: cls(e), kind: "text", w: Math.round(r.width), h: Math.round(r.height), v: goldish(cs.color) }); }
        }
        return out;
    }
    function tick() { try { document.title = "GOLDS" + JSON.stringify(scan()); } catch (x) { document.title = "GOLDSERR" + x.message; } }
    window.addEventListener("load", function () { setTimeout(tick, 700); setInterval(tick, 900); });
})();
