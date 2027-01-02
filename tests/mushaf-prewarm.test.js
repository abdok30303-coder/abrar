/* tests/mushaf-prewarm.test.js — what became of the mushaf's prewarm (2 Jan 2027, main's order).

   History: AI round 9 fetched the mushaf's index (meta.json + the page table) after the Home Screen had painted,
   because the reader itself was IN the bundle and only its index was missing at the first press - 380 ms became
   140 ms for zero bytes.

   Now js/quran.js (134,780 bytes, 5.1% of the bundle) is lazy, so a prewarm of the reader would fetch the same
   135 KB at start-up and give the whole saving back (main's own measurement of the adhkar preload: the bytes came
   back inside the first third of a second). The prewarm is gone. What must stay true:

     1. the reader is not in the bundle and still ships as its own file;
     2. nothing on the Home path prewarms or opens it at start-up;
     3. one opener, APL.openQuran, and it loads the reader through APL.loadFail - so a missing file is a message on
        the screen with a retry, not a dead press;
     4. the surah names the Home card needs are in the bundle (js/surah-names.js), so the card works before the
        reader has ever been opened;
     5. the reader's own index path still reads the index only - no surah text at open.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var APP = path.join(__dirname, "..", "app", "js");
function read(f) { return fs.readFileSync(path.join(APP, f), "utf8"); }

var q = read("quran.js");
var home = read("abrar-home.js");
var chrome = read("abrar-chrome.js");
var build = read("build.js");
var names = read("surah-names.js");

/* 1. out of the bundle, still shipped */
assert.ok(build.indexOf('"js/quran.js"') < 0, "js/quran.js is back in the bundle manifest");
assert.ok(fs.existsSync(path.join(APP, "quran.js")), "js/quran.js is not in the tree, so the opener has nothing to load");
assert.ok(build.indexOf('"js/surah-names.js"') >= 0, "js/surah-names.js is not in the bundle");

/* 2. nothing prewarms or opens the reader on the Home path */
assert.ok(home.indexOf("APL.quran.prewarm") < 0, "the Home screen still prewarms the reader, which puts its 135 KB back at start-up");
/* the opener is the only route the Home screen uses (a direct APL.quran.open() is a dead press while the reader
   is lazy); the fallbacks inside the opener's own call sites are fine, so count the opener's uses instead */
assert.ok((home.match(/APL\.openQuran/g) || []).length >= 4, "the Home screen does not go through APL.openQuran for the mushaf and its verses");

/* 3. one opener, with the failure surface */
var opener = chrome.slice(chrome.indexOf("function openQuran("), chrome.indexOf("APL.openQuran = openQuran;"));
assert.ok(opener.length > 100, "APL.openQuran is missing");
assert.ok(/APL\.loadFail\.load\(\["js\/quran\.js"\]/.test(opener), "APL.openQuran does not load the reader through the failure surface");
assert.ok(/APL\.loadFail\.show\("js\/quran\.js"/.test(chrome), "a failed mushaf load has no message naming the file");
assert.ok(/APL\.quran\.atVerse\(a, b\)/.test(opener), "APL.openQuran lost the verse route");
assert.ok(/APL\.quran\.resume\(\)/.test(opener), "APL.openQuran lost the resume route");

/* 4. the names the Home card needs are in the bundle */
assert.ok(/APL\.SN_EN = SN_EN/.test(names), "js/surah-names.js does not export the list");
assert.ok(/APL\.SN_EN && APL\.SN_EN\.length === 114/.test(q), "quran.js does not read the bundle's name list");
assert.ok(/APL\.surahNameEn/.test(home), "the Home verse card does not use the bundle's names");
assert.ok(/APL\.surahNameEn/.test(read("daily-ayah.js")), "the daily ayah's reference does not use the bundle's names");

/* 5. the index path is still the index only */
var load = q.slice(q.indexOf("function load() {"), q.indexOf("function pad2("));
assert.ok(load.length > 0, "load() is missing from quran.js");
assert.ok(load.indexOf('getJSON("meta.json"') >= 0, "load() does not read the index");
assert.ok(!/surah\/|data\/quran\/surah/.test(load), "load() pulls a surah's text at open");

console.log("ok   mushaf: the reader is lazy and opened through APL.openQuran with a message on failure, the names stay in the bundle, and the index path is still the index only");
