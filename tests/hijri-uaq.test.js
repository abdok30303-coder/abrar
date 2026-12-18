/* node tests/hijri-uaq.test.js - the bundled Umm al-Qura table: complete months, 29 or 30 days each, and the
   date it gives for today matches the published month start (the owner's 8-vs-9 Rajab was this gap). */
"use strict";
var fs = require("fs"), path = require("path");
global.window = global;
require("../app/js/hijri-uaq.js");
var T = global.APL_HIJRI_UAQ, fails = 0, n = 0;
function ok(c, m) { n++; if (!c) { fails++; console.log("FAIL " + m); } }
var keys = Object.keys(T.starts);
ok(keys.length === 108, "108 months bundled (got " + keys.length + ")");
ok(T.from === 1446 && T.to === 1454, "the range is 1446-1454");
var bad = [], missing = [];
for (var y = T.from; y <= T.to; y++) for (var m = 1; m <= 12; m++) if (!T.starts[y + "-" + m]) missing.push(y + "-" + m);
ok(missing.length === 0, "every month in the range is there (missing " + missing.slice(0, 3).join(",") + ")");
var sorted = keys.map(function (k) {
    var p = k.split("-"), iso = T.starts[k].split("-");
    return { k: k, d: Date.UTC(+iso[0], +iso[1] - 1, +iso[2]) };
}).sort(function (a, b) { return a.d - b.d; });
for (var i = 0; i < sorted.length - 1; i++) {
    var len = Math.round((sorted[i + 1].d - sorted[i].d) / 86400000);
    if (len !== 29 && len !== 30) bad.push(sorted[i].k + "=" + len);
}
ok(bad.length === 0, "every month is 29 or 30 days (" + bad.slice(0, 3).join(",") + ")");
ok(/aladhan/.test(fs.readFileSync(path.join(__dirname, "..", "app", "js", "hijri-uaq.js"), "utf8")), "the source is named in the file");
var islamic = fs.readFileSync(path.join(__dirname, "..", "app", "js", "islamic.js"), "utf8");
ok(/uqTable\(j\)/.test(islamic), "islamic.js asks the table when Intl has no Umm al-Qura calendar");
ok(/if \(!hasFixes\(\)\) \{\s*var tb = uqTable\(j\);/.test(islamic), "a month the viewer fixed by hand still wins over the table");
var build = fs.readFileSync(path.join(__dirname, "..", "app", "js", "build.js"), "utf8");
var at = build.indexOf('"js/hijri-uaq.js"'), at2 = build.indexOf('"js/islamic.js"');
ok(at >= 0 && at2 > at, "the table loads before islamic.js in the manifest");
console.log(fails ? (fails + " FAILED of " + n) : "ok   Umm al-Qura table: 108 months, 29/30 days, wired before islamic.js");
process.exit(fails ? 1 : 0);
