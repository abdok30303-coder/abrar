/* tests/design-round-6.test.js — the focus stations the owner asked for (design batch 6, Muse).

   1. Settings: walking the seven sections with the arrows must not rebuild the panel. The panel
      belongs to the section last opened with OK, so the cursor moves freely over the list.
   2. Down on the last section leaves the list for the page's own entry in the bar, not the first.
   3. Home: every focus stop does something of its own - the times card stops being a station
      (it goes where the next-prayer card goes), the verse card opens its verse in the mushaf, and
      «متابعة» opens the saved position instead of the khatma plan.
   4. The focus ring keeps its recorded size; the dark belt is a base rule.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

function read(rel) { return fs.readFileSync(path.join(__dirname, "..", rel), "utf8"); }
function block(src, start, end) {
    var a = src.indexOf(start);
    assert.ok(a > -1, "missing " + start);
    var b = src.indexOf(end, a + start.length);
    assert.ok(b > a, "missing " + end + " after " + start);
    return src.slice(a, b);
}

/* ---------- 1 + 2: settings ---------- */
var st = read("app/js/abrar-settings.js");
var onFocus = block(st, "onFocus: function (i) {", "},");
assert.ok(onFocus.indexOf("render(") === -1, "the panel is rebuilt on focus again: " + onFocus.replace(/\s+/g, " "));

var listKeys = block(st, "if (i < ROW0) {", "if (!inRows()) return false;");
assert.ok(/if \(i !== secIdx\) \{ secIdx = i; render\(i, i\); \}/.test(listKeys),
    "OK on a section must set the section and draw its panel");
assert.ok(/code === down && i === ROW0 - 1/.test(listKeys), "Down on the last section is not handled");
/* 12 Dec 2026 (measured defect): the fixed index only pointed at the bar when the open section had no
   rows - it landed inside the rows, on a different tile per section. The bar starts after the rows. */
assert.ok(/nav\.focus\(ROW0 \+ rowCount\(\) \+ \(navItems\(\)\.length - 1\)\)/.test(listKeys),
    "Down on the last section must land on the page's own entry in the bar (the ninth)");

/* ---------- 3: home focus stations ---------- */
var home = read("app/js/abrar-home.js");
var times = block(home, "function buildTimes()", "function buildWisdom()");
assert.ok(times.indexOf("reg(card") === -1, "the times card is still a focus station");

var wis = block(home, "function buildWisdom()", "function fillWisdom");
assert.ok(/APL\.quran\.atVerse\(v\.s, v\.a\)/.test(wis), "the verse card does not open its verse in the mushaf");

var act = block(home, "function buildAction()", "function render()");
assert.ok(/APL\.quran\.resume\(\)/.test(act), "«متابعة» does not open the saved position");

/* the hero keeps going to the prayer page, and it is the first station */
var hero = block(home, "function buildHero()", "function buildTimes()");
assert.ok(/APL\.prayerPage\.open\(\)/.test(hero), "the next-prayer card does not open the prayer page");

/* ---------- the mushaf side of 3 ---------- */
var q = read("app/js/quran.js");
assert.ok(/resume: function \(\) \{ openAt\(prefs\.ayah\); \}/.test(q), "APL.quran.resume is missing");
assert.ok(/atVerse: function \(surah, ayah\)/.test(q), "APL.quran.atVerse is missing");
assert.ok(/if \(pendingAyah !== null\) \{ target = pendingAyah;/.test(q),
    "a verse asked for before the mushaf finished loading is dropped");

/* ---------- 4: the ring keeps its size, the belt is a base rule ---------- */
var css = read("app/css/abrar.css");
var ring = block(css, ":focus, .focused, [data-focused=\"true\"] {", "}");
/* 12 Dec 2026 (owner, «التحديد بيبان بشكل مربع ذهبي ودا مش مدرن»): the ring is a box-shadow, not an outline -
   Chromium 85 (Tizen 6.5) paints an outline as a hard rectangle that ignores border-radius. The width is still
   3px gold, and no outline may be drawn on top of it. */
/* 12 Dec 2026 (owner, final recipe): 2px dark belt + 5px gold ring, from the token, nothing else -
   no halo (it repainted and got clipped), no scale, no transition. Any rule that paints after this one
   and replaces the shadow fails here. */
assert.ok(/0 0 0 2px #0A0F1A/.test(ring), "the dark belt under the ring is missing");
assert.ok(/0 0 0 5px (#F5C842|var\(--ab-focus\))/.test(ring), "the gold ring width changed");
assert.ok(/outline: none/.test(ring), "the outline is still drawn beside the ring");
assert.ok(!/0 0 28px/.test(ring), "the halo is back on the ring");
assert.ok(!/scale\(/.test(ring), "a focused element is scaled");

console.log("design-round-6: ok");
