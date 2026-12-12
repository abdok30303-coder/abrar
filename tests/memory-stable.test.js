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
var out = "";
var code = 0;
try {
    out = cp.execFileSync(process.execPath, [TOOL, "--cycles", "6"], { encoding: "utf8", timeout: 120000 });
} catch (e) {
    out = String((e && e.stdout) || "") + String((e && e.stderr) || "");
    code = (e && e.status) || 1;
}
if (/skip memory-probe/.test(out)) { console.log("skip memory stable: no Chrome on this machine"); process.exit(0); }
var line = out.split("\n").filter(function (l) { return /^ok   memory:|^LEAK\?|no memory report/.test(l); }).pop() || "no result";
if (code !== 0) {
    console.log("FAIL memory stable: " + line);
    process.exit(1);
}
console.log("ok   memory stable: " + line.replace(/^ok   memory:\s*/, ""));
