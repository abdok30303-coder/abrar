/* tests/css-important-legacy.test.js - the legacy !important ratchet (round 48).

   Three times in one day an old !important in a legacy file won over a newer, correct rule and the
   newer rule was invisible on the built page:

     abrar-focus-fix.css   background on .mq__paper  -> three mushaf themes painted one ground and hid
                                                       two real contrast failures (5.14 and 5.45)
     abrar-screens.css     .pp2__btns > * height:72px -> the prayer buttons painted 72 while .pp2-btn
                                                       declared 76
     abrar-focus-fix.css   .ah-hero/.pp2-next border  -> a card frame the layer below could not change

   So: in the legacy files, a !important on height, background or font-size is frozen. The test fails
   when a new one appears. Removing one means deleting its line from the known list, which is allowed
   to shrink and never to grow. The rule the list enforces is "fix the rule where it wins".
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var dir = path.join(__dirname, "..", "app", "css");
var FILES = ["abrar-screens.css", "abrar-theme-layer.css", "abrar-focus-fix.css"];
var PROPS = /^(height|min-height|max-height|background|background-color|font-size)$/;
var known = fs.readFileSync(path.join(__dirname, "css-important-legacy.known.txt"), "utf8")
    .split("\n").map(function (l) { return l.trim(); })
    .filter(function (l) { return l && l.charAt(0) !== "#"; });
var knownSet = {};
known.forEach(function (k) { knownSet[k] = 1; });

var found = [];
FILES.forEach(function (f) {
    var src = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    var re = /([^{}]+)\{([^{}]*)\}/g, m;
    while ((m = re.exec(src))) {
        var sel = m[1].replace(/\s+/g, " ").trim();
        m[2].split(";").forEach(function (decl) {
            var d = decl.trim();
            if (!/!important/.test(d)) return;
            var i = d.indexOf(":");
            if (i < 0) return;
            var prop = d.slice(0, i).trim().toLowerCase();
            if (!PROPS.test(prop)) return;
            found.push(f + "::" + sel + "::" + prop);
        });
    }
});

var fresh = found.filter(function (k) { return !knownSet[k]; });
assert.deepStrictEqual(fresh, [], "new !important on a layout/colour property in a legacy file: " +
    fresh.join(" | ") + " - fix the rule where it wins instead of forcing it here");

var stale = known.filter(function (k) { return found.indexOf(k) < 0; });
if (stale.length) console.log("css !important: " + stale.length + " known entries are gone (delete them from the list): " + stale.join(" | "));
console.log("css !important: " + found.length + " frozen legacy overrides, " + known.length + " listed, 0 new");
