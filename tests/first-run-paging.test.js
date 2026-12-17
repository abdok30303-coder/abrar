/* node tests/first-run-paging.test.js - the city grid turns its pages in both directions.

   17 Dec 2026: the old render() clamped the cursor up to the page it was already on, so the first row of
   page 2 could not go back up and no key turned a page backwards - with 121 cities the first page was
   reachable only by leaving the city question. The page follows the cursor now.

   The counter under the grid is what is asserted: it is the screen's own statement of which page the
   viewer is on, and it reads in the fake DOM the same way it reads on the TV. */
"use strict";
var fs = require("fs"), assert = require("assert"), vm = require("vm");
var code = fs.readFileSync(__dirname + "/../app/js/first-run.js", "utf8");

function mk(cities) {
    var store = {}, listeners = [], set = [], pending = [];
    function el() { var e = { style: {}, children: [], attrs: {}, setAttribute: function (k, v) { this.attrs[k] = v; }, getAttribute: function (k) { return this.attrs[k]; },
        appendChild: function (c) { c.parentNode = this; this.children.push(c); }, removeChild: function (c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; } }; return e; }
    var body = el();
    var w = { APL: { sys: {}, lang: "ar", KEY: { UP: 38, DOWN: 40, ENTER: 13, RETURN: 10009, ESC: 27, BACKSPACE: 8 },
            prayer: { setCity: function (k) { set.push(k); } }, toast: function () {} },
        APL_CITIES: cities,
        localStorage: { getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); } },
        document: { createElement: el, body: body, addEventListener: function (t, fn) { listeners.push(fn); }, removeEventListener: function (t, fn) { listeners = listeners.filter(function (x) { return x !== fn; }); } },
        setTimeout: function (fn) { pending.push(fn); } };
    w.addEventListener = function (t, fn) { listeners.push(fn); };
    w.removeEventListener = function (t, fn) { listeners = listeners.filter(function (x) { return x !== fn; }); };
    w.window = w; vm.runInNewContext(code, w);
    return { w: w, body: body, set: set,
        key: function (kc) { var ev = { keyCode: kc, repeat: false, preventDefault: function () {}, stopPropagation: function () {} }; listeners.slice().forEach(function (fn) { fn(ev); }); },
        counter: function () { return body.children[0].children[3].textContent; } };
}

/* one country, thirty cities: two pages of twenty-four */
var cities = [{ key: "cairo", ar: "القاهرة", en: "Cairo", cc: "EG" }], i;
for (i = 1; i < 30; i++) cities.push({ key: "c" + i, ar: "مدينة " + i, en: "City " + i, cc: "EG" });

var t = mk(cities);
assert.ok(t.w.APL.firstRun.open(), "the question opens");
t.key(13);                                   /* OK on the one country opens its cities */
assert.strictEqual(t.counter(), "1 من 2", "page one of two");

/* six Downs from the top-right tile: the last one lands on the first row of page 2 */
for (i = 0; i < 6; i++) t.key(40);
assert.strictEqual(t.counter(), "2 من 2", "Down reaches page two");

/* one step back from the first tile of page two: the page turns back, it does not stay put
   (Up there reaches the screen's «رجوع» by design, so the back step is Right, the grid's own left) */
t.key(39);
assert.strictEqual(t.counter(), "1 من 2", "Right from the first tile of page two turns back to page one");

/* and the first tile still cannot step above the grid */
t.key(39);
assert.strictEqual(t.counter(), "1 من 2", "Right on the first tile stays on page one");
console.log("ok   the city grid pages forwards and backwards");
