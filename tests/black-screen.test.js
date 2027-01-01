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
    /* the module arms a 1.5 s window with setTimeout; without a clock here it could never be tested */
    var timers = [], nextId = 1, clock = 0;
    ctx.setTimeout = function (fn, ms) { var id = nextId++; timers.push({ id: id, at: clock + (ms || 0), fn: fn }); return id; };
    ctx.clearTimeout = function (id) { for (var i = 0; i < timers.length; i++) if (timers[i].id === id) { timers.splice(i, 1); return; } };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    function advance(ms) {
        clock += ms;
        for (;;) {
            var due = timers.filter(function (t) { return t.at <= clock; }).sort(function (a, b) { return a.at - b.at; })[0];
            if (!due) return;
            timers.splice(timers.indexOf(due), 1);
            due.fn();
        }
    }
    return { bs: ctx.APL.blackScreen, children: children, listeners: listeners, removed: removed, prefs: prefs, advance: advance, timers: timers };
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

/* 8. a key held past the 1.5 s window: the tail of that press is still not the app's. Without the restart the
   window ran out mid-press and the later repeats and the keyup reached the screen underneath. */
(function () {
    var h = harness();
    h.bs.show();
    var down = h.listeners.filter(function (x) { return x.n === "keydown"; })[0];
    var up = h.listeners.filter(function (x) { return x.n === "keyup"; })[0];
    function ev(type, code, repeat) {
        var sw = { prevented: false };
        var e = { type: type, keyCode: code, repeat: !!repeat, preventDefault: function () { sw.prevented = true; }, stopPropagation: function () {}, stopImmediatePropagation: function () {} };
        if (type === "keydown") down.fn(e); else up.fn(e);
        return sw.prevented;
    }
    assert.ok(ev("keydown", 40), "the press that takes the layer off is swallowed");
    assert.strictEqual(h.bs.isOn(), false, "and the layer is off");
    h.advance(1000);
    assert.ok(ev("keydown", 40, true), "a repeat one second in is swallowed");
    h.advance(1000);                                  /* 2 s since the layer came off, 1 s since the repeat */
    assert.ok(ev("keydown", 40, true), "and so is one two seconds in: the window restarted with the press");
    h.advance(1000);
    assert.ok(ev("keyup", 40), "the keyup of that press is swallowed too");
    assert.strictEqual(h.timers.length, 0, "and the press is over: no timer is left armed");
    assert.strictEqual(ev("keydown", 40), false, "the next press of that key is the app's again");
})();

/* 9. a keyup that never comes: the window still ends the press, so nothing is swallowed for ever */
(function () {
    var h = harness();
    h.bs.show();
    var down = h.listeners.filter(function (x) { return x.n === "keydown"; })[0];
    down.fn({ type: "keydown", keyCode: 40, preventDefault: function () {}, stopPropagation: function () {}, stopImmediatePropagation: function () {} });
    h.advance(1600);
    assert.strictEqual(h.timers.length, 0, "the safety window closed on its own");
})();

/* 10. a waking keyup that never arrives must not kill that key (round 78, Claude): a fresh keydown is a NEW press, so
   the old one is over and this press belongs to the app. */
(function () {
    var h = harness();
    h.bs.show();
    var down = h.listeners.filter(function (x) { return x.n === "keydown"; })[0];
    function press(repeat) {
        var sw = { prevented: false };
        down.fn({ type: "keydown", keyCode: 40, repeat: repeat, preventDefault: function () { sw.prevented = true; }, stopPropagation: function () {}, stopImmediatePropagation: function () {} });
        return sw.prevented;
    }
    assert.ok(press(false), "the waking press is swallowed");
    assert.strictEqual(h.bs.isOn(), false, "and the layer is off");
    h.advance(500);                                     /* its keyup is lost */
    assert.strictEqual(press(false), false, "a new press of the same key 500 ms later is the app's, not the old press's");
    assert.strictEqual(h.timers.length, 0, "and the lost press is over: no window left armed");
    /* five presses a second apart: every one of them reaches the app */
    var through = 0;
    for (var i = 0; i < 5; i++) { if (!press(false)) through++; h.advance(1000); }
    assert.strictEqual(through, 5, "five separate presses all reach the app");
    /* a repeat without the repeat flag set (an engine that never sets it) is still swallowed as a repeat */
    h.bs.show();
    assert.ok(press(false), "the layer goes off again");
    var sw = { prevented: false };
    down.fn({ type: "keydown", keyCode: 40, preventDefault: function () { sw.prevented = true; }, stopPropagation: function () {}, stopImmediatePropagation: function () {} });
    assert.ok(sw.prevented, "an event with no repeat flag is treated as a repeat of the waking press, not a new press");
})();

console.log("ok   black screen: one layer, any key takes it off and does nothing else, nothing remembered, sound untouched");
