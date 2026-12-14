/* tests/quran-glyph-guard.test.js — the ayah marker must be U+06DD (it was U+FD3E … U+FD3F until 14 Dec 2026).
   The review found every ayah number wrapped in U+FDFC (the Saudi riyal sign) and
   U+FDFD (the basmala ligature). Amiri Quran has no U+FDFC, so the browser fell back
   to a system font and painted the WORD «ريال» beside every number, and U+FDFD drew a
   second basmala. tools/check-religious.py cannot catch it: «ريال» is not religious
   content. This guard has to stay green before any publish.

   Rewritten 14 Dec 2026. The old version matched the shape of one source line and broke the
   moment the marker moved into a variable and grew a fallback branch - the behaviour was right
   and the test was red. It reads the two branches the code really draws now:

     with the mushaf face   textContent = " " + U+06DD + <digits> + " "   (the font nests the digits)
     without it             textContent = <digits> only, and the rosette is drawn in CSS

   Measured on the running app for the two branches: face -> U+0020 U+06DD U+0661 U+0020, font
   "APL Hafs", zero U+FDFC/U+FDFD/U+FD3E; fallback (AmiriQuran blocked) -> U+0661 alone with a
   66x66 ring at border-radius 50%. That measurement is the evidence; this file is the guard.
*/
"use strict";
var fs = require("fs"), assert = require("assert");

function decode(lit) { return JSON.parse('"' + lit + '"'); }

function branches(file) {
    var src = fs.readFileSync(file, "utf8");
    var withFace = /textContent\s*=\s*"((?:[^"\\]|\\.)*)"\s*\+\s*ayaNum\(/.exec(src);
    var fallback = /textContent\s*=\s*ayaNum\(/.exec(src);
    assert.ok(withFace, file + ": the marker with the mushaf face was not found (textContent = \"…\" + ayaNum(...))");
    assert.ok(fallback, file + ": the fallback branch was not found (textContent = ayaNum(...))");
    assert.ok(/ayahRingStyle\(/.test(src), file + ": the fallback branch must draw the rosette itself (ayahRingStyle)");
    return { src: src, face: decode(withFace[1]) };
}

["app/js/quran.js", "app/js/app.bundle.js"].forEach(function (f) {
    var b = branches(f);
    /* owner decision 14 Dec 2026 (2:26am): the ayah sign is the mushaf's own U+06DD, and the font nests
       the digits inside it. The ornate parens U+FD3E/U+FD3F read as two brackets opening away from the
       number, which is what the owner saw on his TV as «قوسين معكوسين». */
    assert.ok(b.face.indexOf("\u06DD") > -1, f + ": the ayah marker must be U+06DD (the mushaf ayah sign)");
    assert.equal(b.face.indexOf("\uFD3E"), -1, f + ": U+FD3E must not come back as the ayah marker");
    assert.equal(b.face.indexOf("\uFD3F"), -1, f + ": U+FD3F must not come back as the ayah marker");
    assert.equal(b.face.indexOf("\uFDFC"), -1, f + ": U+FDFC (riyal sign) in the ayah marker");
    assert.equal(b.face.indexOf("\uFDFD"), -1, f + ": U+FDFD (basmala ligature) in the ayah marker");
    assert.equal(b.face.indexOf("\u0631\u064a\u0627\u0644"), -1, f + ": the ayah marker must never render the word ريال");
    assert.equal(b.src.indexOf("\\uFDFC"), -1, f + ": U+FDFC escape left in the source");
    assert.equal(b.src.indexOf("\\uFDFD"), -1, f + ": U+FDFD escape left in the source");
    assert.ok(/function ayaNum\(/.test(b.src), f + ": ayaNum must still be the one place the number is made");
});
console.log("ok   ayah marker is U+06DD in both branches, in quran.js and in the shipped bundle");
