/* v0.1.0 (owner decision 11 Dec 2026): «أذكار النوم» (24) sits whole inside the quick «أذكار النوم والاستيقاظ»
   list, and «أذكار الاستيقاظ» (3) was only partly covered. The three were folded into one section of 35 and the
   two tiles were hidden. These checks compare TEXT against TEXT - a matching count can hide a lost dhikr, so the
   numbers below are only a backstop; the pass/fail comes from the texts. */
var fs = require("fs"), vm = require("vm"), path = require("path");
var root = path.join(__dirname, "..", "app", "js");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

var win = { APL: { lazyLoad: function () {} }, console: console };
win.window = win;
var ctx = { window: win, document: { createElement: function () { return {}; } }, console: console,
            setTimeout: function () {}, setInterval: function () {}, Date: Date, Math: Math,
            Object: Object, JSON: JSON, String: String, Array: Array, parseInt: parseInt };
vm.runInNewContext(fs.readFileSync(path.join(root, "adhkar.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, "adhkar-more.js"), "utf8"), ctx);
var A = win.APL.adhkar;

/* diacritics, spaces and punctuation out; the words themselves stay */
function norm(s) {
    return String(s || "").replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, "")
        .replace(/[\s\u00A0{}()\[\]،.:؛,;"'«»]/g, "");
}
var merged = (A.sleep || []).map(function (x) { return norm(x.text); });

ok((A.sleep || []).length === 35, "the merged «أذكار النوم والاستيقاظ» holds 35 adhkar (got " + (A.sleep || []).length + ")");

/* every text of the two folded categories is still reachable in the merged list */
function covered(src, label) {
    var lost = [];
    (src || []).forEach(function (x) {
        var n = norm(x.text);
        var hit = merged.some(function (m) {
            return m === n || m.indexOf(n.slice(0, 40)) >= 0 || n.indexOf(m.slice(0, 40)) >= 0;
        });
        if (!hit) lost.push(x.text.slice(0, 45));
    });
    ok(lost.length === 0, label + ": " + ((src || []).length - lost.length) + "/" + (src || []).length +
        " texts present in the merged list" + (lost.length ? " - LOST: " + lost.join(" | ") : ""));
}
covered(A.c10, "«أذكار النوم» (24)");
covered(A.c0, "«أذكار الاستيقاظ» (3)");

/* the two texts that existed ONLY in «أذكار الاستيقاظ» are the last two of the merged list, verbatim */
var tail = (A.sleep || []).slice(-2).map(function (x) { return norm(x.text); });
ok(tail[0] === norm(A.c0[1].text), "«الحمد لله الذي عافاني في جسدي…» moved into the merged list verbatim");
ok(tail[1] === norm(A.c0[2].text), "«أعوذ بالله من الشيطان… ﴿قل أعوذ برب الفلق﴾» moved into the merged list verbatim");

/* zero duplicates: the whole point of the fold */
var seen = {}, dup = 0;
merged.forEach(function (m) { if (seen[m]) dup++; seen[m] = 1; });
ok(dup === 0, "no text repeats inside the merged section (duplicates: " + dup + ")");

if (fails) { console.log(fails + " checks failed"); process.exit(1); }
console.log("all checks passed");
