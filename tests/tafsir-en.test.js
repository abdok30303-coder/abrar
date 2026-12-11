/* node tests/tafsir-en.test.js - the bundled English translation is complete, unchanged and credited.

   The English text ships inside the package and is read straight off the device, so a missing
   surah file or a shifted verse shows the wrong English under an ayah with nothing to catch it.
   This walks all 114 files against the mushaf's own verse table and checks the licence trail. */
"use strict";
var fs = require("fs"), path = require("path"), crypto = require("crypto");
var ROOT = path.join(__dirname, "..");
var APP = path.join(ROOT, "app");
var DIR = path.join(APP, "data", "tafsir-en");
var fails = [];

function fail(m) { fails.push(m); }

var meta = JSON.parse(fs.readFileSync(path.join(APP, "data", "quran", "meta.json"), "utf8"));
var counts = meta.surahs.map(function (r) { return r[2]; });

/* 1. every surah file is there, with the exact verse count the mushaf uses, and no empty verse */
var digest = crypto.createHash("sha256"), total = 0;
for (var s = 1; s <= 114; s++) {
    var f = path.join(DIR, s + ".json");
    if (!fs.existsSync(f)) { fail("missing data/tafsir-en/" + s + ".json"); continue; }
    var d;
    try { d = JSON.parse(fs.readFileSync(f, "utf8")); }
    catch (e) { fail("data/tafsir-en/" + s + ".json does not parse: " + e.message); continue; }
    if (d.surah !== s) fail("data/tafsir-en/" + s + ".json says surah " + d.surah);
    if (d.verses !== counts[s - 1]) fail("surah " + s + ": verses " + d.verses + ", the mushaf has " + counts[s - 1]);
    var keys = d.ayahs ? Object.keys(d.ayahs) : [];
    if (keys.length !== counts[s - 1]) fail("surah " + s + ": " + keys.length + " ayahs stored, expected " + counts[s - 1]);
    for (var a = 1; a <= counts[s - 1]; a++) {
        var t = d.ayahs && d.ayahs[String(a)];
        if (typeof t !== "string" || !t.trim()) { fail("surah " + s + " ayah " + a + " is empty"); break; }
        digest.update(s + ":" + a + ":" + t + "\n");
    }
    total += counts[s - 1];
}
if (total !== 6236) fail("verse total " + total + ", expected 6236");

/* 2. the text is the published text: the digest recorded next to it must still match */
var prov;
try { prov = JSON.parse(fs.readFileSync(path.join(DIR, "PROVENANCE.json"), "utf8")); }
catch (e) { fail("data/tafsir-en/PROVENANCE.json is missing or unreadable: " + e.message); }
if (prov) {
    var got = digest.digest("hex");
    if (prov.verseDigestSha256 !== got) fail("the English verse text changed: digest " + got + ", PROVENANCE.json records " + prov.verseDigestSha256);
    if (!prov.translator || prov.translator.indexOf("Talal Itani") < 0) fail("PROVENANCE.json does not name the translator");
    if (String(prov.license).indexOf("CC BY-ND 4.0") < 0) fail("PROVENANCE.json does not record the licence as CC BY-ND 4.0");
    if (!prov.source || prov.source.indexOf("ClearQuran.com") < 0) fail("PROVENANCE.json does not name the source");
}

/* 3. the licence text ships with the data, and the app's licence file carries the credit */
function readOr(p, why) {
    if (!fs.existsSync(p)) { fail(why + ": " + path.relative(ROOT, p) + " is missing"); return ""; }
    return fs.readFileSync(p, "utf8");
}
var lf = readOr(path.join(DIR, "LICENSE-CLEARQURAN.txt"), "the translation licence does not ship");
if (lf && (lf.indexOf("Talal Itani") < 0 || lf.indexOf("CC BY-ND 4.0") < 0)) fail("LICENSE-CLEARQURAN.txt does not name the translator and the licence");
var lic = readOr(path.join(APP, "LICENSES.md"), "the package has no LICENSES.md");
if (lic) {
    if (lic.indexOf("Talal Itani") < 0) fail("app/LICENSES.md does not credit Talal Itani");
    if (lic.indexOf("CC BY-ND 4.0") < 0) fail("app/LICENSES.md does not state CC BY-ND 4.0");
}

/* 4. the two online English sources the licence does not allow are gone from the code */
["quran.js", "quran-audio.js"].forEach(function (f) {
    var src = fs.readFileSync(path.join(APP, "js", f), "utf8");
    ["english_saheeh", "en-tafisr-ibn-kathir"].forEach(function (dead) {
        if (src.indexOf(dead) >= 0) fail("js/" + f + " still fetches the online English source " + dead);
    });
});

if (fails.length) {
    fails.slice(0, 12).forEach(function (m) { console.log("FAIL tafsir-en: " + m); });
    if (fails.length > 12) console.log("FAIL tafsir-en: ... and " + (fails.length - 12) + " more");
    process.exit(1);
}
console.log("ok   tafsir-en: 114 surahs, 6236 verses, text digest matches PROVENANCE.json, licence and credit in place");
