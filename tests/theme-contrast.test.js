/* tests/theme-contrast.test.js — four text themes, white by default, and every one of them reads.

   Design round 18 (Muse 12): Auto is gone (it re-rolled the launcher's text colour at every launch),
   four themes stay - white, light gold, deep gold, warm silver - and the rule that matters is that no
   theme may be unreadable on the launcher's surfaces. The old pale glass pane is removed in js/glass.js
   for the same reason, so the surfaces a theme is read on are the screen gradient and the dark widget
   pane. This computes the WCAG ratio of every stop against both and fails under 7:1.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var APP = path.join(__dirname, "..", "app");
var css = fs.readFileSync(path.join(APP, "css", "custom.css"), "utf8");
var safe = fs.readFileSync(path.join(APP, "js", "safe-mode.js"), "utf8");
var system = fs.readFileSync(path.join(APP, "js", "system.js"), "utf8");
var glass = fs.readFileSync(path.join(APP, "js", "glass.js"), "utf8");

/* the two surfaces a themed text is read on: the screen's own gradient (its lightest stop, #0A1020,
   is the worst case) and the dark pane the widgets sit on (the widget's own overlay over a wallpaper) */
var SURFACES = { screen: "#0A1020", glass: "#14181F" };

function lum(hex) {
    var h = hex.replace("#", "");
    var v = [0, 2, 4].map(function (i) {
        var c = parseInt(h.substr(i, 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function ratio(a, b) {
    var la = lum(a), lb = lum(b);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
}

/* ---- 1. four themes, and white is one of them (no gradient class needed) ---- */
var themes = { white: ["#FFFFFF"] };
["goldlight", "golddeep", "silver"].forEach(function (n) {
    var m = new RegExp("body\\.txt-g-" + n + " \\{ ([^}]*) \\}").exec(css);
    assert.ok(m, "theme " + n + " is not defined in custom.css");
    var stops = [];
    (m[1].match(/--g[ms]?[12]:\s*(#[0-9A-Fa-f]{6})/g) || []).forEach(function (d) {
        var c = /(#[0-9A-Fa-f]{6})/.exec(d)[1];
        if (stops.indexOf(c) < 0) stops.push(c);
    });
    assert.ok(stops.length >= 2, "theme " + n + " has fewer than two stops");
    themes[n] = stops;
});
var classes = (css.match(/body\.txt-g-[a-z]+/g) || []).map(function (c) { return c.replace("body.txt-g-", ""); });
assert.deepEqual(classes.slice().sort(), ["golddeep", "goldlight", "silver"],
    "custom.css defines exactly the three gradient themes, found: " + classes.join(", "));

/* ---- 2. every stop of every theme reads at 7:1 on both surfaces ---- */
var fails = [];
Object.keys(themes).forEach(function (name) {
    themes[name].forEach(function (c) {
        Object.keys(SURFACES).forEach(function (s) {
            var r = ratio(c, SURFACES[s]);
            if (r < 7) fails.push(name + " " + c + " on " + s + " = " + r.toFixed(2) + ":1");
        });
    });
});
assert.deepEqual(fails, [], "themes under 7:1: " + fails.join(" | "));

/* ---- 3. Auto is gone, and an old value lands on the nearest theme ---- */
assert.ok(safe.indexOf('"auto"') !== -1, "the legacy map still has to recognise a saved \"auto\"");
assert.ok(!/tc === "auto"/.test(safe), "the Auto resolution is still in safe-mode.js");
assert.ok(!/uiTextAutoLast/.test(safe), "the Auto pool is still in safe-mode.js");
["violetpink", "candy", "cosmic", "lavender"].forEach(function (old) {
    assert.ok(new RegExp(old + ': "white"').test(safe), old + " does not map to white");
});
["ocean", "aurora", "mint", "neon"].forEach(function (old) {
    assert.ok(new RegExp(old + ': "silver"').test(safe), old + " does not map to warm silver");
});
["sunset", "fire"].forEach(function (old) {
    assert.ok(new RegExp(old + ': "golddeep"').test(safe), old + " does not map to deep gold");
});
["rosegold", "gold", "mihrabgold"].forEach(function (old) {
    assert.ok(new RegExp(old + ': "goldlight"').test(safe), old + " does not map to light gold");
});

/* ---- 4. the defaults ---- */
assert.ok(/uiTextColor: "white"/.test(system), "the default text colour is not white");
assert.ok(/mushafNightColor: "white"/.test(system), "the default Mushaf night colour is not white");

/* ---- 5. no pale pane for dark text to sit on ---- */
assert.ok(!/classList\.contains\("theme-light"\)\) \{\s*\/\* A pale veil/.test(glass), "glass.js still builds a pale pane");
assert.ok(!/A pale veil: it lifts a dark picture/.test(glass), "the pale-veil branch is still in glass.js");

/* ---- 6. the two white surfaces keep dark text ---- */
assert.ok(/#1A1405 !important/.test(css), "the white wisdom capsule has no fixed dark text");
assert.ok(/#23201A !important/.test(css), "the Mushaf paper has no fixed dark text");

console.log("theme-contrast: ok  (" + Object.keys(themes).length + " themes, min ratio " +
    Math.min.apply(null, Object.keys(themes).map(function (n) {
        return Math.min.apply(null, themes[n].map(function (c) { return ratio(c, SURFACES.glass); }));
    })).toFixed(2) + ":1 on the glass)");
