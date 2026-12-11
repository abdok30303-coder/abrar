/* node tests/boot-bundle.test.js - the one loader path: js/app.bundle.js, its end marker, or an error screen.
   v0.2.0: the separate-files fallback was removed together with the raw module copies, so boot.js must never
   ask for a second script - the package does not carry one. */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
function eq(a, b, m) { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); }
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "boot.js"), "utf8");
function run(build, behave, mark) {
    var timers = [], added = [], bodyKids = [];
    function el() {
        var e = { style: {}, appendChild: function (c) { this.kids = (this.kids || []).concat([c]); },
            get lastChild() { return this.kids ? this.kids[this.kids.length - 1] : { textContent: "" }; } };
        e.innerHTML = "";
        Object.defineProperty(e, "src", { set: function (v) { this._s = v; }, get: function () { return this._s; } });
        return e;
    }
    var g = { APL_BUILD: build, localStorage: { removeItem: function () {} }, performance: { now: function () { return 4321; } } };
    var doc = { createElement: el, body: { appendChild: function (e) {
        bodyKids.push(e);
        if (!e._s) return;
        added.push(e._s);
        var b = behave(e._s);
        if (mark) g.APL_BUNDLE_END = 1;
        if (b === "ok") e.onload(); else if (b === "err") e.onerror();
    } } };
    g.window = g;
    vm.runInNewContext(src, { window: g, document: doc,
        setTimeout: function (f) { timers.push(f); return timers.length; },
        clearTimeout: function () {}, console: { error: function () {} } });
    return { g: g, added: added, timers: timers, screens: function () { return bodyKids.filter(function (e) { return !e._s; }); } };
}
var B = { version: "t", bundle: "js/app.bundle.js", scripts: ["js/a.js", "js/b.js"] };
var r = run(B, function () { return "ok"; }, true);
eq(r.added, ["js/app.bundle.js"], "one request: the bundle");
eq(r.screens().length, 0, "marker set: no error screen");
assert.strictEqual(r.g.APL_BOOT_MS, 4321, "the boot time is recorded");
r = run(B, function () { return "ok"; }, false);
eq(r.added, ["js/app.bundle.js"]); assert.strictEqual(r.screens().length, 1, "half-run bundle is an error");
eq(r.g.APL_BOOT_FAILED, ["js/app.bundle.js"]);
r = run(B, function () { return "err"; }, false);
eq(r.added, ["js/app.bundle.js"]); assert.strictEqual(r.screens().length, 1, "error screen on a failed load");
eq(r.g.APL_BOOT_FAILED, ["js/app.bundle.js"]);
r = run(B, function () { return "hang"; }, false);
eq(r.screens().length, 0, "nothing before the timeout");
r.timers[0]();
assert.strictEqual(r.screens().length, 1, "the timeout shows the screen");
eq(r.added, ["js/app.bundle.js"], "no retry, no second script");
r = run({ version: "t", scripts: ["js/a.js"] }, function () { return "ok"; }, false);
eq(r.added, []); assert.strictEqual(r.screens().length, 1);
var bundle = fs.readFileSync(path.join(__dirname, "..", "app", "js", "app.bundle.js"), "utf8");
assert.ok(/APL_BUNDLE_END\s*=/.test(bundle.slice(-400)), "app.bundle.js ends with the marker");
var mb = fs.readFileSync(path.join(__dirname, "..", "tools", "make-bundle.py"), "utf8");
assert.ok(/APL_BUNDLE_END/.test(mb), "make-bundle.py writes the end marker");
console.log("ok   boot bundle: one request, marker or error screen, never a second script");
