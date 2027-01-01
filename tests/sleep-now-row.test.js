/* node tests/sleep-now-row.test.js - «إطفاء الشاشة الآن»: the launcher's Sleep Now, reachable from Abrar.

   1 Jan 2027 (owner, 23 Dec: «زود فيهم كل المميزات دي بلا استثناء»). APL.sys.sleepNow() has been in system.js
   since the launcher and nothing in the app called it: the same shape as «المحراب» before its screen - a working
   function with no door. One row in Settings › «المظهر», and nothing more: no control centre, no timer, because
   the launcher's own row is Sleep Now and nothing else.

   Checked here: the function is still the platform's power key and still exported, the row exists in the
   Appearance list, it calls that function, and a platform refusal is caught instead of thrown. */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
var system = fs.readFileSync(path.join(ROOT, "app", "js", "system.js"), "utf8");
var settings = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-settings.js"), "utf8");

/* 1. the function: the platform's own power key, exported */
assert.ok(/function sleepNow\(\) \{ return remoteKey\("KEY_POWER"\); \}/.test(system), "sleepNow is the platform power key");
assert.ok(/sleepNow: sleepNow/.test(system), "and it is on APL.sys");

/* 2. the row: in Appearance, and it calls that function */
var look = settings.slice(settings.indexOf("function rowsLook()"), settings.indexOf("function rowsFx()"));
assert.ok(look.length > 500, "rowsLook is where the row has to be");
assert.ok(/label: L\("إطفاء الشاشة الآن", "Sleep now"\)/.test(look), "Appearance carries the row");
assert.ok(/APL\.sys\.sleepNow\(\)/.test(look), "and the row calls the function that was unreachable");
assert.ok(/\.catch\(function/.test(look), "a refusal from the platform is caught, not thrown at the viewer");

/* 3. one row, not a control centre: no timer, no second key, nothing else in that block */
var block = look.slice(look.indexOf('label: L("إطفاء الشاشة الآن", "Sleep now")'));
block = block.slice(0, block.indexOf("},") + 2);
assert.ok(!/setTimeout|setInterval|KEY_/.test(block), "the row only asks for the screen to go off now");

/* 4. ten rows now, and the panel scrolls to reach the last one */
assert.ok(/overflow-y: auto/.test(fs.readFileSync(path.join(ROOT, "app", "css", "abrar-settings.css"), "utf8")),
    "the panel scrolls, or the tenth row of «المظهر» would be cut");
assert.ok(/scrollIntoView\(\{ block: "nearest" \}\)/.test(settings), "and the focused row is kept in view");

console.log("ok   Sleep Now has a door: one row in Appearance, and the panel scrolls to it");
