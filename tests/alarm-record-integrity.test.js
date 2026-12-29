/* The alarm record must never forget an alarm that may still be registered, and must never answer
   "already right" for an id the system does not have.

   Owner's order, 29 Dec 2026, from the launcher's alert work: a failed remove has to leave the record
   saying "this alarm may still exist" so the next sync retries it, and the "already there" test has to
   consult tizen.alarm.getAll() rather than the local record alone - a record id the system lost answered
   "already right" and skipped the add, which is a prayer with no alert. A confirmation read that throws
   is "I do not know", never "it is gone".

   Four cases, one assertion group each:
     A. A.remove throws in clearAlarms -> the id stays in apl.alarmIds.
     B. A record id that getAll() does not return -> the add runs anyway.
     C. getAll() throws -> the id is kept and marked unverified, nothing is recorded as removed.
     D. A.remove throws while the sync drops a stale alarm -> the id stays in apl.alarmIds.
*/
"use strict";
var assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "prayer-alert.js"), "utf8");
var a = src.indexOf("/* ============================================================\n       v8.9.121: the prayer alert with another app");
var b = src.indexOf("/* v8.9.121: end of the alarm path */");
assert(a > 0 && b > a, "the alarm block is found in prayer-alert.js");
var code = src.slice(a, b) +
    "\nthis.alarmSync = alarmSync; this.alarmSyncSystem = alarmSyncSystem; this.clearAlarms = clearAlarms;" +
    "\nthis.alarmList = alarmList; this.alarmState = alarmState;";

function store() {
    var m = {};
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
             setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
}
/* opts.list: what APL.prayer.upcoming() answers; opts.record: the stored apl.alarmIds;
   opts.sysIds: what getAll() returns (array of ids) - opts.getAllThrows: it throws;
   opts.removeThrows: A.remove throws. */
function world(opts) {
    var added = [], removed = [], getAllCalls = 0;
    var ctx = {
        Promise: Promise, Date: Date, Number: Number, String: String, Array: Array, JSON: JSON, Math: Math,
        setTimeout: function () { return 0; },
        FILES: { fajr: "salah", dhuhr: "dhuhr", asr: "asr", maghrib: "maghrib", isha: "isha" },
        play: function () {},
        APL: { prayer: { upcoming: function () { return opts.list || []; },
                         list: function () { return opts.list || []; } } },
        sys: { pref: function () { return opts.alerts; } }
    };
    ctx.global = ctx;
    ctx.localStorage = store();
    if (opts.record) ctx.localStorage.setItem("apl.alarmIds", JSON.stringify(opts.record));
    ctx.tizen = {
        application: { getCurrentApplication: function () { return { appInfo: { id: "abrarsalah.Abrar" } }; } },
        AlarmAbsolute: function (d) { this.date = d; },
        ApplicationControl: function (op, uri, cat, extra, data) { this.data = data || []; },
        ApplicationControlData: function (k, v) { this.key = k; this.value = v; },
        alarm: {
            add: function (alarm, id, ac) { added.push({ alarm: alarm, ac: ac }); return "new-" + added.length; },
            remove: function (id) { if (opts.removeThrows) throw new Error("remove refused"); removed.push(id); },
            getAll: function () {
                getAllCalls++;
                if (opts.getAllThrows) throw new Error("getAll refused");
                return (opts.sysIds || []).map(function (id) { return { id: id }; });
            }
        }
    };
    vm.runInNewContext(code, ctx);
    return { ctx: ctx, added: added, removed: removed, getAllCalls: function () { return getAllCalls; } };
}
function rec(w) {
    try { return JSON.parse(w.ctx.localStorage.getItem("apl.alarmIds") || "[]"); } catch (e) { return []; }
}
function ids(list) {
    return (list || []).map(function (e) { return typeof e === "string" ? e : (e && e.id); }).filter(Boolean);
}
function at(mins) { return new Date(Date.now() + mins * 60000); }

var fails = 0;
function ok(cond, msg) { if (!cond) { console.log("FAIL " + msg); fails++; } }

var when = at(90), whenMs = when.getTime();

/* A. clearAlarms, remove throws: the record still says the alarm may exist */
(function () {
    var w = world({ record: [{ id: "a1", at: whenMs, key: "isha" }], removeThrows: true, sysIds: ["a1"] });
    w.ctx.clearAlarms();
    ok(ids(rec(w)).indexOf("a1") >= 0, "A: a remove that throws keeps the id in apl.alarmIds");
})();

/* B. the record says the alarm is there, the system says it is not: the add must run */
(function () {
    var w = world({ record: [{ id: "ghost", at: whenMs, key: "isha" }], sysIds: [],
                    list: [{ key: "isha", at: when }] });
    return w.ctx.alarmSyncSystem().then(function () {
        ok(w.added.length === 1, "B: an id the system does not have is not 'already right' - the alarm is added");
        ok(ids(rec(w)).indexOf("ghost") < 0, "B: the ghost id leaves the record once the system denies it");
        ok(w.getAllCalls() > 0, "B: the answer came from tizen.alarm.getAll()");
    });
})();

/* C. the confirmation read throws: keep the id, mark it unverified, record nothing as removed */
(function () {
    var w = world({ record: [{ id: "keepme", at: whenMs, key: "isha" }], getAllThrows: true,
                    list: [{ key: "isha", at: when }] });
    return w.ctx.alarmSyncSystem().then(function () {
        ok(ids(rec(w)).indexOf("keepme") >= 0, "C: a read that throws keeps the id instead of treating it as gone");
        ok(w.removed.length === 0, "C: nothing is removed on a read that throws");
        var e = (rec(w) || []).filter(function (x) { return x && x.id === "keepme"; })[0] || {};
        ok(e.verified === false, "C: the kept id is marked unverified");
    });
})();

/* D. the sync drops a stale alarm and the remove throws: the id stays for the next sync to retry */
(function () {
    var past = at(-600).getTime();
    var w = world({ record: [{ id: "stale", at: past, key: "fajr" }], removeThrows: true, sysIds: ["stale"],
                    list: [{ key: "isha", at: when }] });
    return w.ctx.alarmSyncSystem().then(function () {
        ok(ids(rec(w)).indexOf("stale") >= 0, "D: a stale alarm whose remove throws stays in apl.alarmIds");
    });
})();

Promise.resolve().then(function () {
    if (fails) process.exit(1);
    console.log("ok   alarm-record-integrity: a failed remove keeps its id, getAll decides 'already there', a failed read keeps the id unverified");
});
