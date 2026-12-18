/* node tests/card-pack.test.js - the text-card pack: Arabic only, a source with every entry, and no
   entry that would have to be cut (main's rule: an entry that does not fit three lines is not shown). */
"use strict";
var fs = require("fs"), path = require("path");
global.window = global;
require("../app/js/card-pack.js");
var P = global.APL.cardPack, fails = 0, n = 0;
function ok(c, m) { n++; if (!c) { fails++; console.log("FAIL " + m); } }
var E = P.entries;
ok(E.length === 75, "75 entries (got " + E.length + ")");
var byType = E.reduce(function (a, e) { a[e.type] = (a[e.type] || 0) + 1; return a; }, {});
ok(byType.hadith === 37 && byType.hikma === 14 && byType.ayah === 24, "37 hadith, 14 hikma, 24 ayah (got " + JSON.stringify(byType) + ")");
var ids = {}, bad = [];
E.forEach(function (e) {
    if (ids[e.id]) bad.push("duplicate id " + e.id); ids[e.id] = 1;
    if (!e.arabic || !e.arabic.trim()) bad.push("empty text " + e.id);
    if (/[a-zA-Z]/.test(e.arabic.replace(/[\u0600-\u06FF\s\u064B-\u065F\u0670\u06D6-\u06ED]/g, ""))) bad.push("latin letters inside the Arabic text " + e.id);
    if (!e.source_name) bad.push("no source name " + e.id);
    if (!e.reference) bad.push("no reference " + e.id);
    if (!e.label_ar || !e.label_latin) bad.push("no source label " + e.id);
    if (!/^https:\/\//.test(e.url)) bad.push("no published url " + e.id);
    if (!(e.fit_ar > 0)) bad.push("no measured fit " + e.id);
});
ok(bad.length === 0, "every entry carries its source, reference, labels, url and measured fit (" + bad.slice(0, 3).join("; ") + ")");
ok(E.every(function (e) { return ["ayah", "hadith", "hikma"].indexOf(e.type) >= 0; }), "only the three card types");
/* the Arabic text is shipped exactly as measured: no ellipsis was introduced anywhere */
ok(E.every(function (e) { return e.arabic.indexOf("\u2026") < 0 && e.arabic.indexOf("...") < 0; }), "no entry is truncated with an ellipsis");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "card-pack.js"), "utf8");
ok(/APL\.cardPack/.test(src) && !/"en"|"fr"|"english"/i.test(src.replace(/label_latin/g, "")), "Arabic only: no English or French text in the pack");
/* the daily pick: same day same text, and only what fits the column */
var t1 = APL.cardToday("hadith", 900, "2026-12-18"), t2 = APL.cardToday("hadith", 900, "2026-12-18");
ok(t1 && t2 && t1.id === t2.id, "the same day gives the same text");
ok(APL.cardToday("none", 900, "2026-12-18") === null, "«none» shows no text at all");
ok(APL.cardToday("hadith", 900, "2026-12-18").id !== APL.cardToday("hadith", 900, "2026-12-19").id, "the text changes with the date");
var narrow = APL.cardToday("hadith", 200, "2026-12-18");
ok(narrow && narrow.fit_ar <= 200, "a narrow column only offers an entry that fits it");
ok(APL.cardToday("hadith", 10, "2026-12-18") === null, "a column too narrow for anything shows nothing rather than a cut text");
["ayah", "hadith", "hikma"].forEach(function (k) {
    var e = APL.cardToday(k, 900, "2026-12-18");
    ok(e && e.type === k, "a text of the chosen kind: " + k);
});

console.log(fails ? (fails + " FAILED of " + n) : ("ok   card pack: 75 verified entries, Arabic only, each with its source and its measured fit"));
process.exit(fails ? 1 : 0);
