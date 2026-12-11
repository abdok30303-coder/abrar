/* node tests/city-clock-now.test.js - one clock on every screen.
   v0.2.2 (owner, 11 Dec 2026): the Home bar read the chosen city's clock and every other screen's bar read the
   TV's, so a TV in Cairo with Makkah chosen showed 6:09 PM on Home and 5:09 PM on Prayer - an hour apart on the
   same television. Both bars now ask APL.cityClock.now(), which answers in the city's zone, the same zone the
   prayer times are written in. This test pins that answer, including across a DST edge. */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path");
global.window = global;
require(path.join(__dirname, "..", "app", "js", "city-clock.js"));
var cc = global.APL.cityClock;
assert.ok(cc && typeof cc.now === "function", "city-clock.js must expose now()");

/* 1. the city's wall clock, not the device's: 14:09 UTC is 17:09 in Riyadh and 16:09 in Cairo in December */
var at = Date.UTC(2026, 11, 11, 14, 9, 5);
assert.strictEqual(cc.now("Asia/Riyadh", at).time, "17:09");
assert.strictEqual(cc.now("Africa/Cairo", at).time, "16:09");
assert.strictEqual(cc.now("Asia/Riyadh", at).time12, "5:09 PM");
assert.strictEqual(cc.now("Asia/Riyadh", at).dow, 5, "11 Dec 2026 is a Friday");
assert.strictEqual(cc.now("Asia/Riyadh", at).date, "11/12/2026");

/* 2. the answer agrees with Intl for every zone the app ships (a wrong offset here is a wrong clock on screen) */
["Asia/Riyadh", "Africa/Cairo", "Europe/London", "America/New_York", "Asia/Karachi", "Europe/Paris"].forEach(function (z) {
    var mine = cc.now(z, at).time;
    var ref = new Intl.DateTimeFormat("en-GB", { timeZone: z, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));
    assert.strictEqual(mine, ref === "24:09" ? "00:09" : ref, "zone " + z);
});

/* 3. DST: the same wall time in summer and winter must not drift (London +1 in July, +0 in January) */
assert.strictEqual(cc.now("Europe/London", Date.UTC(2026, 6, 1, 12, 0, 0)).time, "13:00");
assert.strictEqual(cc.now("Europe/London", Date.UTC(2026, 0, 1, 12, 0, 0)).time, "12:00");

/* 4. no zone given: the chosen city's zone, taken from the prayer module (the only owner of that setting) */
global.APL.prayer = { tz: function () { return "Asia/Riyadh"; } };
assert.strictEqual(cc.zone(), "Asia/Riyadh");
assert.strictEqual(cc.now(null, at).time, "17:09");
delete global.APL.prayer;
assert.strictEqual(cc.zone(), "Africa/Cairo", "no prayer module yet: the app's default city");

/* 5. both bars read that one answer: the Home bar through hhmm(zone()), the page bar through now() */
var home = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-home.js"), "utf8");
var chrome = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-chrome.js"), "utf8");
assert.ok(/c\.hhmm\(zone\(\)/.test(home), "the Home bar reads the city clock");
assert.ok(/cc\.now\(\)/.test(chrome), "the page bar reads the city clock");
console.log("ok   city clock: one answer for every bar (zones, DST, default city)");
