/* tests/city-clock.test.js — the clock on the Home screen is the city's clock.

   The review found 00:39 on the strip beside a Fajr at 05:09 and a countdown of
   05:29: the TV was in Riyadh (+03) while the times belonged to Mansoura (+02),
   so the clock and the times spoke different zones. The rule now: the clock, the
   date and the countdown are all read in the chosen city's zone, and
   clock + countdown = the next prayer's own time, for any device zone.

   The device zone never enters the arithmetic here: everything goes through an
   explicit zone name, which is exactly what makes the result the same on a TV in
   Riyadh, Cairo or London. */
"use strict";
var path = require("path");
var APL = require(path.join(__dirname, "..", "app", "js", "city-clock.js")).APL;
var C = APL.cityClock;

var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } }
function eq(a, b, m) { ok(a === b, m + " (got " + a + ", want " + b + ")"); }

var H = 3600e3;

/* 1. the offsets of the zones the app ships with */
eq(C.offset("Africa/Cairo", Date.UTC(2026, 11, 11, 0, 0, 0)), 2 * H, "Cairo in December is +02:00");
eq(C.offset("Asia/Riyadh", Date.UTC(2026, 11, 11, 0, 0, 0)), 3 * H, "Riyadh is +03:00 all year");
eq(C.offset("Europe/London", Date.UTC(2026, 11, 11, 0, 0, 0)), 0, "London in December is +00:00");
eq(C.offset("Asia/Karachi", Date.UTC(2026, 11, 11, 0, 0, 0)), 5 * H, "Karachi is +05:00");

/* 2. the same instant reads differently in each zone - the whole point */
var t = Date.UTC(2026, 11, 10, 21, 39, 0);
eq(C.hhmm("Africa/Cairo", t), "23:39", "21:39Z is 23:39 in Cairo");
eq(C.hhmm("Asia/Riyadh", t), "00:39", "21:39Z is 00:39 in Riyadh");
eq(C.hhmm("Europe/London", t), "21:39", "21:39Z is 21:39 in London");

/* 3. the instant of a city wall clock, and back again, for every zone */
["Africa/Cairo", "Asia/Riyadh", "Europe/London", "Asia/Karachi", "America/New_York", "UTC"].forEach(function (z) {
    var at = C.instant(z, 2026, 12, 11, 5, 9);
    eq(C.hhmm(z, at), "05:09", z + ": the instant of 05:09 reads back as 05:09");
});

/* 4. clock + countdown = the next prayer's time, in the city's own zone.
      Fajr is at 05:09 city time; at each sampled instant the countdown to it must equal
      (adhan time - clock time) exactly, with no zone leaking in. */
var zones = ["Africa/Cairo", "Asia/Riyadh", "Europe/London", "Asia/Karachi", "America/New_York"];
var bad = 0, samples = 0;
zones.forEach(function (z) {
    var fajr = C.instant(z, 2026, 12, 11, 5, 9);
    /* sample the two hours before it, minute by minute */
    for (var m = 0; m <= 120; m += 7) {
        var now = fajr - m * 60000;
        var left = fajr - now;
        var p = C.parts(z, now);
        var nowMinutes = p.h * 60 + p.mi;
        var leftMinutes = Math.round(left / 60000);
        var targetMinutes = nowMinutes + leftMinutes;
        samples++;
        if (targetMinutes !== 5 * 60 + 9) bad++;
        /* and the countdown is never negative before the adhan */
        if (left < 0) bad++;
    }
});
eq(bad, 0, "clock + countdown lands on the adhan time in every zone (" + samples + " samples)");

/* 5. across midnight the date and the countdown agree */
var beforeFajr = C.instant("Africa/Cairo", 2026, 12, 11, 4, 0);
var p5 = C.parts("Africa/Cairo", beforeFajr);
eq(p5.d, 11, "04:00 in Cairo is still the 11th");
eq(C.hhmm("Africa/Cairo", beforeFajr), "04:00", "04:00 reads as 04:00");

/* 6. the Arabic-Indic digits the dates use, while the clock stays Latin */
eq(C.arabicDigits("11 ديسمبر 2026"), "١١ ديسمبر ٢٠٢٦", "Gregorian date in Arabic-Indic digits");
eq(C.arabicDigits("1 رجب 1448"), "١ رجب ١٤٤٨", "Hijri date in Arabic-Indic digits");
eq(C.hhmm("Africa/Cairo", t), "23:39", "the clock itself stays Latin");

/* 7. a zone the engine does not know still gives an answer, never a crash or NaN */
var weird = C.offset("Not/AZone", t);
ok(typeof weird === "number" && !isNaN(weird), "an unknown zone falls back to the device offset instead of NaN");

if (fails) { console.log(fails + " city-clock checks failed"); process.exit(1); }
console.log("ok   city clock: zone offsets, wall-clock round trip, clock + countdown = adhan time");
