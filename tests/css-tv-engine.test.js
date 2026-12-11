/* tests/css-tv-engine.test.js — nothing in the CSS may need a Chromium newer than the TV's.

   Abrar is checked in a desktop browser, which is years ahead of the TV: a rule that only the desktop
   understands looks perfect in every screenshot and does nothing on the actual device. tools/
   check-old-engines.py reports these as notes; this test makes the two that were live here a failure.

   - `inset` needs Chromium 87 (Tizen 6.5 ships 76). `position: fixed; inset: 0` with no offsets
     collapses a full-screen layer: the background and the glass borders simply are not there.
   - `:has()` needs Chromium 105. The one that used it was replaced by a class js/home-status.js sets.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var dir = path.join(__dirname, "..", "app", "css");
var files = fs.readdirSync(dir).filter(function (f) { return /\.css$/.test(f); });

var inset = [], has = [];
files.forEach(function (f) {
    var src = fs.readFileSync(path.join(dir, f), "utf8");
    src.split("\n").forEach(function (line, i) {
        if (/(^|[^-])inset\s*:/.test(line)) inset.push(f + ":" + (i + 1));
        if (/:has\(/.test(line)) has.push(f + ":" + (i + 1));
    });
});

assert.equal(inset.length, 0, "inset needs Chromium 87, the TV has 76 - use the four longhands: " + inset.join(", "));
assert.equal(has.length, 0, ":has() needs Chromium 105, the TV has 76 - set a class from js instead: " + has.join(", "));

console.log("css-tv-engine: ok");
