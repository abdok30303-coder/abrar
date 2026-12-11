/* tests/mushaf-prewarm.test.js — the mushaf's index is fetched while the TV sits on the Home Screen
   (AI round 9, lightness).

   The mushaf is the biggest screen in the app and its first press used to wait for meta.json and
   the page table before it could draw anything. It is now fetched after the Home Screen has painted,
   so the first press has nothing to wait for. Two things must stay true: the prewarm only loads the
   index (never a surah, never the reader), and it can never open the screen by itself.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var q = fs.readFileSync(path.join(__dirname, "..", "app", "js", "quran.js"), "utf8");
var home = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-home.js"), "utf8");

/* the export exists and calls load() only */
assert.ok(/prewarm: function \(\) \{ try \{ if \(!opened && !data\) load\(\); \} catch \(e\) \{\} \}/.test(q),
    "APL.quran.prewarm is missing, or it does more than fetch the index");

/* load() is the index path: meta.json only, no surah file */
var load = q.slice(q.indexOf("function load() {"), q.indexOf("function pad2("));
assert.ok(load.indexOf('getJSON("meta.json"') > -1, "load() is not the index fetch");
assert.ok(load.indexOf("loadJuz") === -1 && load.indexOf("loadRange") === -1,
    "the prewarm path must not pull a surah's text");

/* it never opens the screen: no open() call in the prewarm body */
var pre = q.slice(q.indexOf("prewarm: function () {"), q.indexOf("prewarm: function () {") + 220);
assert.ok(pre.indexOf("open(") === -1, "prewarm must not open the mushaf");

/* the Home Screen calls it, after the first painted frame, on a timer rather than in the boot */
assert.ok(/APL\.quran\.prewarm\(\)/.test(home), "nothing calls the prewarm");
/* design round 21: it is scheduled off the painted frame - an idle callback with a timeout, so it
   never competes with the Home Screen's own paint - and still never runs inside the boot itself */
assert.ok(/requestIdleCallback\(go, \{ timeout: 2500 \}\)|setTimeout\(go, 1500\)/.test(home),
    "the prewarm must be scheduled after the painted frame, not run inside the boot");

console.log("mushaf-prewarm: ok");
