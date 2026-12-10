/* ============================================================
   prayer-state.js — the one place that decides, from the clock alone,
   which prayer is now, which has passed and which is next.

   The Home screen used to work this out in two places (the hero counter and
   the times bar) and the two could disagree: after Isha the bar ran from Isha
   to Asr while the hero counted to Fajr. Everything that needs a prayer state
   now asks this module, and the counter, the strip and the "now" badge come
   from the same answer.

   The rule, in one line: the prayer whose adhan came last is «now» (its
   window is open), every prayer whose window is over is «passed», and every
   prayer after the clock is «upcoming». Nothing here says a prayer was
   performed; that is the tracker's business, not the clock's.

   `rows` may span several days (the caller passes yesterday, today and
   tomorrow), so before Fajr the current prayer is last night's Isha and the
   next one is Fajr. Pure: no DOM, no globals beyond the module export.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    function ts(v) {
        if (v instanceof Date) return v.getTime();
        if (typeof v === "number") return v;
        var d = new Date(v);
        return isNaN(d.getTime()) ? NaN : d.getTime();
    }

    /* of(rows, now) -> { nowMs, list, current, next, prev, states, left, span, pct }
       states is keyed "key@timestamp" so two days of the same prayer stay apart. */
    function of(rows, now) {
        var nowMs = ts(now === undefined || now === null ? new Date() : now);
        var list = (rows || []).filter(function (r) { return r && r.at !== undefined && !isNaN(ts(r.at)); })
            .map(function (r) { return { key: r.key, name: r.name, time: r.time, at: ts(r.at), dayIso: r.dayIso }; })
            .sort(function (a, b) { return a.at - b.at; });

        /* sunrise is shown in the strip but it is not a prayer: it never becomes «now» and it never
           takes the counter. Only the five prayers do. */
        var prayers = list.filter(function (r) { return r.key !== "sunrise"; });
        var out = { nowMs: nowMs, list: list, prayers: prayers, current: null, next: null, prev: null, states: {}, left: 0, span: 0, pct: 0 };
        var i;
        for (i = 0; i < prayers.length; i++) if (prayers[i].at <= nowMs) out.current = prayers[i];
        out.prev = out.current;
        for (i = 0; i < prayers.length; i++) if (prayers[i].at > nowMs) { out.next = prayers[i]; break; }
        for (i = 0; i < prayers.length; i++) {
            var r = prayers[i];
            out.states[r.key + "@" + r.at] = (r.at > nowMs) ? "upcoming" : (out.current && r.at === out.current.at ? "now" : "passed");
        }
        if (out.current && out.next) {
            out.left = Math.max(0, out.next.at - nowMs);
            out.span = out.next.at - out.current.at;
            out.pct = out.span > 0 ? Math.max(0, Math.min(100, ((nowMs - out.current.at) / out.span) * 100)) : 0;
        }
        return out;
    }

    /* the state of one row of the strip, by the same answer */
    function stateOf(m, row) {
        if (!m || !row) return "";
        return m.states[row.key + "@" + ts(row.at)] || "";
    }

    APL.prayerState = { of: of, stateOf: stateOf };
})(typeof window !== "undefined" ? window : this);
