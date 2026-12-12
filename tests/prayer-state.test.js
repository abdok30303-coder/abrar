/* tests/prayer-state.test.js — the Home clock: one answer for the counter, the strip and the bar.

   The review found the bar running from Isha to Asr while the next prayer was Fajr, and asked
   for one rule: every state comes from the clock itself, and the counter matches the next
   prayer's own time. These are the edge cases it named - before Fajr, between the adhan and
   the iqama, and the end of the day - plus the arithmetic that ties the counter to the strip. */
"use strict";
var path = require("path");
var APL = require(path.join(__dirname, "..", "app", "js", "prayer-state.js")).APL;
var PS = APL.prayerState;

var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } }
function eq(a, b, m) { ok(a === b, m + " (got " + a + ", want " + b + ")"); }

/* a winter day in Cairo (+02), the same six times the app draws - the city the app ships as its default */
var T = [["fajr", "05:12"], ["sunrise", "06:40"], ["dhuhr", "11:55"], ["asr", "15:10"], ["maghrib", "17:25"], ["isha", "19:42"]];
function day(y, mo, d) {
    return T.map(function (t) {
        var p = t[1].split(":");
        return { key: t[0], name: t[0], time: t[1], dayIso: y + "-" + mo + "-" + d, at: new Date(y, mo - 1, d, +p[0], +p[1], 0, 0) };
    });
}
function rows() {
    return day(2026, 12, 9).concat(day(2026, 12, 10), day(2026, 12, 11));
}
function at(h, mi, s) { return new Date(2026, 11, 10, h, mi, s || 0, 0); }

/* 1. before Fajr: the current prayer is last night's Isha, the next one is Fajr */
var m = PS.of(rows(), at(3, 0));
eq(m.current.key, "isha", "03:00 - the current prayer is last night's Isha");
eq(new Date(m.current.at).getDate(), 9, "03:00 - that Isha belongs to the day before");
eq(m.next.key, "fajr", "03:00 - the next prayer is Fajr");
eq(m.left, 2 * 3600e3 + 12 * 60e3, "03:00 - the counter shows 2h12m to Fajr");
eq(PS.stateOf(m, m.current), "now", "03:00 - Isha is the open window");
var today = m.list.filter(function (r) { return r.dayIso === "2026-12-10"; });
eq(today.filter(function (r) { return r.key !== "sunrise" && PS.stateOf(m, r) === "upcoming"; }).length, 5, "03:00 - every prayer of the new day is upcoming");
eq(PS.stateOf(m, today.filter(function (r) { return r.key === "sunrise"; })[0]), "", "03:00 - sunrise carries no prayer state");
eq(m.pct > 0 && m.pct < 100, true, "03:00 - the bar is partway, not pinned to either end");

/* 2. between the adhan and the iqama: the window is open, the counter still points at the next prayer */
var m2 = PS.of(rows(), at(5, 20));
eq(m2.current.key, "fajr", "05:20 - Fajr is the open window");
eq(PS.stateOf(m2, m2.current), "now", "05:20 - Fajr reads as now");
eq(m2.next.key, "dhuhr", "05:20 - the counter points at Dhuhr");
eq(m2.left, (6 * 3600 + 35 * 60) * 1000, "05:20 - 6h35m left to Dhuhr");

/* 3. the end of the day: Isha's window is open, tomorrow's Fajr is next */
var m3 = PS.of(rows(), at(23, 30));
eq(m3.current.key, "isha", "23:30 - Isha is the open window");
eq(m3.next.key, "fajr", "23:30 - the next prayer is tomorrow's Fajr");
eq(new Date(m3.next.at).getDate(), 11, "23:30 - that Fajr belongs to the next day");
eq(m3.left, (5 * 3600 + 42 * 60) * 1000, "23:30 - 5h42m left to Fajr");

/* 4. exactly at the adhan: the prayer is now, not passed, and the counter moves on */
var m4 = PS.of(rows(), at(5, 12));
eq(m4.current.key, "fajr", "05:12 - the adhan minute belongs to Fajr");
eq(PS.stateOf(m4, m4.current), "now", "05:12 - Fajr reads as now");
eq(m4.next.key, "dhuhr", "05:12 - the counter points at Dhuhr");

/* 5. the counter and the strip agree all day long, and the states are only the three words */
var states = {}, bad = 0, seen = 0;
[0, 1, 5, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].forEach(function (h) {
    [0, 30, 59].forEach(function (mi) {
        var mm = PS.of(rows(), at(h, mi));
        if (!mm.current || !mm.next) { bad++; return; }
        seen++;
        var spent = mm.nowMs - mm.current.at, total = mm.next.at - mm.current.at;
        if (Math.abs(spent + mm.left - total) > 1000) bad++;
        if (Math.abs(mm.pct - (spent / total) * 100) > 0.01) bad++;
        if (mm.next.at <= mm.nowMs) bad++;
        if (mm.current.at > mm.nowMs) bad++;
        if (mm.left < 0) bad++;
        mm.list.forEach(function (r) { if (r.key === "sunrise") return; states[PS.stateOf(mm, r)] = 1; });
    });
});
eq(bad, 0, "the counter, the left time and the bar agree with the clock at every sampled minute (" + seen + " samples)");
eq(Object.keys(states).sort().join(","), "now,passed,upcoming", "the only states are passed / now / upcoming");

/* 6. no wording claims a prayer was performed - the clock cannot know that */
var src = require("fs").readFileSync(path.join(__dirname, "..", "app", "js", "prayer-state.js"), "utf8");
ok(src.indexOf("\u0635\u0644\u0651\u0649") < 0 && src.indexOf("\u0623\u062f\u0651\u0649") < 0, "the module never claims a prayer was performed");

if (fails) { console.log(fails + " prayer-state checks failed"); process.exit(1); }
console.log("ok   prayer state: before Fajr, adhan-to-iqama, end of day, and the counter's arithmetic");
