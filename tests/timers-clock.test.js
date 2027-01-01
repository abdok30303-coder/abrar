/* node tests/timers-clock.test.js - review round 84 (Claude, run against a retyped copy of the scheduler): the three
   ways the shared timer lost or hid its jobs. A fake monotonic timer queue and a wall clock that can jump, because the
   bug is exactly the difference between the two: setTimeout counts real elapsed time, Date.now() is the TV's clock. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "timers.js"), "utf8");

/* ---- fake time: real = what setTimeout counts, wall = Date.now() (can be corrected by the TV) ---- */
var real = 1000000, wall = 1000000, seq = 0, q = [];
function setT(fn, ms) { var id = ++seq; q.push({ id: id, at: real + Math.max(0, ms || 0), fn: fn }); return id; }
function clrT(id) { q = q.filter(function (x) { return x.id !== id; }); }
function advance(ms) {
    var end = real + ms;
    for (;;) {
        var best = null, i;
        for (i = 0; i < q.length; i++) if (q[i].at <= end && (!best || q[i].at < best.at)) best = q[i];
        if (!best) break;
        q = q.filter(function (x) { return x !== best; });
        wall += Math.max(0, best.at - real); real = best.at;
        best.fn();
    }
    wall += Math.max(0, end - real); real = end;
}
var RealDate = Date;
function FD() { return new RealDate(wall); }
FD.now = function () { return wall; };

function boot() {
    var handlers = {}, notes = [];
    function el() { return { style: {}, id: "", textContent: "", parentNode: null, setAttribute: function () {}, appendChild: function () {} }; }
    var win = {
        APL: { lang: "ar", sys: { pref: function (k) { return k === "diagGlitch"; } } },
        APL_ERRLOG: { push: function (k, m) { notes.push(k + " " + m); } },
        document: {
            hidden: false,
            addEventListener: function (t, f) { handlers[t] = f; },
            createElement: function () { return el(); },
            getElementsByTagName: function () { return []; },
            body: { appendChild: function () {} }
        },
        setTimeout: setT, clearTimeout: clrT,
        performance: { memory: null },
        requestAnimationFrame: function () {},
        EventTarget: { prototype: { addEventListener: function () {}, removeEventListener: function () {} } }
    };
    global.APL_ERRLOG = win.APL_ERRLOG;   /* the code reads APL_ERRLOG bare, the way the page has it */
    new Function("window", "Date", src)(win, FD);
    return { win: win, handlers: handlers, notes: notes };
}
function reset() { real = 1000000; wall = 1000000; q = []; }

/* ---- 1. a clock correction backwards must not freeze every job ---- */
reset();
var A = boot(), runs = 0;
A.win.APL.timers.every("tick", 1000, function () { runs++; });
advance(3000);
assert.ok(runs >= 3 && runs <= 4, "a 1 s job in 3 s ran " + runs + " times");
wall -= 3600000;   /* the TV's clock is corrected one hour back */
runs = 0;
advance(10000);
assert.ok(runs >= 9, "after a 1 h backward correction the 1 s job ran " + runs + " times in 10 s (was 0)");

/* ---- 2. a brief hide must not restart a long job's period ---- */
reset();
var B = boot(), longRuns = 0;
B.win.APL.timers.every("halfhour", 1800000, function () { longRuns++; });
/* four hours, with the launcher hidden for a minute every hour (the TV switching away and back) */
for (var c = 0; c < 4; c++) {
    advance(3600000);
    B.win.document.hidden = true; B.handlers.visibilitychange();
    advance(60000);
    B.win.document.hidden = false; B.handlers.visibilitychange();
}
assert.ok(longRuns >= 7, "a 30 min job ran " + longRuns + " times in 4 h with brief hides (was 0)");

/* ---- 3. the loading line: a request that outlives the 20 s safety line must not hide a newer one ---- */
reset();
var C = boot(), n;
C.win.APL.netBusy(true, "A");
advance(21000);                          /* A is still running: the line hides itself, the count stays */
C.win.APL.netBusy(true, "B");
n = C.win.APL.netBusy(false);            /* A finishes late */
assert.strictEqual(n, 1, "A finishing must leave B's count alone, got " + n);
n = C.win.APL.netBusy(false);
assert.strictEqual(n, 0, "B finishing brings the count to 0, got " + n);

/* ---- 4. a bare addEventListener() call is counted (this === undefined in strict mode) ---- */
reset();
var D = boot();
D.win.APL.timers.every("t", 1000, function () {});
advance(1000);                           /* fire() starts the diagnostic wrappers */
var add = D.win.EventTarget.prototype.addEventListener;
add("aplbare", function () {});
D.win.APL.timers.mark();
var lis = (D.notes.filter(function (s) { return /^mark /.test(s); })[0] || "").match(/lis=(\d+)/);
assert.ok(lis && lis[1] === "1", "a bare addEventListener call counted once, got " + (lis ? lis[1] : "none"));

/* ---- 5. the frame diagnostic must not report the time spent hidden as one huge gap ---- */
assert.ok(/else \{\s*rafLast = 0;/.test(src), "rafLast is reset when the launcher goes away");

console.log("ok   timers: a backward clock correction, brief hides, the 20 s loading line, bare listeners, hidden frames");
