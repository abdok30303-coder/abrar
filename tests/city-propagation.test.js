/* tests/city-propagation.test.js — a new city must reach every screen that prints a time.

   13 Dec 2026 (measured on the running app): choosing Alexandria changed the Prayer screen to 5:16 while
   the Home Screen still said 5:09 for Fajr, with «الإسكندرية» already in the bar. The Home Screen is drawn
   from APL.prayer's data, so the city change has to ask it to draw again. This asserts the single path that
   does that, so the gap cannot come back unnoticed.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var src = fs.readFileSync(path.join(__dirname, "..", "app/js/prayer.js"), "utf8");
var a = src.indexOf("setCity: function (key, opts) {");
assert.ok(a > -1, "setCity is gone from prayer.js");
var b = src.indexOf("alertsOn:", a);
assert.ok(b > a, "the end of setCity could not be found");
var body = src.slice(a, b);

assert.ok(/APL\.abrarHome && APL\.abrarHome\.refresh/.test(body),
    "a city change must refresh the Home Screen: it prints the same times from the same data");
assert.ok(/APL\.prayerPage && APL\.prayerPage\.refresh/.test(body),
    "a city change must refresh the Prayer screen");
assert.ok(/loadAll\(true\)\.then/.test(body),
    "the refresh must happen after the new month's times have loaded, not before");
assert.ok(/sys\.setPref\("prayerCity", key\)/.test(body), "the chosen city must be saved");
