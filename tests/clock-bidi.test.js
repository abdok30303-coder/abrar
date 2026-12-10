/* v0.1.0 (AI review 11 Dec 2026): the top bar read «م 12:14» instead of «12:14 م» - a bidi flip, not a text
   error. The clock is now two spans in an RTL flex box, so this pins the split for every time the app shows. */
var fs = require("fs"), path = require("path"), vm = require("vm");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-chrome.js"), "utf8");
var win = { APL: {}, document: { createElement: function () { return { appendChild: function () {}, setAttribute: function () {}, addEventListener: function () {}, classList: { add: function () {} } }; } }, setTimeout: function () {}, console: console };
win.window = win;
vm.runInNewContext(src, { window: win, document: win.document, setTimeout: win.setTimeout, console: console, String: String, Math: Math, Object: Object });
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

var cp = win.APL.abrarChrome.clockParts;
ok(typeof cp === "function", "clockParts is exported");

var cases = [
    ["12:14 م", "12:14", "م"],
    ["12:00 ص", "12:00", "ص"],
    ["4:07 م", "4:07", "م"],
    ["11:59 م", "11:59", "م"],
    ["1:02 ص", "1:02", "ص"],
    ["12:14 PM", "12:14", "PM"],
    ["7:40", "7:40", ""]
];
cases.forEach(function (c) {
    var r = cp(c[0]);
    ok(r.num === c[1] && r.period === c[2], "«" + c[0] + "» splits into «" + c[1] + "» + «" + c[2] + "» (got «" + r.num + "» + «" + r.period + "»)");
});

/* the CSS that puts the digits on the right must exist, or the split alone changes nothing */
var css = fs.readFileSync(path.join(__dirname, "..", "app", "css", "abrar-theme-layer.css"), "utf8");
ok(/\.ah-top__clock\s*\{[^}]*direction:\s*rtl/.test(css), "the clock box is RTL so the digits sit on the right");

if (fails) { console.log(fails + " checks failed"); process.exit(1); }
console.log("all checks passed");
