/* 13 Dec 2026 (owner, measured): the seven-day strip read zero on every day counted on the adhkar page.
   The page stores its counts per tab (counts: { date, morning: { 0: remaining } }), and the old day total
   added those objects themselves (+{} is NaN), so the day was never written and the strip fell back to 0.
   This test runs the REAL tsStore, then the REAL adhkarWeek over what tsStore wrote - a count, the strip,
   and the strip again after a reload - so a green suite means the number actually reaches the reader. */
var fs = require("fs"), src = fs.readFileSync(__dirname + "/../app/js/prayer-page.js", "utf8");
function ok(c, m) { if (!c) throw Error(m); }
function grab(re) { var m = src.match(re); if (!m) throw Error("not found: " + re); return m[0]; }
var doneSrc = grab(/function doneTotal\(counts, data\) \{[\s\S]*?\n    \}/);
var storeSrc = grab(/function tsStore\(\) \{[\s\S]*?\n    \}/);
var weekSrc = grab(/function adhkarWeek\(\) \{[\s\S]*?\n    \}/);
var doneTotal = new Function("counts", "data", doneSrc + "; return doneTotal(counts, data);");

/* the targets the page reads: three morning adhkar, 33 / 1 / 7 */
var DATA = { morning: [{ count: 33 }, { count: 1 }, { count: 7 }] };
var today = new Date();
function key(off) { var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - off); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
var K0 = key(0), K1 = key(1), K3 = key(3);

/* tsStore as it runs on the page: it reads tsRec / adhkarCounts / adhkarKey and writes window.localStorage */
function store(rec, counts, day) {
    var box = {};
    var win = { localStorage: { getItem: function (k) { return box[k] || null; }, setItem: function (k, v) { box[k] = String(v); } } };
    var fn = new Function("window", "adhkarKey", "tsRec", "adhkarCounts", "doneTotal", "APL", "TS_KEY",
        storeSrc + "\ntsStore(); return tsRec;");
    var out = fn(win, function () { return day; }, rec, counts, doneTotal, { adhkar: DATA }, "apl.tasbih.v1");
    return { rec: out, json: JSON.stringify(out) };
}
/* adhkarWeek as it runs on the page: it reads both stores out of localStorage */
function week(sibhaJson, tasbihJson, cityDay) {
    var win = {
        localStorage: { getItem: function (k) { return k === "apl.tasbih.v1" ? (tasbihJson === undefined ? null : tasbihJson) : sibhaJson; } },
        APL: { today: function () { return cityDay; }, adhkar: DATA }
    };
    return new Function("window", doneSrc + "\n" + weekSrc + "; return adhkarWeek();")(win);
}

/* 1. the shape the page really writes: nested per tab, remaining counts. 3 + 1 + 0 done = 4 */
ok(doneTotal({ date: K0, morning: { 0: 30, 1: 0, 2: 7 } }, DATA) === 4, "nested counts: 3 + 1 + 0 = 4, got " + doneTotal({ date: K0, morning: { 0: 30, 1: 0, 2: 7 } }, DATA));
ok(doneTotal({ date: K0, morning: { 0: 33, 1: 1, 2: 7 } }, DATA) === 0, "nothing counted yet is zero");
ok(doneTotal({ date: K0, morning: { 0: 0 } }, DATA) === 33, "a finished 33 counts 33");
ok(doneTotal(null, DATA) === 0 && doneTotal("x", DATA) === 0, "a damaged store is zero, not NaN");
ok(doneTotal({ date: K0, morning: { 0: "x", 1: -4, 2: 99 } }, DATA) === 0, "text, negative and over-target values add nothing");

/* 2. count on the page -> tsStore writes a NUMBER for the day (not an object) */
var r1 = store({ date: K0, counts: {}, tab: "", pos: {} }, { date: K0, morning: { 0: 30, 1: 0, 2: 7 } }, K0);
ok(typeof r1.rec.days[K0] === "number", "the day is stored as a number, got " + typeof r1.rec.days[K0]);
ok(r1.rec.days[K0] === 4, "the stored day is 4, got " + r1.rec.days[K0]);

/* 3. the strip reads that day: today is the live counts, and it is NOT zero */
var w1 = week(null, r1.json, K0);
ok(w1.length === 7, "seven chips");
ok(w1[6].isToday && w1[6].date === K0, "the last chip is today: " + w1[6].date);
ok(w1[6].total === 4, "today's chip is 4, got " + w1[6].total);

/* 4. after a reload: same stored record, same number (nothing is recomputed from a live object) */
var w2 = week(null, r1.json, K0);
ok(w2[6].total === 4, "after reload today's chip is still 4, got " + w2[6].total);

/* 5. a new day keeps the days behind it, and starts today at zero */
var r2 = store({ date: K1, counts: { morning: { 0: 20 } }, tab: "morning", pos: { morning: 0 }, days: (function () { var o = {}; o[K1] = 12; o[K3] = 5; return o; })() },
    { date: K0, morning: { 0: 33, 1: 1, 2: 7 } }, K0);
ok(r2.rec.date === K0, "the record moves to today");
ok(r2.rec.days[K1] === 12 && r2.rec.days[K3] === 5, "yesterday and the older day survive the day change: " + JSON.stringify(r2.rec.days));
ok(r2.rec.days[K0] === undefined, "today with nothing counted writes no day");
var w3 = week(null, r2.json, K0);
ok(w3[5].total === 12, "yesterday's chip reads 12 from the store, got " + w3[5].total);
ok(w3[6].total === 0, "today's chip is zero when nothing was counted");

/* 6. an older flat store (a plain number per dhikr) still counts instead of turning into a zero */
ok(doneTotal({ date: K0, a: 7, b: 3 }, DATA) === 10, "a flat store adds up: " + doneTotal({ date: K0, a: 7, b: 3 }, DATA));

/* 7. the two stores still add up and nothing is counted twice */
var sibha = JSON.stringify({ day: K0, per: { subhan: 9 }, days: {}, dhikr: "subhan" });
var w4 = week(sibha, r1.json, K0);
ok(w4[6].total === 13, "sibha 9 + page 4 = 13, got " + w4[6].total);

/* 8. the strip never throws on junk in the page store */
[null, "", "not json", '{"date":5,"counts":"x"}', '{"counts":{"morning":{"0":"x"}}}'].forEach(function (j) {
    var out = null;
    try { out = week(null, j, K0); } catch (e) { throw Error("threw on " + j + ": " + e.message); }
    ok(out && out.length === 7 && out.every(function (x) { return isFinite(x.total) && x.total >= 0; }), "junk draws an empty week: " + j);
});

console.log("PASS: adhkar day total: nested counts become a number, the strip shows it, it survives a reload, a new day keeps the days behind it");
