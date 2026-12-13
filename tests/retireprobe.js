/* Loaded after the bundle by tests/retire-direct.test.js. It walks the real retirement route on the
   Prayer page (Other menu -> Retirement calculator), fills the twelve questions, and says in the page
   title whether a result was drawn. The title is used because the app rewrites body digits. */
window.addEventListener("load", function () {
    var done = false;
    function finish(t) { if (!done) { done = true; document.title = t; } }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    (async function () {
        try {
            for (var i = 0; i < 80 && !(window.APL && APL.prayerPage); i++) await wait(100);
            if (!window.APL || !APL.prayerPage) return finish("RETIRE-FAIL no APL.prayerPage");
            APL.prayerPage.open(); await wait(500);
            APL.prayerPage.openOther(); await wait(500);
            var item = null, all = document.querySelectorAll("*"), j;
            for (j = 0; j < all.length; j++) {
                var e = all[j];
                if (!e.children.length && e.textContent.trim() === "حاسبة التقاعد" && e.getBoundingClientRect().width) item = e;
            }
            if (!item) return finish("RETIRE-FAIL no retirement item in the Other menu");
            item.click();
            var box = null, k;
            for (k = 0; k < 100; k++) { box = document.querySelector(".rt-box"); if (box) break; await wait(100); }
            if (!box) return finish("RETIRE-FAIL the calculator never opened");
            if (!window.APL.retireEngine) return finish("RETIRE-FAIL opened without APL.retireEngine (the engine is loaded by another route only)");
            box.querySelector('[data-t="start"]').click(); await wait(250);
            var values = ["40", "60", "80", "100000", "2500", "1000", "0", "0", "0", "0", "0", "0"], v = 0, c, p;
            while (v < values.length) {
                /* the goal screen sits between the fourth and fifth questions */
                var gm = box.querySelector('[data-gm="direct"]');
                if (gm) { gm.click(); await wait(200); continue; }
                for (c = 0; c < values[v].length; c++) {
                    var pad = box.querySelectorAll(".rt-btn[data-p]");
                    for (p = 0; p < pad.length; p++) if (pad[p].getAttribute("data-p") === values[v][c]) pad[p].click();
                }
                var bar = box.querySelector(".rt-btns");
                if (bar && bar.lastChild) bar.lastChild.click();
                v++;
                await wait(80);
            }
            var bars = box.querySelectorAll(".rt-btns");
            if (bars.length && bars[bars.length - 1].lastChild) bars[bars.length - 1].lastChild.click();
            await wait(300);
            var outs = [], nodes = box.querySelectorAll(".rt-out b");
            for (j = 0; j < nodes.length; j++) outs.push(nodes[j].textContent.trim());
            var errs = (window.__errs || []).join(" | ");
            if (errs) return finish("RETIRE-FAIL a script error was thrown: " + errs);
            if (!outs.length) return finish("RETIRE-FAIL no result rows were drawn");
            finish("RETIRE-OK " + outs.join(" ; "));
        } catch (e) { finish("RETIRE-FAIL threw: " + (e && e.message)); }
    })();
});
