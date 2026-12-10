/* tests/ayah-ref.test.js — the reference line on «آية اليوم».
   The review found «ابراهيم» without its hamza and a Latin verse number. */
"use strict";
var assert = require("assert");

/* review: the reference on «آية اليوم» must read «سورة إبراهيم: ٧» — correct hamza, Arabic-Indic digits */
(function () {
    var list = require("../app/data/ayah-daily.json");
    var seen = {};
    list.forEach(function (v) { seen[v.ref.split(":")[0]] = 1; });
    var bad = Object.keys(seen).filter(function (n) { return /\u0627\u0628\u0631\u0627\u0647\u064a\u0645/.test(n); });
    assert.equal(bad.length, 0, "surah name without hamza: " + bad.join(", "));
    var APL = require("../app/js/daily-ayah.js").APL;
    APL.lang = "ar";
    APL.cityClock = { arabicDigits: function (s) { return String(s).replace(/[0-9]/g, function (d) { return "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"[+d]; }); } };
    var html = APL.dailyAyah.markup({ text: "x", ref: "\u0633\u0648\u0631\u0629 \u0625\u0628\u0631\u0627\u0647\u064a\u0645: 7" });
    assert.ok(html.indexOf("\u0667") > -1 && html.indexOf(": 7") < 0, "reference digits are not Arabic-Indic: " + html);
}());
