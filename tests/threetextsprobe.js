/* Loaded after the bundle by tests/home-three-texts.test.js: the three texts of the day on the Home Screen. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "TXT-FAIL throw:" + ((e && e.message) || e); }); }, 4000);

    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(fn, ms) {
        var t0 = Date.now();
        while (Date.now() - t0 < (ms || 12000)) { if (fn()) return true; await pause(100); }
        return false;
    }
    function cards() { return [].slice.call(document.querySelectorAll(".ah-scard")); }
    function lineHeight(el) { return parseFloat(getComputedStyle(el).lineHeight) || 40; }
    function lines(el) { return Math.round(el.clientHeight / lineHeight(el)); }

    async function run() {
        var out = {};
        if (!(await until(function () { return cards().length === 3; }, 15000))) {
            document.title = "TXT-FAIL cards=" + cards().length; return;
        }
        var cs = cards();
        out.kinds = cs.map(function (c) { return (c.className.match(/ah-scard--(\w+)/) || [])[1]; });
        out.labels = cs.map(function (c) { return (c.querySelector(".ah-scard__lab") || {}).textContent || ""; });
        out.sources = cs.map(function (c) { return (c.querySelector(".ah-scard__s") || {}).textContent || ""; });
        out.textLens = cs.map(function (c) { return ((c.querySelector(".ah-scard__t") || {}).textContent || "").length; });

        /* every card carries a title, a text and a source line */
        for (var i = 0; i < 3; i++) {
            if (!out.labels[i]) { document.title = "TXT-FAIL card " + i + " has no title"; return; }
            if (!out.sources[i]) { document.title = "TXT-FAIL card " + i + " has no source line"; return; }
            if (!out.textLens[i]) { document.title = "TXT-FAIL card " + i + " has no text"; return; }
        }

        /* the text is clamped: two lines at most, whatever the data says */
        out.lines = cs.map(function (c) { return lines(c.querySelector(".ah-scard__t")); });
        out.clamped = out.lines.every(function (n) { return n <= 2; });
        if (!out.clamped) { document.title = "TXT-FAIL text not clamped: " + JSON.stringify(out.lines); return; }

        /* and a text far longer than the card stays at two lines, so the clamp is what does it and not the data */
        var t0 = cs[0].querySelector(".ah-scard__t"), was = t0.textContent;
        t0.textContent = new Array(40).join("نص طويل جدا للاختبار لا ينتهي في سطرين أبدا ");
        await pause(200);
        out.longLines = lines(t0);
        out.longClamped = out.longLines <= 2 && t0.scrollHeight > t0.clientHeight + 1;
        t0.textContent = was;
        if (!out.longClamped) { document.title = "TXT-FAIL a long text is not clamped: " + out.longLines + " lines"; return; }

        /* nothing leaves the frame: the stack ends above the bar and the page does not scroll */
        var stack = document.querySelector(".ah-stack");
        var sr = stack.getBoundingClientRect();
        out.stackBottom = Math.round(sr.bottom);
        out.vh = window.innerHeight;
        /* the Home is designed at 1080: the page may not be taller than that, and the stack may not run under
           the bar. The bar is measured, not assumed - the headless window's own inner height is not 1080. */
        out.docH = document.documentElement.scrollHeight;
        out.pageScroll = out.docH > 1081;
        if (out.pageScroll) { document.title = "TXT-FAIL the home scrolls: doc " + out.docH + " > 1080"; return; }
        var bar = document.querySelector(".ah-nav");
        out.barTop = bar ? Math.round(bar.getBoundingClientRect().top) : null;
        if (!bar) { document.title = "TXT-FAIL the bottom bar was not found"; return; }
        if (sr.bottom > out.barTop) { document.title = "TXT-FAIL the stack runs under the bar: " + out.stackBottom + " > " + out.barTop; return; }
        out.cardBottoms = cs.map(function (c) { return Math.round(c.getBoundingClientRect().bottom); });
        /* the source line may not sit on top of the text: the text's own box ends above it */
        out.textAboveSource = cs.every(function (c) {
            var t = c.querySelector(".ah-scard__t").getBoundingClientRect();
            var s2 = c.querySelector(".ah-scard__s").getBoundingClientRect();
            return t.bottom <= s2.top + 1;
        });
        if (!out.textAboveSource) { document.title = "TXT-FAIL the text runs into its source line"; return; }
        out.sourcesInside = cs.every(function (c) {
            var s = c.querySelector(".ah-scard__s").getBoundingClientRect(), r = c.getBoundingClientRect();
            return s.bottom <= r.bottom + 1 && s.top >= r.top - 1;
        });
        if (!out.sourcesInside) { document.title = "TXT-FAIL a source line left its card"; return; }

        document.title = "TXT-OK " + JSON.stringify(out);
    }
});
