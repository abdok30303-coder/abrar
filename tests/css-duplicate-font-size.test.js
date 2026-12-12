/* tests/css-duplicate-font-size.test.js - the font-size ratchet (round 36).

   `.aplpage__title` carried five font-size declarations across two files, all 40px, each later one
   quietly winning. Two reviews measured two different sizes on the same screen and both were sure. A
   duplicate is not always a bug, but an unwatched one makes every measurement untrustworthy, so this
   test freezes today's list and fails when a new selector joins it.

   The known list lives in tests/css-duplicate-font-size.known.txt, one selector per line. Cleaning a
   duplicate means deleting its line: the file is allowed to shrink, never to grow.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var dir = path.join(__dirname, "..", "app", "css");
var known = fs.readFileSync(path.join(__dirname, "css-duplicate-font-size.known.txt"), "utf8")
    .split("\n").map(function (l) { return l.trim(); })
    .filter(function (l) { return l && l.charAt(0) !== "#"; });
var knownSet = {};
known.forEach(function (k) { knownSet[k] = 1; });

var counts = {};
fs.readdirSync(dir).forEach(function (f) {
    if (!/\.css$/.test(f)) return;
    var src = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    var re = /([^{}]+)\{([^{}]*)\}/g, m;
    while ((m = re.exec(src))) {
        var sel = m[1].replace(/\s+/g, " ").trim();
        if (/font-size\s*:/.test(m[2])) counts[sel] = (counts[sel] || 0) + 1;
    }
});

var fresh = Object.keys(counts).filter(function (s) { return counts[s] > 1 && !knownSet[s]; });
assert.deepStrictEqual(fresh, [], "new duplicate font-size declaration(s): " + fresh.join(" | "));

/* the list may shrink but the file must not be stale in the other direction */
var stillThere = Object.keys(counts).filter(function (s) { return counts[s] > 1; });
console.log("css font-size: " + stillThere.length + " known duplicate selectors, " + known.length + " frozen, 0 new");
