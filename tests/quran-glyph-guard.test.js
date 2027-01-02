/* tests/quran-glyph-guard.test.js - the ayah marker is the ornate parenthesis pair the launcher prints.

   The guard exists because the marker has been wrong twice, and both times the owner saw it on his TV:
     13 Dec 2026  every number wrapped in U+FDFC (the Saudi riyal sign) and U+FDFD (the basmala ligature);
                  Amiri Quran has no U+FDFC, so a system font painted the word «ريال» beside every number.
     14 Dec 2026  the marker became U+06DD, the mushaf ayah sign, on the reading that the ornate parens
                  looked like two reversed brackets («قوسين معكوسين»).
     17 Dec 2026  the owner, on the same screen: «رمز الاية في ابرار عبارة عن دايرة بالمصحف!» - a plain
                  circle. U+06DD only draws its rosette with the number inside when the shaper substitutes
                  the composite glyph; where it does not, the device got a bare circle with the number
                  beside it, and the CSS ring that stood in for it was a thinner circle. The launcher never
                  had the problem because it prints U+FD3F <digits> U+FD3E - ordinary glyphs in the same
                  AmiriQuran face - and that is what abrar prints now.

   So the rule this file holds: the marker is U+FD3F + the number + U+FD3E, in quran.js and in the bundle,
   with no U+06DD, no drawn ring, and no U+FDFC/U+FDFD anywhere near it.
*/
"use strict";
var fs = require("fs"), assert = require("assert");

function decode(lit) { return JSON.parse('"' + lit + '"'); }

function marker(file) {
    var src = fs.readFileSync(file, "utf8");
    var m = /el\(\s*"span"\s*,\s*"mq__ayah-number"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\+\s*ayaNum\([^)]*\)\s*\+\s*"((?:[^"\\]|\\.)*)"\s*\)/.exec(src);
    assert.ok(m, file + ": the verse marker was not found (el(\"span\", \"mq__ayah-number\", \"…\" + ayaNum(…) + \"…\"))");
    return { src: src, open: decode(m[1]), close: decode(m[2]) };
}

/* 2 Jan 2027: js/quran.js is lazy now, so the bundle no longer holds the mushaf's markup - the reader is the one
   file that prints this mark, and the tafsir surfaces it carries are checked inside it. */
["app/js/quran.js"].forEach(function (f) {
    var b = marker(f);
    assert.ok(b.open.indexOf("\uFD3F") > -1, f + ": the ayah marker must open with U+FD3F");
    assert.ok(b.close.indexOf("\uFD3E") > -1, f + ": the ayah marker must close with U+FD3E");
    var all = b.open + b.close;
    assert.equal(all.indexOf("\u06DD"), -1, f + ": U+06DD must not come back as the ayah marker (it draws a bare circle on the TV)");
    assert.equal(all.indexOf("\uFDFC"), -1, f + ": U+FDFC (riyal sign) in the ayah marker");
    assert.equal(all.indexOf("\uFDFD"), -1, f + ": U+FDFD (basmala ligature) in the ayah marker");
    assert.equal(all.indexOf("\u0631\u064a\u0627\u0644"), -1, f + ": the ayah marker must never render the word ريال");
    assert.equal(b.src.indexOf("\\uFDFC"), -1, f + ": U+FDFC escape left in the source");
    assert.equal(b.src.indexOf("\\uFDFD"), -1, f + ": U+FDFD escape left in the source");
    /* the drawn ring is gone with the glyph it stood in for: a circle around the number is the report */
    assert.equal(b.src.indexOf("ayahRingStyle"), -1, f + ": the drawn ring must not come back");
    assert.ok(/function ayaNum\(/.test(b.src), f + ": ayaNum must still be the one place the number is made");
    /* the tafsir badge and the tafsir window print the same mark, not a second form */
    var marks = (b.src.match(/\\ufd3f/g) || []).length;
    assert.ok(marks >= 3, f + ": the page, the tafsir badge and the tafsir window must all print the ornate pair (found " + marks + ")");
});
console.log("ok   ayah marker is U+FD3F <digits> U+FD3E on the page and in both tafsir surfaces, in the lazy reader");
