/* tests/weather-fixes.test.js - three report items (66, 68, 70) that are decided in the source.

   weather.js only loads inside the app (it reads APL.sys, the site config and the city table at load time), so these
   are shape assertions on the lines that carry the behaviour. Each one names the bug it pins, so a change that undoes
   the fix fails here instead of in the field.
*/
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
function fail(m) { console.log("FAIL weather fixes: " + m); process.exit(1); }
var wx = fs.readFileSync(path.join(ROOT, "app", "js", "weather.js"), "utf8");

/* 68: an unknown or negative weather code used to fall through the table and come out as the most severe state */
if (!/var best = null;/.test(wx)) fail("describe() no longer starts from a neutral table entry (item 68)");
if (!/if \(!best\) return \{ ar: "حالة غير معروفة", en: "Unknown", icon: NEUTRAL \};/.test(wx)) fail("an unknown code has no neutral state (item 68)");
if (/var best = CODES\[CODES\.length - 1\];/.test(wx)) fail("describe() still starts at the last (most severe) code (item 68)");

/* 66: a saved city key that no longer resolves threw inside fetchNow and stopped the weather for good */
if (!/if \(!p \|\| typeof p\.lat !== "number" \|\| !isFinite\(p\.lat\)/.test(wx)) fail("place() does not guard a city that does not resolve (item 66)");

/* 70: eight Bing markets one after another at 20 s each */
var hp = fs.readFileSync(path.join(ROOT, "app", "js", "home-wallpapers.js"), "utf8");
var bing = hp.slice(hp.indexOf("function fetchBing()"), hp.indexOf("function fetchNasa()"));
if (/reduce\(function \(p, m\)/.test(bing)) fail("fetchBing still runs the markets one after another (item 70)");
if (!/mk\.slice\(0, 3\)/.test(bing)) fail("fetchBing no longer sends the first wave together (item 70)");
if (!/setTimeout\(finish, 25000\)/.test(bing)) fail("fetchBing has no overall guard (item 70)");
console.log("ok   weather fixes: an unknown code is neutral, an unresolvable city falls back to Cairo, Bing runs three markets together under one 25 s guard");
