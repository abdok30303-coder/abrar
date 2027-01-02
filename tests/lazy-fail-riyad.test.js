/* tests/lazy-fail-riyad.test.js — the hadith screen keeps the failure state that was already right

   2 Jan 2027 (main): with js/riyad.js missing this was a the one module that already said so - this test keeps it that way. It must now say so, and it must open once
   the file is back without a restart. Held by js/load-fail.js and the entry's own loader. */
"use strict";
var H = require("./lib-lazy-fail.js");
var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }
function done() { console.log((checks - fails) + "/" + checks + " checks passed"); process.exit(fails ? 1 : 0); }

(async function () {
    var h = await H.boot({ dead: ["js/riyad.js"], lang: "ar" });
    try {
        ok(h.bootOk, "the app still boots with js/riyad.js missing (" + (h.bootErr || "no error") + ")");
        var A = h.A, doc = h.doc;
        A.prayerPage.openRiyad();
        await H.wait(2500);
        var body = String(doc.querySelector(".aplpage__body").textContent);
        ok(/\u062A\u0639\u0630/.test(body) || /didn't load/.test(body), "the page says it did not load");
        ok(!!doc.querySelector(".adhh-tile--rnd"), "there is a retry tile");
        h.dead([]);
        A.prayerPage.openRiyad();
        await H.wait(4000);
        ok(doc.querySelectorAll(".adhh-tile").length > 1, "the doors are on the screen after the second press (got " + doc.querySelectorAll(".adhh-tile").length + ")");
        var real = h.errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(e); });
        ok(real.length === 0, "no console error from the failure path: " + real.slice(0, 2).join(" / "));
    } finally { h.close(); }
    done();
})().catch(function (e) { console.log("FAIL threw: " + (e && e.message)); process.exit(1); });
