/* node tests/diag-perf.test.js - the numbers the owner photographs on his own set.

   owner, 12 Dec 14:10: «أرقامك من المتصفح مش بتطابق تلفزيونه... وسّع شاشة التشخيص (زرار ٠) عشان تبقى
   أداة قياس حقيقية». The panel prints FPS, the worst frame of ten seconds, how many frames went over
   50 ms, and the three slowest operations. The arithmetic is read out of the file and run here with
   synthetic frames, so a wrong FPS or a missed slow frame fails without a television.

   The frames below are synthetic (مُصطنع) on purpose: they are the test's input, not a measurement. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var ROOT = path.join(__dirname, "..");
var src = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-diag-screen.js"), "utf8");
var start = src.indexOf("function summariseFrames(");
assert.ok(start > 0, "summariseFrames is gone from abrar-diag-screen.js");
var i = src.indexOf("{", start), depth = 0, end = i;
for (; i < src.length; i++) { if (src[i] === "{") depth++; else if (src[i] === "}") { depth--; if (!depth) { end = i + 1; break; } } }
var fn = src.slice(start, end);
var summarise = new Function("return " + fn)();

/* sixty frames of 16.7 ms ending at t=10000, plus one 120 ms frame two seconds ago */
var frames = [], t = 10000 - 60 * 16.7;
for (var n = 0; n < 60; n++) { t += 16.7; frames.push({ t: t, dt: 16.7 }); }
frames.push({ t: 8000, dt: 120 });
var r = summarise(frames, [], 10000, function () { return "home"; });
assert.strictEqual(r.seen, 61, "every frame is kept");
assert.ok(r.fps >= 59 && r.fps <= 61, "one second of 16.7 ms frames is about 60 fps, got " + r.fps);
assert.strictEqual(Math.round(r.worst), 120, "the worst frame is the 120 ms one");
assert.strictEqual(r.over50, 1, "exactly one frame went over 50 ms");
assert.strictEqual(r.last3.length, 1, "one slow operation to name");
assert.strictEqual(r.last3[0].name, "home", "a duration with no subject is not a finding");
assert.strictEqual(Math.round(r.last3[0].ms), 120);

/* a browser that hands out no frames must read as idle, not as zero fps */
var none = summarise([], [], 10000, function () { return "home"; });
assert.strictEqual(none.seen, 0);
assert.strictEqual(none.fps, 0);

/* the browser's own long tasks win when it reports them, newest first, three at most */
var tasks = [{ name: "self", ms: 80, at: 1000 }, { name: "self", ms: 140, at: 5000 }, { name: "self", ms: 60, at: 9000 }, { name: "self", ms: 200, at: 2000 }];
var withTasks = summarise(frames, tasks, 10000, function () { return "home"; });
assert.strictEqual(withTasks.last3.length, 3, "three operations, not four");
assert.strictEqual(withTasks.last3[0].ms, 60, "newest first");
assert.strictEqual(withTasks.last3[2].ms, 200, "the three newest, in order");
console.log("ok   diag perf: fps from frames, worst frame, over-50 count, the three slowest, and idle is not zero");
