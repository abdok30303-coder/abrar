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
/* 2 Jan 2027 (main): the clock travels as a VALUE beside its text (clockNow), so no reader has to parse the
   printed time back - a badge word with a «م» in it once turned 2:01 ص into 2:01 م. */
assert.deepEqual(Object.keys(p).sort(), ["city", "clock", "clockNow", "date", "hijri"],
    "barParts returns the four fields the bars print plus the clock's value, got " + Object.keys(p).join(", "));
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
/* 14 Dec 2026 (owner): the long date did not fit beside «Retour» and ended in an ellipsis, so outside Arabic
   the bar prints the short form with no year, and the Hijri date carries no «AH» marker. The full date is still
   what every other screen prints through dayLine(). */
assert.equal(pe.date, "12 Dec", "English bar date is the short form, got «" + pe.date + "»");
assert.equal(pe.hijri, "3 Rajab 1448", "English bar hijri carries no AH marker, got «" + pe.hijri + "»");
var fr = load(baseAPL({ lang: "fr", digits: function (s) { return String(s); },
    prayer: { cityName: function () { return "Makkah"; }, hijri: function () { return "3 Rajab 1448 H"; } } }));
var pf = fr.abrarChrome.barParts();
assert.equal(pf.date, "12 déc.", "French bar date is the short form, got «" + pf.date + "»");
assert.equal(pf.hijri, "3 Rajab 1448", "French bar hijri carries no H marker, got «" + pf.hijri + "»");

/* The Home bar must take all four displayed values from one shared snapshot
   on build and on update. Exercise the actual nodes, not the helper signatures. */
var JSDOM;
try { JSDOM = require("jsdom").JSDOM; }
catch (e) { console.log("needs jsdom to verify the Home top bar DOM"); process.exit(2); }
var dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only" });
var win = dom.window, homeAPL = baseAPL();
var calls = 0, snapshot = p, tick;
homeAPL.abrarChrome = { barParts: function () { calls++; return snapshot; } };
homeAPL.Nav = function () { this.index = -1; this.setTiles = function (tiles) { this.tiles = tiles; }; this.focus = function (i) { this.index = i; }; };
homeAPL.pushNav = homeAPL.popNav = function () {};
homeAPL.countBlocks = function () { var e = win.document.createElement("span"); e._d = [{}, {}, {}]; return e; };
homeAPL.homeCovered = function () { return false; };
Object.defineProperty(win.document, "hidden", { configurable: true, value: false });
win.APL = homeAPL;
/* 2 Jan 2027: the Home tick is no longer a 1 s interval - it is a timeout aimed at the next minute boundary (and 1 s
   only in the last minute before the adhan). The test captures that callback instead. */
win.setTimeout = function (fn, ms) { if (ms && ms > 500) tick = fn; return 0; };
win.setInterval = function (fn, ms) { return 1; };
win.eval(homeSrc);
homeAPL.abrarHome.open();
function line() {
    var root = homeAPL.abrarHome.root();
    return [root.querySelector(".ah-top__city").textContent,
            root.querySelector(".ah-top__date").textContent,
            root.querySelector(".ah-top__clock").textContent,
            root.querySelectorAll(".ah-top__date")[1].textContent];
}
assert.deepEqual(line(), ["مكة المكرمة", "12\u00A0ديسمبر\u00A02026", "2:08 ص", "٣ رجب ١٤٤٨ هـ"]);
assert.ok(tick, "the visible Home bar should keep up with the clock");
snapshot = { city: "القاهرة", clock: "2:09 ص", date: "13 ديسمبر 2026", hijri: "٤ رجب ١٤٤٨هـ" };
calls = 0;
tick();
assert.strictEqual(calls, 1, "one formatter snapshot for the whole Home bar on each tick");
assert.deepEqual(line(), ["القاهرة", "13\u00A0ديسمبر\u00A02026", "2:09 ص", "٤ رجب ١٤٤٨ هـ"]);
dom.window.close();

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
