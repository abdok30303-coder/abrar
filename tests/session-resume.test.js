/* tests/session-resume.test.js — the app comes back to the screen the reader was on (round 11).

   The TV tears a web app's webview down when it is left, and the app starts again on its Home
   Screen. session-resume.js keeps one small record of the last screen that was really on the glass.

   14 Dec 2026 (owner, c37cd4d): «كل فتح للتطبيق يبدأ من الرئيسية» - every launch opens Home. The
   restore is switched off behind one flag in the module, so resume() is a no-op for ever until that
   flag is changed. The record is still written and still readable, and the rules below are the ones
   that still hold around it: the list of screens, the 12-hour window, and the callers that record.
   This file used to assert that a saved screen was reopened; that was the behaviour before c37cd4d.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var dir = path.join(__dirname, "..", "app", "js");
var src = fs.readFileSync(path.join(dir, "session-resume.js"), "utf8");

/* a sandbox: window + localStorage + the APL object the module talks to. The sandbox has a real DOM
   shape - the Home Screen is itself a `.ab-screen` element, so the module has to tell it apart from a
   page on top of it by identity, exactly as navigation.js does. */
function load(opts) {
    opts = opts || {};
    var store = {};
    var calls = [];
    var homeEl = { className: "ab-screen" };
    var pageEl = { className: "ab-screen ard" };
    var g = {
        localStorage: {
            getItem: function (k) { return store[k] === undefined ? null : store[k]; },
            setItem: function (k, v) { store[k] = String(v); },
            removeItem: function (k) { delete store[k]; }
        },
        document: {
            querySelector: function () { return opts.adhanOn ? { className: "adh is-on" } : null; },
            querySelectorAll: function () {
                var list = opts.homeClosed ? [] : [homeEl];
                if (opts.otherOpen) list.push(pageEl);
                return list;
            }
        },
        console: { error: function () {} }
    };
    g.APL = {
        abrarHome: { root: function () { return homeEl; } },
        adhanScreen: { isOpen: function () { return !!opts.adhanOn; } },
        prayerPage: {
            open: function () { calls.push("prayer"); if (opts.throwPrayer) throw new Error("boom"); },
            openAdhkar: function () { calls.push("adhkar"); },
            openRiyad: function () { calls.push("hadith"); }
        },
        quran: { open: function () { calls.push("mushaf"); } },
        openTasbih: function () { calls.push("tasbih"); },
        abrarRadio: { open: function () { calls.push("radio"); } },
        abrarCalc: function () { calls.push("calc"); },
        abrarSettings: { open: function () { calls.push("settings"); } }
    };
    g.APL.abrarCalc = { open: function () { calls.push("calc"); } };
    new Function("window", src)(g);
    return { APL: g.APL, store: store, calls: calls, KEY: "apl.lastScreen" };
}

/* 1. the owner's decision: a launch opens Home, whatever the record says */
var a = load();
a.APL.sessionResume.note("mushaf");
assert.equal(a.APL.sessionResume.saved(), "mushaf", "the record is not readable");
assert.equal(a.APL.sessionResume.resume(), false, "a saved screen was reopened - the launch must start on Home");
assert.deepEqual(a.calls, [], "a screen opened on start-up: " + a.calls.join(","));
assert.ok(a.store[a.KEY], "the record was eaten by a start that must not use it");
assert.equal(a.APL.sessionResume.resume(), false, "a second start opened something");

/* 1b. the decision lives in one flag, and it is off */
assert.ok(/var RESTORE_ON_START = false;/.test(src), "the restore switch is gone or on - the owner asked for Home on every launch");

/* 2. nothing recorded means nothing happens */
var b = load();
assert.equal(b.APL.sessionResume.resume(), false, "an empty record opened something");
assert.deepEqual(b.calls, []);

/* 3. a screen that is not on the list is never recorded */
var c = load();
c.APL.sessionResume.note("home");
c.APL.sessionResume.note("nonsense");
assert.equal(c.store[c.KEY], undefined, "a screen outside the list was recorded");
c.store[c.KEY] = JSON.stringify({ s: "nonsense", t: Date.now() });
assert.equal(c.APL.sessionResume.resume(), false, "a screen outside the list was restored");

/* 4. a record older than the window is dropped: the next morning starts on Home */
var d = load();
d.store[d.KEY] = JSON.stringify({ s: "radio", t: Date.now() - 13 * 3600000 });
assert.equal(d.APL.sessionResume.saved(), null, "a stale record was still readable");
assert.equal(d.APL.sessionResume.resume(), false, "a stale record was restored");
assert.deepEqual(d.calls, []);

/* 4b. every screen on the list keeps its record, and none of them opens on start */
["prayer", "mushaf", "adhkar", "hadith", "radio", "calc", "settings"].forEach(function (id) {
    var s = load();
    s.APL.sessionResume.note(id);
    assert.equal(s.APL.sessionResume.saved(), id, id + " was not recorded");
    assert.equal(s.APL.sessionResume.resume(), false, id + " opened on start-up");
    assert.deepEqual(s.calls, [], id + " opened on start-up");
});

/* 5. the guards that still stand, with the restore off */
var e = load({ otherOpen: true });
e.APL.sessionResume.note("settings");
assert.equal(e.APL.sessionResume.resume(), false, "it opened over a screen that was already up");
assert.deepEqual(e.calls, []);
assert.ok(e.store[e.KEY], "the record was eaten by a start that could not use it");

var e2 = load({ adhanOn: true });
e2.APL.sessionResume.note("prayer");
assert.equal(e2.APL.sessionResume.resume(), false, "it opened over the adhan overlay");
assert.ok(e2.store[e2.KEY], "the record was eaten by the adhan overlay");

var f = load({ throwPrayer: true });
f.APL.sessionResume.note("prayer");
assert.equal(f.APL.sessionResume.resume(), false, "a throwing screen was reported as restored");
assert.deepEqual(f.calls, [], "a screen opened on start-up");

/* 5b. the module still names no guard the app does not have */
var code = src.replace(/\/\*[\s\S]*?\*\//g, "");   /* comments name the dead guards; only code counts */
assert.ok(!/APL_ADHAN_OPEN|\.ab-home|adhan-card"\)/.test(code), "the module still guards on a selector or flag the app does not have");
assert.ok(/abrarHome\.root\(\)/.test(src), "the Home Screen is not excluded by identity");

/* 6. every screen that brings the shared bars records itself in one place, and the three that do not
      record their own */
var chrome = fs.readFileSync(path.join(dir, "abrar-chrome.js"), "utf8");
assert.ok(/APL\.sessionResume\.note\(opts\.current\)/.test(chrome), "the shared bars do not record the screen");
["abrar-radio.js", "abrar-calc.js", "abrar-settings.js"].forEach(function (f2) {
    var s2 = fs.readFileSync(path.join(dir, f2), "utf8");
    assert.ok(/APL\.sessionResume\.note\("/.test(s2), f2 + " does not record its screen");
});

/* 7. the Home Screen calls it, and it adds no row of its own */
var home = fs.readFileSync(path.join(dir, "abrar-home.js"), "utf8");
assert.ok(/APL\.sessionResume\.resume\(\)/.test(home), "the Home Screen never resumes");
assert.equal((home.match(/sessionResume\.note/g) || []).length, 0, "the Home Screen records itself as a screen");

/* 8. the module is in the bundle's manifest */
var build = fs.readFileSync(path.join(dir, "build.js"), "utf8");
assert.ok(/"js\/session-resume\.js"/.test(build), "session-resume.js is not in the manifest");

console.log("session-resume: ok");
