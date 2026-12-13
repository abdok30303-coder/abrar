/* tests/countdown-source.test.js — the label and the counter read the same object.

   13 Dec 2026: a run of the measuring round saw the hero label say «أذان الفجر ٥:٠٩» while the counter
   under it pointed 5 minutes later. Re-measured three times here, including straight after a city change:
   now + countdown.next.ms lands exactly on the label's time, to the second. The 5-minute reading is the
   pre-adhan notice, not a second source - but the guard belongs in the suite either way: countdown() must
   take its target from next(), so no second source can ever appear.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var src = fs.readFileSync(path.join(__dirname, "..", "app/js/prayer.js"), "utf8");
var a = src.indexOf("function countdown() {");
assert.ok(a > -1, "countdown() is gone from prayer.js");
var b = src.indexOf("function prevKey()", a);
assert.ok(b > a, "the end of countdown() could not be found");
var body = src.slice(a, b);

assert.ok(/next\(\)/.test(body), "countdown() must take its target from next(), not compute one of its own");
assert.ok(/ms:\s*nx\.ms/.test(body), "the counter must carry the same millisecond value next() reports");
assert.ok(!/new global\.Date\([^)]*\)\s*\+\s*\d/.test(body), "countdown() must not build a target of its own");

var hero = fs.readFileSync(path.join(__dirname, "..", "app/js/abrar-home.js"), "utf8");
assert.ok(/m\.next\s*&&\s*m\.next\.time/.test(hero), "the hero label must print the time next() reports");
