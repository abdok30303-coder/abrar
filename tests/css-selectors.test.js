/* node tests/css-selectors.test.js - no CSS rule may be written with an escaped dot.
   A rule typed as "\.hekam-widget {" is not a selector: the browser drops the whole rule silently, so the element
   loses its glass, border, radius, position and padding and the text lands bare in the corner of the screen.
   That is what happened to the launcher's wisdom card in 8.9.276; this reads every stylesheet and refuses it. */
"use strict";
var fs = require("fs"), assert = require("assert"), path = require("path");
var dir = path.join(__dirname, "..", "app", "css");
var bad = [];
fs.readdirSync(dir).filter(function (f) { return /\.css$/.test(f); }).forEach(function (f) {
    fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/).forEach(function (line, i) {
        if (/^\s*\\\./.test(line)) bad.push(f + ":" + (i + 1) + " " + line.trim().slice(0, 40));
        if (/^\s*[a-zA-Z0-9_\-]*\\\./.test(line) && /\{/.test(line)) bad.push(f + ":" + (i + 1) + " " + line.trim().slice(0, 40));
    });
});
assert.deepStrictEqual(bad, [], "escaped selector(s) found: " + bad.join(" | "));

/* and the wisdom card's own rule is a real selector that carries its look */
var css = fs.readFileSync(path.join(dir, "custom.css"), "utf8");
var card = /\n\.hekam-widget \{([\s\S]*?)\n\}/.exec(css);
assert.ok(card, "the wisdom card's rule is written as .hekam-widget (not escaped)");
["position: fixed", "border-radius", "border:", "padding:", "backdrop-filter"].forEach(function (want) {
    assert.ok(card[1].indexOf(want) >= 0, "the card's rule keeps " + want);
});
console.log("ok   every stylesheet selector is real, and the wisdom card keeps its glass, border, radius and padding");
