/* ============================================================
   city-clock.js — the wall clock of the chosen city, not of the TV.

   The prayer times belong to the city (Africa/Cairo, Asia/Riyadh, ...). A TV
   set to another zone used to show its own clock next to the city's times, so
   "00:39" sat beside a Fajr at "05:09" and the countdown looked an hour off.
   This module answers one question: what does the clock in the city read right
   now, and at any given instant.

   It reads the zone offset with Intl (Chromium 85 has it, Node has it), and
   falls back to the device offset when Intl cannot answer, so nothing breaks
   on a TV without the time-zone table.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    var AR_DIGITS = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";

    function pad(n) { return (n < 10 ? "0" : "") + n; }

    /* 05:09 -> ٠٥:٠٩ ; the clock itself stays Latin, dates and counters can use this */
    function arabicDigits(s) {
        return String(s).replace(/[0-9]/g, function (d) { return AR_DIGITS.charAt(+d); });
    }

    /* the zone's offset from UTC at that instant, in ms (Cairo in December = +2h) */
    function offset(zone, when) {
        var d = (when instanceof global.Date) ? when : new global.Date(when === undefined ? Date.now() : when);
        try {
            if (global.Intl && global.Intl.DateTimeFormat) {
                var fmt = new global.Intl.DateTimeFormat("en-US", {
                    timeZone: zone || "UTC", hour12: false,
                    year: "numeric", month: "2-digit", day: "2-digit",
                    hour: "2-digit", minute: "2-digit", second: "2-digit"
                });
                var parts = fmt.formatToParts ? fmt.formatToParts(d) : null, o = {}, i;
                if (parts) {
                    for (i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
                } else {
                    var m = /(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+):(\d+)/.exec(fmt.format(d));
                    if (!m) return -d.getTimezoneOffset() * 60000;
                    o = { month: m[1], day: m[2], year: m[3], hour: m[4], minute: m[5], second: m[6] };
                }
                var asUTC = global.Date.UTC(+o.year, +o.month - 1, +o.day, (+o.hour) % 24, +o.minute, +o.second);
                if (isNaN(asUTC)) return -d.getTimezoneOffset() * 60000;
                return asUTC - d.getTime();
            }
        } catch (e) { /* no zone table: use the device */ }
        return -d.getTimezoneOffset() * 60000;
    }

    /* the fields of the city's clock at that instant */
    function parts(zone, when) {
        var d = (when instanceof global.Date) ? when : new global.Date(when === undefined ? Date.now() : when);
        var wall = new global.Date(d.getTime() + offset(zone, d));
        return {
            y: wall.getUTCFullYear(), mo: wall.getUTCMonth() + 1, d: wall.getUTCDate(),
            h: wall.getUTCHours(), mi: wall.getUTCMinutes(), s: wall.getUTCSeconds(),
            dow: wall.getUTCDay()
        };
    }

    function hhmm(zone, when) { var p = parts(zone, when); return pad(p.h) + ":" + pad(p.mi); }

    /* the instant at which the city's clock reads y-mo-d h:mi (used by the tests, and by any
       caller that has a city wall-clock time and needs the real moment) */
    function instant(zone, y, mo, d, h, mi) {
        var probe = global.Date.UTC(y, mo - 1, d, h || 0, mi || 0, 0);
        var off = offset(zone, new global.Date(probe));
        var at = probe - off;
        var off2 = offset(zone, new global.Date(at));
        if (off2 !== off) at = probe - off2;   /* one more step across a DST edge */
        return at;
    }

    /* v1.15 (owner): every number in the app is Arabic-Indic — clock, dates, times,
       counters, percentages. One function so no screen can drift. */
    function digits(s) {
        /* owner (v1.15 revision): interface numbers are Latin 0-9 everywhere — the clock, the
           times, the counters, the percentages. Arabic-Indic lives only inside Quran and hadith
           text and in the ayah numbers, where it is part of the text itself. */
        return String(s);
    }

    /* Arabic counts: 1 singular, 2 dual, 3-10 plural, 11+ singular again */
    function plural(n, one, two, few, many) {
        var v = Math.abs(parseInt(n, 10) || 0);
        if (v === 1) return one;
        if (v === 2) return two || one;
        if (v >= 3 && v <= 10) return few || one;
        return many || one;
    }

    /* the zone of the chosen city, from the prayer module (the only owner of that setting) */
    function zone() {
        try { if (APL.prayer && APL.prayer.tz) return APL.prayer.tz() || "Africa/Cairo"; } catch (e) {}
        return "Africa/Cairo";
    }

    /* v0.2.2 (owner, 11 Dec 2026): ONE clock. The home screen read the city's clock and the other screens read
       the TV's, so a TV in Cairo with Makkah chosen showed 6:09 on Home and 5:09 on Prayer - a real hour of
       disagreement on screen. Every bar now asks this function, which answers the city's wall clock, the same
       clock the prayer times are written in. `when` is only for tests. */
    function now(z, when) {
        var zz = z || zone();
        var p = parts(zz, when);
        var h12 = p.h % 12; if (!h12) h12 = 12;
        return {
            time: pad(p.h) + ":" + pad(p.mi),
            time12: String(h12) + ":" + pad(p.mi) + (p.h < 12 ? " AM" : " PM"),
            date: String(p.d) + "/" + String(p.mo) + "/" + p.y,
            y: p.y, mo: p.mo, d: p.d, h: p.h, mi: p.mi, s: p.s, dow: p.dow, zone: zz
        };
    }

    APL.cityClock = {
        offset: offset, parts: parts, hhmm: hhmm, instant: instant, zone: zone, now: now,
        arabicDigits: arabicDigits, digits: digits, plural: plural, pad: pad
    };
})(typeof window !== "undefined" ? window : globalThis);
if (typeof module !== "undefined" && module.exports) { module.exports.APL = (typeof window !== "undefined" ? window : globalThis).APL; }
