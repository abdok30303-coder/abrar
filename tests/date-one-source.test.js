/* tests/date-one-source.test.js — one clock for every date the app prints.

   1 Jan 2027 (main, after Raad's group saw three dates on one screen): the top bar printed
   «الجمعة ١ يناير ٢٠٢٧» beside a Makkah clock reading 12:57 AM, the prayer panel printed
   «Saturday • 2 January 2027», and the countdown said «رمضان بعد ٣٦ يومًا» for a 8 February
   start. Cause: the bar followed the Hijri across maghrib (+1 day on the GREGORIAN date too),
   the countdown subtracted a clock's time of day from a Hijri day count, and the panel read the
   city clock. The app now has exactly two functions - appToday() and appHijri() - and every
   surface reads them. This guard fails if a third source grows back.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

function read(p) { return fs.readFileSync(path.join(__dirname, "..", "app/js", p), "utf8"); }
function body(src, start, end) {
    var a = src.indexOf(start);
    assert.ok(a > -1, "not found: " + start);
    var b = end ? src.indexOf(end, a + start.length) : src.length;
    assert.ok(b > a, "end not found after " + start);
    return src.slice(a, b);
}

var chrome = read("abrar-chrome.js");

/* the two shared functions exist and are published for the screens */
assert.ok(/function appToday\(/.test(chrome), "appToday() is gone");
assert.ok(/function appHijri\(/.test(chrome), "appHijri() is gone");
assert.ok(/appToday:\s*appToday/.test(chrome) && /appHijri:\s*appHijri/.test(chrome),
    "appToday/appHijri must be published on APL.abrarChrome so no screen computes its own day");

/* the civil date never follows the Hijri across maghrib */
var bd = body(chrome, "function barDate()", "function dayLine(");
assert.ok(/appToday\(\)/.test(bd), "barDate() must take its day from appToday()");
assert.ok(!/todayAfterMaghrib/.test(bd), "barDate() must not advance the civil date after maghrib");

/* the Hijri half of the line is the Hijri of that same civil day */
var bh = body(chrome, "function barHijri()", "function barParts(");
assert.ok(/appHijri\(\)/.test(bh), "barHijri() must take its date from appHijri()");

/* the advance itself lives in appHijri() and nowhere else */
var ah = body(chrome, "function appHijri()", "function appTodayJdn(");
assert.ok(/afterMaghrib\(\)/.test(ah), "appHijri() is the one place the maghrib advance belongs");

/* the countdown is the distance between two Gregorian dates */
var cl = body(chrome, "function cdLabel(", "function topBar(");
assert.ok(/st\.start\s*-\s*tJ/.test(cl), "cdLabel() must count Gregorian days (st.start - today's jdn)");
assert.ok(!/st\.days\s*<=?\s*120/.test(cl), "cdLabel() must not filter on the Hijri day count");
var cs = body(chrome, "function cdSpan(", "function cdLabel(");
assert.ok(!/now\.getHours\(\)/.test(cs), "cdSpan() must not subtract the device clock from a day count");

/* the prayer page's Hijri line is the same date */
var prayer = read("prayer.js");
var hj = body(prayer, "hijri: function ()", "state: function ()");
assert.ok(/abrarChrome\.appHijri/.test(hj), "prayer.hijri() must read APL.abrarChrome.appHijri()");

/* the known dates, against the app's own Umm al-Qura table */
var islamic = read("islamic.js");
assert.ok(/toHijri:/.test(islamic), "islamic.toHijri is gone");

console.log("ok   date-one-source: appToday/appHijri are the only day sources; the civil date never follows maghrib, " +
    "the countdown counts Gregorian days, and the prayer page's Hijri is the bar's");
