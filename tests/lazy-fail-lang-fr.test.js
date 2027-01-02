/* tests/lazy-fail-lang-fr.test.js — a missing French table leaves an Arabic viewer untouched

   2 Jan 2027 (main): with js/lang-fr.js missing this was a already right - it stayed Arabic with no errors; this keeps it that way. It must now say so, and it must open once
   the file is back without a restart. Held by js/load-fail.js and the entry's own loader. */
"use strict";
var H = require("./lib-lazy-fail.js");
var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }
function done() { console.log((checks - fails) + "/" + checks + " checks passed"); process.exit(fails ? 1 : 0); }

(async function () {
    var h = await H.boot({ dead: ["js/lang-fr.js"], lang: "ar" });
    try {
        ok(h.bootOk, "the app still boots with js/lang-fr.js missing (" + (h.bootErr || "no error") + ")");
        var A = h.A, doc = h.doc;
        A.prayerPage.openAdhkar();
        await H.wait(2500);
        ok(!doc.querySelector("#apl-loadfail"), "no message: an Arabic viewer never needed that file");
        ok(doc.querySelectorAll(".adh-card").length === 27, "all 27 sections still load (got " + doc.querySelectorAll(".adh-card").length + ")");
        h.dead([]);
        A.prayerPage.openAdhkar();
        await H.wait(1500);
        ok(doc.querySelectorAll(".adh-card").length === 27, "still 27 after a second open");
        var real = h.errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(e); });
        ok(real.length === 0, "no console error from the failure path: " + real.slice(0, 2).join(" / "));
    } finally { h.close(); }
    done();
})().catch(function (e) { console.log("FAIL threw: " + (e && e.message)); process.exit(1); });
