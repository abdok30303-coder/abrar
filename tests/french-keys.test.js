/* node tests/french-keys.test.js - lang-fr.js: every entry belongs to a real key, keeps its {placeholders}, has no Arabic and no stray markup change; reports progress (strict when COMPLETE). */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var dir = path.join(__dirname, "..", "app", "js");
global.window = global; require(path.join(dir, "lang-ar.js")); require(path.join(dir, "lang-fr.js"));
var AR = Object.assign({}, global.APL_LANG_AR, global.APL_LANG_AR_EXTRA), FR = global.APL_LANG_FR;
var keys = {};
fs.readdirSync(dir).forEach(function (f) {
    if (!/\.js$/.test(f) || f === "app.bundle.js" || f === "lang-ar.js" || f === "lang-fr.js") return;
    var s = fs.readFileSync(path.join(dir, f), "utf8"), re = /APL\.t\(\s*("(?:[^"\\\n]|\\.)*")/g, m;
    while ((m = re.exec(s))) { var k; try { k = JSON.parse(m[1]); } catch (e) { continue; } if (/[A-Za-z]{3}/.test(k)) keys[k] = f; }
});
function ph(s) { return (String(s).match(/\{\w+\}/g) || []).sort().join(","); }
function tags(s) { return (String(s).match(/<[^>]+>/g) || []).join(""); }
var SRC = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f) && f !== "app.bundle.js" && f !== "lang-fr.js" && f !== "lang-ar.js"; }).map(function (f) { return fs.readFileSync(path.join(dir, f), "utf8"); }).join("\n").replace(/\\u([0-9a-fA-F]{4})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
/* v1.41: the eighteen Riyad as-Salihin doors come from the data pack (data/riyad/riyad.json), not from a
   literal in the code, so the scan above cannot see them. They are named here once so their French stays
   in lang-fr.js with the rest instead of drifting into a second table. */
var DATA_KEYS = [
    "Sincerity and intention", "Repentance and seeking forgiveness",
    "Patience, Piety, Reliance on Allah, Steadfastness and Truthfulness",
    "Watchfulness, fear and hope",
    "Asceticism, scrupulousness, shortened hopes and remembering death",
    "Hastening to good and striving against oneself",
    "Knowledge, following the Sunnah and the prohibition of innovation",
    "Sincere counsel, enjoining what is right and cooperating in righteousness",
    "The rights of Muslims, fulfilling needs and reconciling",
    "The family: the spouses, the children and maintenance",
    "Kindness to parents, upholding kinship and the neighbour's right",
    "Generosity, spending, preferring others and the blame of stinginess",
    "Noble character with people: humility, forbearance, pardon and bearing harm",
    "Everyday manners: the Book of Manners, and the manners of food, clothing and sleep",
    "Greeting, seeking permission, visiting the sick and funerals",
    "The manners of travel, Hajj, spiritual retreat and striving in the way of Allah",
    "Virtues, remembrances, supplication, blessings upon the Prophet and praising Allah",
    "Trustworthiness, justice, the prohibition of wrongdoing and the rights of those in authority",
    "Matters that are forbidden",
    /* the twenty-seven adhkar sections, also from a data pack */
    "Entering and leaving the toilet", "Clothing", "Entering and leaving home", "Eid takbir",
    "Night recitation", "Everyday needs and hardship", "Illness", "Death and dying", "Fasting",
    "Hajj, Umrah and visiting Madinah", "Travel", "Jihad and battle", "Eating and drinking",
    "Sneezing", "Marriage", "Weather and sky", "Other adhkar", "General duas"
];
function inSource(k) { return SRC.indexOf(JSON.stringify(k).slice(1, -1)) >= 0; }   /* inline Arabic/English pairs: the English side is the key */
var problems = [];
Object.keys(FR).forEach(function (k) {
    var v = FR[k];
    if (typeof v !== "string" || !v.trim()) problems.push("empty: " + k);
    if (!keys[k] && !AR.hasOwnProperty(k) && !inSource(k) && DATA_KEYS.indexOf(k) < 0) problems.push("not a real key: " + k);
    if (/[\u0600-\u06FF]/.test(v) && !/[\u0600-\u06FF]/.test(k)) problems.push("Arabic in: " + k);
    if (ph(k) !== ph(v)) problems.push("placeholders differ: " + k + " -> " + v);
    if (tags(k) !== tags(v)) problems.push("markup differs: " + k);
    if (/\u2014/.test(v) !== /\u2014/.test(k.replace(/^[a-z]+\|/, ""))) { /* dashes are a style choice: allowed */ }
});
assert.deepStrictEqual(problems, [], problems.slice(0, 5).join(" | "));
/* v1.41: the hole this test used to have. `keys` only holds strings written as APL.t("…") in the code, so a
   string that reaches the screen through the Arabic table (lang-ar.js: English -> Arabic) was never checked,
   and 100 of them had no French at all: choosing «Français» showed «Loading…», «OK», «Up» and more in English.
   Every key of the Arabic table that the app still uses must have a French entry. Keys that only exist for the
   launcher's own screens are dead here and are not demanded. */
var arLive = Object.keys(AR).filter(function (k) { return inSource(k); });
var arMissing = arLive.filter(function (k) { return !FR.hasOwnProperty(k); });
assert.deepStrictEqual(arMissing, [], "no French for: " + arMissing.slice(0, 8).join(" | ") + " (" + arMissing.length + ")");
var todo = Object.keys(keys).filter(function (k) { return !FR.hasOwnProperty(k); });
console.log("ok   French: " + (Object.keys(keys).length - todo.length) + "/" + Object.keys(keys).length + " literal keys translated, " + arLive.length + " Arabic-table keys used, " + Object.keys(FR).length + " entries");
if (process.env.FR_STRICT || (fs.existsSync(path.join(dir, "..", "..", ".fr-complete")))) assert.deepStrictEqual(todo, [], "untranslated: " + todo.slice(0, 5).join(" | "));
