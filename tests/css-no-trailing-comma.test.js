/* tests/css-no-trailing-comma.test.js - a declaration list may not end with a comma (round 50).

   Removing one shadow from a box-shadow list left `..., }` behind. That is not a partial list, it is
   an invalid declaration: the browser drops the whole box-shadow, so the element silently loses every
   ring it had, and the engines gate reported "0 CSS structure errors" while it was broken. A trailing
   comma is never intentional, so this fails on the first one.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var dir = path.join(__dirname, "..", "app", "css");
var bad = [];
fs.readdirSync(dir).forEach(function (f) {
    if (!/\.css$/.test(f)) return;
    var src = fs.readFileSync(path.join(dir, f), "utf8");
    var lines = src.split("\n");
    lines.forEach(function (line, i) {
        if (/,\s*[;}]\s*(\/\*.*\*\/\s*)?$/.test(line)) bad.push(f + ":" + (i + 1));
    });
});
assert.deepStrictEqual(bad, [], "declaration ends with a comma, which drops the whole property: " + bad.join(" | "));
console.log("css: 0 trailing commas in declaration lists");
