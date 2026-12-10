/* v0.1.0 (owner review 11 Dec 2026): the radio's listening line read
   «سماع القرآن — اليوم ساعة · دقيقة · هذا الشهر ساعة · دقيقة» with no numbers at all.
   plural() returns the bare word for 0 and for 11 and up, and the line trusted it to carry
   the count. The count is now written by the line itself, so a zero-hour day reads «0 ساعة». */
var fs = require("fs"), path = require("path"), vm = require("vm");
var dir = path.join(__dirname, "..", "app", "js");
var win = { APL: { lang: "ar", sys: {} } };
win.window = win;
var doc = { createElement: function () { return { style: {}, appendChild: function () {}, setAttribute: function () {}, addEventListener: function () {}, classList: { add: function () {} } }; } };
var ctx = { window: win, document: doc, setTimeout: function () {}, setInterval: function () {}, clearInterval: function () {}, console: console, String: String, Math: Math, Object: Object, Number: Number, parseInt: parseInt, Date: Date };
vm.runInNewContext(fs.readFileSync(path.join(dir, "city-clock.js"), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(dir, "abrar-radio.js"), "utf8"), ctx);

var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

var R = win.APL.abrarRadio;
ok(R && typeof R.hmWords === "function", "hmWords is exported");

function text(ms) { return String(R.hmWords(ms)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); }
var H = 3600000, M = 60000;

var cases = [
    [0, "0 ساعة · 0 دقيقة"],
    [30 * M, "0 ساعة · 30 دقيقة"],
    [1 * H, "ساعة · 0 دقيقة"],
    [2 * H, "ساعتان · 0 دقيقة"],
    [5 * H + 7 * M, "5 ساعات · 7 دقائق"],
    [11 * H + 30 * M, "11 ساعة · 30 دقيقة"],
    [90 * M, "ساعة · 30 دقيقة"],
    [150 * M, "ساعتان · 30 دقيقة"]
];
cases.forEach(function (c) {
    var got = text(c[0]);
    ok(got === c[1], c[0] + " ms reads «" + c[1] + "» (got «" + got + "»)");
});

/* the failure the owner saw: a unit on screen with nothing counted anywhere in the line */
var zero = text(0);
ok(/[0-9]/.test(zero), "a zero day still shows a number, not a bare unit");

/* and the whole line, as it is built for the player card */
win.APL.listenTime = { totals: function () { return { day: 0, month: 5 * H }; } };
var line = String(R.listenLine()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
ok(line.indexOf("0 ساعة") >= 0 && line.indexOf("5 ساعات") >= 0, "the full line carries both numbers: «" + line + "»");

if (fails) { console.log(fails + " failed"); process.exit(1); }
console.log("all checks passed");
