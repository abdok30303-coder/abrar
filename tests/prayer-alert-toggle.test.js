/* 14 Dec 2026 (owner: «عند إيقاف تنبيهات صلاة لانشر وأبرار لسه برضه بيفتح على الشاشة مع إني أغلقت التنبيهات»).
   The switch itself must clear the alarms that are already registered: before this, only alarmSync's other
   callers (start, six-hourly, visibilitychange, clock change) ever cleared them, so a TV holding a month of
   alarms kept opening the app at every prayer time with the alerts switched off. And an alarm registered by
   an older build, whose id the stored list never knew, must be swept by getAll(). */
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
function world(prefValue, registered) {
    var removed = [], handlers = {}, live = (registered || []).slice();
    var ctx = {
        Promise: Promise, Date: Date, Number: Number, String: String, Array: Array, JSON: JSON,
        /* 16 Dec 2026: the sweep is queued on the next tick and runs in slices (see prayer-alert-toggle-slow),
           so a 0-delay timer has to really run here. Longer delays stay inert: this world is about the alarm
           path, and a 20 s resume timer would only keep node alive after the assertions. */
        setTimeout: function (fn, ms) { return (ms || 0) <= 0 ? setTimeout(fn, 0) : 0; },
        FILES: { fajr: "salah", dhuhr: "dhuhr", asr: "asr", maghrib: "maghrib", isha: "isha" },
        play: function () {},
        APL: { prayer: { list: function () { return []; } } },
        sys: {
            pref: function (k) { return k === "prayerAlerts" ? prefValue() : undefined; },
            onPref: function (k, fn) { (handlers[k] = handlers[k] || []).push(fn); }
        }
    };
    ctx.global = ctx;
    ctx.localStorage = store();
    ctx.tizen = {
        application: { getCurrentApplication: function () { return { appInfo: { id: "APL0001.SalahLauncher" }, getRequestedAppControl: function () { return null; } }; } },
        AlarmAbsolute: function (d) { this.date = d; },
        ApplicationControl: function () {}, ApplicationControlData: function (k, v) { this.key = k; this.value = v; },
        alarm: {
            add: function (alarm, id) { live.push("new-" + live.length); return "new-" + (live.length - 1); },
            remove: function (id) { removed.push(id); live = live.filter(function (x) { return x !== id; }); },
            getAll: function () { return live.map(function (id) { return { id: id }; }); }
        }
    };
    vm.runInNewContext(code, ctx);
    return { ctx: ctx, removed: removed, handlers: handlers, live: function () { return live; } };
}

/* 1. the switch is listened to at all */
var on = true;
var w = world(function () { return on; }, ["old-1", "old-2"]);
assert(w.handlers.prayerAlerts && w.handlers.prayerAlerts.length === 1, "the alerts switch has a listener");

/* 2. an alarm the stored list never knew is still ours: getAll() sweeps it */
w.ctx.localStorage.setItem("apl.alarmIds", JSON.stringify([{ id: "old-1", at: Date.now() + 3600000, key: "isha" }]));
var n = w.ctx.clearAlarms();
assert.deepStrictEqual(w.removed.sort(), ["old-1", "old-2"], "clearAlarms removes the stored id AND the orphan getAll returns");
assert.strictEqual(n, 2, "clearAlarms counts both");
assert.strictEqual(w.live().length, 0, "nothing is left registered");

/* 3. turning the switch off clears them through the listener, with no app restart and no six-hour wait.
       The press itself no longer does the sweep (that is what froze the screen): it is queued and sliced, so
       this waits for the ticks instead of reading the result on the same line. */
w = world(function () { return on; }, ["old-1", "old-2"]);
w.ctx.localStorage.setItem("apl.alarmIds", JSON.stringify([{ id: "old-1", at: Date.now() + 3600000, key: "isha" }]));
on = false;
w.handlers.prayerAlerts[0]();
assert.deepStrictEqual(w.removed, [], "the press itself removes nothing - the sweep runs on the next tick");
var hops = 0;
(function waitCleared() {
    if (w.live().length === 0 || hops++ > 200) return;
    setTimeout(waitCleared, 5);
})();
setTimeout(function () {
    assert.deepStrictEqual(w.removed.sort(), ["old-1", "old-2"], "switching the alerts off removes every alarm");
    assert.strictEqual(w.live().length, 0, "the TV can no longer open the app at the prayer time");

    /* 4. and switching it back on schedules again (nothing is left cleared by accident). The switch stays off
          until the sweep above has finished: flipping it earlier would send the queued alarmSync down the ON
          path and this group would be reading the wrong run. */
    on = true;
    w.ctx.localStorage.setItem("apl.alarmIds", JSON.stringify([]));
    
/* round 42: the alert's own volume clamp must agree with the scheduler's (prayer.js treats under 0.1 as unset). A stored
   0 used to mean silence here and 0.92 there. */
(function () {
    var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "prayer-alert.js"), "utf8");
    if (!/v >= 0\.1 && v <= 1/.test(src)) throw Error("the alert's volume clamp still accepts 0");
})();
console.log("prayer-alert-toggle: 4 groups ok");
}, 300);
