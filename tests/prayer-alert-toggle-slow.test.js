/* 16 Dec 2026 (owner: «لما اضغط عدم تفعيل التنبيهات في ابرار بيقوم معلق»).
   Switching the adhan alert off froze the app. A month of alarms is about 150 of them (ALARM_DAYS x five
   prayers), every remove() is a call out of the web process, and the sweep ran inside the switch's own
   handler - so the settings screen could not repaint until the last alarm was gone.

   This test stands a slow alarm manager in for the TV's (2ms per remove, 150 alarms) and asserts what the
   screen needs:
     1. the pref listener returns at once and does its work on a later tick (the switch can paint)
     2. nothing is removed inline, so no frame is spent inside the press
     3. the removals are spread over more than one tick (a slice, not one long loop)
     4. no single tick is busy longer than the slice budget plus one remove
     5. every alarm is gone at the end, and the stored list with it
*/
var assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "prayer-alert.js"), "utf8");
var a = src.indexOf("/* ============================================================\n       v8.9.121: the prayer alert");
var b = src.indexOf("/* v8.9.121: end of the alarm path */");
assert(a > 0 && b > a, "alarm block found");
var code = src.slice(a, b) + "\nthis.alarmSync = alarmSync; this.clearAlarms = clearAlarms;";

function store() {
    var m = {};
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
             setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
}
function busy(ms) { var t = Date.now(); while (Date.now() - t < ms) {} }

var COUNT = 150, COST = 2;
var tick = 0, ticks = [], removed = [], slow = [];
var live = [];
for (var q = 0; q < COUNT; q++) live.push("a" + q);

var handlers = {}, on = true;
function tickClock() { tick++; ticks.push(Date.now()); }
var ctx = {
    Promise: Promise, Date: Date, Number: Number, String: String, Array: Array, JSON: JSON,
    setTimeout: function (fn) { return setTimeout(function () { tickClock(); fn(); }, 0); },
    FILES: { fajr: "salah", dhuhr: "dhuhr", asr: "asr", maghrib: "maghrib", isha: "isha" },
    play: function () {},
    APL: { prayer: { list: function () { return []; } } },
    sys: {
        pref: function (k) { return k === "prayerAlerts" ? on : undefined; },
        onPref: function (k, fn) { (handlers[k] = handlers[k] || []).push(fn); }
    }
};
ctx.global = ctx;
ctx.localStorage = store();
ctx.tizen = {
    application: { getCurrentApplication: function () { return { appInfo: { id: "APL0001.Abrar" }, getRequestedAppControl: function () { return null; } }; } },
    AlarmAbsolute: function (d) { this.date = d; },
    ApplicationControl: function () {}, ApplicationControlData: function () {},
    alarm: {
        add: function () { return "new"; },
        remove: function (id) {
            busy(COST);
            removed.push({ id: id, tick: tick });
            live = live.filter(function (x) { return x !== id; });
        },
        getAll: function () { return live.map(function (id) { return { id: id }; }); }
    }
};
vm.runInNewContext(code, ctx);

assert(handlers.prayerAlerts && handlers.prayerAlerts.length === 1, "the alerts switch has a listener");

/* the switch is turned off: the press itself must not do the sweep */
ctx.localStorage.setItem("apl.alarmIds", JSON.stringify([]));
on = false;
var t0 = Date.now();
handlers.prayerAlerts[0]();
var pressMs = Date.now() - t0;

assert(pressMs < 30, "the press returned in " + pressMs + "ms, so the screen can paint (budget 30ms)");
assert.strictEqual(removed.length, 0, "nothing is removed inline: the sweep is queued, not run in the press");

/* let the queued slices run to the end */
var guard = 0;
(function wait() {
    if (live.length === 0 || guard++ > 400) return;
    setTimeout(wait, 5);
})();

setTimeout(function () {
    assert.strictEqual(live.length, 0, "every alarm is gone at the end (left: " + live.length + ")");
    assert.strictEqual(removed.length, COUNT, "each of the " + COUNT + " alarms was removed once");
    assert.strictEqual(ctx.localStorage.getItem("apl.alarmIds"), null, "the stored list is cleared with them");

    var usedTicks = {};
    removed.forEach(function (r) { usedTicks[r.tick] = 1; });
    assert(Object.keys(usedTicks).length > 1,
        "the removals are spread over more than one tick, not one long loop (ticks used: " + Object.keys(usedTicks).length + ")");

    /* no single tick may be busy longer than the slice budget plus the one remove that crossed it */
    for (var i = 1; i < ticks.length; i++) {
        var busyMs = ticks[i] - ticks[i - 1];
        if (busyMs > 40) slow.push(busyMs);
    }
    assert.strictEqual(slow.length, 0, "no tick was busy longer than 40ms (saw " + JSON.stringify(slow) + ")");

    console.log("prayer-alert-toggle-slow: press " + pressMs + "ms, " + COUNT + " alarms cleared over " +
        Object.keys(usedTicks).length + " ticks, longest tick under 40ms");
}, 900);
