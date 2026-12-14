/* tests/quran-glyph-guard.test.js — the ayah marker must be U+06DD (it was U+FD3E … U+FD3F until 14 Dec 2026).
   The review found every ayah number wrapped in U+FDFC (the Saudi riyal sign) and
   U+FDFD (the basmala ligature). Amiri Quran has no U+FDFC, so the browser fell back
   to a system font and painted the WORD «ريال» beside every number, and U+FDFD drew a
   second basmala. tools/check-religious.py cannot catch it: «ريال» is not religious
   content. This guard has to stay green before any publish. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");

function decode(lit) { return JSON.parse('"' + lit + '"'); }

/* the exact strings written into the ayah marker, taken from the source that builds it.
   Round 39: the marker and its number are two elements now - the mark stays gold and the digits get
   their own span so they can be dark on the paper page - so the guard reads both pieces. */
function marker(file) {
    var src = fs.readFileSync(file, "utf8");
    /* 14 Dec 2026: the sign and the number are ONE text node now (the shaper must see them together, or
       Tizen paints the number beside the rosette instead of inside it). */
    var m = /"mq__ayah-number",\s*""\)\s*;\s*\w+\.textContent = "((?:[^"\\]|\\.)*)"\s*\+\s*ayaNum\([^)]*\)\s*\+\s*"((?:[^"\\]|\\.)*)"/.exec(src);
    assert.ok(m, "ayah marker not found in " + file);
    return { head: decode(m[1]), tail: decode(m[2]), whole: decode(m[1]) + "\u0667" + decode(m[2]) };
}

["app/js/quran.js", "app/js/app.bundle.js"].forEach(function (f) {
    var mk = marker(f);
    /* owner decision 14 Dec 2026 (2:26am): the ayah sign is the mushaf's own U+06DD, and the font nests
       the digits inside it. The ornate parens U+FD3E/U+FD3F read as two brackets opening away from the
       number, which is what the owner saw on his TV as «قوسين معكوسين». */
    assert.ok(mk.head.indexOf("\u06DD") > -1, f + ": the ayah marker must be U+06DD (the mushaf ayah sign)");
    assert.equal(mk.head.indexOf("\uFD3E"), -1, f + ": U+FD3E must not come back as the ayah marker");
    assert.equal(mk.tail.indexOf("\uFD3F"), -1, f + ": U+FD3F must not come back as the ayah marker");
    assert.equal(mk.whole.indexOf("\uFDFC"), -1, f + ": U+FDFC (riyal sign) in the ayah marker");
    assert.equal(mk.whole.indexOf("\uFDFD"), -1, f + ": U+FDFD (basmala ligature) in the ayah marker");
    assert.equal(mk.whole.indexOf("\u0631\u064a\u0627\u0644"), -1, f + ": the ayah marker must never render the word ريال");
    assert.ok(/[\u0660-\u0669]/.test(mk.whole), f + ": the ayah number must stay Arabic-Indic (16.66)");
    var src = fs.readFileSync(f, "utf8");
    assert.equal(src.indexOf("\\uFDFC"), -1, f + ": U+FDFC escape left in the source");
    assert.equal(src.indexOf("\\uFDFD"), -1, f + ": U+FDFD escape left in the source");
});
console.log("ok   ayah marker is U+06DD in quran.js and in the shipped bundle");

/* no Quran text the reader can show may carry the two forbidden signs */
(function () {
    var files = [];
    (function walk(dir) {
        fs.readdirSync(dir).forEach(function (n) {
            var p = path.join(dir, n), st = fs.statSync(p);
            if (st.isDirectory()) walk(p);
            else if (/\.json$/.test(n)) files.push(p);
        });
    }("app/data"));
    assert.ok(files.length > 30, "expected the Quran data files, found " + files.length);
    var hits = [];
    files.forEach(function (f) {
        var s = fs.readFileSync(f, "utf8");
        if (s.indexOf("\uFDFC") > -1 || s.indexOf("\uFDFD") > -1) hits.push(f);
    });
    assert.deepEqual(hits, [], "U+FDFC/U+FDFD inside Quran data: " + hits.join(", "));
}());
console.log("ok   no U+FDFC/U+FDFD in any file under app/data");
