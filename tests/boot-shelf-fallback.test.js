/* tests/boot-shelf-fallback.test.js — the shelf is held back for the Home Screen, so it must come
   back when the Home Screen cannot open (stability round 6).

   Since the shelf is drawn after the Home Screen's first frame, a Home Screen that throws (or that
   returns without opening) would otherwise leave the TV with the fatal screen and an empty shelf
   behind it - the boot held the fallback back and nobody handed it over. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-home.js"), "utf8");

/* the hand-back exists, and both failure paths call it */
var a = src.indexOf("function autoOpen()");
assert.ok(a > -1, "autoOpen is missing");
var body = src.slice(a, src.indexOf("if (document.readyState", a));
assert.ok(/var shelfBack = function \(\) \{/.test(body), "autoOpen has no way to hand the shelf back");
assert.ok((body.match(/shelfBack\(\);/g) || []).length === 2,
    "both failure paths must hand the shelf back (a throw and a silent no-open)");

/* it draws the pending shelf once and clears the hand-off, so it can never draw twice */
assert.ok(/var draw = global\.APL_DRAW_SHELF;\s*\n\s*global\.APL_DRAW_SHELF = null;/.test(body),
    "the hand-back must take the pending draw and clear it");

/* the normal path still hands it over after the first painted frame */
assert.ok(/if \(global\.APL_DRAW_SHELF\) \{ var draw = global\.APL_DRAW_SHELF; global\.APL_DRAW_SHELF = null; global\.setTimeout\(draw, 0\); \}/.test(src),
    "the painted path no longer draws the shelf");

/* and the shell still builds it inline when there is no Home Screen to hand it to */
var shell = fs.readFileSync(path.join(__dirname, "..", "app", "js", "shell-widgets.js"), "utf8");
assert.ok(/else drawShelf\(\);/.test(shell), "a boot with no Home Screen no longer draws the shelf");

console.log("boot-shelf-fallback: ok");
