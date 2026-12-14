/* 14 Dec 2026 (owner): the French map in js/adhkar-info.js is indexed by the position of the card on the screen,
   and the two drifted apart. The map had no entry for the last card of each list (the hundred-times tasbih) and
   none for the two quick items js/adhkar-more.js appends, so a French viewer read the English line on the last
   cards of both lists. This runs the real get() against the lists as the screen really builds them - adhkar.js
   plus the items adhkar-more.js appends - and requires the map to line up in both directions: every card has an
   entry, and no entry sits past the end of a list. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
var app = path.join(__dirname, "..", "app", "js");

/* the lists exactly as the app has them at run time */
var w = { APL: {} };
w.window = w;
vm.runInNewContext(fs.readFileSync(path.join(app, "adhkar.js"), "utf8"), w);
var dataLen = { morning: w.APL.adhkar.morning.length, evening: w.APL.adhkar.evening.length };
vm.runInNewContext(fs.readFileSync(path.join(app, "adhkar-more.js"), "utf8"), w);
var runLen = { morning: w.APL.adhkar.morning.length, evening: w.APL.adhkar.evening.length };
assert.ok(runLen.morning > dataLen.morning && runLen.evening > dataLen.evening,
    "adhkar-more.js still appends items to both lists (the map is indexed against the list the screen walks)");

var info = (function () {
    var m = { APL: { lang: "fr", adhkar: w.APL.adhkar } };
    m.window = m;
    vm.runInNewContext(fs.readFileSync(path.join(app, "adhkar-info.js"), "utf8"), m);
    return m.APL.adhkarInfo;
})();
assert.ok(info && typeof info.get === "function", "adhkarInfo.get exists");

var ARABIC = /[\u0600-\u06FF]/;
var nonEmpty = 0, empties = [], gaps = [], orphans = [], notFrench = [];

Object.keys(runLen).forEach(function (tab) {
    var n = runLen[tab];
    for (var i = 0; i < n; i++) {
        var fr = info.get(tab, i).fr;
        if (fr === undefined) { gaps.push(tab + " " + i); continue; }
        if (fr === "") { empties.push(tab + " " + i); continue; }
        if (ARABIC.test(fr)) notFrench.push(tab + " " + i);
        nonEmpty++;
    }
    /* past the end: a key there is a key nobody reads */
    for (var k = n; k < n + 4; k++) if (info.get(tab, k).fr !== undefined) orphans.push(tab + " " + k);
});

assert.deepStrictEqual(gaps, [], "every card has a French entry (missing: " + gaps.join(", ") + ")");
assert.deepStrictEqual(orphans, [], "no French entry sits past the end of a list (found: " + orphans.join(", ") + ")");
assert.deepStrictEqual(notFrench, [], "the French line carries no Arabic (found: " + notFrench.join(", ") + ")");

/* the two deliberate blanks: the three-surahs card is an instruction, not a dhikr */
assert.deepStrictEqual(empties.sort(), ["evening 13", "morning 14"], "the deliberate blanks are the surah cards only");
assert.strictEqual(nonEmpty, 43, "43 French texts, got " + nonEmpty);

/* the last card of each list is the same dhikr, so it carries the same text */
assert.strictEqual(info.get("morning", 20).fr, info.get("evening", 19).fr,
    "the hundred-times tasbih reads the same in the morning and the evening");

console.log("adhkar fr map: " + runLen.morning + "/" + runLen.morning + " morning, " + runLen.evening + "/" + runLen.evening +
    " evening, " + nonEmpty + " texts, 2 deliberate blanks, 0 orphans");
