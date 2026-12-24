/* node tests/prayer-open-focus.test.js - v8.9.281 (launcher): the prayer page opens on the first tile of the
   first row (focusIndex used to outlive a close), and left/right wrap inside the same row instead of stopping
   at its last column. */
"use strict";
var fs = require("fs"), assert = require("assert"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "prayer-page.js"), "utf8");
var i = src.indexOf("    function open() {");
assert.ok(i > 0, "open() found");
var open = src.slice(i, src.indexOf("\n    }", i));
var iFocus = open.indexOf("focusIndex = 0;");
var iRender = open.indexOf("render();");
assert.ok(iFocus > 0, "open() resets the focus");
assert.ok(iRender > iFocus, "and it resets it before the first render, so the page opens on the first tile");
/* the row wrap: at the row's end the far column of the same row is chosen, never another row */
var iWrap = src.indexOf("at the row's end the arrow wraps to the far end of the SAME row");
assert.ok(iWrap > 0, "the row wrap is there");
var wrap = src.slice(iWrap, iWrap + 1400);
assert.ok(/farX/.test(wrap) && /rows\[cur\]\.t/.test(wrap), "it picks from the current row only");
assert.ok(/Math\.abs\(ft\.x - farX\) > 6/.test(wrap), "the far column is the target, not a neighbour");
console.log("ok   the prayer page opens on the first tile and the arrows wrap inside the row");
