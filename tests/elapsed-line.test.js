/* node tests/elapsed-line.test.js - the hero's elapsed line in its three languages.

   owner, 12 Dec 10:59: «كلمة مضي ٧٨٪ من الوقت المفروض يظهر الوقت الي مضى بدلها». The line carries the
   elapsed time now, and Arabic has its own form for one, two and 3..10 - «ساعتان» takes no numeral,
   «٥ دقائق» does. The function is read out of the file and run here, so the forms are checked without
   a browser. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var ROOT = path.join(__dirname, "..");
var src = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-home.js"), "utf8");
var start = src.indexOf("function elapsedLine(ms)");
assert.ok(start > 0, "elapsedLine is gone from abrar-home.js");
var i = src.indexOf("{", start), depth = 0, end = i;
for (; i < src.length; i++) { if (src[i] === "{") depth++; else if (src[i] === "}") { depth--; if (!depth) { end = i + 1; break; } } }
var fn = src.slice(start, end);
global.window = global;
require(path.join(ROOT, "app", "js", "city-clock.js"));
var PLURAL = global.APL.cityClock.plural;
function ap(lang) {
    return { lang: lang, cityClock: { plural: PLURAL },
             digits: function (n) { return String(n).replace(/[0-9]/g, function (d) { return "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"[+d]; }); } };
}
function line(lang, ms) { return new Function("APL", "return " + fn)(ap(lang))(ms); }
var H = 3600000, M = 60000;
assert.strictEqual(line("ar", 2 * H + 34 * M), "\u0645\u0636\u0649 \u0633\u0627\u0639\u062a\u0627\u0646 \u0648\u0663\u0664 \u062f\u0642\u064a\u0642\u0629", "two hours is «ساعتان», no numeral");
assert.strictEqual(line("ar", 1 * H + 5 * M), "\u0645\u0636\u0649 \u0633\u0627\u0639\u0629 \u0648\u0627\u062d\u062f\u0629 \u0648\u0665 \u062f\u0642\u0627\u0626\u0642");
assert.strictEqual(line("ar", 45 * M), "\u0645\u0636\u0649 \u0664\u0665 \u062f\u0642\u064a\u0642\u0629");
assert.strictEqual(line("ar", 1 * M), "\u0645\u0636\u0649 \u062f\u0642\u064a\u0642\u0629 \u0648\u0627\u062d\u062f\u0629");
assert.strictEqual(line("ar", 2 * M), "\u0645\u0636\u0649 \u062f\u0642\u064a\u0642\u062a\u0627\u0646");
assert.strictEqual(line("ar", 0), "\u0645\u0636\u0649 \u0623\u0642\u0644 \u0645\u0646 \u062f\u0642\u064a\u0642\u0629");
assert.strictEqual(line("en", 2 * H + 34 * M), "Elapsed: 2h 34m");
assert.strictEqual(line("en", 45 * M), "Elapsed: 45m");
assert.strictEqual(line("fr", 2 * H + 34 * M), "\u00c9coul\u00e9 : 2 h 34 min");
assert.ok(!/[0-9]/.test(line("ar", 11 * H + 12 * M)), "Arabic keeps Arabic-Indic digits");
console.log("ok   elapsed line: Arabic one/two/3..10 forms, English, French, and no Latin digits in Arabic");
