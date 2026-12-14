/* node tests/first-run.test.js - audit item 1: the one first-run question "your country / city". */
"use strict";
var fs = require("fs"), assert = require("assert"), vm = require("vm");
var code = fs.readFileSync(__dirname + "/../app/js/first-run.js", "utf8");
function mk(prefs, extra) {
    var store = {}; if (prefs) store["apl.prefs"] = JSON.stringify(prefs); Object.keys(extra || {}).forEach(function (k) { store[k] = extra[k]; });
    var listeners = [], set = [], toasts = [], pending = [];
    function el() { var e = { style: {}, children: [], attrs: {}, setAttribute: function (k, v) { this.attrs[k] = v; }, getAttribute: function (k) { return this.attrs[k]; },
        appendChild: function (c) { c.parentNode = this; this.children.push(c); }, removeChild: function (c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; } }; return e; }
    var body = el();
    var w = { APL: { sys: {}, lang: "ar", KEY: { UP: 38, DOWN: 40, ENTER: 13, RETURN: 10009, ESC: 27, BACKSPACE: 8 },
            prayer: { setCity: function (k) { set.push(k); } }, toast: function (m) { toasts.push(m); } },
        APL_CITIES: [{ key: "cairo", ar: "القاهرة", en: "Cairo", cc: "EG" }, { key: "riyadh", ar: "الرياض", en: "Riyadh", cc: "SA" }, { key: "custom", ar: "", en: "", cc: "" }],
        localStorage: { getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); } },
        document: { createElement: el, body: body, addEventListener: function (t, fn) { listeners.push(fn); }, removeEventListener: function (t, fn) { listeners = listeners.filter(function (x) { return x !== fn; }); } },
        setTimeout: function (fn) { pending.push(fn); } };
    /* 14 Dec 2026: the screen listens on the window (global.addEventListener), not only on the document - the
       sandbox had no window-level listeners at all, so open() threw «global.addEventListener is not a function»
       before a single key was pressed. Both are the same key bus here. */
    w.addEventListener = function (t, fn) { listeners.push(fn); };
    w.removeEventListener = function (t, fn) { listeners = listeners.filter(function (x) { return x !== fn; }); };
    w.window = w; vm.runInNewContext(code, w);
    return { w: w, store: store, set: set, toasts: toasts, body: body, flush: function () { var q = pending.slice(); pending.length = 0; q.forEach(function (f) { f(); }); },
        key: function (kc, rep) { var ev = { keyCode: kc, repeat: !!rep, preventDefault: function () {}, stopPropagation: function () {} }; listeners.slice().forEach(function (fn) { fn(ev); }); }, n: function () { return listeners.length; } };
}
var a = mk(null);
assert.ok(a.w.APL.firstRun.shouldShow(), "fresh install is asked");
assert.ok(a.w.APL.firstRun.open()); assert.strictEqual(a.body.children.length, 1);
/* 13 Dec 2026: the list is a grid now - countries first, then that country's cities. Two countries
   in the fixture (the custom entry has no country and is never listed). */
var rows = a.body.children[0].children[2].children; assert.strictEqual(rows.length, 2, "the custom entry is not listed");
a.key(37); a.key(13);   /* Left moves forward in RTL: EG -> SA, OK opens its cities */
a.key(13);
/* 13 Dec 2026: choosing applies the city first, then shows "Done - times are set to <city>" for two seconds
   (the line reports the result, so it cannot be drawn before the result exists) */
assert.deepStrictEqual(a.set, ["riyadh"], "OK applies the focused city at once");
assert.strictEqual(a.body.children.length, 2, "the confirmation sits over the dialog");
a.flush();
assert.deepStrictEqual(a.set, ["riyadh"], "OK chooses the focused city"); assert.strictEqual(a.body.children.length, 0, "screen closed");
assert.strictEqual(a.n(), 0, "key handler removed"); assert.ok(a.store[a.w.APL.firstRun._flag], "answered flag saved");
assert.ok(!a.w.APL.firstRun.shouldShow(), "never shown again"); a.w.APL.firstRun.maybeAsk(); assert.strictEqual(a.body.children.length, 0);
console.log("ok   choose a city: set once, flag saved, never again");

var b = mk(null); b.w.APL.firstRun.open(); b.key(10009);
assert.strictEqual(b.set.length, 0, "Back = Skip keeps the default"); assert.ok(!b.w.APL.firstRun.shouldShow(), "skip is remembered");
console.log("ok   Back skips and is remembered");

var c = mk(null); c.w.APL.firstRun.open(); c.key(13, true); assert.strictEqual(c.set.length, 0, "a held OK from the launcher does not choose");
c.key(13); assert.strictEqual(c.set.length, 0, "OK on a country opens its cities, it does not choose");
c.key(13); c.flush();
assert.strictEqual(c.set.length, 1); console.log("ok   OK key repeat ignored");

assert.ok(!mk({ prayerCity: "cairo" }).w.APL.firstRun.shouldShow(), "a saved city (even Cairo) is never asked");
assert.ok(!mk({ customPlace: { name: "x" } }).w.APL.firstRun.shouldShow(), "a custom place is never asked");
assert.ok(!mk(null, { "apl.autoloc": JSON.stringify({ city: "x" }) }).w.APL.firstRun.shouldShow(), "auto-location result is never asked");
var m = mk({ theme: "dark" }); assert.ok(m.w.APL.firstRun.shouldShow(), "other prefs alone do not count as a city");
var e = mk(null); e.w.APL.lang = "en"; e.w.APL.firstRun.open();
/* 13 Dec 2026: the title shares its row with the new visible Back button, so the dialog's first child is
   that row (title first, Back second) and the title is one level deeper than it was. */
assert.strictEqual(e.body.children[0].children[0].children[0].textContent, "Your country?");
assert.strictEqual(e.body.children[0].children[0].children[1].textContent, "Back", "the Back button is on screen in English");
e.key(38); assert.ok(/E8B64C|--ab-focus/.test(e.body.children[0].children[0].children[1].style.boxShadow || ""), "Up from the first row puts the focus on Back");
e.key(13); assert.strictEqual(e.body.children.length, 0, "OK on the visible Back leaves the question");
console.log("ok   existing city / autoloc never asked; English text");
var g = mk(null); g.w.localStorage = null; vm.runInNewContext(code, g.w); assert.ok(!g.w.APL.firstRun.shouldShow(), "no storage: never asks");
console.log("ok   no storage: never asks");
