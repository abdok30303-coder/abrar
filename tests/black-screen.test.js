/* node tests/black-screen.test.js - «شاشة سوداء»: a black layer inside Abrar, taken off by the first key of any kind.

   1 Jan 2027 (owner, 1 Jan 2027): «متنساش خيار شاشة سوداء تتشال بضغط اي زرار». Not KEY_POWER to the TV - a
   layer in the app - and the press that wakes the screen must not also move the cursor or press a button.

   Checked here through the real module: the layer is created and removed, the waking key is swallowed (that is what
   makes "and it does nothing else" true), nothing is written anywhere (so a restart cannot come up black), and the
   sound is never touched (this is not a mute). */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var SRC = path.join(ROOT, "app", "js", "black-screen.js");
var src = fs.readFileSync(SRC, "utf8");
var settings = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-settings.js"), "utf8");
var system = fs.readFileSync(path.join(ROOT, "app", "js", "system.js"), "utf8");
var index = fs.readFileSync(path.join(ROOT, "app", "index.html"), "utf8");
var build = fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8");
var css = fs.readFileSync(path.join(ROOT, "app", "css", "abrar-blackout.css"), "utf8");

/* ---- it ships, and the layer is drawn by a rule of its own ---- */
assert.ok(/"js\/black-screen\.js"/.test(build), "the module is in the boot list");
assert.ok(build.indexOf('"js/black-screen.js"') < build.indexOf('"js/system.js"'),
    "and before the screens: its key listener has to be registered first to win the capture race");
assert.ok(/href="css\/abrar-blackout\.css"/.test(index), "its stylesheet is linked");
assert.ok(/\.ab-blackout\s*\{[^}]*position:\s*fixed/.test(css) && /background:\s*#000/.test(css), "the layer covers the screen in black");
assert.ok(/z-index:\s*2147483000/.test(css), "and sits above everything the app draws");

/* ---- nothing is remembered, and nothing is muted ---- */
var code = src.replace(/\/\*[\s\S]*?\*\//g, "");
assert.ok(!/localStorage|setPref|pref\(/.test(code), "no pref and no storage: a restart cannot come up black");
assert.ok(!/mute|volume|\.pause\(|Audio\(/.test(code), "the sound is never touched - this is not a mute");

/* ---- the behaviour, through the real module ---- */
function harness() {
    var listeners = [], removed = [], prefs = {}, children = [];
    function mk(tag) {
        return {
            tag: tag, className: "", attrs: {}, parentNode: null, _l: {},
            setAttribute: function (k, v) { this.attrs[k] = v; },
            addEventListener: function (n, fn) { this._l[n] = fn; },
            removeEventListener: function () {}
        };
    }
    var body = {
        appendChild: function (e) { e.parentNode = body; children.push(e); return e; },
        removeChild: function (e) { var i = children.indexOf(e); if (i >= 0) children.splice(i, 1); e.parentNode = null; return e; }
    };
    var ctx = {
        console: console,
        document: { body: body, createElement: mk },
        APL: { sys: { pref: function (k) { return prefs[k]; }, setPref: function (k, v) { prefs[k] = v; } } },
        addEventListener: function (n, fn, cap) { listeners.push({ n: n, fn: fn, cap: !!cap }); },
        removeEventListener: function (n, fn) {
            removed.push(n);
            for (var i = listeners.length - 1; i >= 0; i--) if (listeners[i].fn === fn) listeners.splice(i, 1);
        }
    };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    return { bs: ctx.APL.blackScreen, children: children, listeners: listeners, removed: removed, prefs: prefs };
}

/* 1. the layer goes up, and only once */
(function () {
    var h = harness();
    assert.strictEqual(h.bs.isOn(), false, "nothing is on before it is asked for");
    assert.strictEqual(h.listeners.filter(function (l) { return l.cap; }).length, 3,
        "the listeners are registered at load (keydown, keypress, keyup), before any screen's own");
    h.bs.show();
    h.bs.show();
    assert.strictEqual(h.children.length, 1, "one layer, however many times it is asked for");
    assert.strictEqual(h.children[0].className, "ab-blackout", "and it is the black layer");
    assert.strictEqual(h.bs.isOn(), true, "the screen is black");
    assert.ok(h.listeners.some(function (l) { return l.n === "keydown" && l.cap; }), "the key listener is on the capture phase");
    assert.strictEqual(h.bs.show(), true, "show() says the layer is up, so its caller can trust it");
})();

/* 2. any key takes it off, and that press does nothing else */
var KEYS = ["ArrowLeft", "Enter", "Back", "ColorF0Red", "0", "VolumeUp", "Escape"];
KEYS.forEach(function (key) {
    var h = harness();
    h.bs.show();
    var l = h.listeners.filter(function (x) { return x.n === "keydown"; })[0];
    var up = h.listeners.filter(function (x) { return x.n === "keyup"; })[0];
    var swallowed = { defaultPrevented: false, stopped: false, immediate: false };
    l.fn({
        type: "keydown",
        key: key,
        keyCode: 1000 + KEYS.indexOf(key),
        preventDefault: function () { swallowed.defaultPrevented = true; },
        stopPropagation: function () { swallowed.stopped = true; },
        stopImmediatePropagation: function () { swallowed.immediate = true; }
    });
    assert.strictEqual(h.bs.isOn(), false, key + " takes the black screen off");
    assert.strictEqual(h.children.length, 0, key + " removes the layer");
    assert.ok(swallowed.defaultPrevented && swallowed.stopped && swallowed.immediate,
        key + ": the waking press is swallowed, so it cannot also press a button");
    /* the press is not over until its keyup: the keyup is swallowed too, and then the swallow state ends */
    var swallowedUp = { prevented: false };
    up.fn({ type: "keyup", keyCode: 1000 + KEYS.indexOf(key), key: key, preventDefault: function () { swallowedUp.prevented = true; }, stopPropagation: function () {}, stopImmediatePropagation: function () {} });
    assert.ok(swallowedUp.prevented, key + ": the keyup of that same press is swallowed as well");
});

/* 2b. a key held down: the repeat does not close it, and after it is closed the repeats are still swallowed */
(function () {
    var h = harness();
    h.bs.show();
    var down = h.listeners.filter(function (x) { return x.n === "keydown"; })[0];
    var sw = { prevented: false };
    function ev(repeat, code) {
        return { type: "keydown", repeat: repeat, keyCode: code, preventDefault: function () { sw.prevented = true; }, stopPropagation: function () {}, stopImmediatePropagation: function () {} };
    }
    down.fn(ev(true, 13));
    assert.strictEqual(h.bs.isOn(), true, "an auto-repeat does not close the black screen");
    down.fn(ev(false, 13));
    assert.strictEqual(h.bs.isOn(), false, "a fresh press does");
    sw.prevented = false;
    down.fn(ev(true, 13));
    assert.strictEqual(sw.prevented, true, "and the repeats of the held key never reach the screen underneath");
})();

/* 3. nothing was written while it was on or off: a restart opens on the normal screen */
(function () {
    var h = harness();
    h.bs.show();
    var l = h.listeners[0];
    l.fn({ key: "Enter", preventDefault: function () {}, stopPropagation: function () {}, stopImmediatePropagation: function () {} });
    assert.deepStrictEqual(Object.keys(h.prefs), [], "not one pref was written");
})();

/* 4. sleepNow goes through the same layer, so every caller behaves the same */
(function () {
    var fn = /function sleepNow\(\) \{[\s\S]*?\n    \}/.exec(system);
    assert.ok(fn, "sleepNow is still in system.js");
    assert.ok(/APL\.blackScreen && APL\.blackScreen\.show\(\)/.test(fn[0]), "sleepNow shows the layer only if it went up");
    assert.ok(/KEY_POWER/.test(fn[0]), "and keeps the power key only as the fallback");
})();

/* 5. the row: named «شاشة سوداء», and it says how to get back */
var look = settings.slice(settings.indexOf("function rowsLook()"), settings.indexOf("function rowsFx()"));
assert.ok(/label: L\("شاشة سوداء", "Black screen"\)/.test(look), "the row is called «شاشة سوداء»");
assert.ok(/أي زرار يرجّعها/.test(look), "and the way back is written beside it");
assert.ok(/APL\.blackScreen\.show\(\)/.test(look), "OK starts the layer");

console.log("ok   black screen: one layer, any key takes it off and does nothing else, nothing remembered, sound untouched");
