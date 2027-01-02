/* tests/no-white-fill.test.js - nothing on the launcher is filled solid white as a state mark.

   Design round 26 (Muse 22): the prayer rows carried a solid white «now»/«next» chip while the row
   itself already carried the state, and the light theme's focused prayer card was filled white too -
   a second, louder answer to "where am I". That rule stands: a focused element is marked by its ring,
   never by a white fill.

   2 Jan 2027 (owner, nav redesign): the white pill on the bottom bar's current item is GONE - the owner
   read it as a blank capsule and replaced it with a 72x8 bar under the word. So the last white fill on
   the launcher is retired, and this test now guards the new shape: the current item must carry no fill
   at all and must carry that bar. The other white in the CSS (the 12px "playing" dot, the tiny status
   dots) is not a fill and stays.
*/
"use strict";
var fs = require("fs"), path = require("path");

var CSS = path.join(__dirname, "..", "app", "css");
var files = fs.readdirSync(CSS).filter(function (f) { return /\.css$/.test(f); });
var all = files.map(function (f) { return fs.readFileSync(path.join(CSS, f), "utf8"); }).join("\n");

var fails = [];
function check(ok, message) { if (!ok) fails.push(message); }
function bodies(sel) {
    var out = [], re = new RegExp("(^|[}\\/\\s])" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}", "g"), m;
    while ((m = re.exec(all))) out.push(m[2]);
    return out;
}
/* 14 Dec 2026: the bar's pill is written as `background: var(--ab-nav-on, #FFFFFF)` - a variable with a white
   fallback - and this test only understood a literal colour, so it failed while the pill on screen was white
   (checked by eye on the 1080 screenshot). A var() whose fallback is white counts as white here. */
var WHITE = /background(-color)?:\s*(#fff\b|#FFFFFF|white\b|rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*1\s*\)|var\([^,)]+,\s*(#fff\b|#FFFFFF|white\b)\s*\))/i;
var TEN = /rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*(0?\.1|\.10)\s*\)/;

[".ab-chip--now", ".ab-chip--next"].forEach(function (sel) {
    var b = bodies(sel);
    check(b.length > 0, sel + " has no rule");
    b.forEach(function (t) {
        check(!WHITE.test(t), sel + " is filled solid white again");
        check(TEN.test(t), sel + " should sit on a 10% white surface");
    });
});

bodies(".theme-light .aplpage--glass .praynext.is-focused").forEach(function (t) {
    check(!WHITE.test(t), "the focused prayer card is filled white again");
});

/* 2 Jan 2027: the white pill is retired. The current item carries no fill, and its mark is a 72x8 bar
   drawn by ::after in the theme's own text colour. */
var cur = bodies(".ah-nav__item.is-current");
check(cur.length > 0, ".ah-nav__item.is-current has no rule");
cur.forEach(function (t) { check(!WHITE.test(t), "the bottom bar's current item is filled white again"); });
check(cur.some(function (t) { return /background:\s*none/.test(t); }), "the current item should carry no fill at all");

var bar = bodies(".ah-nav__item.is-current::after");
check(bar.length > 0, "the current item has no ::after bar");
if (bar.length) {
    var t0 = bar.join(" ");
    check(/width:\s*72px/.test(t0), "the current-item bar should be 72px wide");
    check(/height:\s*8px/.test(t0), "the current-item bar should be 8px tall");
    check(/background:\s*currentColor/.test(t0), "the current-item bar should take the theme's text colour");
}

if (fails.length) { fails.forEach(function (f) { console.log("FAIL " + f); }); process.exit(1); }
console.log("ok: no white fill anywhere, and the current item carries the 72x8 bar");
