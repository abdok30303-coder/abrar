/* tests/adhkar-cycle.test.js — opening and closing the adhkar home leaves the document exactly as it found it.

   17 Dec 2026 (owner, after the v1.0.33 gate failed with "DOM nodes grow 80.3 per cycle"): the growth was
   the adhkar cards, and the reason it could pass by luck is that the memory probe closed that screen with
   APL.prayerPage.back(), which does not exist - the throw was swallowed, the screen stayed open, and the
   counts only looked stable while the machine was quick enough. This runs tools/adhkar-cycle.js: six open
   and close rounds through the real screen, and every count (nodes, cards, rails, zones) has to be identical
   from the second round on.
*/
"use strict";
var cp = require("child_process");
var path = require("path");

var TOOL = path.join(__dirname, "..", "tools", "adhkar-cycle.js");
var out = "", code = 0;
try {
    out = cp.execFileSync(process.execPath, [TOOL, "--cycles", "6"], { encoding: "utf8", timeout: 180000 });
} catch (e) {
    out = String((e && e.stdout) || "") + String((e && e.stderr) || "");
    code = (e && e.status) || 1;
}
if (/skip adhkar-cycle/.test(out)) { console.log("skip adhkar cycle: no Chrome on this machine"); process.exit(0); }
var line = out.split("\n").filter(function (l) { return /^ok   adhkar cycle:|^LEAK\?|^FAIL adhkar cycle|no adhkar report/.test(l); }).pop() || "no result";
if (code !== 0) {
    out.split("\n").forEach(function (l) {
        if (/^LEAK\?|^FAIL adhkar cycle|"cycle"|"nodes"|"cards"|"rails"/.test(l)) console.log("  " + l.trim());
    });
    console.log("FAIL adhkar cycle: " + line);
    process.exit(1);
}
console.log("ok   adhkar cycle: " + line.replace(/^ok   adhkar cycle:\s*/, ""));
