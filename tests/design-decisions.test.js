/* tests/design-decisions.test.js - three decisions from the owner's 11 December review that reached
   another execution agent and never reached this ledger (rounds 33-35).

   1. the radio's letter strip (أ ب ت ...) is out: it duplicated the search, stopped at «ع» on this
      station list, and a 28-letter strip is not a thing a TV remote drives.
   2. the Settings title carries no «محفوظ تلقائيًا» chip: every change is saved as it is made, so the
      chip was a badge for something the reader never asked about.
   3. the calculators print no empty «لا توجد حسابات محفوظة» line: there is no saved-calculation list
      yet, so the line was a permanent statement of nothing.

   This is a guard against the three coming back by a copy-paste, not a rendering test: the probe that
   took the screenshots for the owner (`.ard__lcol`, `.abset__chip`, `.abc__foot` all absent, no JS
   errors) is the rendering evidence, recorded in the ledger row.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var dir = path.join(__dirname, "..", "app", "js");
function src(f) {
    /* comments name what was removed, and a comment is not the thing: only code counts */
    return fs.readFileSync(path.join(dir, f), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
}

var radio = src("abrar-radio.js");
assert.ok(radio.indexOf("ard__lcol") === -1, "the radio letter strip is back");
assert.ok(radio.indexOf("lettersOf") === -1, "the radio letter grouping is back");
assert.ok(radio.indexOf('L("حرف ", "letter ")') === -1, "the radio head still prints the current letter");

var settings = src("abrar-settings.js");
assert.ok(settings.indexOf("abset__chip") === -1, "the «محفوظ تلقائيًا» chip is back on the Settings title");
assert.ok(settings.indexOf("محفوظ تلقائيًا") === -1, "the saved-automatically chip text is back");

var calc = src("abrar-calc.js");
assert.ok(calc.indexOf("abc__foot") === -1, "the empty «لا توجد حسابات محفوظة» line is back");

/* the radio keeps the two things that are NOT the strip: the category rail and the search */
assert.ok(radio.indexOf("ard__rail") !== -1, "the category rail went with the letter strip");
console.log("design-decisions: ok");
