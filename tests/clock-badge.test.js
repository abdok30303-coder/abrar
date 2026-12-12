/* node tests/clock-badge.test.js - the bar's clock with the «بتوقيت مكة» badge beside it.

   Claude's review, 12 Dec 2026: clockParts took the last space-separated token as the period, and once
   the bar carried «١١:٤٢ ص · بتوقيت مكة» that token was «مكة». The bar printed «١١:٤٢ ص · بتوقيت» and
   the period read «مكة». The badge is not part of the clock. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var ROOT = path.join(__dirname, "..");
var src = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-chrome.js"), "utf8");
var start = src.indexOf("function clockParts(s)");
assert.ok(start > 0, "clockParts is gone from abrar-chrome.js");
var i = src.indexOf("{", start), depth = 0, end = i;
for (; i < src.length; i++) { if (src[i] === "{") depth++; else if (src[i] === "}") { depth--; if (!depth) { end = i + 1; break; } } }
var clockParts = new Function("return " + src.slice(start, end))();

var SEP = "\u00B7";
function parts(s) { return clockParts(s); }

var a = parts("11:42 ص " + SEP + " بتوقيت مكة");
assert.strictEqual(a.num, "11:42", "the number stops before the period");
assert.strictEqual(a.period, "ص", "the period is ص, not the city");

var b = parts("23:42 " + SEP + " بتوقيت مكة");
assert.strictEqual(b.num, "23:42", "24-hour keeps the whole time");
assert.strictEqual(b.period, "", "24-hour has no period and invents none");

var c = parts("12:14 م");
assert.strictEqual(c.num, "12:14");
assert.strictEqual(c.period, "م");

var d = parts("7:05 AM");
assert.strictEqual(d.num, "7:05");
assert.strictEqual(d.period, "AM");

var e = parts("");
assert.strictEqual(e.num, "");
assert.strictEqual(e.period, "");

var f = parts("11:42 ص " + SEP + " مكة");
assert.strictEqual(f.period, "ص", "a badge without the word «بتوقيت» is still not a period");
var g = parts("3:20 م " + "\u2022" + " بتوقيت مكة");
assert.strictEqual(g.num, "3:20", "the bullet separator splits the badge too");
assert.strictEqual(g.period, "م", "and the period survives it");
console.log("ok   clock badge: the period is read from the time, never from the badge, in 12h and 24h");
