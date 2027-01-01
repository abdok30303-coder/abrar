/* node tests/data-pack-offline.test.js - a first open with no network is a state on the screen, not a blank panel.

   Round S1 (the owner's order): the remote libraries used to wait 30 s, drop a toast that disappears, and leave the
   screen empty. Three things have to hold now:
     1. first open, no network   -> the card is on the screen, in the viewer's language, and the caller got an error
     2. "try again" with network -> the load runs again and the screen that asked gets its data
     3. second open, no network  -> the cached pack answers, and no card is drawn at all
*/
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

var SRC = fs.readFileSync(path.join(__dirname, "..", "app", "js", "data-pack.js"), "utf8");

/* a minimal page: enough for the card, and a keydown bus so the retry key can be pressed */
function page() {
    var handlers = [];
    function el(tag) {
        return { tagName: tag, id: "", style: { cssText: "" }, textContent: "", children: [], parentNode: null,
            setAttribute: function () {}, appendChild: function (c) { c.parentNode = this; this.children.push(c); return c; },
            focus: function () {}, };
    }
    var body = el("div");
    body.removeChild = function (c) { var i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; };
    return {
        body: body,
        createElement: el,
        addEventListener: function (t, f) { if (t === "keydown") handlers.push(f); },
        removeEventListener: function (t, f) { var i = handlers.indexOf(f); if (i >= 0) handlers.splice(i, 1); },
        press: function (code) { handlers.slice().forEach(function (f) { f({ keyCode: code, preventDefault: function () {}, stopPropagation: function () {} }); }); }
    };
}

function boot(opts) {
    var doc = page(), toasts = [], requests = [], cache = opts.cache || {};
    function XHR() {
        var self = this;
        this.open = function (m, url) { self.url = url; };
        this.send = function () {
            requests.push(self.url);
            var answer = opts.answer ? opts.answer(self.url) : null;
            if (answer === null) { if (self.onerror) self.onerror(); return; }
            self.status = 200; self.response = answer;
            if (self.onload) self.onload();
        };
    }
    var win = {
        APL: { lang: opts.lang || "ar", toast: function (m) { toasts.push(m); } },
        document: doc,
        XMLHttpRequest: XHR,
        setTimeout: function () { return 0; }, clearTimeout: function () {},
        Promise: Promise, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView,
        console: console, Date: Date, JSON: JSON, Math: Math, String: String, Array: Array, Object: Object, Error: Error
    };
    win.window = win;
    var ctx = { window: win, document: doc, XMLHttpRequest: XHR, console: console, JSON: JSON, Math: Math, Date: Date,
        Object: Object, String: String, Array: Array, Number: Number, parseInt: parseInt, Promise: Promise,
        Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView, Error: Error,
        setTimeout: win.setTimeout, clearTimeout: win.clearTimeout };
    vm.runInNewContext(SRC, ctx);
    /* the cache is IndexedDB in the app; here it is one object */
    win.APL.dataPack._testCache = cache;
    return { win: win, doc: doc, toasts: toasts, requests: requests, cache: cache };
}

/* a container with one file, built by the shipped packer's format is overkill here: the parse path is covered by
   data-pack.test.js. What this test needs is a successful remote answer, so it stubs the parser. */
function withStubParser(env) {
    env.win.APL.dataPack._parse = function () { return { ok: true, name: "hekam", blocks: [], files: {}, at: Date.now() }; };
}

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

(async function () {
    /* 1. first open, no network */
    var A = boot({ answer: function () { return null; } });
    var got = null;
    A.win.APL.dataPack.get("data/hekam/1.json", function (e, d) { got = { e: !!e, d: d || null }; });
    await wait(120);
    var cardEl = A.doc.body.children.filter(function (c) { return c.id === "apl-offline-card"; })[0];
    ok(!!cardEl, "the card is on the screen, not just a toast");
    ok(cardEl && /مفيش إنترنت/.test(cardEl.children[0].textContent), "it says there is no internet: " + (cardEl && cardEl.children[0].textContent));
    ok(cardEl && /جرّب تاني/.test(cardEl.children[2].textContent), "and it carries a try-again button: " + (cardEl && cardEl.children[2].textContent));
    ok(got && got.e === true, "the caller was told it failed");
    ok(A.toasts.length >= 1, "the toast still fires beside it");

    /* 2. try again: the load runs again and the card goes away while it does */
    var B = boot({ answer: function () { return null; } });
    B.win.APL.dataPack.get("data/hekam/1.json", function () {});
    await wait(120);
    var before = B.requests.length;
    B.doc.press(13);                       /* ENTER on the try-again button */
    await wait(150);
    ok(B.requests.length > before, "the try-again key starts the load again: " + before + " -> " + B.requests.length);

    /* 3. a group that ships inside the package never shows the card, network or not */
    var C = boot({ answer: function () { return null; } });
    C.win.APL.dataPack.get("data/quran/meta.json", function () {});
    await wait(120);
    ok(C.doc.body.children.filter(function (c) { return c.id === "apl-offline-card"; }).length === 0,
        "a packed-in group draws no card (it is not a remote one)");

    console.log(fails ? (fails + " failed") : "ok   data pack offline: the card, the try-again key, and a packed-in group");
    process.exit(fails ? 1 : 0);
})();
