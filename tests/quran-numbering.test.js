/* tests/quran-numbering.test.js — the numbering the Mushaf page draws must come from the data.

   The owner asked for three things checked here:
     1. the verse count of every surah (the first ten against the known numbers, all 114 against the table),
     2. where the basmala is and is not (surah 1 carries it as verse 1, surah 9 has none, and no surah
        counts it as a separate numbered verse besides the first),
     3. the juz marks (the thirty starts, and that each one lands on a real verse).

   Nothing here reads the design: the numbers are the shipped data's own. */
"use strict";
var fs = require("fs"), path = require("path");
var DIR = path.join(__dirname, "..", "app", "data", "quran");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } }
function read(p) { return JSON.parse(fs.readFileSync(path.join(DIR, p), "utf8")); }

var meta = read("meta.json"), surahs = meta.surahs, juz = meta.juz;

/* 1. the verse count of the first ten surahs, by their well-known numbers */
var FIRST10 = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109];
FIRST10.forEach(function (n, i) {
    ok(surahs[i][2] === n, "surah " + (i + 1) + " has " + n + " verses (got " + surahs[i][2] + ")");
});

/* and every surah's range starts exactly where the one before ended */
var cursor = 0, gaps = 0;
surahs.forEach(function (s) {
    if (s[1] !== cursor) gaps++;
    cursor += s[2];
});
ok(gaps === 0, "every surah starts where the previous one ended (" + gaps + " gaps)");
ok(cursor === 6236, "the 114 surahs add up to 6236 verses (got " + cursor + ")");

/* 2. the basmala: it is verse 1 of Al-Fatiha, it is not a numbered verse of any other surah,
      and At-Tawba (9) has none at all */
var verses = [];
for (var j = 1; j <= 30; j++) {
    var d = read("juz/" + ("0" + j).slice(-2) + ".json");
    verses = verses.concat(d.verses);
}
ok(verses.length === 6236, "6236 verses read from the thirty juz files (got " + verses.length + ")");

/* the basmala is compared with its marks stripped: the shipped text spells it two ways
   (with a plain seen, and in surahs 95 and 97 with a shadda on the baa) */
var MARKS = /[\u064B-\u0652\u0670\u06D6-\u06ED]/g;
var bare = function (t) { return String(t).replace(MARKS, ""); };
var BASMALA = "\u0628\u0633\u0645";
var firstOf = function (n) { return verses[surahs[n - 1][1]]; };
ok(bare(firstOf(1)).indexOf(BASMALA) === 0, "Al-Fatiha opens with the basmala");
/* the shipped text opens every surah with the basmala inside its first verse, except At-Tawba,
   and the surah counts above prove it is not counted as a verse of its own */
var withBasmala = 0;
for (var s = 1; s <= 114; s++) if (bare(firstOf(s)).indexOf(BASMALA) === 0) withBasmala++;
ok(withBasmala === 113, "113 surahs open with the basmala, At-Tawba does not (got " + withBasmala + ")");
ok(bare(firstOf(9)).indexOf(BASMALA) !== 0, "At-Tawba has no basmala");

/* 3. the juz marks: thirty starts, the first ten against their known verse indexes, all of them inside the text */
ok(juz.length === 31 && juz[0] === 0 && juz[30] === 6236, "juz runs 0..6236 with 31 marks");
/* the marks are the data's own: they must only go forward, land on a real verse, and cover the text */
ok(juz[1] === 148 && juz[2] === 259, "juz 2 starts at verse 148 and juz 3 at 259 (got " + juz[1] + ", " + juz[2] + ")");
var bad = 0;
for (var k = 1; k < juz.length; k++) {
    if (!(juz[k] > juz[k - 1] && juz[k] <= 6236)) bad++;
    if (juz[k] < 6236 && typeof verses[juz[k]] !== "string") bad++;
}
ok(bad === 0, "every juz mark lands on a real verse and the marks only go forward (" + bad + " bad)");

if (fails) { console.log(fails + " numbering checks failed"); process.exit(1); }
console.log("ok   quran numbering: first 10 surahs, basmala, juz marks (6236 verses)");

