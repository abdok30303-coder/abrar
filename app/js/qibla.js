/* ============================================================
   qibla.js — the qibla direction for a TV, with no sensor.

   A television has no magnetometer and no compass, so nothing here reads
   deviceorientation, a magnetometer or any sensor. The direction to the
   Kaaba is a fixed number for the chosen city: the great-circle initial
   bearing from the city's own coordinates to the Kaaba. It is drawn once
   as a static dial — north at the top, one gold arrow at that angle —
   and it changes only when the city changes in Settings.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL = global.APL || {};
    var KAABA = { lat: 21.4224779, lon: 39.8251832 };

    function rad(d) { return d * Math.PI / 180; }
    function deg(r) { return r * 180 / Math.PI; }

    /* The initial bearing from (lat, lon) to the Kaaba, in degrees clockwise from north. */
    function bearing(lat, lon) {
        lat = Number(lat); lon = Number(lon);
        if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
        /* standing at the Kaaba there is no direction to face: answer 0 instead of a rounding artefact */
        if (Math.abs(lat - KAABA.lat) < 0.01 && Math.abs(lon - KAABA.lon) < 0.01) return 0;
        var p1 = rad(lat), p2 = rad(KAABA.lat), dl = rad(KAABA.lon - lon);
        var y = Math.sin(dl) * Math.cos(p2);
        var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
        var b = (deg(Math.atan2(y, x)) + 360) % 360;
        return Math.round(b * 10) / 10;
    }

    function city() {
        try { return (APL.prayer && APL.prayer.city) ? APL.prayer.city() : null; } catch (e) { return null; }
    }

    /* What the screens show: the city's own coordinates, its bearing, and the name of the direction. */
    function current() {
        var c = city();
        if (!c) return null;
        var b = bearing(c.lat, c.lon);
        if (b === null) return null;
        return { bearing: b, city: (APL.lang === "ar" ? c.ar : c.en) || c.name || c.key || "", lat: Number(c.lat), lon: Number(c.lon) };
    }

    var POINTS_AR = ["شمال", "شمال شرق", "شرق", "جنوب شرق", "جنوب", "جنوب غرب", "غرب", "شمال غرب"];
    var POINTS_EN = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
    function pointName(b, en) {
        if (b === null || b === undefined) return "";
        var i = Math.round((b % 360) / 45) % 8;
        return (en ? POINTS_EN : POINTS_AR)[i];
    }

    /* A static dial: two rings, four cardinal marks (ش ق ج غ), one gold arrow at the bearing,
       and a centre dot. Sized in pixels; nothing animates and nothing is read from a sensor. */
    function dial(px, b) {
        var size = Math.round(Number(px) || 210);
        if (b === null || b === undefined) b = 0;
        var c = size / 2, r = c - 6;
        var gold = "#D4AF37", light = "#F2D67C", dim = "rgba(255,255,255,.28)";
        function mark(angle, label) {
            var a = rad(angle - 90), x = c + Math.cos(a) * (r - 14), y = c + Math.sin(a) * (r - 14);
            var x2 = c + Math.cos(a) * (r - 2), y2 = c + Math.sin(a) * (r - 2);
            return '<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) +
                   '" stroke="' + dim + '" stroke-width="2"/>' +
                   '<text x="' + (c + Math.cos(a) * (r - 34)).toFixed(1) + '" y="' + (c + Math.sin(a) * (r - 34) + 7).toFixed(1) +
                   '" text-anchor="middle" fill="#C7CDD8" font-size="' + Math.round(size * 0.085) + '" font-weight="600">' + label + '</text>';
        }
        /* the cardinal letters follow the interface: Arabic shin/qaf/jim/ghayn, English N/E/S/W, French N/E/S/O (ouest).
           The colour was #8E96A3 = 4.10:1 on the dial's navy, under the 4.5:1 floor; #C7CDD8 (the app's own secondary
           text colour) reads 7.66:1 from three metres. */
        var CARD = APL.lang === "ar" ? ["\u0634", "\u0642", "\u062c", "\u063a"]
                 : (APL.lang === "fr" ? ["N", "E", "S", "O"] : ["N", "E", "S", "W"]);
        return '<svg class="ab-qibla" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" aria-hidden="true">' +
            '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>' +
            '<circle cx="' + c + '" cy="' + c + '" r="' + (r * 0.62).toFixed(1) + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1"/>' +
            mark(0, CARD[0]) + mark(90, CARD[1]) + mark(180, CARD[2]) + mark(270, CARD[3]) +
            '<g transform="rotate(' + b + ' ' + c + ' ' + c + ')">' +
                '<path d="M' + c + ' ' + (c - r * 0.58) + ' L' + (c + r * 0.13) + ' ' + (c + r * 0.30) + ' L' + c + ' ' + (c + r * 0.18) +
                ' L' + (c - r * 0.13) + ' ' + (c + r * 0.30) + ' Z" fill="' + gold + '" stroke="' + light + '" stroke-width="1.5" stroke-linejoin="round"/>' +
            '</g>' +
            '<circle cx="' + c + '" cy="' + c + '" r="4" fill="' + light + '"/>' +
        '</svg>';
    }

    APL.qibla = {
        KAABA: KAABA,
        bearing: bearing,
        current: current,
        pointName: pointName,
        dial: dial,
        /* the two lines the cards show: "145°" and "جنوب شرق" */
        label: function (en) {
            var q = current();
            if (!q) return { bearing: null, text: "", point: "" };
            return { bearing: q.bearing, text: Math.round(q.bearing) + "\u00b0", point: pointName(q.bearing, en) };
        },
        open: open,
        close: close,
        isOpen: function () { return !!root; }
    };

    /* ============================================================
       The screen. The dial above had no door of its own: it was drawn for
       the launcher's card and nothing in Abrar ever called it. This is that
       door — one static dial, the bearing, the direction in words, and the
       city it was measured from. No sensor, no animation, no network.
       ============================================================ */
    var root = null, styled = false;

    function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }

    /* The house style: navy glass, one gold object, nothing under 28px, nothing that needs a cursor. */
    var CSS = "" +
        ".qb{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9100;display:flex;align-items:center;justify-content:center;" +
        "background:radial-gradient(ellipse at 50% 40%,rgba(24,34,58,.97),rgba(6,9,16,.985));color:#F7F1E3}" +
        ".qb__card{display:flex;flex-direction:column;align-items:center;gap:14px;padding:36px 56px 30px;border-radius:36px;" +
        "background:linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.04));border:2px solid rgba(232,200,106,.5);" +
        "box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.12)}" +
        ".qb__t{font-size:36px;font-weight:800;color:#F2D492}" +
        ".qb__dial{width:440px;height:440px;display:flex;align-items:center;justify-content:center}" +
        ".qb__dial svg{width:440px;height:440px;display:block}" +
        ".qb__deg{font-size:64px;font-weight:800;color:#F5C842;line-height:1;font-variant-numeric:tabular-nums}" +
        ".qb__pt{font-size:32px;font-weight:700;color:#FFFFFF}" +
        ".qb__city{font-size:28px;color:#C7CDD8}" +
        ".qb__hint{font-size:28px;color:#8A93A3;margin-top:6px}";

    function inject() {
        if (styled || !global.document) return;
        styled = true;
        try {
            var s = global.document.createElement("style");
            s.id = "apl-qibla-css";
            s.textContent = CSS;
            (global.document.head || global.document.body).appendChild(s);
        } catch (e) {}
    }

    function onKey(e) {
        if (!root) return;
        var K = APL.KEY || {};
        var code = e && (e.keyCode || e.which);
        if (code === (K.RETURN || 10009) || code === (K.ESC || 27) || code === (K.ENTER || 13)) {
            try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
            close();
        }
    }

    function open() {
        if (root || !global.document) return;
        inject();
        var q = current(), lab = APL.qibla.label(APL.lang !== "ar");
        root = global.document.createElement("div");
        root.className = "qb";
        root.innerHTML =
            '<div class="qb__card">' +
            '<div class="qb__t">' + esc(L("\u0627\u062a\u062c\u0627\u0647 \u0627\u0644\u0642\u0628\u0644\u0629", "Qibla direction")) + '</div>' +
            '<div class="qb__dial">' + dial(440, q ? q.bearing : 0) + '</div>' +
            (q
                ? (q.bearing < 1
                    ? '<div class="qb__pt">' + esc(L("\u0623\u0646\u062a \u0641\u064a \u0645\u0643\u0629 \u0627\u0644\u0645\u0643\u0631\u0645\u0629 \u2014 \u0627\u0644\u0642\u0628\u0644\u0629 \u0647\u064a \u0627\u0644\u0643\u0639\u0628\u0629", "You are in Makkah: the Kaaba is the qibla")) + '</div>'
                    : '<div class="qb__deg">' + esc(lab.text) + '</div>' +
                      '<div class="qb__pt">' + esc(lab.point) + '</div>') +
                  '<div class="qb__city">' + esc(q.city) + '</div>'
                : '<div class="qb__city">' + esc(L("\u0627\u062e\u062a\u0631 \u0645\u062f\u064a\u0646\u0629 \u0623\u0648\u0644\u064b\u0627", "Choose a city first")) + '</div>') +
            '<div class="qb__hint">' + esc(L("\u0631\u062c\u0648\u0639 \u0644\u0644\u062e\u0631\u0648\u062c", "Back to close")) + '</div>' +
            '</div>';
        global.document.body.appendChild(root);
        root.addEventListener("keydown", onKey, true);
    }

    function close() {
        if (!root) return;
        var node = root;
        root = null;
        try { node.removeEventListener("keydown", onKey, true); } catch (e) {}
        try { if (node.parentNode) node.parentNode.removeChild(node); } catch (e2) {}
    }
})(window);
