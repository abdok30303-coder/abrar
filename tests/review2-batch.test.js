/* tests/review2-batch.test.js - the second review round's confirmed items (18 Dec 2026, 15:00).

   French wording (the app's French is the interface's weakest surface), the prayer lock's day and its timer, and two
   zakat engine details. Each check names the item it pins.
*/
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }
var fr = fs.readFileSync(path.join(ROOT, "app", "js", "lang-fr.js"), "utf8");

ok(fr.indexOf("réglages de Abrar") < 0 && fr.indexOf("faire de Abrar") < 0, "French: no « de Abrar » before the app name (item 4)");
ok(fr.indexOf("réglages d'Abrar") >= 0 && fr.indexOf("faire d'Abrar") >= 0, "French: « d'Abrar » where the elision is needed (item 4)");
ok(fr.indexOf("chapelet") < 0, "French: the tasbih is not called « chapelet » (item 5)");
ok(fr.indexOf("Maghreb") < 0, "French: Maghrib is spelled one way (item 6)");
ok(fr.indexOf("Iqâma de {prayer}") < 0, "French: no « Iqâma de Asr » (item 2)");
ok(fr.indexOf('"Zakât sur l\'argent"') < 0, "French: money and silver are not both « argent » (item 3)");

var pf = fs.readFileSync(path.join(ROOT, "app", "js", "prayer-flow.js"), "utf8");
ok(/APL\.today && APL\.today\(\)/.test(pf), "prayer lock: the skip key follows the app's day, not the device date (item 8)");
ok(/APL\.timers\.every\("prayer-flow"/.test(pf), "prayer lock: the 15 s poll runs in the shared timer registry (item 9)");

var Z = require(path.join(ROOT, "app", "js", "zakat-engine.js"));
var exact = Z.gold({ 18: 113.333 }, 1000);
ok(exact.pureExact > 84.999 && exact.pureGrams === 84.999, "zakat: the exact weight is kept beside the displayed one (item 10)");
var t = Z.total({ w: { 18: 113.333 } }, 0, 1000, 0, "gold");
ok(t.goldValue === 84999.75, "zakat: the estate values the exact weight (84999.75), not the rounded one (84999) (item 10)");
ok(Z.gold({ 24: -5 }, 0).invalid === true, "zakat: a negative gold weight is invalid (item 11)");
ok(Z.silver(-5, 0).invalid === true, "zakat: a negative silver weight is invalid (item 11)");
ok(Z.total({ w: { 24: -5 } }, 0, 1000, 0, "gold").invalid === true, "zakat: the total carries the invalid weight up (item 11)");
ok(Z.gold({ 24: 85 }, 0).invalid === false, "zakat: a normal weight is not flagged");

console.log(fails ? (fails + " FAILED") : "ok   review round 2: French wording, prayer lock day and timer, exact weights and negative weights");
process.exit(fails ? 1 : 0);
