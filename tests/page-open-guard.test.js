/* 13 Dec 2026 (panel): close() returned early when the page was not open, open() did not. A second open pushed
   the page's key handler twice while one close popped once, so the prayer page kept the remote on the screen
   after it. The popup path was checked at the same time and was already correct: close() calls popClose(), which
   removes the keydown listener, the box and the bgpick-on class. This test holds both in place. */
var fs = require("fs");
var src = fs.readFileSync(__dirname + "/../app/js/prayer-page.js", "utf8");
function ok(c, m) { if (!c) throw Error(m); }
function body(name) {
    var at = src.indexOf("    function " + name + "(");
    if (at < 0) throw Error("function " + name + " not found");
    var i = src.indexOf("{", at), depth = 0;
    for (var j = i; j < src.length; j++) {
        var c = src[j];
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (!depth) return src.slice(i, j + 1); }
    }
    throw Error("unbalanced braces in " + name);
}
var open = body("open"), close = body("close"), popClose = body("popClose");

ok(/if \(openFlag\)/.test(open), "open() returns early when the page is already open");
ok(open.indexOf("if (openFlag)") < open.indexOf("APL.pushNav(nav)"), "and it does so before the nav is pushed");
ok(/APL\.pushNav\(nav\)/.test(open), "an open that really opens still pushes the nav");

ok(/popClose\(\)/.test(close), "close() closes an open popup");
ok(close.indexOf("popClose()") < close.indexOf("APL.popNav(nav)"), "before it pops the nav");
ok(/removeEventListener\("keydown", q\.onKey, true\)/.test(popClose), "popClose() removes the keydown listener it added");
ok(/bgpick-on/.test(popClose), "and drops the background-picker class");

/* the listening page is a registered screen and closes what is under it: nothing to fix there */
var qa = fs.readFileSync(__dirname + "/../app/js/quran-audio.js", "utf8");
ok(/APL\.closeScreens\("listening"\)/.test(qa), "the listening page closes the screens under it");
ok(/APL\.registerScreen\("listening"/.test(qa), "and is in the one-screen register");

console.log("PASS: prayer page opens once, closes its popup before the nav, and the listening page is registered");
