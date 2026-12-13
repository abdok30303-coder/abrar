/* ============================================================
   perf-hud.js — the numbers on the TV itself.

   The owner's TV says the app is heavy while the browser numbers say it is fast, so the measurement has
   to happen on the set. This draws a small corner readout, and it does nothing at all unless it is asked
   for: turn it on with localStorage["apl.perfHud"] = "1" (then restart the app) or open the app with
   #perfhud in the address (the browser preview). Turn it off with the same key set to "0".

   What it shows, refreshed four times a second:
     fps      frames drawn in the last second, and the worst frame in that second
     task     the longest task over 50ms since the app started, and how long ago it was
     screen   the screen that is open now, how long it took to appear after the key that opened it,
              and how many elements the page holds
     glass    elements with a live backdrop-filter (the most expensive paint on a TV) and box-shadows
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    var KEY = "apl.perfHud", want = false;
    try { want = global.localStorage.getItem(KEY) === "1" || (global.location && /perfhud/.test(global.location.hash || "")); } catch (e) {}
    if (!want) { APL.perfHud = { on: false, enable: function () { try { global.localStorage.setItem(KEY, "1"); } catch (e) {} } }; return; }

    var el = null, frames = 0, fps = 0, worst = 0, last = 0, fpsAt = 0;
    var longMs = 0, longAgo = 0, longAt = 0, screen = "", openMs = null, keyAt = 0;
    var glass = 0, shadow = 0, els = 0, lastText = "";

    function box() {
        if (el) return el;
        el = global.document.createElement("div");
        el.id = "perfHud";
        el.setAttribute("aria-hidden", "true");
        el.setAttribute("data-latin", "1"); /* the app turns digits Arabic-Indic; these stay readable Latin */
        el.style.cssText = "position:fixed;left:18px;bottom:18px;z-index:2147483000;direction:ltr;text-align:left;" +
            "font:600 22px/1.35 monospace;color:#0f0;background:rgba(0,0,0,.72);padding:10px 14px;border-radius:10px;" +
            "pointer-events:none;white-space:pre;letter-spacing:0;font-variant-numeric:tabular-nums";
        global.document.body.appendChild(el);
        return el;
    }

    try {
        new global.PerformanceObserver(function (list) {
            list.getEntries().forEach(function (e) {
                if (e.duration > longMs) { longMs = Math.round(e.duration); longAt = Date.now(); }
            });
        }).observe({ type: "longtask", buffered: true });
    } catch (e) {}

    function tick(t) {
        if (last) {
            var d = t - last;
            if (d > worst) worst = d;
            frames++;
        }
        last = t;
        if (t - fpsAt >= 1000) {
            fps = Math.round(frames * 1000 / (t - fpsAt));
            frames = 0; worst = 0; fpsAt = t;
        }
        global.requestAnimationFrame(tick);
    }

    /* a key press is the start of whatever the viewer asked for: measure until the next two paints */
    global.document.addEventListener("keydown", function () { keyAt = Date.now(); }, true);

    /* Two speeds, on purpose. The cheap part runs four times a second: a plain element count and the name of
       the screen on top. The expensive part - getComputedStyle on every element to find live backdrop-filter
       and shadows - ran 4x a second in the first draft and cost 373ms of boot on its own; it now runs once
       when the screen changes, which is the only time those counts move. */
    function heavy() {
        var d = global.document, i, g = 0, s2 = 0, all = d.querySelectorAll("body *");
        for (i = 0; i < all.length; i++) {
            var st = global.getComputedStyle(all[i]);
            if (st.backdropFilter && st.backdropFilter !== "none") g++;
            if (st.boxShadow && st.boxShadow !== "none") s2++;
        }
        glass = g; shadow = s2;
    }

    function measure() {
        var d = global.document;
        els = d.querySelectorAll("body *").length;
        var opens = d.querySelectorAll(".is-open"), open = null, name = "none", cls, list, i, k, rr;
        for (k = opens.length - 1; k >= 0; k--) {
            rr = opens[k].getBoundingClientRect();
            if (rr.width > 200 && rr.height > 200 && String(opens[k].className).indexOf("aplalert") < 0) { open = opens[k]; break; }
        }
        if (open) {
            cls = String(open.className || "").split(/\s+/); list = [];
            for (i = 0; i < cls.length; i++) {
                var c = cls[i];
                if (!c || c === "is-open" || c === "aplpage" || c === "aplpage--glass" || c === "ab-screen" || c === "has-abrar-bars" || c === "apl-gbox") continue;
                list.push(c.replace(/^pw-/, ""));
            }
            name = (open.id || list[list.length - 1] || open.tagName.toLowerCase()).replace(/^ab-screen--/, "");
        }
        if (name !== screen) {
            screen = name;
            openMs = keyAt && Date.now() - keyAt < 4000 ? Date.now() - keyAt : null;
            heavy();
        }
        longAgo = longAt ? Math.round((Date.now() - longAt) / 1000) : 0;
        var txt = "fps " + fps + "  worst " + Math.round(worst) + "ms\n" +
            "task " + (longMs || "-") + "ms" + (longAt ? "  " + longAgo + "s ago" : "") + "\n" +
            "screen " + screen + (openMs === null ? "" : "  open " + openMs + "ms") + "  dom " + els + "\n" +
            "glass " + glass + "  shadows " + shadow;
        if (txt !== lastText) { lastText = txt; box().textContent = txt; }
    }

    function start() {
        fpsAt = global.performance.now();
        global.requestAnimationFrame(tick);
        measure();
        global.setInterval(measure, 250);
    }
    if (global.document.readyState === "loading") global.document.addEventListener("DOMContentLoaded", start);
    else start();

    APL.perfHud = {
        on: true,
        enable: function () { try { global.localStorage.setItem(KEY, "1"); } catch (e) {} },
        disable: function () { try { global.localStorage.setItem(KEY, "0"); } catch (e) {} if (el && el.parentNode) el.parentNode.removeChild(el); el = null; },
        /* for a harness: the numbers without reading the screen */
        rescan: function () { heavy(); measure(); },
        read: function () { return { fps: fps, worstFrame: Math.round(worst), longestTask: longMs, longAgo: longAgo, screen: screen, openMs: openMs, dom: els, glass: glass, shadows: shadow }; }
    };
})(window);
