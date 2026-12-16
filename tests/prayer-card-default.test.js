/* 16 Dec 2026 (owner: «ودا هيبقي الافتراضي ببرار كمان»). The launcher's prayer widget is the shape a NEW
   install opens with; a TV that already has Abrar keeps the shape it has. Two halves have to agree for that,
   and this test holds both:

     1. js/system.js pins an existing install to "current" once, and only when the card was never chosen -
        a fresh install (no "apl.prefs" at load) is not pinned, so the new default applies to it.
     2. the default everywhere the card is read or shown is "widget", not "current".

   The migration is run here exactly as it is written in system.js (the block is sliced out by its own
   markers), against two storage states, so the two installs are actually distinguished rather than asserted
   about. The read of "apl.prefs" has to happen before the v8.9.89 migration below it writes that key - the
   test checks the order too, because that is the thing that would silently break this.
*/
var assert = require("assert"), fs = require("fs"), vm = require("vm"), path = require("path");
var sys = fs.readFileSync(path.join(__dirname, "..", "app", "js", "system.js"), "utf8");
var home = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-home.js"), "utf8");
var set = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-settings.js"), "utf8");

var START = "    /* 16 Dec 2026 (owner: «ودا هيبقي الافتراضي ببرار كمان»)";
var END = "    /* v8.9.89: one time, the Home Screen prayer widget goes to 175%";
var a = sys.indexOf(START), b = sys.indexOf(END);
assert(a > 0 && b > a, "the one-time card migration is in js/system.js, above the v8.9.89 migration");
assert(sys.indexOf('var prefs = load("apl.prefs", {});') < a,
    "the migration runs after the prefs are loaded");
var block = sys.slice(a, b);

function run(savedPrefs) {
    var store = {};
    if (savedPrefs) store["apl.prefs"] = JSON.stringify(savedPrefs);
    var ctx = {
        prefs: JSON.parse(JSON.stringify(savedPrefs || {})),
        save: function (k, v) { store[k] = JSON.stringify(v); },
        JSON: JSON
    };
    ctx.global = { localStorage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }
    } };
    vm.runInNewContext(block, ctx);
    return { prefs: ctx.prefs, store: store };
}

/* 1a. a TV that already runs Abrar, and never chose a card shape: pinned to the old shape, once */
var old = run({ city: "Makkah", language: "ar" });
assert.strictEqual(old.prefs.prayerCard, "current", "an existing install is pinned to the shape it already shows");
assert.strictEqual(old.prefs.migPrayerCardDefault, 1, "the migration is flagged, so it runs once");
assert.ok(old.store["apl.prefs"], "the pin is written back to the TV");

/* 1b. a fresh install: nothing saved, so nothing is pinned and the new default applies */
var fresh = run(null);
assert.strictEqual(fresh.prefs.prayerCard, undefined, "a fresh install is not pinned to the old shape");
assert.strictEqual(fresh.prefs.migPrayerCardDefault, 1, "the flag is set on a fresh install too");

/* 1c. a viewer who chose a shape himself keeps it, whatever it is */
var chose = run({ prayerCard: "current", language: "en" });
assert.strictEqual(chose.prefs.prayerCard, "current", "a saved choice is never overwritten");
var choseNew = run({ prayerCard: "widget" });
assert.strictEqual(choseNew.prefs.prayerCard, "widget", "a saved choice of the new shape survives the migration");

/* 2. the default that a fresh install lands on is the widget, in the card, in the row and in the picker */
assert.ok(/\(APL\.sys\.pref\("prayerCard"\) \|\| "widget"\) === "widget"/.test(home),
    "the home treats an unset card pref as the launcher widget");
assert.ok(/var cur = pref\("prayerCard"\) \|\| "widget"/.test(set), "the settings row names the widget when unset");
assert.ok(/kind === "prayerCard" \? \(pref\("prayerCard"\) \|\| "widget"\)/.test(set), "the picker marks the widget as current when unset");
assert.strictEqual((set.match(/"prayerCard"\) \|\| "current"/g) || []).length, 0, "no place still defaults the card to the old shape");

console.log("prayer-card-default: 3 migration cases ok, default is the widget");
