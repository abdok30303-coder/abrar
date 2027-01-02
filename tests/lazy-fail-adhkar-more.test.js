/* tests/lazy-fail-adhkar-more.test.js — the adhkar home keeps its five quick sections but says the rest did not load

   2 Jan 2027 (main): with js/adhkar-more.js missing this was a screen that looked finished: five sections instead of twenty-seven, and «جارٍ فتح الأذكار…» never resolved. It must now say so, and it must open once
   the file is back without a restart. Held by js/load-fail.js and the entry's own loader. */
"use strict";
var H = require("./lib-lazy-fail.js");
var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }
function done() { console.log((checks - fails) + "/" + checks + " checks passed"); process.exit(fails ? 1 : 0); }

(async function () {
    var h = await H.boot({ dead: ["js/adhkar-more.js"], lang: "ar" });
    try {
        ok(h.bootOk, "the app still boots with js/adhkar-more.js missing (" + (h.bootErr || "no error") + ")");
        var A = h.A, doc = h.doc;
        A.prayerPage.openAdhkar();
        await H.wait(2500);
        ok(!!doc.querySelector(".adh-miss"), "the missing-sections row is on the screen");
        ok(/\u0645\u0646/.test(String(doc.querySelector(".aplpage__title").textContent)), "the title says «5 of 27», not «5»");
        ok(doc.querySelectorAll(".adh-card").length === 6, "five sections plus the retry card (got " + doc.querySelectorAll(".adh-card").length + ")");
        ok(!!doc.querySelector(".adh-card--retry"), "there is a retry card in the grid");
        ok(!/\u062C\u0627\u0631/.test(String(doc.querySelector(".aplpage__body").textContent)), "nothing says «loading» for ever");
        h.dead([]);                       /* the file is back */
        A.prayerPage.openAdhkar();        /* the same press a viewer makes */
        await H.wait(3000);
        ok(A.adhkarLib && A.adhkarLib.length > 0, "the library arrived on the second press (no restart)");
        ok(!doc.querySelector(".adh-miss"), "the missing-sections row is gone");
        ok(doc.querySelectorAll(".adh-card").length === 27, "all 27 sections are on the grid (got " + doc.querySelectorAll(".adh-card").length + ")");
        var real = h.errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(e); });
        ok(real.length === 0, "no console error from the failure path: " + real.slice(0, 2).join(" / "));
    } finally { h.close(); }
    done();
})().catch(function (e) { console.log("FAIL threw: " + (e && e.message)); process.exit(1); });
