/* 13 Dec 2026 (review): cleanOld removed every localStorage key that starts with "apl.prayer." and is not
   one of the three months it keeps - so it deleted the keys that live beside the months:
     apl.prayer.syncedAt   written by the fetch, read by the Settings line "last brought down" (never shown)
     apl.prayer.lastFired  written when an adhan fires, read at start - a restart within two minutes of an
                           adhan fired it a second time
     apl.prayer.calib      the five-minute calibration, silently rebuilt when the saved days run short
   This test runs the shipped function with a store that holds all of them. */
"use strict";
var assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "prayer.js"), "utf8");
var a = src.indexOf("function cleanOld(y, m) {");
assert(a > 0, "cleanOld found in app/js/prayer.js");
var b = src.indexOf("\n    }", a);
assert(b > a, "end of cleanOld found");
var code = src.slice(a, b + 6);
/* the real monthKey, so the test cannot pass with a key format the app does not write */
var ma = src.indexOf("function monthKey(y, m) {");
assert(ma > 0, "monthKey found");
code = src.slice(ma, src.indexOf("\n", ma)) + "\n" + code;

function store(keys) {
    var m = {};
    keys.forEach(function (k) { m[k] = "x"; });
    return {
        get length() { return Object.keys(m).length; },
        key: function (i) { return Object.keys(m)[i] || null; },
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
        setItem: function (k, v) { m[k] = String(v); },
        removeItem: function (k) { delete m[k]; },
        keys: function () { return Object.keys(m).sort(); }
    };
}

var ctx = { localStorage: store([
    "apl.prayer.2026-11",        // the previous month: kept
    "apl.prayer.2026-12",        // the month in use: kept
    "apl.prayer.2027-01",        // the next month: kept
    "apl.prayer.2026-06",        // far behind: removed
    "apl.prayer.syncedAt",       // must survive
    "apl.prayer.lastFired",      // must survive
    "apl.prayer.calib",          // must survive
    "apl.prayer.daemon",         // must survive
    "apl.fontScale",             // not ours at all
    "other.key"
]) };
ctx.global = ctx;
vm.createContext(ctx);
vm.runInContext(code + "\nthis.cleanOld = cleanOld;", ctx);
ctx.cleanOld(2026, 12);

var left = ctx.localStorage.keys();
assert.deepStrictEqual(left, [
    "apl.fontScale",
    "apl.prayer.2026-11",
    "apl.prayer.2026-12",
    "apl.prayer.2027-01",
    "apl.prayer.calib",
    "apl.prayer.daemon",
    "apl.prayer.lastFired",
    "apl.prayer.syncedAt",
    "other.key"
].sort(), "cleanOld keeps every key that is not a month: got " + left.join(", "));

console.log("cleanOld: three months kept, one old month removed, syncedAt/lastFired/calib kept");
