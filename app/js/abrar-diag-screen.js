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
        a.style.cssText = "color:#9AA3B2;font-size:32px;font-family:monospace;white-space:nowrap";
        var b = d.createElement("span");
        b.textContent = value;
        b.style.cssText = "color:" + (strong ? "#F5C842" : "#FFFFFF") + ";font-size:34px;font-weight:600;" +
            "font-family:monospace;direction:ltr;text-align:left";
        line.appendChild(a);
        line.appendChild(b);
        return line;
    }

    function build() {
        var d = global.document;
        box = d.createElement("div");
        box.setAttribute("data-abrar-diag", "1");
        /* the numbers on this panel are measurements, not interface copy: Latin digits whatever the
           digit setting is, so the counts and times cannot be misread */
        box.setAttribute("data-latin", "1");
        box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;" +
            "background:#05080E;color:#FFF;direction:ltr;padding:26px 60px;box-sizing:border-box;" +
            "overflow:auto;font-family:monospace";
        var h = d.createElement("div");
        h.textContent = "Abrar — viewport measured on this screen";
        h.style.cssText = "font-size:40px;font-weight:700;color:#FFFFFF;margin-bottom:6px";
        var sub = d.createElement("div");
        sub.textContent = "Red twice starts measuring. Back returns to the app; red twice again shows the results. *First frame callback with visible content; TV paint may follow.";
        sub.style.cssText = "font-size:30px;color:#9AA3B2;margin-bottom:20px";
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
        if (k === 10009 || k === 27 || k === 403 || k === 48 || k === 96) { hide(); e.preventDefault(); e.stopPropagation(); }
        else if (k === 38 || k === 40) { box.scrollTop += k === 38 ? -180 : 180; e.preventDefault(); e.stopPropagation(); }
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
    var armed = false, inputAt = 0, handlerTotals = {}, openTotals = {}, pending = [];
    var measuredRoots = ".ab-screen.is-open,.ab-prayer.is-open,.mq.is-open,.quran-audio-screen.is-open,.tb-box,.rd-box,.zk-box,.mw-box,.qd-box,#abrar-fatal";
    function nowMs() { return global.performance.now(); }
    function noteInput(e) {
        var k = e.keyCode;
        if (!armed || (box && box.style.display === "block") || k === 48 || k === 96) return;
        var n = nowMs(), t = e.timeStamp;
        inputAt = (t > 0 && t <= n && n - t < 1500) ? t : n;
    }
    function accumulate(map, name, ms) {
        var r = map[name] || (map[name] = { n: 0, sum: 0, max: 0 });
        r.n++; r.sum += ms; r.max = Math.max(r.max, ms);
    }
    function viewLabel(el) {
        if (!el || !el.classList) return "Home";
        if (el.classList.contains("ab-prayer")) {
            if (el.classList.contains("pw-adhkar")) return "Adhkar";
            return /رياض الصالحين|Riyad/i.test((el.querySelector("h1") || {}).textContent || "") ? "Hadith" : "Prayer";
        }
        var c = el.className;
        if (/\bmq\b/.test(c)) return "Mushaf";
        if (/quran-audio-screen/.test(c)) return "Listening";
        if (/\btb-box\b/.test(c)) return "Tasbih";
        if (/\brd-box\b/.test(c)) return "Hadith reader";
        if (/\bzk-box\b/.test(c)) return "Zakat";
        if (/\bmw-box\b/.test(c)) return "Inheritance";
        if (/\bqd-box\b/.test(c)) return "Prayer / expiation tool";
        return screenName(el);
    }
    function visibleView() {
        var all = global.document.querySelectorAll(measuredRoots), best = null, max = -Infinity;
        for (var i = 0; i < all.length; i++) {
            var st = global.getComputedStyle(all[i]);
            if (st.visibility !== "visible" || st.display === "none" || Number(st.opacity) === 0) continue;
            var z = Number(st.zIndex) || 0;
            if (z >= max) { max = z; best = all[i]; }
        }
        return viewLabel(best);
    }
    /* one wrapper per handler: some screens call open() again without closing first, and the app
       relied on the browser ignoring a second addEventListener of the SAME function. A new wrapper
       every call would have counted that handler twice and run it twice. */
    var wrappers = typeof global.WeakMap === "function" ? new global.WeakMap() : null;
    function recordKey(handler, label) {
        if (wrappers && handler) {
            var hit = wrappers.get(handler);
            if (hit) return hit;
            var made = timer(handler, label);
            wrappers.set(handler, made);
            return made;
        }
        return timer(handler, label);
    }
    function timer(handler, label) {
        return function (e) {
            if (!armed || !e || !e.type || (box && box.style.display === "block") || e.keyCode === 48 || e.keyCode === 96) return handler.apply(this, arguments);
            var name = label || visibleView();
            var t = nowMs();
            try { return handler.apply(this, arguments); }
            finally {
                var k = { 13: "OK", 37: "Left", 38: "Up", 39: "Right", 40: "Down", 10009: "Back" }[e.keyCode] || String(e.keyCode);
                accumulate(handlerTotals, name + " / " + k + (e.type === "keyup" ? " up" : ""), nowMs() - t);
            }
        };
    }
    function observeOpen(el, label) {
        if (!armed || !inputAt || !el || !global.requestAnimationFrame || pending.indexOf(el) >= 0) return;
        var t = inputAt;
        if (nowMs() - t > 1500) return;
        /* one input, one open: the same element can be reported again by a second mutation in the
           same burst, and counting it twice turns one open into two */
        if (el.__diagInputAt === t) return;
        el.__diagInputAt = t;
        pending.push(el);
        function check() {
            var st = global.getComputedStyle(el), r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && st.visibility === "visible" && st.display !== "none" && Number(st.opacity) > 0) {
                accumulate(openTotals, label || viewLabel(el), nowMs() - t);
            } else if (el.isConnected && nowMs() - t < 1500) { global.requestAnimationFrame(check); return; }
            var at = pending.indexOf(el);
            if (at >= 0) pending.splice(at, 1);
        }
        global.requestAnimationFrame(check);
    }
    function measurements() {
        var d = global.document, table = d.createElement("div");
        table.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:54px;margin-bottom:20px";
        function col(title, data, limit) {
            var el = d.createElement("section"), h = d.createElement("h2");
            h.style.cssText = "margin:0 0 6px;font-size:30px"; h.textContent = title; el.appendChild(h);
            var keys = Object.keys(data);
            if (!keys.length) el.appendChild(row("No samples yet", "-", false));
            keys.slice(-limit).forEach(function (key) {
                var r = data[key]; el.appendChild(row(key, r2(r.sum / r.n) + " / " + r2(r.max) + " ms · " + r.n, true));
            });
            table.appendChild(el);
        }
        col("Open: input to first visible frame*", openTotals, 12);
        col("Key handler: average / max · count", handlerTotals, 12);
        return table;
    }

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
                    if (list[i].type === "childList") {
                        for (var j = 0; armed && j < list[i].addedNodes.length; j++) {
                            var node = list[i].addedNodes[j];
                            if (node.matches && node.matches(measuredRoots)) observeOpen(node);
                        }
                        continue;
                    }
                    if (!t || !t.classList || !t.classList.contains("is-open")) continue;
                    var cls = String(list[i].oldValue || "");
                    if (cls.indexOf("is-open") > -1) continue;      /* it was already open */
                    if (t.matches && t.matches(measuredRoots)) observeOpen(t);
                    openCount++;
                    lastOpen = { el: t, name: screenName(t), at: (global.performance && global.performance.now) ? global.performance.now() : Date.now(),
                                 showScreen: typeof APL.showScreen === "function" };
                }
            });
            openObserver.observe(global.document.body, { attributes: true, attributeFilter: ["class"], attributeOldValue: true, subtree: true, childList: true });
        } catch (e) { openObserver = null; }
    }

    /* every screen that carries .is-open right now, read back from the browser: a screen that is open
       and still invisible is the fault itself, whichever path put the class there */
    function coveredByPage(el, z) {
        var roots = global.document.querySelectorAll(measuredRoots);
        for (var i = 0; i < roots.length; i++) {
            if (roots[i] === el) continue;
            var cs = global.getComputedStyle(roots[i]), r = roots[i].getBoundingClientRect();
            if (cs.visibility !== "visible" || cs.display === "none" || Number(cs.opacity) === 0) continue;
            if (r.width > 0 && r.height > 0 && (Number(cs.zIndex) || 0) >= z) return true;
        }
        return false;
    }
    function stuckScreens() {
        var d = global.document, out = [], all = d.querySelectorAll(".ab-screen"), i, cs;
        for (i = 0; i < all.length; i++) {
            if (String(all[i].className).indexOf("is-open") === -1) continue;
            cs = global.getComputedStyle(all[i]);
            if (!(cs.opacity === "0" || cs.visibility === "hidden" || cs.display === "none")) continue;
            /* a screen with a visible page sitting above it is covered, not stuck: the Home Screen carries
               .is-open behind every page, and calling that a fault would put a warning on a healthy set */
            if (coveredByPage(all[i], Number(cs.zIndex) || 0)) continue;
            out.push(screenName(all[i]));
        }
        return out;
    }

    function lastOpenState() {
        if (!lastOpen || !lastOpen.el || !lastOpen.el.parentNode) return null;
        var cs = global.getComputedStyle(lastOpen.el);
        var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
        return { name: viewLabel(lastOpen.el) || lastOpen.name, age: (now - lastOpen.at) / 1000, showScreen: lastOpen.showScreen,
                 opacity: cs.opacity, visibility: cs.visibility, zIndex: cs.zIndex, display: cs.display,
                 cls: String(lastOpen.el.className || "") };
    }

    function bigRow(label, value, strong) {
        var d = global.document, line = d.createElement("div");
        line.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;gap:40px;" +
            "padding:2px 0;border-bottom:1px solid rgba(255,255,255,.10)";
        var a = d.createElement("span");
        a.textContent = label;
        a.style.cssText = "color:#C7CDD8;font-size:34px;font-family:monospace;white-space:nowrap";
        var b = d.createElement("span");
        b.textContent = value;
        b.style.cssText = "color:" + (strong ? "#F5C842" : "#FFFFFF") + ";font-size:52px;font-weight:700;" +
            "font-family:monospace;direction:ltr;text-align:left";
        line.appendChild(a);
        line.appendChild(b);
        return line;
    }

    /* main, 12 Dec 19:37: «خلي worst frame و frames over 50ms في أعلى البانل - دول اللي بيقولوا إن كان
       فيه تجميد ولا لأ، مش الـFPS». They sit first, at 64px, above everything else. */
    function headline() {
        var d = global.document, wrap = d.createElement("div");
        wrap.style.cssText = "margin:0 0 18px;padding:0 0 8px;border-bottom:1px solid rgba(255,255,255,.18)";
        var p = perfNumbers(), idle = p.seen === 0;
        function big(label, value, warn) {
            var line = d.createElement("div");
            line.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;gap:40px;padding:2px 0";
            var a2 = d.createElement("span");
            a2.textContent = label;
            a2.style.cssText = "color:#C7CDD8;font-size:34px;font-family:monospace;white-space:nowrap";
            var b2 = d.createElement("span");
            b2.textContent = value;
            b2.style.cssText = "color:" + (warn ? "#F5C842" : "#FFFFFF") + ";font-size:64px;font-weight:700;" +
                "font-family:monospace;direction:ltr";
            line.appendChild(a2); line.appendChild(b2); wrap.appendChild(line);
        }
        big("worst frame, 10s", idle ? "no frames" : ((Math.round(p.worst) || 0) + " ms"), !idle && p.worst > 50);
        big("frames over 50ms, 10s", idle ? "no frames" : String(p.over50), !idle && p.over50 > 0);
        big("FPS (last second)", idle ? "browser idle" : String(p.fps), !idle && p.fps < 30);
        return wrap;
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
        /* the canvas of a screen that is actually on the glass: behind an open page the first
           .ab-screen__inner in the document belongs to a hidden screen and measures 0 x 0, which read
           as "MISMATCH" on a set that was fine */
        var inner = null, cands = d.querySelectorAll(".ab-screen__inner");
        for (var ci = 0; ci < cands.length; ci++) {
            if (cands[ci].getBoundingClientRect().width > 0) { inner = cands[ci]; break; }
        }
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
        var verdict = "no visible screen canvas behind this panel";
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
        try { body.appendChild(headline()); } catch (eH) { lastErr = String(eH && eH.message); }
        if (armed) body.appendChild(measurements());
        try { body.appendChild(perfBlock()); } catch (eP) { lastErr = String(eP && eP.message); }
        for (i = 0; i < rows.length; i++) if (rows[i][0] === "VERDICT") body.appendChild(row(rows[i][0], rows[i][1], rows[i][2]));
        body.appendChild(ladder());
        for (i = 0; i < rows.length; i++) if (rows[i][0] !== "VERDICT") body.appendChild(row(rows[i][0], rows[i][1], rows[i][2]));
    }

    /* ---------- the opener: two red presses ----------
       main, 12 Dec 19:45: the owner's remote has no 0 key, and the panel opened with 0, so it could never
       open on his set. Red is on every Samsung remote: the first press is only counted, and a second one
       within RED_WINDOW opens the panel. On the Home Screen that first press does nothing at all - there is
       no step to go back to, and red must not close the app (main, 12 Dec 19:53: no timer, no delay, exit
       stays on the Back key). On any other screen red is one step back exactly as before, and the panel is
       opened from the Home Screen. */
    var RED_WINDOW = 2000, lastRed = 0;

    function redPress() {
        var now = nowMs(), double = lastRed && (now - lastRed) < RED_WINDOW;
        lastRed = now;
        if (double) {
            if (box && box.style.display === "block") hide(); else show();
            return true;
        }
        return String(visibleView()).toLowerCase() === "home";
    }

    function show() {
        if (!armed) { armed = true; global.addEventListener("keydown", noteInput, true); }
        if (!box) build();
        if (!keyBound) { global.document.addEventListener("keydown", onKey, true); keyBound = true; }
        box.style.display = "block";
        watchOpens();
        startPerf();
        refresh();
        if (!watch) watch = global.setInterval(refresh, 700);
        return true;
    }

    function hide() {
        lastRed = 0;              /* the press that closed it must not count as half of the next double */
        if (watch) { global.clearInterval(watch); watch = null; }
        /* 13 Dec 2026 (owner): the open-watcher is a MutationObserver on the whole body with childList and
           subtree - once the panel had been opened, it kept running for the rest of the session on every
           DOM change. It is dropped with the panel now, and show() puts a fresh one back. */
        if (openObserver) { try { openObserver.disconnect(); } catch (eObs) {} openObserver = null; }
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

    APL.diagScreen = { show: show, hide: hide, read: read, wrapKey: recordKey, noteOpen: observeOpen,
        redPress: redPress,
        samples: function () { return { opens: openTotals, handlers: handlerTotals }; },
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
