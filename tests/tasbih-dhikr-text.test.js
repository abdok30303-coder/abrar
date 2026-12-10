/* v0.1.0 (owner review 11 Dec 2026): the tasbih list is eight known adhkar, and a designer's mock showed
   «لا حول ولا قوة بالله» - the «إلا» was missing, which changes the meaning. A visual review will not catch a
   missing word in a religious text, so the eight are pinned here character by character. If a future edit
   changes one letter, this test fails. */
var fs = require("fs"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "tasbih-engine.js"), "utf8");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

var block = src.slice(src.indexOf("DHIKRS = ["));
var found = [];
var re = /\{\s*id:\s*"([^"]+)"\s*,\s*ar:\s*"([^"]+)"\s*,\s*en:\s*"([^"]*)"\s*,\s*target:\s*(\d+)/g, m;
while ((m = re.exec(block))) found.push({ id: m[1], ar: m[2], target: Number(m[4]) });

/* the eight, verbatim as they must read on screen */
var WANT = [
    ["subhan", "سُبْحَانَ الله", 33],
    ["hamd", "الْحَمْدُ لِلَّه", 33],
    ["akbar", "اللَّهُ أَكْبَر", 34],
    ["istighfar", "أَسْتَغْفِرُ الله", 100],
    ["tahlil", "لَا إِلَهَ إِلَّا الله", 100],
    ["subhanbih", "سُبْحَانَ اللهِ وَبِحَمْدِه", 100],
    ["durood", "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ", 100],
    ["lahawla", "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِالله", 100]
];

ok(found.length === 8, "the tasbih list holds 8 adhkar (got " + found.length + ")");
WANT.forEach(function (w) {
    var got = found.filter(function (f) { return f.id === w[0]; })[0];
    ok(!!got, w[0] + " exists");
    if (!got) return;
    ok(got.ar === w[1], w[0] + " reads «" + w[1] + "» exactly" + (got.ar === w[1] ? "" : " - got «" + got.ar + "»"));
    ok(got.target === w[2], w[0] + " target " + w[2] + " (got " + got.target + ")");
});

/* the one the mock dropped: «إلا» must be there */
var hawl = found.filter(function (f) { return f.id === "lahawla"; })[0];
ok(hawl && hawl.ar.indexOf("إِلَّا") >= 0, "«لا حول ولا قوة إلا بالله» keeps its «إلا»");

if (fails) { console.log(fails + " checks failed"); process.exit(1); }
console.log("all checks passed");
