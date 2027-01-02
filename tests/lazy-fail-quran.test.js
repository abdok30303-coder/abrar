/* tests/lazy-fail-quran.test.js — the tasbih screen says a file is missing instead of a dead press

   2 Jan 2027 (main's order: quran.js out of the bundle, the surah names kept in it): with js/quran.js missing
   the mushaf press must say so instead of doing nothing, and it must open once the file is back without a
   restart. Held by js/load-fail.js and APL.openQuran. */
"use strict";
var H = require("./lib-lazy-fail.js");
var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }
function done() { console.log((checks - fails) + "/" + checks + " checks passed"); process.exit(fails ? 1 : 0); }

(async function () {
    var h = await H.boot({ dead: ["js/quran.js"], lang: "ar" });
    try {
        ok(h.bootOk, "the app still boots with js/quran.js missing (" + (h.bootErr || "no error") + ")");
        ok(!!h.A.surahNameEn, "the surah-name table is in the bundle, so the Home card can still name a surah");
        ok(h.A.surahNameEn(2) === "Al-Baqarah", "and it names the second surah (got " + h.A.surahNameEn(2) + ")");
        var A = h.A, doc = h.doc;
        A.openQuran();
        await H.wait(2000);
        ok(!!doc.querySelector("#apl-loadfail"), "a message is on the screen");
        ok(/quran\.js/.test(String(doc.querySelector("#apl-loadfail").textContent)), "the message names the file");
        ok(!A.quran, "the reader really did not load");
        h.dead([]);
        A.openQuran();
        await H.wait(3000);
        ok(!!A.quran, "the reader loaded on the second press (no restart)");
        ok(!doc.querySelector("#apl-loadfail"), "the message is gone once the reader is up");
        var real = h.errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(e); });
        ok(real.length === 0, "no console error from the failure path: " + real.slice(0, 2).join(" / "));
    } finally { h.close(); }
    done();
})().catch(function (e) { console.log("FAIL threw: " + (e && e.message)); process.exit(1); });
