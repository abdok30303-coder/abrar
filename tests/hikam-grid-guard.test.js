/* 13 Dec 2026 (AI panel, verified in the code): the Wisdom & Sermons grid assumed 19 sections + the random
   tile and placed the random tile at HK_BAR_AT = 7 inside the loop. With seven groups or fewer that tile is
   never built, so `bar` stayed null and `bar.offsetTop` threw before fitAdhkarTiles() ran - the page was
   left half-built and the focus index pointed past the last tile. This builds the real function in a DOM
   with 3 and with 7 sections and with the full 19, and requires it to draw a whole page every time. */
var fs = require("fs"), JSDOM;
/* 14 Dec 2026: the suite treats a missing jsdom as a skip (exit 2), not a failure - this file required it at
   the top, so the release workflow's clean checkout failed here instead of skipping. */
try { JSDOM = require("jsdom").JSDOM; } catch (e) { console.log("SKIP: needs jsdom (npm install jsdom --no-save)"); process.exit(2); }
var src = fs.readFileSync(__dirname + "/../app/js/prayer-page.js", "utf8");
var m = src.match(/function buildHikamHome\(\) \{[\s\S]*?\n    \}/);
if (!m) throw Error("buildHikamHome not found");
/* 14 Dec 2026 (owner, stability gate): the grid now carries a scroll cue, and its helper `moreCue` lives outside
   buildHikamHome - so this test, which runs the function on its own, threw «moreCue is not defined» on 6b81611.
   The cue is a real, measured part of the page (it shows while there is more below and hides at the end), so the
   helper is extracted with the function instead of stubbing it out. */
var mc = src.match(/function moreCue\(host\) \{[\s\S]*?\n    \}/);
if (!mc) throw Error("moreCue not found");
var fn = mc[0] + "\n" + m[0];
function ok(c, msg) { if (!c) throw Error(msg); }

function build(nGroups) {
    var dom = new JSDOM("<!doctype html><html><body></body></html>");
    var document = dom.window.document;
    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
    var bodyEl = el("div"), titleEl = el("h1"), subEl = el("p"), hintEl = el("p");
    var groups = [];
    for (var i = 0; i < nGroups; i++) groups.push({ ar: "قسم" + i, en: "Section " + i, icon: "book" });
    var APL = { lang: "ar", icon: function () { return ""; }, hikam: { groups: groups } };
    var run = new Function("document", "el", "bodyEl", "titleEl", "subEl", "hintEl", "tiles", "mode", "focusIndex",
        "APL", "L", "TX", "dg", "fitAdhkarTiles", "HK", "openHikamFor", "loadFail", "render", "HK_BAR_AT",
        fn + "\nbuildHikamHome();\nreturn { tiles: tiles.length, focusIndex: focusIndex, filled: tiles.every(function (t) { return t.el && t.run; }) };");
    return run(document, el, bodyEl, titleEl, subEl, hintEl, [], "hikam-home", 7, APL,
        function (a, b) { return a; }, function (s) { return s; }, function (x) { return String(x); },
        function () {}, function (s) { return s; }, function () {}, function () {}, function () {}, 7);
}

/* three sections: the random tile is not built at all, the page still draws, the focus is on a real tile */
var r3 = build(3);
ok(r3.tiles === 3, "3 sections draw 3 tiles, got " + r3.tiles);
ok(r3.filled, "every tile has a run()");
ok(r3.focusIndex >= 0 && r3.focusIndex < r3.tiles, "the focus is on a tile that exists, got " + r3.focusIndex);

/* exactly seven: the random tile is placed at index 7, so seven sections never reach it - no tile, no throw */
var r7 = build(7);
ok(r7.tiles === 7, "7 sections draw 7 tiles (the random tile needs an 8th slot), got " + r7.tiles);
ok(r7.focusIndex >= 0 && r7.focusIndex < r7.tiles, "the focus is on a tile that exists, got " + r7.focusIndex);

/* the full library: unchanged - the random tile is in the grid and the focus is on it */
var r19 = build(19);
ok(r19.tiles === 20, "19 sections + the random tile = 20, got " + r19.tiles);
ok(r19.focusIndex === 7, "with the full library the focus stays on the random tile at 7, got " + r19.focusIndex);

console.log("PASS: hikam grid: a short section list draws a whole page instead of throwing, and the focus stays on a real tile");
