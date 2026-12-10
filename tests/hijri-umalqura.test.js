/* tests/hijri-umalqura.test.js — the Hijri date on every screen.
   The review caught the calendar 12 days off one month: the build worked a month out from the age of the
   new moon instead of reading the Umm al-Qura table. This pins the source: the platform's own
   islamic-umalqura calendar, checked on ten dates across the year, plus the two dates the review named. */
"use strict";
var fs = require("fs"), vm = require("vm"), assert = require("assert");

function load() {
    var src = fs.readFileSync(__dirname + "/../app/js/islamic.js", "utf8");
    function noop() {}
    var APL = {
        lang: "ar",
        sys: { pref: function () { return null; }, setPref: noop, onPref: noop },
        prayer: { city: function () { return { lat: 21.4225, lon: 39.8262, cc: "SA" }; }, todayKey: function () { return "2026-12-11"; }, list: function () { return []; } },
        toast: noop, t: function (x) { return x; }, digits: function (x) { return String(x); }, enx: function (x) { return x; }
    };
    var doc = {
        createElement: function () { return { style: {}, setAttribute: noop, appendChild: noop, classList: { add: noop, remove: noop, contains: function () { return false; } } }; },
        body: { appendChild: noop }, addEventListener: noop, querySelector: function () { return null; },
        documentElement: { classList: { add: noop, remove: noop } }
    };
    var win = {
        APL: APL, localStorage: { getItem: function () { return null; }, setItem: noop, removeItem: noop },
        setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop, document: doc,
        Date: Date, Intl: Intl, console: console, addEventListener: noop, fetch: null, Promise: Promise,
        Math: Math, JSON: JSON, String: String, Number: Number, Object: Object, Array: Array,
        parseInt: parseInt, parseFloat: parseFloat, isNaN: isNaN, RegExp: RegExp, Error: Error
    };
    win.window = win;
    vm.runInNewContext(src, {
        window: win, document: doc, setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop,
        Date: Date, Math: Math, JSON: JSON, String: String, Number: Number, Object: Object, Array: Array,
        parseInt: parseInt, parseFloat: parseFloat, isNaN: isNaN, console: console, RegExp: RegExp, Error: Error,
        Intl: Intl, Promise: Promise
    });
    return APL.islamic;
}

var I = load();

function viaIntl(y, m, d) {
    var fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });
    var parts = fmt.formatToParts(new Date(Date.UTC(y, m - 1, d, 12, 0, 0))), o = {};
    parts.forEach(function (p) { o[p.type] = p.value; });
    return { y: parseInt(o.year, 10), m: parseInt(o.month, 10), d: parseInt(o.day, 10) };
}

var DATES = [
    [2026, 1, 15], [2026, 2, 19], [2026, 3, 20], [2026, 4, 10], [2026, 5, 27],
    [2026, 6, 16], [2026, 7, 26], [2026, 9, 11], [2026, 11, 20], [2026, 12, 11]
];

var rows = [];
DATES.forEach(function (t) {
    var mine = I.toHijri(t[0], t[1], t[2]);
    var ref = viaIntl(t[0], t[1], t[2]);
    var line = t.join("-") + " -> " + mine.y + "-" + mine.m + "-" + mine.d + " | Intl " + ref.y + "-" + ref.m + "-" + ref.d;
    rows.push(line);
    assert.equal(mine.y + "-" + mine.m + "-" + mine.d, ref.y + "-" + ref.m + "-" + ref.d,
        "Hijri differs from Umm al-Qura on " + t.join("-") + ": " + line);
});
if (process.env.HIJRI_TABLE) console.log(rows.join("\n"));

/* the two dates the owner checked by hand against Umm al-Qura */
(function () {
    var a = I.toHijri(2026, 12, 10), b = I.toHijri(2026, 12, 11);
    assert.deepEqual([a.y, a.m, a.d], [1448, 7, 1], "10 Dec 2026 must be 1 Rajab 1448");
    assert.deepEqual([b.y, b.m, b.d], [1448, 7, 2], "11 Dec 2026 must be 2 Rajab 1448");
}());

/* one source: every screen reads hijriOnDay, and it now reads the platform's Umm al-Qura table */
(function () {
    assert.equal(I.calendarSource(), "umalqura", "the calendar source must be Umm al-Qura");
    assert.equal(typeof I.hijriToday, "function");
    var h = I.hijriToday();
    assert.ok(h && h.y > 1400 && h.m >= 1 && h.m <= 12 && h.d >= 1 && h.d <= 30, "hijriToday returned " + JSON.stringify(h));
}());
