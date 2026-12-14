/* tests/bar-current.test.js - the white «you are here» pill belongs to the screen the viewer is on.

   14 Dec 2026, measured on the running app (ar, 1920x1080): the document held TWO .is-current
   elements - the visible bar's and the hidden bar of a screen that was closed - and after a page
   closed, Home had none at all (0). The wisdom grid lit «الصلاة» because the page that hosts it is
   the prayer page, and pressing «الحكم» in the bar opened nothing at all: openHekam() rendered into a
   page it never showed, so the ring sat on a tile inside a closed page and no ring was on screen.

   This is a guard against those four coming back: the mark is declared while a screen is built hidden
   and painted only when it opens, hiding a screen takes its mark off and repaints the one underneath,
   the hosted wisdom grid names its own bar item, and opening it really opens the page.

   The rendering evidence is the measurement recorded in the ledger row (counts 1/1/1/1 and the focus
   at 200/1200/2400/4500ms), not this file.

   This is a STATIC guard: it reads the sources. Nothing here renders a screen or presses a key, so a
   green run does not mean the behaviour was seen - the visual check is done by measuring the running
   app (a headless Chrome probe that presses real keydowns and counts .is-current), and its numbers are
   what go in the report.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var dir = path.join(__dirname, "..", "app", "js");
function src(f) { return fs.readFileSync(path.join(dir, f), "utf8"); }

var chrome = src("abrar-chrome.js");
var nav = src("navigation.js");
var pp = src("prayer-page.js");

/* 1. a bar built for a hidden screen declares its item, it does not paint it */
assert.ok(/item\.setAttribute\("data-current", "1"\)/.test(chrome),
    "buildNav must declare data-current instead of painting is-current on a screen built hidden");
assert.ok(!/item\.className = "ah-nav__item" \+ \(it\.key === opts\.current \? " is-current" : ""\)/.test(chrome),
    "buildNav must not bake the white pill into a screen that is still hidden");

/* 2. the pill is painted when the screen opens, and taken off when it closes */
assert.ok(/querySelectorAll\("\[data-current\]"\)/.test(nav),
    "showScreen must paint the declared item when the screen opens");
assert.ok(/dropCurrent\(root\)/.test(nav),
    "hideScreen must take the mark off the screen that closes");
assert.ok(/restoreCurrent\(under\[ui\]\)/.test(nav),
    "hideScreen must repaint the mark of the screen underneath");

/* 3. the hosted wisdom grid names its own bar item, not the page that hosts it */
assert.ok(/mode === "hikam-home" \? "wisdom"/.test(pp),
    "the wisdom grid must light «الحكم», not «الصلاة»");

/* 4. opening it really opens the page, and Back returns where the viewer came from */
var hekamBody = (pp.match(/function openHekam\(\) \{([\s\S]*?)\n    \}/) || [])[1] || "";
assert.ok(/ensureOpen\(\)/.test(hekamBody),
    "openHekam must call ensureOpen() before render() - without it the press opens nothing");
assert.ok(/mode === "hikam-home"\) \{ if \(leaveToWhereWeCame\(\)\) return;/.test(pp),
    "Back from the wisdom grid must leave the page it was hosted by");

console.log("bar-current: ok");
