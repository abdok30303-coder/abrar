/* tests/mihrab-palette.test.js — the Living Mihrab keeps one palette and one date line.

   Design round 17 (Muse 11): the launcher's text colour ("Auto", which picked a different gradient every
   launch) painted the Mihrab's clock, place, countdown and prayer row in that gradient - purple on the
   owner's TV - and the Mihrab's own gold/white was gone. Its countdown read «#fff4d2» instead of white,
   and its date line read «السبت · ٣ رجب ١٤٤٨ هـ» while every top bar read «•» and «٣ رجب ١٤٤٨هـ».
   These assertions hold the three things Muse named.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var APP = path.join(__dirname, "..", "app");
var css = fs.readFileSync(path.join(APP, "css", "custom.css"), "utf8");
var ambient = fs.readFileSync(path.join(APP, "js", "ambient.js"), "utf8");
var system = fs.readFileSync(path.join(APP, "js", "system.js"), "utf8");

/* 1. the theme cannot paint the mihrab: the override comes last and it is !important */
["amb__clk", "amb__d", "amb__place", "amb__nk", "amb__nm", "amb__pn", "amb__pt", "amb__tn", "amb__nt", "amb__ap", "amb__c"].forEach(function (cls) {
    var re = new RegExp("\\.saver\\.is-mihrab \\.amb__(?![a-z])[^{]*\\." + cls + "\\b");
    var idx = css.search(new RegExp("\\.saver\\.is-mihrab[^{}]*\\." + cls + "[\\s,{][^{]*\\{"));
    assert.ok(idx > -1, "no .saver.is-mihrab rule restores ." + cls + " - the gradient theme would paint the mihrab again");
});
var override = css.slice(css.indexOf(".saver.is-mihrab .amb__place"));
assert.ok(override.length > 0, "the mihrab override block is missing from custom.css");
assert.ok(/background-image:\s*none\s*!important/.test(override), "the gradient paint is not cleared with !important");
assert.ok(/-webkit-text-fill-color:\s*currentColor\s*!important/.test(override), "the text fill is not handed back to the colour");
assert.ok(/\.saver\.is-mihrab \.amb__rfg \{ stroke: url\(#ambGold\) !important; \}/.test(override), "the countdown ring keeps the theme's stroke");

/* 2. the countdown digits are white, weight 700 */
var c = /\.amb__c \{ font-size: 50px; font-weight: (\d+); color: (#[0-9A-Fa-f]{6}); \}/.exec(css);
assert.ok(c, ".amb__c rule not found");
assert.equal(c[1], "700", "the countdown digits are weight 700");
assert.equal(c[2].toUpperCase(), "#FFFFFF", "the countdown digits are white, got " + c[2]);

/* 3. the mihrab's date line: «السبت • ٣ رجب ١٤٤٨هـ», from the same formatter as every top bar */
var line = /setV\(elD, "textContent",[^;]*;/.exec(ambient);
assert.ok(line, "the mihrab date line is not found in ambient.js");
assert.ok(/\\u2022|\u2022/.test(line[0]), "the mihrab date line must use the «•» separator: " + line[0]);
assert.ok(!/\\u00B7|\u00B7/.test(line[0]), "the mihrab date line still uses the old «·» separator");
assert.ok(/APL\.abrarChrome\.barParts\)/.test(ambient), "the mihrab date line must read barParts(), not its own hijri");

/* 4. white is the default text colour (design round 18 took it from gold to white), and a saved
   "auto" is migrated once per profile instead of re-rolling the theme at every launch */
assert.ok(/uiTextColor: "white"/.test(system), "the default launcher text colour is not white");
assert.ok(/migTextColorDefault/.test(system), "no one-time migration for a saved \"auto\"");
assert.ok(/if \(tpp\.uiTextColor === "auto"/.test(system), "the migration does not move a saved \"auto\"");

console.log("mihrab-palette: ok  (one palette, white digits, «•» date line, gold default)");
