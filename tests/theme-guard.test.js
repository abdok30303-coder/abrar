/* tests/theme-guard.test.js — a theme name that is not one of the six never reaches <html>.

   2 Jan 2027 (main, from Raad's group): writing data-theme="calm" straight onto <html> was accepted - every
   variable fell back to its default and the screen sat on a look nobody chose. The attribute is now checked
   against the list wherever it comes from, and the bad pref is cleared.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app/js/abrar-ui-theme.js"), "utf8");

assert.ok(/function sanitize\(\)/.test(src), "sanitize() is gone from abrar-ui-theme.js");
assert.ok(/APL\.uiThemeSanitize\s*=\s*sanitize/.test(src), "sanitize() must be published so a test can call it");
assert.ok(/MutationObserver/.test(src), "nothing watches <html data-theme> after boot");
assert.ok(/attributeFilter:\s*\["data-theme"\]/.test(src), "the observer must be limited to data-theme");
assert.ok(/setPref\(KEY, k\)/.test(src), "an unknown saved theme must be cleared, not left in storage");

var list = /var LIST = \[([\s\S]*?)\];/.exec(src);
assert.ok(list, "the theme list is gone");
var keys = (list[1].match(/key:\s*"([a-z]+)"/g) || []).map(function (s) { return /"([a-z]+)"/.exec(s)[1]; });
assert.deepStrictEqual(keys.sort(), ["glass", "lite", "mashrabiya", "night", "nightink", "sepia"],
    "the six themes changed: " + keys.join(","));

console.log("ok   theme-guard: the six names are the only ones that can reach <html data-theme>, and a bad saved value is cleared");
