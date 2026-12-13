/* tests/colour-keys.test.js — the four colour keys have one meaning on every screen.

   Design round 25 (Muse 15): red, green, yellow and blue did nothing at all - no handler anywhere in
   the app. They are wired in the one key path every screen shares, so the meaning cannot drift per
   screen: red is one step back (the same call the Back key makes), green is the Home Screen, yellow is
   the tasbih, blue is the «أزرار الريموت» screen. This holds the wiring and the help screen in place.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var APP = path.join(__dirname, "..", "app");
var nav = fs.readFileSync(path.join(APP, "js", "navigation.js"), "utf8");
var help = fs.readFileSync(path.join(APP, "js", "remote-help.js"), "utf8");

/* 1. the four keys are handled, in the shared key path, before any screen sees them */
assert.ok(/KEY\.RED \|\| e\.keyCode === KEY\.GREEN \|\| e\.keyCode === KEY\.YELLOW \|\| e\.keyCode === KEY\.BLUE/.test(nav),
    "the four colour keys are not handled in the shared key path");
assert.ok(/e\.keyCode === KEY\.RED[\s\S]{0,400}?handleKey\(\{ keyCode: KEY\.RETURN/.test(nav),
    "red does not do what Back does");
assert.ok(/KEY\.GREEN[\s\S]{0,300}?abrarHome\.open/.test(nav), "green does not open the Home Screen");
assert.ok(/KEY\.YELLOW[\s\S]{0,200}?openTasbih/.test(nav), "yellow does not open the tasbih");
assert.ok(/remoteHelp[\s\S]{0,120}?\.open\(\)/.test(nav), "blue does not open the help screen");

/* 2. the help screen exists, says what each key does, and closes on OK or Back */
assert.ok(/APL\.remoteHelp = \{ open: show, close: close/.test(help), "APL.remoteHelp is not exported");
["الأخضر", "الأصفر", "الأزرق", "رجوع", "OK"].forEach(function (k) {
    assert.ok(help.indexOf(k) !== -1, "the help screen does not mention " + k);
});
/* 13 Dec 2026 (owner: «شيل أي حاجة زيادة»): the Red row repeated the Back row word for word, so it is
   gone from the screen. The key itself still does exactly what Back does - part 1 above holds that -
   and this asserts the row is really gone so the two cannot drift back apart. */
assert.ok(help.indexOf("الأحمر") === -1, "the Red row came back to the help screen");
assert.ok(/code === APL\.KEY\.RETURN \|\| code === APL\.KEY\.ESC \|\| code === APL\.KEY\.BACKSPACE\) \{ close\(\)/.test(help),
    "the help screen does not close on OK or Back");
assert.ok(/APL\.pushNav\(nav\)/.test(help) && /APL\.popNav\(nav\)/.test(help),
    "the help screen does not take and give back the nav stack");

/* 3. it is a file in the package, listed where every other script is listed */
var build = fs.readFileSync(path.join(APP, "js", "build.js"), "utf8");
assert.ok(build.indexOf('"js/remote-help.js"') !== -1, "js/remote-help.js is not in the build manifest");

console.log("colour-keys: ok  (red back, green home, yellow tasbih, blue help)");
