/* node tests/lite-default-theme.test.js - the default look, and the looks that are still there.

   Owner 17 Dec 2026 (morning): «خلي الثيم الافتراضي يكون ثيم خفيف مش زجاجي تقيل وسيب باقي الثيمات اختيارية» - the
   new install opened on «خفيف» and every other look stayed optional.
   Owner 17 Dec 2026 (evening), after asking Claude to decide the new-install defaults: the default is
   «حبر الليل» nightink (one accent on a dark ground: ivory 16.51:1, copper 7.93:1, white text). That is the
   later decision, so the two assertions below name nightink now; «خفيف» is still in the list and still
   reachable, and a TV that was already set up keeps the look it has been seeing.

   The blur count is a stylesheet fact here, not a rendering one: the theme must declare no backdrop-filter and
   no blur filter at all, so no element on any screen can inherit one from it. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var ROOT = path.join(__dirname, "..");
function read(p) { return fs.readFileSync(path.join(ROOT, p), "utf8"); }

var themeJs = read("app/js/abrar-ui-theme.js");
var css = read("app/css/abrar-themes.css");
var sys = read("app/js/system.js");

/* 1. the look exists, and the five that shipped before are all still there */
["glass", "mashrabiya", "night", "sepia", "nightink", "lite"].forEach(function (k) {
    assert.ok(themeJs.indexOf('key: "' + k + '"') > -1, "the theme list lost " + k);
    assert.ok(css.indexOf('html[data-theme="' + k + '"]') > -1, "css/abrar-themes.css has no block for " + k);
});

/* 2. it is the default for a prefs file that names no theme */
assert.ok(/return String\(\(s && s\.pref\(KEY\)\) \|\| "nightink"\)/.test(themeJs), "the theme default is not «حبر الليل» (nightink)");
assert.ok(/if \(!known\(k\)\) k = "nightink";/.test(themeJs), "an unknown saved value does not land on «حبر الليل»");

/* 3. an install that was already here keeps what it had */
assert.ok(/if \(prefsWereThere && prefs\.uiTheme === undefined\) prefs\.uiTheme = "glass";/.test(sys),
    "an existing install without a saved theme is not pinned to the look it has been seeing");

/* 4. the look itself: no backdrop-filter, no blur filter, one shadow */
var block = /html\[data-theme="lite"\] \{([\s\S]*?)\n\}/.exec(css);
assert.ok(block, "the «lite» theme block was not found");
assert.equal(/backdrop-filter\s*:\s*blur/.test(block[1]), false, "the «lite» theme asks for a backdrop blur");
assert.equal(/filter\s*:\s*blur/.test(block[1]), false, "the «lite» theme asks for a blur filter");
var sh = /--ab-shadow:\s*([^;]+);/.exec(block[1]);
assert.ok(sh, "the «lite» theme has no --ab-shadow");
assert.ok(sh[1].split(/,(?![^(]*\))/).length <= 2, "the «lite» theme's shadow is a stack: " + sh[1].trim());
/* and the global rule that keeps any other rule from adding one back */
assert.ok(/html\[data-theme="lite"\] \*,\s*\nhtml\[data-theme="lite"\] \*::before,\s*\nhtml\[data-theme="lite"\] \*::after \{[\s\S]*?backdrop-filter: none !important;/.test(css),
    "nothing neutralises a backdrop-filter on the «lite» theme");

console.log("ok   lite theme: the default for a new install, the five glass looks still listed, no blur in the look itself");
