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
        return { bearing: b, city: c.name || c.key || "", lat: Number(c.lat), lon: Number(c.lon) };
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
                   '" text-anchor="middle" fill="#8E96A3" font-size="' + Math.round(size * 0.085) + '" font-weight="600">' + label + '</text>';
        }
        return '<svg class="ab-qibla" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" aria-hidden="true">' +
            '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>' +
            '<circle cx="' + c + '" cy="' + c + '" r="' + (r * 0.62).toFixed(1) + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1"/>' +
            mark(0, "\u0634") + mark(90, "\u0642") + mark(180, "\u062c") + mark(270, "\u063a") +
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
        }
    };
})(window);
