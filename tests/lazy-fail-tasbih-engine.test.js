/* tests/lazy-fail-tasbih-engine.test.js — a missing engine is named even when the screen file did load

   2 Jan 2027 (main): with js/tasbih-engine.js missing this was a silent dead press: the screen module was there, its engine was not, and open() did nothing. It must now say so, and it must open once
   the file is back without a restart. Held by js/load-fail.js and the entry's own loader. */
"use strict";
var H = require("./lib-lazy-fail.js");
var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }
function done() { console.log((checks - fails) + "/" + checks + " checks passed"); process.exit(fails ? 1 : 0); }

(async function () {
    var h = await H.boot({ dead: ["js/tasbih-engine.js"], lang: "ar" });
    try {
        ok(h.bootOk, "the app still boots with js/tasbih-engine.js missing (" + (h.bootErr || "no error") + ")");
        var A = h.A, doc = h.doc;
        A.openTasbih();
        await H.wait(2000);
        ok(!!doc.querySelector("#apl-loadfail"), "a message is on the screen");
        ok(/tasbih-engine\.js/.test(String(doc.querySelector("#apl-loadfail").textContent)), "the message names the engine");
        ok(!doc.querySelector(".tb-box"), "the screen really did not open");
        h.dead([]);
        A.openTasbih();
        await H.wait(3000);
        ok(!!doc.querySelector(".tb-box"), "the tasbih opened once the engine was back (no restart)");
        ok(!doc.querySelector("#apl-loadfail"), "the message is gone once the screen is up");
        var real = h.errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(e); });
        ok(real.length === 0, "no console error from the failure path: " + real.slice(0, 2).join(" / "));
    } finally { h.close(); }
    done();
})().catch(function (e) { console.log("FAIL threw: " + (e && e.message)); process.exit(1); });
