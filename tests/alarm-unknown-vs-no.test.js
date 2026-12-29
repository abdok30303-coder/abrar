/* "I do not know" is not "no".

   Owner's order, 29 Dec 2026, after the launcher shipped 8.9.375:
   1. A getAll() that comes back non-empty with no ids at all is not an empty system. Abrar read it as one:
      sysIds became {} (truthy), every id in the record answered "the system does not have it", and the sync
      added a duplicate for every prayer while removing the ids it already had. Measured on the tree before
      this test: one duplicate added and the record's real id removed, per prayer.
   2. alertFromLaunch() answered "" for both "there is no alert parameter" and "the read threw", and
      alarmPlay() reads "" as "no alert" - so an alarm launch whose getRequestedAppControl() throws opens
      the app at the prayer time and plays nothing, with no diagnostic line. alarmAudible() swallowed a
      failed unmute the same way: the adhan played to a muted TV and nothing said so.
*/
"use strict";
var assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "prayer-alert.js"), "utf8");
var a = src.indexOf("/* ============================================================\n       v8.9.121: the prayer alert with another app");
var b = src.indexOf("/* v8.9.121: end of the alarm path */");
assert(a > 0 && b > a, "the alarm block is found in prayer-alert.js");
var code = src.slice(a, b) +
    "\nthis.alarmSyncSystem = alarmSyncSystem; this.clearAlarms = clearAlarms; this.alarmState = alarmState;" +
    "\nthis.alertFromLaunch = alertFromLaunch; this.alarmAudible = alarmAudible; this.alarmPlay = alarmPlay;" +
    "\nthis.alarmList = alarmList; this.diag = diag;";

function store() {
    var m = {};
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
             setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
}
function world(opts) {
    opts = opts || {};
    var added = [], removed = [];
    var ctx = {
        Promise: Promise, Date: Date, Number: Number, String: String, Array: Array, JSON: JSON, Math: Math,
        setTimeout: function () { return 0; }, clearTimeout: function () {},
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
        application: {
            getCurrentApplication: function () {
                if (opts.appControlThrows) throw new Error("no app control");
                return { appInfo: { id: "abrarsalah.Abrar" },
                         getRequestedAppControl: function () { return opts.launch || null; } };
            }
        },
        AlarmAbsolute: function (d) { this.date = d; },
        ApplicationControl: function (op, uri, cat, extra, data) { this.data = data || []; },
        ApplicationControlData: function (k, v) { this.key = k; this.value = v; },
        alarm: {
            add: function () { added.push(1); return "new-" + added.length; },
            remove: function (id) { removed.push(id); },
            getAll: function () { return opts.getAll ? opts.getAll() : []; }
        },
        tvaudiocontrol: {
            getMute: function () { return opts.muted !== false; },
            setMute: function () { if (opts.setMuteThrows) throw new Error("setMute refused"); },
            registerVolumeChangeListener: function () {}
        }
    };
    vm.runInNewContext(code, ctx);
    return { ctx: ctx, added: added, removed: removed };
}
function rec(w) { try { return JSON.parse(w.ctx.localStorage.getItem("apl.alarmIds") || "[]"); } catch (e) { return []; } }
function diagOf(w) { try { return JSON.parse(w.ctx.localStorage.getItem("apl.alarmDiag") || "{}"); } catch (e) { return {}; } }
function ids(list) { return (list || []).map(function (e) { return typeof e === "string" ? e : (e && e.id); }).filter(Boolean); }
function at(mins) { return new Date(Date.now() + mins * 60000); }

var fails = 0;
function ok(cond, msg) { if (!cond) { console.log("FAIL " + msg); fails++; } }

var when = at(90), whenMs = when.getTime();
var record = [{ id: "real-1", at: whenMs, key: "isha", verified: true }];
var times = [{ key: "isha", at: when }];

/* 1. getAll() non-empty, every entry without an id: unknown, so nothing is added and nothing is removed */
var w1 = world({ record: record, list: times, getAll: function () { return [{ id: null }, { id: "" }, {}]; } });
var p1 = w1.ctx.alarmSyncSystem().then(function () {
    ok(w1.added.length === 0, "1: an unnamed system list adds nothing");
    ok(w1.removed.length === 0, "1: an unnamed system list removes nothing");
    ok(ids(rec(w1)).join() === "real-1", "1: the record is exactly what it was");
    ok(Number(diagOf(w1).unnamed) >= 1, "1: the diagnostic line says the entries had no ids");
});

/* 2. getAll() empty is a real answer: the add runs (the guard must not swallow the normal case) */
var w2 = world({ record: [], list: times, getAll: function () { return []; } });
var p2 = w2.ctx.alarmSyncSystem().then(function () {
    ok(w2.added.length === 1, "2: a genuinely empty system still registers the alarm");
    ok(Number(diagOf(w2).unnamed || 0) === 0, "2: nothing is marked unnamed for an empty list");
});

/* 3. clearAlarms still removes what it knows, and says that the system held entries it could not name */
var w3 = world({ record: record, getAll: function () { return [{ id: null }]; } });
w3.ctx.clearAlarms();
ok(w3.removed.indexOf("real-1") >= 0, "3: clearAlarms still removes the id it knows");
ok(Number(w3.ctx.alarmState().unnamed) >= 1, "3: the state reports the unnamed entries");

/* 4. alertFromLaunch: no parameter and a failed read are two different answers, and both are recorded */
var w4 = world({ launch: null });
ok(w4.ctx.alertFromLaunch() === "none", "4a: no alert parameter reads as none");
var w5 = world({ appControlThrows: true });
var got5 = w5.ctx.alertFromLaunch();
ok(got5 === "error", "4b: a read that throws reads as error, not as none");
ok(String(diagOf(w5).launchRead || "") === "failed", "4c: the failed launch read is written to the diagnostic line");

/* 5. a failed unmute is recorded instead of disappearing */
var w6 = world({ muted: true, setMuteThrows: true });
var restore6 = w6.ctx.alarmAudible();
ok(typeof restore6 === "function", "5a: a failed unmute still returns a restore function");
ok(String(diagOf(w6).mute || "") === "failed", "5b: a failed unmute is written to the diagnostic line");

Promise.all([p1, p2]).then(function () {
    if (fails) process.exit(1);
    console.log("ok   alarm-unknown-vs-no: an unnamed system list changes nothing, an empty one still registers, a failed launch read is not 'no alert'");
});
