/* ============================================================
   abrar-diag-screen.js — the viewport, measured on the television itself.

   Whether the 1920 canvas is scaled once (by the browser, through the meta
   viewport) or twice (by the browser and again by .ab-screen__inner) cannot be
   settled by reading the code — only by reading the numbers off the set. This
   screen prints them, live, so the answer is a measurement and not an opinion.

   Open it with ?debug=1, with #diag in the address, or from a shell:
       APL.diagScreen.show()
   Back closes it. Nothing here writes to storage or touches the app.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    var box = null, body = null, watch = null;

    function r2(v) { return String(Math.round((Number(v) || 0) * 100) / 100); }

    function row(label, value, strong) {
        var d = global.document, line = d.createElement("div");
        line.style.cssText = "display:flex;justify-content:space-between;gap:60px;padding:3px 0;" +
            "border-bottom:1px solid rgba(255,255,255,.10)";
        var a = d.createElement("span");
        a.textContent = label;
        a.style.cssText = "color:#9AA3B2;font-size:28px;font-family:monospace;white-space:nowrap";
        var b = d.createElement("span");
        b.textContent = value;
        b.style.cssText = "color:" + (strong ? "#F5C842" : "#FFFFFF") + ";font-size:30px;font-weight:600;" +
            "font-family:monospace;direction:ltr;text-align:left";
        line.appendChild(a);
        line.appendChild(b);
        return line;
    }

    function build() {
        var d = global.document;
        box = d.createElement("div");
        box.setAttribute("data-abrar-diag", "1");
        box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;" +
            "background:#05080E;color:#FFF;direction:ltr;padding:26px 60px;box-sizing:border-box;" +
            "overflow:hidden;font-family:monospace";
        var h = d.createElement("div");
        h.textContent = "Abrar — viewport measured on this screen";
        h.style.cssText = "font-size:34px;font-weight:700;color:#FFFFFF;margin-bottom:6px";
        var sub = d.createElement("div");
        sub.textContent = "Back closes this screen.";
        sub.style.cssText = "font-size:26px;color:#9AA3B2;margin-bottom:20px";
        box.appendChild(h);
        box.appendChild(sub);
        body = d.createElement("div");
        box.appendChild(body);
        d.body.appendChild(box);
        /* v1.46: the listener is added once with the box and taken off with it in hide(). Measured before
           this: five show/hide cycles left one listener on the document that nothing ever removed. */
        if (!keyBound) { d.addEventListener("keydown", onKey, true); keyBound = true; }
    }

    var keyBound = false;
    function onKey(e) {
        var k = e && (e.keyCode || e.which);
        if (k === 10009 || k === 27) { hide(); e.preventDefault(); e.stopPropagation(); }
    }

    /* ---------- performance, measured on this set ----------
       The owner's verdict is «لسه تقيل», and every number measured in a desktop browser has failed to
       match his television. So the screen carries the four readings that separate a slow set from a
       slow build: the frame rate right now, the worst frame of the last ten seconds, how many frames
       went over 50 ms in those ten seconds, and what the glass costs. Read from three metres, so the
       numbers are 46px and the labels 30px. */
    var PERF_WINDOW = 10000;
    var frames = [];            /* {t, dt} for the last ten seconds */
    var longtasks = [];         /* PerformanceObserver 'longtask' entries, same window */
    var rafId = null, lastFrameT = 0, perfObserver = null, ticks = 0, lastErr = "";

    function frameTick(t) {
        ticks++;
        if (lastFrameT) {
            frames.push({ t: t, dt: t - lastFrameT });
            var cut = t - PERF_WINDOW;
            while (frames.length && frames[0].t < cut) frames.shift();
        }
        lastFrameT = t;
        rafId = global.requestAnimationFrame(frameTick);
    }

    function startPerf() {
        if (rafId !== null) return;
        lastFrameT = 0;
        frames = [];
        longtasks = [];
        if (global.requestAnimationFrame) rafId = global.requestAnimationFrame(frameTick);
        /* longtask is the browser's own account of a slow operation, and it comes with a duration.
           Chromium 85 has it; when it does not, the slow frames below still carry a label and a time. */
        try {
            if (global.PerformanceObserver && global.PerformanceObserver.supportedEntryTypes &&
                global.PerformanceObserver.supportedEntryTypes.indexOf("longtask") > -1) {
                perfObserver = new global.PerformanceObserver(function (list) {
                    var es = list.getEntries();
                    for (var i = 0; i < es.length; i++) {
                        longtasks.push({ name: String(es[i].name || "task"), ms: es[i].duration, at: es[i].startTime });
                    }
                    var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
                    while (longtasks.length && longtasks[0].at < now - PERF_WINDOW) longtasks.shift();
                });
                perfObserver.observe({ entryTypes: ["longtask"] });
            }
        } catch (eObs) { perfObserver = null; }
    }

    function stopPerf() {
        if (rafId !== null && global.cancelAnimationFrame) global.cancelAnimationFrame(rafId);
        rafId = null; lastFrameT = 0; frames = []; longtasks = [];
        if (perfObserver) { try { perfObserver.disconnect(); } catch (e) {} perfObserver = null; }
    }

    /* what the screen was showing when a frame went over budget - a duration with no subject is
       not a finding the owner can act on */
    function whereNow() {
        try {
            if (APL.diagScreen && APL.diagScreen.isOpen()) return "diag screen";
            var d = global.document, scr = d.querySelector(".ab-screen");
            if (scr) {
                var m = /ab-screen--([a-z0-9-]+)/.exec(String(scr.className || ""));
                if (m) return m[1];
            }
            return "home";
        } catch (e) { return "?"; }
    }

    /* The arithmetic is a pure function so it can be checked without a television: a list of frames
       {t, dt}, the browser's long tasks, and the moment of reading. */
    function summariseFrames(list, tasks, now, label) {
        var i, one = 0, worst = 0, over50 = 0, slow = [], f;
        for (i = 0; i < list.length; i++) {
            f = list[i];
            if (f.t >= now - 1000) one++;
            if (f.dt > worst) worst = f.dt;
            if (f.dt > 50) { over50++; slow.push({ name: label(), ms: f.dt, at: f.t }); }
        }
        /* the last three slow operations: the browser's own long tasks when it reports them, the slow
           frames otherwise, newest first */
        var ops = (tasks && tasks.length) ? tasks.slice() : slow;
        ops.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });   /* newest first */
        return { fps: one, worst: worst, over50: over50, last3: ops.slice(0, 3), seen: list.length };
    }

    function perfNumbers() {
        var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
        return summariseFrames(frames, longtasks, now, whereNow);
    }

    function glassCost() {
        var d = global.document, all = d.getElementsByTagName("*"), n = 0, area = 0, i, cs, bf, r;
        for (i = 0; i < all.length; i++) {
            cs = global.getComputedStyle(all[i]);
            bf = cs.backdropFilter || cs.webkitBackdropFilter;
            if (!bf || bf === "none") continue;
            if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
            r = all[i].getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) continue;
            n++;
            area += r.width * r.height;
        }
        return { count: n, area: Math.round(area), screens: area / (1920 * 1080) };
    }

    /* ---------- which screen was asked to open, and what state it ended in ----------
       owner, 12 Dec 14:13: «الحاسبات لسه مبتفتحش» on 0.2.51 after the harness showed the screen open
       three times. The harness and the set disagree, so the set has to report for itself: every class
       change that adds .is-open is recorded, and the screen it names is read back - opacity, visibility,
       z-index - every time this panel refreshes. A screen that was asked to open and stayed invisible
       names itself here instead of needing a guess. */
    var openObserver = null, lastOpen = null, openCount = 0;

    function screenName(el) {
        if (!el) return "?";
        var c = String(el.className || ""), m = /ab-screen--([a-z0-9-]+)/.exec(c);
        if (m) return m[1];
        if (el.id) return "#" + el.id;
        /* "ab-screen abc" is the calculator: the class that names the screen is the one after the
           shared wrapper, so a bare wrapper name is skipped */
        var parts = c.split(/\s+/).filter(function (x) { return x && x !== "is-open" && x !== "ab-screen"; });
        var named = parts.filter(function (x) { return /^(ab-|apl|abc|ard|abset)/.test(x); })[0];
        return named || parts[0] || el.tagName.toLowerCase();
    }

    function watchOpens() {
        if (openObserver || !global.MutationObserver || !global.document.body) return;
        try {
            openObserver = new global.MutationObserver(function (list) {
                for (var i = 0; i < list.length; i++) {
                    var t = list[i].target;
                    if (!t || !t.classList || !t.classList.contains("is-open")) continue;
                    var cls = String(list[i].oldValue || "");
                    if (cls.indexOf("is-open") > -1) continue;      /* it was already open */
                    openCount++;
                    lastOpen = { el: t, name: screenName(t), at: (global.performance && global.performance.now) ? global.performance.now() : Date.now(),
                                 showScreen: typeof APL.showScreen === "function" };
                }
            });
            openObserver.observe(global.document.body, { attributes: true, attributeFilter: ["class"], attributeValue: true, subtree: true });
        } catch (e) { openObserver = null; }
    }

    /* every screen that carries .is-open right now, read back from the browser: a screen that is open
       and still invisible is the fault itself, whichever path put the class there */
    function stuckScreens() {
        var d = global.document, out = [], all = d.querySelectorAll(".ab-screen"), i, cs;
        for (i = 0; i < all.length; i++) {
            if (String(all[i].className).indexOf("is-open") === -1) continue;
            cs = global.getComputedStyle(all[i]);
            if (cs.opacity === "0" || cs.visibility === "hidden" || cs.display === "none") out.push(screenName(all[i]));
        }
        return out;
    }

    function lastOpenState() {
        if (!lastOpen || !lastOpen.el || !lastOpen.el.parentNode) return null;
        var cs = global.getComputedStyle(lastOpen.el);
        var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
        return { name: lastOpen.name, age: (now - lastOpen.at) / 1000, showScreen: lastOpen.showScreen,
                 opacity: cs.opacity, visibility: cs.visibility, zIndex: cs.zIndex, display: cs.display,
                 cls: String(lastOpen.el.className || "") };
    }

    function bigRow(label, value, strong) {
        var d = global.document, line = d.createElement("div");
        line.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;gap:40px;" +
            "padding:2px 0;border-bottom:1px solid rgba(255,255,255,.10)";
        var a = d.createElement("span");
        a.textContent = label;
        a.style.cssText = "color:#C7CDD8;font-size:30px;font-family:monospace;white-space:nowrap";
        var b = d.createElement("span");
        b.textContent = value;
        b.style.cssText = "color:" + (strong ? "#F5C842" : "#FFFFFF") + ";font-size:46px;font-weight:700;" +
            "font-family:monospace;direction:ltr;text-align:left";
        line.appendChild(a);
        line.appendChild(b);
        return line;
    }

    /* the block the owner photographs: six numbers, nothing else */
    function perfBlock() {
        var d = global.document, box2 = d.createElement("div");
        box2.style.cssText = "margin:0 0 14px";
        var p = perfNumbers(), g = glassCost();
        var nodes = d.getElementsByTagName("*").length;
        /* A browser that is not drawing hands out no animation frames at all, and a bare 0 there reads
           as a frozen app. It says what happened instead. */
        var idle = p.seen === 0;
        var stuck = stuckScreens();
        box2.appendChild(bigRow("screens open but invisible", stuck.length ? stuck.join(", ") : "none", stuck.length > 0));
        var lo = lastOpenState();
        if (!lo) {
            box2.appendChild(bigRow("last screen asked to open", "none since this panel opened", false));
        } else {
            box2.appendChild(bigRow("last screen asked to open", lo.name + " · " + Math.round(lo.age) + "s ago", false));
            box2.appendChild(bigRow("its state now", "opacity " + lo.opacity + " · " + lo.visibility + " · z " + lo.zIndex, lo.opacity === "0" || lo.visibility === "hidden"));
            box2.appendChild(bigRow("APL.showScreen at that call", lo.showScreen ? "defined" : "MISSING - old path", !lo.showScreen));
        }
        box2.appendChild(bigRow("FPS (last second)", idle ? "no frames - browser idle" : String(p.fps), !idle && p.fps < 30));
        box2.appendChild(bigRow("worst frame, 10s", idle ? "-" : ((Math.round(p.worst) || 0) + " ms"), !idle && p.worst > 50));
        box2.appendChild(bigRow("frames over 50ms, 10s", idle ? "-" : String(p.over50), !idle && p.over50 > 0));
        box2.appendChild(bigRow("backdrop-filter", g.count + " · " + Math.round(g.screens * 100) + "% of screen", g.screens > 1));
        box2.appendChild(bigRow("DOM elements", String(nodes), false));
        if (!p.last3.length) {
            box2.appendChild(bigRow("slowest, last 10s", "none over 50 ms", false));
        } else {
            for (var i = 0; i < p.last3.length; i++) {
                box2.appendChild(bigRow(i === 0 ? "slowest, last 10s" : "", p.last3[i].name + " · " + Math.round(p.last3[i].ms) + " ms", false));
            }
        }
        return box2;
    }

    function read() {
        var d = global.document, out = [];
        var inner = d.querySelector(".ab-screen__inner");
        var cs = inner ? global.getComputedStyle(inner) : null;
        var rect = inner ? inner.getBoundingClientRect() : null;
        var meta = d.querySelector('meta[name="viewport"]');
        var de = d.documentElement;
        var vv = global.visualViewport;

        out.push(["innerWidth x innerHeight", global.innerWidth + " x " + global.innerHeight, true]);
        out.push(["documentElement.client", de.clientWidth + " x " + de.clientHeight, false]);
        out.push(["devicePixelRatio", r2(global.devicePixelRatio), false]);
        out.push(["screen.width x height", global.screen ? (global.screen.width + " x " + global.screen.height) : "?", false]);
        out.push(["meta viewport", meta ? String(meta.getAttribute("content")) : "(none)", false]);
        out.push(["--ab-s as read", cs ? (cs.getPropertyValue("--ab-s").trim() || "(unset)") : "(no .ab-screen__inner)", true]);
        out.push(["transform on .inner", cs ? cs.transform : "-", false]);
        out.push([".inner rect", rect ? (r2(rect.width) + " x " + r2(rect.height)) : "-", true]);
        out.push(["visualViewport", vv ? (r2(vv.width) + " x " + r2(vv.height) + " scale " + r2(vv.scale)) : "(none)", false]);
        try {
            var p = global.webapis && global.webapis.productinfo;
            if (p) out.push(["Tizen", (p.getVersion ? p.getVersion() : "?") + "  " + (p.getRealModel ? p.getRealModel() : p.getModel()), false]);
        } catch (e) {}
        out.push(["build", (global.APL_BUILD && global.APL_BUILD.version) || "?", false]);

        /* v1.46 (AI panel, 12 Dec 2026): the panel counted 166 flex-gap rules, 3 aspect-ratio and 10
           inset-inline - all newer than the oldest engine this app may meet. If the screen's engine is
           older, every one of those gaps is zero and the layout is not the layout we look at. So the screen
           measures it instead of assuming: a real two-span flex row with gap:20px, and CSS.supports for the
           two properties. Big type, because this is read from three metres. */
        try {
            var box = d.createElement("div");
            /* direction:ltr on purpose - the page is RTL, and in RTL the second flex item sits to the LEFT
               of the first, which would read as a negative gap. */
            box.style.cssText = "position:absolute;left:-9999px;top:0;display:flex;gap:20px;visibility:hidden;direction:ltr";
            var s1 = d.createElement("div"), s2 = d.createElement("div");
            s1.style.cssText = "width:20px;height:20px;flex:none"; s2.style.cssText = "width:20px;height:20px;flex:none";
            box.appendChild(s1); box.appendChild(s2); d.body.appendChild(box);
            var gap = Math.round(s2.getBoundingClientRect().left - s1.getBoundingClientRect().right);
            d.body.removeChild(box);
            out.push(["flex gap (20 asked)", "gap=" + gap + (gap === 20 ? "  OK" : "  BROKEN - every gap on this screen is 0"), true]);
        } catch (eGap) { out.push(["flex gap", "could not measure", true]); }
        try {
            var sup = global.CSS && global.CSS.supports;
            out.push(["CSS.supports aspect-ratio", sup ? String(sup("aspect-ratio", "1")) : "(no CSS.supports)", true]);
            out.push(["CSS.supports inset-inline", sup ? String(sup("inset-inline", "0")) : "(no CSS.supports)", true]);
        } catch (eSup) {}
        out.push(["userAgent", String((global.navigator && global.navigator.userAgent) || "?"), false]);

        /* The verdict line. One scale means the canvas measures exactly the viewport:
           either the browser scaled it (meta honoured, --ab-s = 1) or the transform did
           (meta ignored, --ab-s < 1). Two scales would show a canvas smaller than the
           viewport, and that is the case worth chasing. */
        var verdict = "no .ab-screen__inner on screen yet";
        if (rect && global.innerWidth) {
            var ratio = rect.width / global.innerWidth;
            if (ratio > 0.98 && ratio < 1.02) verdict = "SCALED ONCE - the canvas fills the viewport";
            else verdict = "MISMATCH - canvas " + r2(rect.width) + " vs viewport " + global.innerWidth + " (x" + r2(ratio) + ")";
        }
        out.push(["VERDICT", verdict, true]);
        return out;
    }

    /* The size ladder: 28px alone is not a guarantee of reading from three metres. The only
       honest test is the owner sitting where he sits and saying which line he can still read,
       so the screen shows the same sentence at five sizes and numbers them. */
    function ladder() {
        var d = global.document, box2 = d.createElement("div");
        box2.style.cssText = "margin-top:10px;border-top:1px solid rgba(255,255,255,.18);padding-top:8px";
        var sizes = [28, 32, 36, 40, 44, 56, 64], i, line, num, txt;
        var sample = "أذان الفجر 5:27 ص · مضى 75% من الوقت · سورة إبراهيم: 7";
        for (i = 0; i < sizes.length; i++) {
            line = d.createElement("div");
            line.style.cssText = "display:flex;align-items:baseline;gap:18px;padding:1px 0";
            num = d.createElement("span");
            num.textContent = sizes[i] + "px";
            num.style.cssText = "color:#9AA3B2;font-size:22px;font-family:monospace;width:70px;flex:none";
            txt = d.createElement("span");
            txt.textContent = sample;
            txt.style.cssText = "color:#FFFFFF;font-size:" + sizes[i] + "px;direction:rtl;font-family:'Plex Arabic',Tahoma,sans-serif";
            line.appendChild(num);
            line.appendChild(txt);
            box2.appendChild(line);
        }
        return box2;
    }

    function refresh() {
        if (!body) return;
        while (body.firstChild) body.removeChild(body.firstChild);
        /* Order matters on a short display: the verdict and the ladder are what a person reads,
           the numbers are evidence. Both sit above the fold; the numbers may run off. */
        var rows = read(), i;
        try { body.appendChild(perfBlock()); } catch (eP) { lastErr = String(eP && eP.message); }
        for (i = 0; i < rows.length; i++) if (rows[i][0] === "VERDICT") body.appendChild(row(rows[i][0], rows[i][1], rows[i][2]));
        body.appendChild(ladder());
        for (i = 0; i < rows.length; i++) if (rows[i][0] !== "VERDICT") body.appendChild(row(rows[i][0], rows[i][1], rows[i][2]));
    }

    function show() {
        if (!box) build();
        box.style.display = "block";
        watchOpens();
        startPerf();
        refresh();
        if (!watch) watch = global.setInterval(refresh, 700);
        return true;
    }

    function hide() {
        if (watch) { global.clearInterval(watch); watch = null; }
        stopPerf();
        if (box) box.style.display = "none";
        if (keyBound) { try { global.document.removeEventListener("keydown", onKey, true); } catch (e) {} keyBound = false; }
    }

    function wanted() {
        try {
            var s = String(global.location.search || ""), h = String(global.location.hash || "");
            if (/(^|[?&])debug=1(&|$)/.test(s)) return true;
            if (/(^|[#&/])diag/.test(h)) return true;
            if (global.localStorage && global.localStorage.getItem("apl.diag") === "1") return true;
        } catch (e) {}
        return false;
    }

    APL.diagScreen = { show: show, hide: hide, read: read,
        /* HARNESS ONLY: a headless browser stops handing out animation frames once the page settles
           (measured: one frame in three seconds against 187 timer ticks), so the picture of this panel
           has to be fed. Nothing in the app calls this. */
        feedFrame: function (dt) {
            var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
            frames.push({ t: now, dt: Number(dt) || 16.7 });
            while (frames.length > 900) frames.shift();
            return frames.length;
        },
        summarise: function (list, tasks, now, label) { return summariseFrames(list, tasks, now, label || function () { return "test"; }); },
        perf: function () { var p = perfNumbers(), g = glassCost(); p.glass = g; p.nodes = global.document.getElementsByTagName("*").length; p.ticks = ticks; p.err = lastErr; return p; },
        isOpen: function () { return !!(box && box.style.display === "block"); },
        toggle: function () { if (box && box.style.display === "block") hide(); else show(); return true; } };

    /* the record has to cover the screen that was opened BEFORE the panel: the client presses
       «الحسابات», sees nothing, then presses 0 - by then the open already happened */
    if (global.document) {
        if (global.document.body) watchOpens();
        else global.document.addEventListener("DOMContentLoaded", watchOpens);
    }

    if (wanted() && global.document && global.document.body) {
        /* the canvas is laid out by the screen that opens, so measure after it, and keep
           measuring: the numbers must be right whatever moment the reader looks at them */
        global.setTimeout(show, 1200);
    }
})(typeof window !== "undefined" ? window : globalThis);
