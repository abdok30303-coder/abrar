/* node tests/card-source.test.js - the card's source screen: one screen with the citation, and a link only
   where a phone can actually read the page (an ayah's pack url is an API endpoint, not a page). */
"use strict";
var fs = require("fs"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "card-source.js"), "utf8");
var fails = 0, n = 0;
function ok(c, m) { n++; if (!c) { fails++; console.log("FAIL " + m); } }
ok(/APL\.cardSource\s*=/.test(src), "registers APL.cardSource");
ok(/registerScreen\("cardSource"/.test(src), "registers as a screen so Back closes it");
ok(/APL\.qr\.canvas\(link, 260\)/.test(src), "the QR is built from the link, not from the raw entry url");
ok(/if \(!e \|\| e\.type === "ayah"\) return null;/.test(src), "an ayah carries no external link");
ok(/entry\.label_ar/.test(src) && /entry\.label_latin/.test(src), "the source label follows the interface language");
ok(/detailLine\(entry\)/.test(src), "one detail line under the title, not three lines saying the same thing");
ok(/e\.type === "ayah"[\s\S]{0,220}الآية /.test(src), "an ayah's second line is its verse number");
ok(/e\.type === "hadith"[\s\S]{0,220}\!\/\^حديث\//.test(src), "a hadith's second line is the book, without the number again");
ok(/source_name/.test(src), "a wisdom falls back to its author");
ok(/ab-cardsrc__url/.test(src), "the short link is shown as text too");
var css = fs.readFileSync(path.join(__dirname, "..", "app", "css", "abrar-screens.css"), "utf8");
ok(/\.ab-cardsrc__url[\s\S]{0,200}var\(--ab-card-link/.test(css), "the link uses the theme's card-link colour");
var build = fs.readFileSync(path.join(__dirname, "..", "app", "js", "build.js"), "utf8");
ok(/"js\/card-source\.js"/.test(build), "the screen is in the build manifest");
console.log(fails ? (fails + " FAILED of " + n) : "ok   card source screen: link only where a phone can read the page");
process.exit(fails ? 1 : 0);
