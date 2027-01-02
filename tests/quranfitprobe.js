/* Loaded after the bundle by tests/quran-fit-stable.test.js: opens the five pages the owner named and
   reports, in the page title, the font size each one settles on. The test runs the browser twice and
   fails when the two runs disagree - the page used to fit at 96px while the Hafs font was still loading
   and at 93px once it was ready, so the same page came out at two sizes. */
window.addEventListener("load", function () {
    var done = false;
    function finish(t) { if (!done) { done = true; document.title = t; } }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    (async function () {
        try {
            /* 2 Jan 2027: the reader is lazy - ask the opener for it (which is what a press does), then wait */
            if (window.APL && !APL.quran && APL.openQuran) { try { APL.openQuran(); } catch (eQ) {} }
            for (var i = 0; i < 80 && !(window.APL && APL.quran); i++) await wait(100);
            if (!window.APL || !APL.quran) return finish("FIT-FAIL no APL.quran");
            var pages = [1, 2, 20, 100, 604], out = [], j;
            for (j = 0; j < pages.length; j++) {
                APL.quran.open(pages[j]);
                await wait(1500);   /* long enough for the webfont and the one refit that follows it */
                var paper = document.querySelector(".mq__paper");
                if (!paper) return finish("FIT-FAIL page " + pages[j] + " drew no paper");
                out.push({
                    page: pages[j],
                    size: parseInt(paper.style.fontSize, 10) || 0,
                    over: paper.scrollHeight > paper.clientHeight + 1
                });
                /* reopening the same page must land on the same size, cache or no cache */
                APL.quran.open(pages[j] === 1 ? 2 : 1);
                await wait(400);
                APL.quran.open(pages[j]);
                await wait(700);
                var again = document.querySelector(".mq__paper");
                out[out.length - 1].reopen = again ? (parseInt(again.style.fontSize, 10) || 0) : 0;
            }
            var bad = out.filter(function (o) { return !o.size || o.over || o.reopen !== o.size; });
            if (bad.length) return finish("FIT-FAIL " + JSON.stringify(bad));
            finish("FIT-OK " + out.map(function (o) { return o.page + ":" + o.size; }).join(","));
        } catch (e) { finish("FIT-FAIL threw: " + (e && e.message)); }
    })();
});
