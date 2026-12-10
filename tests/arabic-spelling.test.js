/* v0.1.0 (owner review 11 Dec 2026): a switch read «مفعل» where it must read «مفعّل». No test caught it,
   because a missing shadda or a swapped letter is invisible to a structural check. This one looks for the
   misspellings themselves in the Arabic UI strings, so the class of error fails loudly next time. */
var fs = require("fs"), path = require("path");
var dir = path.join(__dirname, "..", "app", "js");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

/* UI files only: the adhkar / quran / riyad DATA files carry quoted scripture and are not UI copy. */
var files = fs.readdirSync(dir).filter(function (f) {
    if (!/\.js$/.test(f)) return false;
    if (f === "app.bundle.js") return false;
    if (/^(adhkar|quran-|data-|inflate|diag|retire)/.test(f)) return false;
    return true;
});

/* wrong form -> right form. Each entry is a plain substring, so the wrong form must not be a substring of
   the right one (the shadda in «مفعّل» keeps «مفعل» out of it). */
var WRONG = [
    ["مفعل", "مفعّل"],
    ["مفقل", "مفعّل"],
    ["هاذا", "هذا"],
    ["هذة", "هذه"],
    ["لاكن", "لكن"],
    ["مسؤل", "مسؤول"],
    ["بأذن", "بإذن"],
    ["انشاء الله", "إن شاء الله"],
    ["ان شاء الله", "إن شاء الله"]
];

var hits = [];
files.forEach(function (f) {
    var txt = fs.readFileSync(path.join(dir, f), "utf8");
    WRONG.forEach(function (w) {
        var i = txt.indexOf(w[0]);
        while (i >= 0) {
            var line = txt.slice(0, i).split("\n").length;
            hits.push(f + ":" + line + "  «" + w[0] + "» must be «" + w[1] + "»");
            i = txt.indexOf(w[0], i + 1);
        }
    });
});

ok(hits.length === 0, "no misspelled Arabic UI strings (" + files.length + " files scanned)" +
    (hits.length ? ":\n  " + hits.join("\n  ") : ""));

/* the two switch words must exist and be spelled right */
var ar = fs.readFileSync(path.join(dir, "lang-ar.js"), "utf8");
ok(/["']on["']\s*:\s*"مفعّل"/.test(ar), "the «on» label is «مفعّل»");
ok(/["']off["']\s*:\s*"مطفأ"/.test(ar), "the «off» label is «مطفأ»");

if (fails) { console.log(fails + " checks failed"); process.exit(1); }
console.log("all checks passed");
