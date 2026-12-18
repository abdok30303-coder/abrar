/* v0.1.0 (owner decision 11 Dec 2026): «أطول سلسلة» must be the longest run of reading days, not the
   current one. A reader who read thirty days and then missed one saw «0». These checks pin both numbers:
   the current run and the record, and the record surviving a break. */
var fs = require("fs"), vm = require("vm"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "khatma.js"), "utf8");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }
function p2(n) { return (n < 10 ? "0" : "") + n; }
function key(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return key(d); }

function boot(rec) {
    var store = {};
    store["apl.khatma"] = JSON.stringify(rec);
    var win = {
        localStorage: {
            getItem: function (k) { return k in store ? store[k] : null; },
            setItem: function (k, v) { store[k] = String(v); },
            removeItem: function (k) { delete store[k]; }
        },
        setTimeout: function () {}, setInterval: function () {},
        document: { createElement: function () { return {}; }, body: { appendChild: function () {} } },
        APL: { Nav: function () {}, digits: function (x) { return String(x); }, enx: function (x) { return x; }, toast: function () {}, KEY: {}, pushNav: function () {}, popNav: function () {} }
    };
    win.window = win;
    vm.runInNewContext(src, { window: win, document: win.document, setTimeout: win.setTimeout, setInterval: win.setInterval, Date: Date, Math: Math, Object: Object, JSON: JSON, String: String, parseInt: parseInt, isFinite: isFinite, console: console });
    return { k: win.APL.khatma, store: store };
}

/* 1. thirty days read, then a two-day break: current 0, record 30 */
var log = {};
for (var i = 2; i <= 31; i++) log[daysAgo(i)] = 20;
var a = boot({ page: 1, plan: 21, log: log, start: daysAgo(31), done: 0, kahf: {} });
ok(a.k.streak() === 0, "after a two-day break the current run is 0 (got " + a.k.streak() + ")");
ok(a.k.bestStreak() === 30, "and the record still says 30 days (got " + a.k.bestStreak() + ")");

/* 2. an older device that never stored the record gets it from the log it still keeps */
ok(a.k.state().best === 30, "the record was seeded from the kept log on load (got " + a.k.state().best + ")");

/* 3. reading today starts a new run; the record does not move */
a.k.addRead(5);
ok(a.k.streak() === 1, "today's page starts a run of 1 (got " + a.k.streak() + ")");
ok(a.k.bestStreak() === 30, "the record is untouched by a short run (got " + a.k.bestStreak() + ")");

/* 4. a run that passes the record raises it, and it is written to the store */
var log2 = {};
for (var j = 0; j <= 9; j++) log2[daysAgo(j)] = 21;
var b = boot({ page: 211, plan: 21, log: log2, start: daysAgo(9), done: 0, kahf: {} });
ok(b.k.streak() === 10, "ten days in a row, today included (got " + b.k.streak() + ")");
ok(b.k.bestStreak() === 10, "the record matches the ten-day run (got " + b.k.bestStreak() + ")");
b.k.addRead(1);
/* 18 Dec 2026 (report item 64): the write is coalesced to one 500 ms after the last page turn, and the fake window's
   setTimeout never fires - so the test asks for the flush the reader does when it closes. */
b.k.flush();
var saved = JSON.parse(b.store["apl.khatma"]);
ok(saved.best === 10, "the record is saved with the state (got " + saved.best + ")");

/* 5. a fresh device with no history: no record, no run */
var c = boot({ page: 1, plan: 21, log: {}, start: daysAgo(0), done: 0, kahf: {} });
ok(c.k.bestStreak() === 0, "a new device has no record yet (got " + c.k.bestStreak() + ")");
c.k.addRead(2);
ok(c.k.bestStreak() === 1, "and its first day is a one-day record (got " + c.k.bestStreak() + ")");

console.log(fails ? fails + " check(s) failed" : "all checks passed");
process.exit(fails ? 1 : 0);
