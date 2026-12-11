/* tests/session-resume.test.js — the app comes back to the screen the reader was on (round 11).

   The TV tears a web app's webview down when it is left, and the app starts again on its Home
   Screen. session-resume.js keeps one small record and reopens that screen quietly. These assertions
   are the rules the owner set: it is silent, it never adds a row to the Home Screen, it does not
   fight the mushaf's own «متابعة», and anything it cannot do leaves the Home Screen in place.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var dir = path.join(__dirname, "..", "app", "js");
var src = fs.readFileSync(path.join(dir, "session-resume.js"), "utf8");

/* a sandbox: window + localStorage + the APL object the module talks to */
function load(opts) {
    opts = opts || {};
    var store = {};
    var calls = [];
    var g = {
        localStorage: {
            getItem: function (k) { return store[k] === undefined ? null : store[k]; },
            setItem: function (k, v) { store[k] = String(v); },
            removeItem: function (k) { delete store[k]; }
        },
        document: { querySelector: function () { return opts.busy ? {} : null; } },
        console: { error: function () {} }
    };
    g.APL = {
        prayerPage: {
            open: function () { calls.push("prayer"); if (opts.throwPrayer) throw new Error("boom"); },
            openAdhkar: function () { calls.push("adhkar"); },
            openRiyad: function () { calls.push("hadith"); }
        },
        quran: { open: function () { calls.push("mushaf"); } },
        openTasbih: function () { calls.push("tasbih"); },
        abrarRadio: { open: function () { calls.push("radio"); } },
        abrarCalc: { open: function () { calls.push("calc"); } },
        abrarSettings: { open: function () { calls.push("settings"); } }
    };
    new Function("window", src)(g);
    return { APL: g.APL, store: store, calls: calls, KEY: "apl.lastScreen" };
}

/* 1. a recorded screen comes back, once */
var a = load();
a.APL.sessionResume.note("mushaf");
assert.equal(a.APL.sessionResume.saved(), "mushaf", "the record is not readable");
assert.equal(a.APL.sessionResume.resume(), true, "the saved screen was not reopened");
assert.deepEqual(a.calls, ["mushaf"], "the wrong screen opened: " + a.calls.join(","));
assert.equal(a.store[a.KEY], undefined, "the record must be a one-shot: it was left behind");
assert.equal(a.APL.sessionResume.resume(), false, "a second start reopened the same screen again");

/* 2. nothing recorded means nothing happens */
var b = load();
assert.equal(b.APL.sessionResume.resume(), false, "an empty record opened something");
assert.deepEqual(b.calls, []);

/* 3. a screen that is not on the list is never recorded or restored */
var c = load();
c.APL.sessionResume.note("home");
c.APL.sessionResume.note("nonsense");
assert.equal(c.store[c.KEY], undefined, "a screen outside the list was recorded");
c.store[c.KEY] = JSON.stringify({ s: "nonsense", t: Date.now() });
assert.equal(c.APL.sessionResume.resume(), false, "a screen outside the list was restored");

/* 4. a record older than the window is dropped: the next morning starts on Home */
var d = load();
d.store[d.KEY] = JSON.stringify({ s: "radio", t: Date.now() - 13 * 3600000 });
assert.equal(d.APL.sessionResume.resume(), false, "a stale record was restored");
assert.deepEqual(d.calls, []);

/* 5. a screen already on the glass is not covered */
var e = load({ busy: true });
e.APL.sessionResume.note("settings");
assert.equal(e.APL.sessionResume.resume(), false, "it opened over a screen that was already up");
assert.deepEqual(e.calls, []);

/* 6. a screen that throws leaves the Home Screen in place, and says nothing to the reader */
var f = load({ throwPrayer: true });
f.APL.sessionResume.note("prayer");
assert.equal(f.APL.sessionResume.resume(), false, "a throwing screen was reported as restored");
assert.equal(f.store[f.KEY], undefined, "the record survived a failed restore and would retry for ever");

/* 7. every screen that brings the shared bars records itself in one place, and the three that do not
      record their own */
var chrome = fs.readFileSync(path.join(dir, "abrar-chrome.js"), "utf8");
assert.ok(/APL\.sessionResume\.note\(opts\.current\)/.test(chrome), "the shared bars do not record the screen");
["abrar-radio.js", "abrar-calc.js", "abrar-settings.js"].forEach(function (f2) {
    var s2 = fs.readFileSync(path.join(dir, f2), "utf8");
    assert.ok(/APL\.sessionResume\.note\("/.test(s2), f2 + " does not record its screen");
});

/* 8. the Home Screen calls it, and it adds no row of its own */
var home = fs.readFileSync(path.join(dir, "abrar-home.js"), "utf8");
assert.ok(/APL\.sessionResume\.resume\(\)/.test(home), "the Home Screen never resumes");
assert.equal((home.match(/sessionResume\.note/g) || []).length, 0, "the Home Screen records itself as a screen");

/* 9. the module is in the bundle's manifest */
var build = fs.readFileSync(path.join(dir, "build.js"), "utf8");
assert.ok(/"js\/session-resume\.js"/.test(build), "session-resume.js is not in the manifest");

console.log("session-resume: ok");
