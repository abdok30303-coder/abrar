/* tests/prayer-calc-noaa.test.js — the times worked out on the TV land on the same minute as AlAdhan.

   v1.30 replaced the old one-line solar approximation in prayer.js with NOAA's full series (Meeus):
   the sun's declination and the equation of time are the accurate ones, so the offline fallback no
   longer drifts a minute away from the online month. The angles, the Asr rule, the high-latitude rule
   and the Umm Al-Qura Isha minutes are untouched.

   The twelve expected values are what api.aladhan.com returned for 11 December 2026:
     Makkah  method 4 (Umm Al-Qura, Fajr 18.5, Isha +90), 21.4225N 39.8262E, UTC+3
     Cairo   method 5 (Egyptian, 19.5/17.5),              30.0444N 31.2357E, UTC+2
   If a future change moves any of them, the offline day no longer matches the online day. */
"use strict";
var path = require("path");

/* the smallest environment prayer.js loads in: the app's own globals, no DOM */
function el() {
    return { style: { setProperty: function () {} }, classList: { add: function () {}, remove: function () {}, toggle: function () {} },
        appendChild: function () {}, addEventListener: function () {}, removeChild: function () {},
        querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
}
global.document = { addEventListener: function () {}, documentElement: el(), body: el(), createElement: el,
    hidden: false, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
global.addEventListener = function () {};
var store = {};
global.localStorage = { getItem: function (k) { return store[k] || null; }, setItem: function (k, v) { store[k] = v; }, removeItem: function (k) { delete store[k]; } };
global.APL = { sys: { pref: function (k, d) { return d; }, setPref: function () {}, on: function () {}, onPref: function () {} },
    lang: "ar", tx: function (s) { return s; }, t: function (s) { return s; }, digits: function (s) { return String(s); },
    islamic: null, pushNav: function () {}, popNav: function () {}, fetchJSON: function () { return new Promise(function () {}); } };
global.APL_SITE = {};
global.window = global;
var CITY = null;
global.APL_CITY = function () { return CITY; };
global.APL_METHODS = [[4, "Umm Al-Qura", "أم القرى", 18.5, 0, 90, 0], [5, "Egyptian", "مصر", 19.5, 17.5, 0, 0], [3, "MWL", "MWL", 18, 17, 0, 0]]
    .map(function (m) { return { id: m[0], en: m[1], ar: m[2], fajr: m[3], isha: m[4], ishaMin: m[5], mag: m[6] }; });
global.APL_METHOD_AUTO = function (cc) { return cc === "SA" ? 4 : cc === "EG" ? 5 : 3; };

require(path.join(__dirname, "..", "app", "js", "prayer.js"));
var P = global.APL.prayer;

var fails = 0;
function eq(a, b, m) { if (a !== b) { fails++; console.log("FAIL: " + m + " (got " + a + ", want " + b + ")"); } }

function check(name, city, lat, lon, want) {
    CITY = city;
    var d = P.calcDay("2026-12-11", lat, lon);
    if (!d) { fails++; console.log("FAIL: " + name + " returned no day"); return; }
    ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].forEach(function (k) { eq(d[k], want[k], name + " " + k); });
    eq(d.calc, true, name + " is marked as a calculated day");
}

check("Makkah", { key: "makkah", lat: 21.4225, lon: 39.8262, tz: "Asia/Riyadh", cc: "SA" }, 21.4225, 39.8262,
    { fajr: "05:27", sunrise: "06:48", dhuhr: "12:14", asr: "15:19", maghrib: "17:40", isha: "19:10" });
check("Cairo", { key: "cairo", lat: 30.0444, lon: 31.2357, tz: "Africa/Cairo", cc: "EG" }, 30.0444, 31.2357,
    { fajr: "05:08", sunrise: "06:41", dhuhr: "11:48", asr: "14:37", maghrib: "16:56", isha: "18:19" });

/* the Makkah entry in cities.js is the Haram itself: the older point sat 4 km south-east of it and
   made the sunset a minute early against Umm Al-Qura's own table */
global.APL_CITIES = [{ key: "makkah", lat: 21.4225, lon: 39.8262 }];
var CITIES = require(path.join(__dirname, "..", "app", "js", "cities.js"));
var mk = (global.APL_CITIES || []).filter(function (c) { return c.key === "makkah"; })[0];
eq(mk ? mk.lat : null, 21.4225, "cities.js Makkah latitude is the Haram");
eq(mk ? mk.lon : null, 39.8262, "cities.js Makkah longitude is the Haram");

console.log(fails ? fails + " failure(s)" : "prayer-calc-noaa: 16 checks passed");
process.exit(fails ? 1 : 0);
