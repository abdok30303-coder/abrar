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

/* the first day of Ramadan / Dhul-Hijjah: « {d}e jour » read « 1e jour » on day one (items 1 and 7 of the round) */
ok(fr.indexOf('"Day one of Ramadan": "1er jour du Ramadan"') >= 0, "French: the first day of Ramadan reads « 1er jour » (item 1)");
ok(fr.indexOf('"Day one of Dhul-Hijjah": "1er jour de Dhou al-Hijja"') >= 0, "French: the first day of Dhul-Hijjah reads « 1er jour » (item 7)");
ok(fr.indexOf('"L\'Asr hanafite commence quand l\'ombre atteint deux fois la hauteur de l\'objet."') >= 0, "French: the Hanafi Asr rule says twice the HEIGHT of the object (item 7)");
var pp = fs.readFileSync(path.join(ROOT, "app", "js", "prayer-page.js"), "utf8");
ok(/st\.dayNo === 1 \? "Day one of Ramadan"/.test(pp), "the page asks for the first-day key on day one (item 1)");
ok(/st\.dayNo === 1 \? "Day one of Dhul-Hijjah"/.test(pp), "the page asks for the first-day key on day one (item 7)");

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

/* hawl wording (Claude, 18 Dec 15:11): the question and both results are his text */
var zk = fs.readFileSync(path.join(ROOT, "app", "js", "zakat.js"), "utf8");
ok(zk.indexOf("هل مرّ على مالك سنة هجرية كاملة وهو بالغ النصاب؟") >= 0, "hawl: the question is Claude's wording");
ok(zk.indexOf("اكتمل الحول، فالزكاة واجبة عليك إن كان مالك بالغًا النصاب") >= 0, "hawl: the complete result is Claude's wording");
ok(zk.indexOf("لم يكتمل الحول بعد، فالزكاة لم تجب عليك الآن.") >= 0, "hawl: the incomplete result is Claude's wording, with the date left to the date note");
ok(fr.indexOf("Une année hégirienne complète s'est-elle écoulée") >= 0, "hawl: French question");
ok(fr.indexOf("L'année est complète, donc la zakat est due") >= 0, "hawl: French complete result");
ok(fr.indexOf("L'année n'est pas encore complète, donc la zakat n'est pas due maintenant.") >= 0, "hawl: French incomplete result");

/* worklist 1 and 26: the engine knows the hawl and carries the currency */
var noHawl = Z.total({ cash: 100000 }, 0, 1000, 0, "gold", false, "EGP");
ok(noHawl.due === false && noHawl.zakat === 0 && noHawl.hawlBlocked === true, "worklist 1: an incomplete hawl is a plain «not due» in the engine");
ok(Z.total({ cash: 100000 }, 0, 1000, 0, "gold", true, "EGP").due === true, "worklist 1: a complete hawl leaves the answer alone");
ok(Z.money(100000, 0, 1000, false).due === false, "worklist 1: money() honours it too");
ok(Z.total({ cash: 100000 }, 0, 1000, 0, "gold", true, "EGP").currency === "EGP", "worklist 26: the figures carry their currency");

/* worklist 20 and 23: the Home builds once per frame; a late audio end cannot advance the next surah */
var home = fs.readFileSync("app/js/abrar-home.js", "utf8");
ok(/refresh: function \(\) \{ scheduleRender\(\); \}/.test(home), "worklist 20: refresh marks the Home dirty instead of building it");
ok(/if \(!openFlag \|\| renderQueued\) return;/.test(home), "worklist 20: a second refresh in the same frame is dropped");
var qa = fs.readFileSync("app/js/quran-audio.js", "utf8");
ok(/if \(srcStamp !== srcStampAtLoad\) return;/.test(qa), "worklist 23: an end from the previous file is ignored");
ok(/Date\.now\(\) - srcSetAt\) < 800/.test(qa), "worklist 23: an end right after a source swap is ignored");
ok((qa.match(/audioEl\.src = /g) || []).length === (qa.match(/markSrc\(\);/g) || []).length, "worklist 23: every source change is stamped");

/* worklist 13 and 14: the language and method rows open a list, they do not cycle on one press */
var set = fs.readFileSync("app/js/abrar-settings.js", "utf8");
ok(/openPick\("lang", nav \? nav\.index : null\)/.test(set), "worklist 13: the language row opens the chooser");
ok(/openPick\("method", nav \? nav\.index : null\)/.test(set), "worklist 14: the method row opens the chooser");
ok(!/function langNext\(/.test(set) && !/function methodNext\(/.test(set), "worklist 13/14: the one-press cycles are gone from the file");

console.log(fails ? (fails + " FAILED") : "ok   review round 2: French wording, prayer lock day and timer, exact weights and negative weights");
process.exit(fails ? 1 : 0);
