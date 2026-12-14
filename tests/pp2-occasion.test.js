/* 13 Dec 2026 (panel, verified): the prayer screen asked `occ && occ.length` and took `occ[0]`, but
   APL.islamic.occasions() returns {today, hijri, exact, all, core, next, ramadan} - an object with no length -
   so the condition was always false and the nearest-occasion card had never been drawn. This runs the real
   pp2Occasion() against the real shape of that answer, in a DOM. */
var fs = require("fs"), JSDOM;
try { JSDOM = require("jsdom").JSDOM; } catch (e) { console.log("SKIP: needs jsdom (npm install jsdom --no-save)"); process.exit(2); }
var src = fs.readFileSync(__dirname + "/../app/js/prayer-page.js", "utf8");
var m = src.match(/function pp2Occasion\(\) \{[\s\S]*?\n    \}/);
if (!m) throw Error("pp2Occasion not found");
function ok(c, msg) { if (!c) throw Error(msg); }

function run(answer, lang) {
    var dom = new JSDOM("<!doctype html><html><body></body></html>");
    var document = dom.window.document;
    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
    var APL = { lang: lang || "ar", islamic: { occasions: function () { if (answer === "throw") throw Error("boom"); return answer; } } };
    var fn = new Function("document", "el", "APL", "L", "dg", m[0] + "; return pp2Occasion();");
    return fn(document, el, APL, function (a, b) { return a; }, function (x) { return String(x); });
}

/* the shape occasions() really returns: no length, the occasions in all */
var real = { today: 1, hijri: "x", exact: true, all: [
    { ev: { key: "ramadan", names: ["رمضان", "Ramadan", "Ramadan"] }, start: 5, days: 12 },
    { ev: { key: "eid_fitr", names: ["عيد الفطر", "Eid al-Fitr", "Aïd al-Fitr"] }, start: 35, days: 42 }
], core: [], next: null, ramadan: null };
var c = run(real, "ar");
ok(c && c.className === "pp2-occ", "the card is drawn for a day that has an occasion");
ok(/رمضان/.test(c.textContent), "it names the nearest occasion: " + c.textContent);
ok(/12/.test(c.textContent), "and says how many days away it is: " + c.textContent);
ok(!/Eid|عيد الفطر/.test(c.textContent), "only the nearest one is shown: " + c.textContent);
ok(/Ramadan/.test(run(real, "en").textContent), "English names come from the same table");
ok(/Ramadan/.test(run(real, "fr").textContent), "and French when the table has it");

/* a day with nothing ahead: no card, no crash */
ok(run({ today: 1, all: [], core: [], next: null }, "ar") === null, "no occasion draws no card");
ok(run(null, "ar") === null, "no islamic module draws no card");
ok(run("throw", "ar") === null, "a throwing calendar draws no card instead of breaking the screen");

/* the repeating fasts stay in the full list, exactly like the strip above the buttons */
var fastsOnly = { today: 1, all: [
    { ev: { key: "white", names: ["الأيام البيض", "The White Days", "Les jours blancs"] }, days: 3 },
    { ev: { key: "monthu", names: ["صيام الاثنين", "Monday fast", "Jeûne du lundi"] }, days: 1 }
], core: [], next: null };
ok(run(fastsOnly, "ar") === null, "only the weekly fasts ahead draws no card");

/* the daily backup says so when it cannot be written */
var backup = fs.readFileSync(__dirname + "/../app/js/backup.js", "utf8");
var ad = backup.match(/function autoDaily\(\) \{[\s\S]*?\n    \}/);
ok(ad && /APL_ERRLOG/.test(ad[0]), "a daily backup that cannot be saved leaves a line in the error log");
ok(/saved === false/.test(ad[0]), "and it is the save result that decides it");

console.log("PASS: prayer screen occasion card reads occ.all, hides when there is nothing ahead, and a failed daily backup is logged");
