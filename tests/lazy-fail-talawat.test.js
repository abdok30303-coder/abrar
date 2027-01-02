/* tests/lazy-fail-talawat.test.js — the recitations page is lazy, and its row is still there.

   2 Jan 2027 (main's order: talawat after quran): js/abrar-talawat.js (73,981 bytes) left the bundle. The radio's
   «تلاوات مختارة» button used to be drawn only when the module existed, so a lazy page would have removed its own
   way in. The row is always drawn now, and the press loads the page through APL.loadFail - a missing file is a
   message naming it with OK to retry, and the page opens once the file is back, with no restart. */
"use strict";
var H = require("./lib-lazy-fail.js");
var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }

(async function () {
    var h = await H.boot({ dead: ["js/abrar-talawat.js"], lang: "ar" });
    try {
        ok(h.bootOk, "the app still boots with js/abrar-talawat.js missing (" + (h.bootErr || "no error") + ")");
        var A = h.A, doc = h.doc;
        ok(!A.abrarTalawat, "the page really is not in the bundle");
        A.abrarRadio.open();
        await H.wait(1200);
        var btn = doc.querySelector(".ard__btn--talawat");
        ok(!!btn, "the «تلاوات مختارة» row is on the radio screen even though the page is not loaded");
        if (btn) btn.dispatchEvent(new h.win.MouseEvent("click", { bubbles: true }));
        await H.wait(2000);
        ok(!!doc.querySelector("#apl-loadfail"), "a message is on the screen when the page cannot load");
        ok(/abrar-talawat\.js/.test(String((doc.querySelector("#apl-loadfail") || {}).textContent || "")), "the message names the file");
        h.dead([]);
        if (btn) btn.dispatchEvent(new h.win.MouseEvent("click", { bubbles: true }));
        await H.wait(3500);
        ok(!!A.abrarTalawat, "the page loaded on the second press (no restart)");
        var real = h.errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(e); });
        ok(real.length === 0, "no console error from the failure path: " + real.slice(0, 2).join(" / "));
    } finally { h.close(); }
    console.log((checks - fails) + "/" + checks + " checks passed");
    process.exit(fails ? 1 : 0);
})().catch(function (e) { console.log("FAIL threw: " + (e && e.message)); process.exit(1); });
