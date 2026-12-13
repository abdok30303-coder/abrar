/* 13 Dec 2026 (measured at 1280x720): every full screen is authored on a 1920x1080 canvas and hangs it off
   its own root with .ab-screen__inner, which is 1920px wide and scaled by --ab-s. A screen that builds the
   inner but never sets --ab-s keeps scale 1, so on a 1280 screen the canvas sits at -640..1280, the left half
   of the content is off the screen and the bottom of the page is under the screen edge.

   That is exactly what «أزرار الريموت» did: measured at 1280x720 the inner was -640..1280, twelve elements
   were off the left edge, and the last row was cut. Every other screen already had the scale. This test holds
   the rule for the next screen too: build the inner, set the scale. */
var fs = require("fs"), path = require("path");
var DIR = path.join(__dirname, "..", "app", "js");
function ok(c, m) { if (!c) throw Error(m); }

var files = fs.readdirSync(DIR).filter(function (f) { return /\.js$/.test(f) && f !== "app.bundle.js"; });
var withInner = [], missing = [];

files.forEach(function (f) {
    var src = fs.readFileSync(path.join(DIR, f), "utf8");
    /* the prayer page builds .ab-prayer__canvas instead of .ab-screen__inner; same canvas, same rule */
    if (!/["']ab-screen__inner/.test(src) && !/["']ab-prayer__canvas/.test(src)) return;
    withInner.push(f);
    /* the scale is written on the screen's own root, from innerWidth / 1920 */
    var setsScale = /root\.style\.setProperty\("--ab-s"/.test(src) || /setProperty\("--ab-s"/.test(src);
    var readsWidth = /innerWidth\s*\|\|\s*1920/.test(src) && /\bw\s*\/\s*1920/.test(src);
    if (!setsScale || !readsWidth) missing.push(f);
});

ok(withInner.length >= 9, "found the screens that build a 1920x1080 canvas (got " + withInner.length + ")");
ok(missing.length === 0, "every canvas screen sets --ab-s from innerWidth/1920; missing in: " + missing.join(", "));

/* the help screen specifically: the scale has to be applied when the screen is shown, not only at build,
   because the window can change size while it is closed */
var help = fs.readFileSync(path.join(DIR, "remote-help.js"), "utf8");
ok(/function fit\(\)/.test(help), "the help screen has a fit()");
ok(/root\.style\.setProperty\("--ab-s"/.test(help), "which writes --ab-s on its root");
var showAt = help.indexOf("function show()");
var fitInShow = help.indexOf("fit();", showAt);
ok(showAt > 0 && fitInShow > showAt && fitInShow < help.indexOf("open = true;", showAt),
    "and show() calls it before the screen opens");
ok(/addEventListener\("resize", fit\)/.test(help), "the scale follows a window resize");

/* the listening page's pill row: four pills at the 28px floor are wider than the row on a short screen, so
   the row has to be allowed to wrap or the outer pills hang off the screen */
var css = fs.readFileSync(path.join(__dirname, "..", "app", "css", "custom.css"), "utf8");
var barAt = css.indexOf(".qa-top-bar {");
var bar = css.slice(barAt, css.indexOf("}", barAt));
ok(barAt > 0, ".qa-top-bar rule found");
ok(/flex-wrap:\s*wrap/.test(bar), "the listening pill row wraps instead of running off the screen");

console.log("PASS: every 1920x1080 canvas screen sets --ab-s (help included) and the pill row wraps");
