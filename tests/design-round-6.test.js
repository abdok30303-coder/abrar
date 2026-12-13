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
/* 12 Dec 2026 (owner's decision, not a test being softened): the lit section and the rows beside it must
   be the SAME section at all times - on a TV the highlight is the only proof the viewer has. Design
   round 6 kept the panel until OK to avoid six rebuilds while the arrows crossed the list; the owner
   weighed that against a screen whose only evidence of position was wrong, and chose the panel
   following the cursor. Measured: walking the list now shows المدينة → طريقة الحساب → لغة الواجهة →
   حجم خط الواجهة with the lit section moving with it. */
assert.ok(onFocus.indexOf("render(") !== -1, "the panel must follow the focused section: " + onFocus.replace(/\s+/g, " "));

/* 13 Dec 2026: the bar no longer bails out on one line - it closes the ring (DOWN to the first section, UP
   to the last), so the end marker is the block that opens the bar branch. The list-side assertion below is
   unchanged, and the two new directions are asserted with it. */
var listKeys = block(st, "if (i < ROW0) {", "if (!inRows()) {");
assert.ok(/if \(i !== secIdx\) \{ secIdx = i; render\(i, i\); \}/.test(listKeys),
    "OK on a section must set the section and draw its panel");
assert.ok(/code === down && i === ROW0 - 1/.test(listKeys), "Down on the last section is not handled");
assert.ok(/code === up && i === 0/.test(listKeys), "Up on the first section must enter the bar");
var barKeys = block(st, "if (!inRows()) {", "if (code === up) {");
assert.ok(/if \(code === down\) \{ nav\.focus\(0\)/.test(st), "Down on the bar must return to the first section");
assert.ok(/if \(code === up\) \{ nav\.focus\(ROW0 - 1\)/.test(st), "Up on the bar must go to the last section");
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
/* 13 Dec 2026 (step zero for themes): the belt is a token now - var(--ab-focus-ring-in, #0A0F1A) - so a
   theme can change it. The guard is the same: 2px dark belt, and it must still resolve to a dark colour. */
assert.ok(/0 0 0 2px (#0A0F1A|var\(--ab-focus-ring-in, #0A0F1A\))/.test(ring), "the dark belt under the ring is missing");
assert.ok(/--ab-focus-ring-in:\s*#0A0F1A/.test(css), "and the token it reads still defaults to the same dark");
assert.ok(/0 0 0 5px (#F5C842|var\(--ab-focus\))/.test(ring), "the gold ring width changed");
assert.ok(/outline: none/.test(ring), "the outline is still drawn beside the ring");
assert.ok(!/0 0 28px/.test(ring), "the halo is back on the ring");
assert.ok(!/scale\(/.test(ring), "a focused element is scaled");

console.log("design-round-6: ok");
