/* tests/daily-ayah.test.js — the Home screen's verse comes from the Mushaf's own data.

   The review rejected the free-form wisdom text that used to sit on the Home screen
   (a garbled chain of narrators with an unreliable source). Until an approved list
   arrives, the card carries a Quran verse and nothing else, with its reference.

   This pins the shipped list to the shipped Quran text: every verse must be the
   exact string at that surah:ayah in app/data/quran, its reference must name the
   right surah, and the surah name must match surahs-info.json. */
"use strict";
var fs = require("fs"), path = require("path");
var DIR = path.join(__dirname, "..", "app", "data");
var QD = path.join(DIR, "quran");

var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } }
function eq(a, b, m) { ok(a === b, m + " (got " + a + ", want " + b + ")"); }

var list = JSON.parse(fs.readFileSync(path.join(DIR, "ayah-daily.json"), "utf8"));
var meta = JSON.parse(fs.readFileSync(path.join(QD, "meta.json"), "utf8"));
var info = JSON.parse(fs.readFileSync(path.join(QD, "surahs-info.json"), "utf8"));
var verses = [];
for (var j = 1; j <= 30; j++) {
    verses = verses.concat(JSON.parse(fs.readFileSync(path.join(QD, "juz", ("0" + j).slice(-2) + ".json"), "utf8")).verses);
}

ok(Array.isArray(list), "ayah-daily.json is a list");
ok(list.length >= 12, "at least a dozen verses to rotate through (got " + list.length + ")");

var seen = {}, badText = 0, badRef = 0, badName = 0, tooLong = 0;
list.forEach(function (v) {
    var key = v.s + ":" + v.a;
    if (seen[key]) badRef++;
    seen[key] = 1;
    var idx = meta.surahs[v.s - 1][1] + (v.a - 1);
    if (verses[idx] !== v.text) badText++;
    if (v.ref !== "سورة " + v.name + ": " + v.a) badRef++;
    if (info[v.s - 1].name_ar !== v.name) badName++;
    if (!v.text || v.text.length > 170) tooLong++;
});
eq(badText, 0, "every verse is the exact string at its surah:ayah in the shipped Quran data");
eq(badRef, 0, "every reference reads «سورة <name>: <ayah>» and no verse is listed twice");
eq(badName, 0, "every surah name matches surahs-info.json");
eq(tooLong, 0, "no verse is empty or too long for the card");

/* the card must never show a verse without its reference */
var mod = fs.readFileSync(path.join(__dirname, "..", "app", "js", "daily-ayah.js"), "utf8");
ok(mod.indexOf("sx-ayah__s") >= 0 && mod.indexOf("v.ref") >= 0, "the markup always carries the reference line");
ok(mod.indexOf("hekam") < 0, "the Home verse path does not read the wisdom library");

if (fails) { console.log(fails + " daily-ayah checks failed"); process.exit(1); }
console.log("ok   daily ayah: " + list.length + " verses, each the exact text of its surah:ayah with its reference");
