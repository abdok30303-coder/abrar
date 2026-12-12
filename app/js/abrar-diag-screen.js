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
        for (i = 0; i < rows.length; i++) if (rows[i][0] === "VERDICT") body.appendChild(row(rows[i][0], rows[i][1], rows[i][2]));
        body.appendChild(ladder());
        for (i = 0; i < rows.length; i++) if (rows[i][0] !== "VERDICT") body.appendChild(row(rows[i][0], rows[i][1], rows[i][2]));
    }

    function show() {
        if (!box) build();
        box.style.display = "block";
        refresh();
        if (!watch) watch = global.setInterval(refresh, 700);
        return true;
    }

    function hide() {
        if (watch) { global.clearInterval(watch); watch = null; }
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
        isOpen: function () { return !!(box && box.style.display === "block"); },
        toggle: function () { if (box && box.style.display === "block") hide(); else show(); return true; } };

    if (wanted() && global.document && global.document.body) {
        /* the canvas is laid out by the screen that opens, so measure after it, and keep
           measuring: the numbers must be right whatever moment the reader looks at them */
        global.setTimeout(show, 1200);
    }
})(typeof window !== "undefined" ? window : globalThis);
