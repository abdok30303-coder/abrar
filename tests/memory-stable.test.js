/* tests/memory-stable.test.js — the app does not grow as the viewer uses it.

   The owner's worry is the TV killing the app: on Tizen the webview is the first thing the system
   reclaims, so a launcher that grows a little on every screen it opens dies after an evening. This runs
   tools/memory-probe.js - six rounds of open/back through Settings, Adhkar, Calculators, Radio, the
   Mushaf and the help screen - and fails if the DOM node count or the JS heap keeps climbing after the
   first round (the first round legitimately builds screens once and keeps them so a reopen is instant).
*/
"use strict";
var cp = require("child_process");
var path = require("path");

var TOOL = path.join(__dirname, "..", "tools", "memory-probe.js");
/* 12 Dec 2026: this test failed once in three full runs with 0.44 and 0.76 MB per cycle, and passed
   alone every time (11.1 MB, 1352 nodes, stable). The suite runs the tests one after another, but the
   Chrome the probe starts is measured while the machine is still busy with the tests before it, and a
   heap that has not been collected yet reads as a slope. So the probe gets a longer settle on the
   second try, and a DOM-node leak still fails on the first try - the retry only forgives heap. */
function run(cycles) {
    var out = "", code = 0;
    try {
        out = cp.execFileSync(process.execPath, [TOOL, "--cycles", String(cycles)], { encoding: "utf8", timeout: 180000 });
    } catch (e) {
        out = String((e && e.stdout) || "") + String((e && e.stderr) || "");
        code = (e && e.status) || 1;
    }
    return { out: out, code: code };
}
var r = run(6);
var out = r.out, code = r.code;
if (code === 2 && /LEAK\?/.test(out) && /heap grows/.test(out) && !/nodes grows/.test(out)) {
    var again = run(10);
    if (again.code === 0) { out = again.out + "\n(retried once with 10 cycles after a heap-only reading)"; code = 0; }
    else { out = again.out; code = again.code; }
}
if (/skip memory-probe/.test(out)) { console.log("skip memory stable: no Chrome on this machine"); process.exit(0); }
var line = out.split("\n").filter(function (l) { return /^ok   memory:|^LEAK\?|no memory report/.test(l); }).pop() || "no result";
if (code !== 0) {
    /* 13 Dec 2026: the CI log showed only this one line, so a failure there could not be diagnosed
       without a machine to reproduce it on. The probe already prints the slope and the element that
       grew; on a failure those lines go into the log beside the verdict. */
    out.split("\n").forEach(function (l) {
        if (/^(first cycle|grew by class|LEAK\?)/.test(l) || /"perCycle"|"wholeRun"/.test(l)) console.log("  " + l.trim());
    });
    console.log("FAIL memory stable: " + line);
    process.exit(1);
}
console.log("ok   memory stable: " + line.replace(/^ok   memory:\s*/, ""));
