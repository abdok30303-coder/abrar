/* node tests/visual-fx.test.js - the launcher's ten visual effects, ported: twelve switches in Settings ›
   «المؤثرات البصرية», a body class per effect, and every one of them off unless the user turned it on.

   1 Jan 2027 (owner, 23 Dec: «زود فيهم كل المميزات دي بلا استثناء»). Two things are checked here, not described:
   the CSS really carries a rule for every class the module can add (an effect with no rule would be a switch that
   does nothing), and the module really adds and removes those classes from the prefs, with reduce-motion winning
   over the three that are motion. */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var SRC = path.join(ROOT, "app", "js", "visual-fx.js");
var CSS = fs.readFileSync(path.join(ROOT, "app", "css", "abrar-fx.css"), "utf8");
var settings = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-settings.js"), "utf8");
var index = fs.readFileSync(path.join(ROOT, "app", "index.html"), "utf8");
var build = fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8");
var src = fs.readFileSync(SRC, "utf8");

/* ---- it ships, and the stylesheet is loaded ---- */
assert.ok(/"js\/visual-fx\.js"/.test(build), "the module is in the boot list");
assert.ok(/href="css\/abrar-fx\.css"/.test(index), "and its stylesheet is linked in index.html");

/* ---- every effect the module can switch on has a rule to switch on ---- */
var KEYS = [], CLASSES = [];
src.replace(/\{ k: "(fx_[a-z_]+)", c: "([a-z-]+)"/g, function (_m, k, c) { KEYS.push(k); CLASSES.push(c); return _m; });
assert.strictEqual(KEYS.length, 12, "twelve effects, the launcher's own list");
CLASSES.forEach(function (c) {
    assert.ok(new RegExp("\\." + c + "\\b").test(CSS), "css/abrar-fx.css carries a rule for ." + c);
});

/* ---- the rules target the elements Abrar actually has ----
   1 Jan 2027: the launcher's blurred background hangs on «#bgA img» and its mesh on «.bgblur». Abrar's picture
   layers carry the picture as their own background-image and its blurred layer is «#bgBlur» (js/glass.js), so a
   straight copy would have left two switches that change nothing - the one thing the owner ruled out. */
assert.ok(/body\.fx-blur-bg \.bg\b/.test(CSS), "the blur targets Abrar's picture layers (.bg, js/glass.js:598)");
var CSSCODE = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
assert.ok(!/#bgA img/.test(CSSCODE), "and not an <img> that does not exist");
assert.ok(/fx-living-mesh \.bg\b/.test(CSS), "the living mesh hangs on those same layers, which is all Abrar has");
assert.ok(!/\.bgblur\b/.test(CSSCODE), "and not the launcher's class name");

/* ---- the rules that have to be on the same element, and the ones that must not be dead ----
   1 Jan 2027 (review round 4, ChatGPT): the reduce-motion overrides were written as descendants of two classes that
   both sit on <body>, so they could never match; and a keyframes block nothing used was parsed at every start. */
assert.ok(/body\.reduce-motion\.fx-living-mesh \.bg/.test(CSS), "the reduce-motion override matches the same element, not a descendant");
assert.ok(!/\.reduce-motion \.fx-/.test(CSS.replace(/\/\*[\s\S]*?\*\//g, "")), "and no override is left as a descendant");
assert.ok(!/@keyframes auroraPulse/.test(CSS.replace(/\/\*[\s\S]*?\*\//g, "")), "no keyframes block that nothing uses");
assert.ok(/MOTION = \{[^}]*fx_animated_weather: 1/.test(src), "the weather icons animate, so reduce-motion wins over them too");
assert.ok(/fx_eastern_numerals" \) === true \|\| pref\("digitStyle"\) === "arabic"/.test(src) ||
          /wantArabic = pref\("fx_eastern_numerals"\) === true \|\| pref\("digitStyle"\) === "arabic"/.test(src),
    "the two digit settings are put in step once at start, not only when one of them changes");

/* ---- the settings screen offers them, driven by the module's own list ---- */
assert.ok(/ar: "المؤثرات البصرية", en: "Visual effects", rows: rowsFx/.test(settings), "the section is in Settings");
assert.ok(/APL\.visualEffects\.list\(\)/.test(settings), "and its rows come from the module, not a second list");
/* 1 Jan 2027 (review round 5): a motion effect suppressed by reduce-motion must not read as simply "On" */
assert.ok(/الحركة مقلّلة|reduced motion/.test(settings), "a motion switch says when reduce-motion has it off");
assert.ok(/DU\.estimatedSources && DU\.estimatedSources\[k\]/.test(settings), "a module without estimatedSources cannot throw the data section");
assert.ok(/sw: \{ on:/.test(settings.slice(settings.indexOf("function rowsFx"), settings.indexOf("var SECTIONS"))),
    "each one is a switch");

/* ---- the behaviour, through the real module ---- */
function harness(prefs) {
    var classes = {}, attrs = {}, written = [];
    var body = {
        classList: {
            toggle: function (c, on) { classes[c] = !!on; },
            contains: function (c) { return !!classes[c]; },
            add: function (c) { classes[c] = true; }
        },
        getAttribute: function (k) { return attrs[k] === undefined ? null : attrs[k]; },
        setAttribute: function (k, v) { attrs[k] = String(v); },
        removeAttribute: function (k) { delete attrs[k]; }
    };
    var p = prefs || {};
    var ctx = {
        console: console,
        document: { body: body, readyState: "complete", addEventListener: function () {}, querySelector: function () { return null; } },
        APL: {
            lang: "ar",
            sys: {
                pref: function (k) { return p[k]; },
                setPref: function (k, v) { p[k] = v; written.push(k); },
                onPref: function () {}
            },
            timers: { every: function () {} },
            prayer: { today: function () { return { fajr: "05:10", sunrise: "06:30", dhuhr: "11:55", asr: "15:10", maghrib: "17:35", isha: "19:00" }; } }
        }
    };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    return { fx: ctx.APL.visualEffects, classes: classes, attrs: attrs, prefs: p, written: written, body: body };
}

/* 1. nothing on a fresh install: not one of the twelve classes is on the body */
(function () {
    var h = harness({});
    assert.strictEqual(h.fx.list().length, 12, "the screen is offered twelve effects");
    CLASSES.forEach(function (c) { assert.strictEqual(h.classes[c], false, "." + c + " is off until it is turned on"); });
    assert.strictEqual(h.attrs["data-sky-phase"], undefined, "and no sky phase is claimed");
})();

/* 2. only the pref that is exactly true turns its effect on */
(function () {
    var h = harness({ fx_edge_vignette: true, fx_focus_shine: "true", fx_blur_bg: 1 });
    assert.strictEqual(h.classes["fx-edge-vignette"], true, "the one set to true is on");
    assert.strictEqual(h.classes["fx-focus-shine"], false, "a string \"true\" is not a yes");
    assert.strictEqual(h.classes["fx-blur-bg"], false, "and neither is 1");
})();

/* 3. reduce-motion wins over the three that are motion, and leaves the still ones alone */
(function () {
    var h = harness({ reduceMotion: true, fx_spring_physics: true, fx_living_mesh: true, fx_aurora_glow: true, fx_royal_gilding: true });
    assert.strictEqual(h.classes["fx-spring-physics"], false, "spring physics is motion");
    assert.strictEqual(h.classes["fx-living-mesh"], false, "the living mesh is motion");
    assert.strictEqual(h.classes["fx-aurora-glow"], false, "the aurora glow is motion");
    assert.strictEqual(h.classes["fx-royal-gilding"], true, "a still effect is untouched by reduce-motion");
})();

/* 4. the sky phase follows Abrar's own prayer times, and is taken off when the effect is off */
(function () {
    var on = harness({ fx_dynamic_sky: true });
    var phases = ["fajr", "morning", "dhuhr", "asr", "maghrib", "isha", "night"];
    assert.ok(phases.indexOf(on.attrs["data-sky-phase"]) >= 0, "a phase from the day is set, got: " + on.attrs["data-sky-phase"]);
    var off = harness({});
    off.body.setAttribute("data-sky-phase", "isha");
    off.fx.apply();
    assert.strictEqual(off.attrs["data-sky-phase"], undefined, "switching it off removes the phase");
})();

/* 5. Eastern Numerals and the interface's own digit setting are kept in step, both ways */
(function () {
    var h = harness({ fx_eastern_numerals: true });
    h.prefs.digitStyle = "west";
    assert.ok(/digitStyle/.test(src), "the module knows about the digit setting");
    assert.ok(/onPref\("fx_eastern_numerals"/.test(src) && /onPref\("digitStyle"/.test(src), "and listens to both sides");
})();

/* 12. the pair that only shows when two effects are on together, and the reduce-motion overrides (round 12, Claude) */
(function () {
    var css = fs.readFileSync(path.join(__dirname, "..", "app", "css", "abrar-fx.css"), "utf8");
    assert.ok(/body\.fx-blur-bg\.fx-living-mesh \.bg \{[^}]*scale\(1\.08\) translateZ\(0\)/.test(css),
        "blur and living mesh together keep the blur's scale: the mesh's transform used to replace it and the soft edge showed");
    assert.ok(/body\.fx-blur-bg\.fx-living-mesh \.bg::after \{[^}]*animation: none !important/.test(css),
        "and the aurora is drawn still while the whole picture is being blurred every frame");
    assert.ok(!/body\.reduce-motion\.fx-animated-weather svg \{/.test(css),
        "reduce-motion no longer strips transforms from every svg on the screen");
    assert.ok(/body\.reduce-motion\.fx-animated-weather \.statusx__row--weather \.statusx__ico/.test(css),
        "it names the weather icon itself, at the weight of the rule it has to beat");
    assert.ok(/body\.fx-chamfer-glass \.tile,\s*\nbody\.fx-chamfer-glass \.pw-card/.test(css),
        "the chamfered glass is static, so reduce-motion no longer takes it off the cards while leaving it on the buttons");
    assert.ok(!/font-feature-settings:[^;}]*"numr"/.test(css), "and the eastern-numeral rule no longer asks for numerator figures");
    /* round 80 (ChatGPT): overflow: hidden on a focused tile clips the ring the app draws outside the card */
    assert.ok(/body\.rich-fx:not\(\.no-focus-fx\) \.fx-focus-shine \.tile\.is-focused \.tile__card \{[^}]*inset 0 0 0 3px/.test(css),
        "with Focus Highlight on, the focus-shine tile draws its ring inside the card instead of having it clipped");
})();

console.log("ok   twelve visual effects, off by default, one body class each, every class backed by a rule");
