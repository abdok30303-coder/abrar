/* tests/hint-ok.test.js - the hint line names the remote's button "OK" (round 32).

   The TV remote's centre button is printed "OK" on the remote itself, and the hint line is the one
   place the app teaches the remote. The adhkar screens said «موافق» there while the rest of the app
   already said OK, so the same button had two names on two screens. These assertions keep one name.
   A hint that reads «اضغط موافق» is what this fails on; dialog instructions elsewhere are not hints
   and are left alone.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var dir = path.join(__dirname, "..", "app", "js");

var HINT = /hintEl\.textContent|foot\.textContent|foot0\(|stat\.appendChild|var h = APL\.lang/;
var files = ["prayer-page.js", "quran.js", "riyad.js", "tasbih.js", "hikam.js"];

files.forEach(function (f) {
    var lines = fs.readFileSync(path.join(dir, f), "utf8").split("\n");
    lines.forEach(function (ln, i) {
        if (!HINT.test(ln)) return;
        assert.ok(ln.indexOf("موافق") === -1, f + ":" + (i + 1) + " names the OK button «موافق» on a hint line");
    });
});

/* the adhkar section list is the screen the reviewer flagged: it says OK, in Arabic */
var pp = fs.readFileSync(path.join(dir, "prayer-page.js"), "utf8");
assert.ok(/ar \? "OK: فتح القسم · رجوع"/.test(pp), "the adhkar section hint does not name the OK button");
assert.ok(/ar \? "OK: عدّ · OK مطوّلاً/.test(pp), "the adhkar reading hint does not name the OK button");

/* and the string table still translates a bare "OK" for the places that need the word in a sentence */
var ar = fs.readFileSync(path.join(dir, "lang-ar.js"), "utf8");
assert.ok(/"OK": "موافق"/.test(ar), "the i18n table lost its «OK» entry");

console.log("hint-ok: ok");
