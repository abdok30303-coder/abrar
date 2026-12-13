/* node tests/clock-cc-clear.test.js - two audit items left after the launcher cleanup: (1) clock format is
   clockFormat everywhere, (3) Clear Finished asks first and removes only finished tasks (a missed task stays).
   13 Dec 2026: the Control Center items (2) went with js/controlcenter.js, which left Abrar with the
   launcher's other screens. */
"use strict";
var fs = require("fs"), assert = require("assert");
function src(f) { return fs.readFileSync(__dirname + "/../app/js/" + f, "utf8"); }

/* 1. no reader of the old always-true clock24 is left in a time display */
/* 13 Dec 2026: controlcenter.js was removed with the launcher's screens; weather.js keeps the check. */
["weather.js"].forEach(function (f) {
    var code = src(f).split("\n").filter(function (l) { return /pref\("clock24"\)/.test(l) && !/^\s*\/[*\/]/.test(l); });
    assert.strictEqual(code.length, 0, f + " still reads clock24");
});

var wc = /function clock\(at\) \{[\s\S]*?\n    \}\n/.exec(src("weather.js"))[0];
function wClock(fmt) { return new Function("APL", "sys", wc + "return clock;")({ digits: String }, { pref: function (k) { return k === "clockFormat" ? fmt : (k === "clock24" ? true : null); } })(new Date(2026, 6, 1, 15, 5)); }
assert.strictEqual(wClock("24"), "15:05"); assert.strictEqual(wClock("12"), "3:05 PM", "12-hour even though the old clock24 default is true");
console.log("ok   1: clockFormat is the one clock setting (last-update line)");

/* 2. (removed with js/controlcenter.js: the Control Center is not part of Abrar any more.) */

/* 3. clearFinished: only done tasks; a past-due undone task stays */
var ts = src("tasks.js");
var fin = /    function finishedCount\(\) [^\n]*\n/.exec(ts)[0], clr = /    function clearFinished\(\) \{[\s\S]*?\n    \}\n/.exec(ts)[0];
function mkTasks() { return [{ id: 1, done: true, date: "2026-07-01", time: "10:00" }, { id: 2, done: false, date: "2026-06-30", time: "09:00" }, { id: 3, done: false, date: "2031-01-01", time: "09:00" }, { id: 4, done: true, repeat: "daily" }]; }
var st = { tasks: mkTasks(), saved: 0 };
var api = new Function("st", "recurs", "saveTasks", "var tasks = st.tasks;\n" + fin.replace(/tasks\./g, "tasks.") + clr.replace(/tasks = tasks\.filter/, "tasks = tasks.filter") + "\nreturn { n: finishedCount, clear: function () { var r = clearFinished(); st.tasks = tasks; return r; } };")(st, function (t) { return !!t.repeat; }, function () { st.saved++; });
assert.strictEqual(api.n(), 1, "one finished one-time task (the repeating one does not count)");
assert.strictEqual(api.clear(), 1); assert.deepStrictEqual(st.tasks.map(function (t) { return t.id; }), [2, 3, 4], "the past-due task 2 stays, the done one-time task 1 goes"); assert.strictEqual(st.saved, 1);
assert.strictEqual(api.clear(), 0); assert.strictEqual(st.saved, 1, "nothing removed: nothing saved");
console.log("ok   3a: clearFinished removes only finished tasks; a missed task stays");

var tp = src("tasks-page.js"), cb = /function \(\) \{\s*\/\* v8\.9\.108 \(audit\): a bulk delete[\s\S]*?render\(\);\s*\}/.exec(tp); assert.ok(cb, "page callback");
var log = { toasts: [], cleared: 0, renders: 0 }, clk = 1000000;
var page = new Function("tApi", "APL", "Date", "render", "var clearArmedAt = 0;\nreturn " + cb[0] + ";")(
    function () { return { finishedCount: function () { return log.cnt; }, clearFinished: function () { log.cleared++; return log.cnt; } }; },
    { t: function (s, v) { return v ? s.replace("{n}", v.n) : s; }, toast: function (m) { log.toasts.push(m); } },
    { now: function () { return clk; } }, function () { log.renders++; });
log.cnt = 0; page(); assert.strictEqual(log.cleared, 0); assert.strictEqual(log.toasts.pop(), "Nothing to clear", "nothing finished: says so, no arming");
log.cnt = 3; page(); assert.strictEqual(log.cleared, 0, "first OK only asks"); assert.strictEqual(log.toasts.pop(), "Press OK again to clear 3 finished tasks");
clk += 2000; page(); assert.strictEqual(log.cleared, 1, "second OK within 6 s clears"); assert.ok(/Cleared/.test(log.toasts.pop()));
page(); assert.strictEqual(log.cleared, 1, "after clearing it asks again, no double clear");
clk += 7000; page(); assert.strictEqual(log.cleared, 1, "an old arming (over 6 s) asks again instead of clearing");
console.log("ok   3b: Clear Finished asks first (second OK within 6 s), then clears");
