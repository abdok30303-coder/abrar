/* Loaded after the bundle by tests/tasbih-no-reading-block.test.js. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "TB-FAIL throw:" + ((e && e.message) || e); }); }, 2500);
    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function run() {
        var out = {};
        if (!window.APL || !APL.openTasbih) { document.title = "TB-FAIL no-app"; return; }
        APL.openTasbih();
        await pause(2500);
        var wrap = document.querySelector(".tb-countwrap");
        if (!wrap) { document.title = "TB-FAIL the counter screen did not open"; return; }
        /* the reading item that used to land here (Ayat al-Kursi, read once) */
        var text = (wrap.textContent || "");
        out.hasAyat = text.indexOf("آية الكرسي") > -1;
        out.hasReadingBlock = !!document.querySelector(".tb-dhikr-long");
        out.dhikr = ((document.querySelector(".tb-dhikr") || document.querySelector(".tb-dhikr-arb") || {}).textContent || "").slice(0, 30);
        var num = document.querySelector(".tb-num");
        if (!num) { document.title = "TB-FAIL the counter is not on the screen"; return; }
        var nr = num.getBoundingClientRect(), cr = wrap.getBoundingClientRect();
        out.numInside = nr.top >= cr.top - 1 && nr.bottom <= cr.bottom + 1;
        out.numText = num.textContent;
        if (out.hasAyat || out.hasReadingBlock) { document.title = "TB-FAIL the reading block is on the counter screen " + JSON.stringify(out); return; }
        if (!out.numInside) { document.title = "TB-FAIL the counter is cut off " + JSON.stringify(out); return; }
        if (!out.dhikr) { document.title = "TB-FAIL no dhikr is shown at all"; return; }
        document.title = "TB-OK " + JSON.stringify(out);
    }
});
