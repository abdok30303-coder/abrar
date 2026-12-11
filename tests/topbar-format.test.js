/* tests/topbar-format.test.js — one date line, one function, every top bar.

   Design round 10 (Muse): the same moment was printed two ways on the same TV. Home read
   «مكة المكرمة • ١٢ ديسمبر ٢٠٢٦ • ٢:٠٨ ص • ٣ رجب ١٤٤٨هـ» and the Mushaf read
   «مكة المكرمة · السبت · ١٢ ديسمبر ٢٠٢٦ · ٣ رجب ١٤٤٨ هـ · ١:٠٨ص» — a different separator, a weekday in one
   and not the other, a space inside «هـ» in one and none before «ص» in the other. Both bars now read
   APL.abrarChrome.barParts(), and these assertions are what keeps a second formatter from growing back.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var JS = path.join(__dirname, "..", "app", "js");
var chromeSrc = fs.readFileSync(path.join(JS, "abrar-chrome.js"), "utf8");
var homeSrc = fs.readFileSync(path.join(JS, "abrar-home.js"), "utf8");

/* ---- load abrar-chrome.js on a stub of the page it expects ---- */
function load(APL) {
    var sandbox = {
        APL: APL,
        document: { createElement: function (t) { return { tagName: t, className: "", innerHTML: "", appendChild: function () {}, setAttribute: function () {}, addEventListener: function () {} }; } },
        /* abrar-chrome.js schedules the tasbih preload when it loads, so the stub needs a timer */
        setTimeout: function () { return 0; },
        requestIdleCallback: function () { return 0; },
        console: console
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(chromeSrc, sandbox);
    return sandbox.APL;
}

function baseAPL(over) {
    var a = {
        lang: "ar",
        digits: function (s) { return String(s); },
        cityClock: {
            zone: function () { return "Asia/Riyadh"; },
            now: function () { return { time: "02:08" }; },
            parts: function () { return { d: 12, mo: 12, y: 2026 }; }
        },
        prayer: {
            cityName: function () { return "مكة المكرمة"; },
            hijri: function () { return "٣ رجب ١٤٤٨ هـ"; }
        },
        sys: { pref: function () { return "12"; } }
    };
    for (var k in over) a[k] = over[k];
    return a;
}

var APL = load(baseAPL());
assert.ok(APL.abrarChrome && typeof APL.abrarChrome.barParts === "function",
    "abrar-chrome.js must export barParts: it is the only formatter every top bar reads");

var p = APL.abrarChrome.barParts();
assert.deepEqual(Object.keys(p).sort(), ["city", "clock", "date", "hijri"],
    "barParts returns the four fields the bars print, got " + Object.keys(p).join(", "));
assert.equal(p.city, "مكة المكرمة");

/* 1. the date: Arabic month name, a real gap between the parts, no weekday */
assert.equal(p.date, "12\u00A0ديسمبر\u00A02026", "date reads «12 ديسمبر 2026» with a hard space, got «" + p.date + "»");
assert.ok(!/الجمعة|السبت|الأحد/.test(p.date), "the weekday is not in the line: Home never printed it");

/* 2. the clock: number, then the period after a plain space */
assert.equal(p.clock, "2:08 ص", "clock reads «2:08 ص», got «" + p.clock + "»");

/* 3. the hijri: «هـ» attached to the year, one space nowhere else */
assert.equal(p.hijri, "٣ رجب ١٤٤٨هـ", "hijri reads «٣ رجب ١٤٤٨هـ» with «هـ» attached, got «" + p.hijri + "»");

/* 4. 24-hour preference keeps the reading without a period */
var a24 = load(baseAPL({ sys: { pref: function () { return "24"; } } }));
assert.equal(a24.abrarChrome.barParts().clock, "02:08", "24-hour clock keeps «02:08»");

/* 5. English gets its own month, still no weekday */
var en = load(baseAPL({ lang: "en", digits: function (s) { return String(s); },
    prayer: { cityName: function () { return "Makkah"; }, hijri: function () { return "3 Rajab 1448 AH"; } } }));
var pe = en.abrarChrome.barParts();
assert.equal(pe.date, "12 December 2026", "English date, got «" + pe.date + "»");
assert.equal(pe.hijri, "3 Rajab 1448 AH", "English hijri is left as the calendar gives it");

/* ---- one implementation: the Home Screen reads the same function ---- */
["clockText", "dateText", "hijriText"].forEach(function (fn) {
    var re = new RegExp("function " + fn + "\\(\\) \\{[\\s\\S]{0,400}?barParts\\(\\)");
    assert.ok(re.test(homeSrc), "abrar-home.js " + fn + "() must delegate to APL.abrarChrome.barParts()");
});

/* every file that draws the bar's date line reads the shared formatter: a second one cannot appear
   without failing here. (prayer-page.js keeps its own month names for the monthly-times popup, which is
   a table of dates, not a top bar.) */
var drawsDateLine = fs.readdirSync(JS).filter(function (f) {
    if (!/\.js$/.test(f) || f === "app.bundle.js") return false;
    return fs.readFileSync(path.join(JS, f), "utf8").indexOf("ah-top__date") !== -1;
});
assert.deepEqual(drawsDateLine.sort(), ["abrar-chrome.js", "abrar-home.js"],
    "the top bar's date line lives in these two files, found: " + drawsDateLine.join(", "));
drawsDateLine.forEach(function (f) {
    var s = fs.readFileSync(path.join(JS, f), "utf8");
    assert.ok(s.indexOf("barParts") !== -1, f + " draws the date line without the shared barParts()");
});

/* the middle dot «·» was the other bar's separator: «•» is the one the reference line used */
assert.ok(chromeSrc.indexOf('"·"') === -1, "abrar-chrome.js still prints the «·» separator");
assert.ok(chromeSrc.indexOf("\u2022") !== -1, "abrar-chrome.js must print the «•» separator");
assert.ok(homeSrc.indexOf('"·"') === -1, "abrar-home.js still prints the «·» separator");

console.log("topbar-format: ok  (" + p.city + " | " + p.date + " | " + p.clock + " | " + p.hijri + ")");
