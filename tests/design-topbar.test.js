/* tests/design-topbar.test.js — the design mocks and the app agree about the top bar.

   Design round 10 (Muse): the top bar carried three pills («بحث», «خيارات», «الإعدادات») and printed the
   date a second way, so the mock and the shipped screen disagreed about both. The bar now carries one
   «خيارات» («رجوع» too on a screen a level deep), and the date line is Home's: city • date • clock • hijri.
   These assertions hold the mocks to that, because the mock is what the next round is reviewed against.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var DIR = path.join(__dirname, "..", "design");
var files = fs.readdirSync(DIR).filter(function (f) { return /\.html$/.test(f); });
assert.ok(files.length >= 10, "the design mocks are missing");

var withBar = 0;
files.forEach(function (f) {
    var s = fs.readFileSync(path.join(DIR, f), "utf8");
    if (s.indexOf('class="topbar"') === -1) return;
    withBar++;

    /* 1. one pill, and it is «خيارات» */
    var pills = s.match(/<span>(بحث|خيارات|الإعدادات|رجوع)<\/span>/g) || [];
    var labels = pills.map(function (m) { return /<span>([^<]+)<\/span>/.exec(m)[1]; });
    assert.deepEqual(labels.filter(function (l) { return l === "خيارات"; }).length, 1,
        f + ": the top bar keeps exactly one «خيارات»");
    assert.equal(labels.indexOf("بحث"), -1, f + ": «بحث» does not belong in the top bar");
    assert.equal(labels.indexOf("الإعدادات"), -1, f + ": the page name is not a top-bar pill");

    /* 2. the date line: city • date • clock • hijri, «هـ» attached, no weekday */
    var m = /<div class="clockwrap">([\s\S]*?)<\/div>/.exec(s);
    assert.ok(m, f + ": no clock line in the top bar");
    var text = m[1].replace(/<[^>]+>/g, "|");
    assert.ok(/مكة المكرمة/.test(text), f + ": the city is the first part of the line");
    assert.ok(!/الجمعة|السبت|الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس/.test(text),
        f + ": the weekday is not in the line - the Home bar never printed it");
    assert.ok(/٢ رجب ١٤٤٨هـ/.test(text), f + ": the hijri date keeps «هـ» attached, as the app prints it");
    assert.ok(text.indexOf("ديسمبر") < text.indexOf("رجب"),
        f + ": the Gregorian date comes before the hijri one, the order Home used");
});

assert.ok(withBar >= 10, "only " + withBar + " mocks carry a top bar");

/* 3. the page title is the 40px the scale names for a list screen */
var css = fs.readFileSync(path.join(DIR, "app.css"), "utf8");
var t = /\.ptitle\{font-size:(\d+)px/.exec(css);
assert.ok(t, "app.css has no .ptitle rule");
assert.equal(t[1], "40", "the mock page title is 40px, got " + t[1]);

console.log("design-topbar: ok  (" + withBar + " mocks, one pill, one date line)");
