/* Loaded after the bundle by tests/numerals-live.test.js. Adds content AFTER the app has started and
   checks that the numerals module converts it by itself - the observer, not a manual walk - and that it
   leaves everything that is not a number alone.

   The report goes into <script type="text/plain" id="probelog"> and not into the title: the title is
   inside the page, so the module converts the digits in the message too and the numbers would lie.
   Code points, hex, so nothing in the report can be rewritten. */
window.addEventListener("load", function () {
    setTimeout(run, 5000);

    function cps(x) { return Array.prototype.map.call(String(x), function (c) { return c.codePointAt(0).toString(16); }).join(" "); }
    function txt(el) { return (el.textContent || ""); }
    function mk(text, attr) {
        var d = document.createElement("div");
        if (attr) d.setAttribute(attr, "1");
        d.textContent = text;
        document.body.appendChild(d);
        return d;
    }

    function run() {
        var out = [];
        function say(k, v) { out.push(k + "=" + v); }
        function done(tag) {
            var log = document.createElement("script");
            log.type = "text/plain";
            log.id = "probelog";
            log.textContent = "\n" + out.join("\n") + "\n";
            document.body.appendChild(log);
            document.title = tag;
        }
        if (!window.APL || !APL.numerals) { say("why", "no-numerals"); return done("NUM-FAIL"); }

        /* 1. a plain div added now: the observer must convert it on its own */
        var pct = mk("42%");
        /* 2. a bare text node appended into an existing box */
        var host = document.createElement("div");
        document.body.appendChild(host);
        host.appendChild(document.createTextNode("7%"));
        /* 3. text with no digit in it: must not be touched */
        var plain = mk("سورة البقرة");
        /* 4. an element marked latin (the diagnostics screen): must not be converted */
        var latin = mk("64px 1.85", "data-latin");

        setTimeout(function () {
            say("div", cps(txt(pct)));
            say("textnode", cps(txt(host)));
            say("plain", txt(plain) === "سورة البقرة" ? "untouched" : cps(txt(plain)));
            say("latin", txt(latin) === "64px 1.85" ? "untouched" : cps(txt(latin)));

            /* 5. a number the app itself draws after boot: the shared top bar's clock */
            var bar = APL.abrarChrome && APL.abrarChrome.topBar({});
            if (!bar) { say("clock", "no-bar"); return done("NUM-FAIL"); }
            document.body.appendChild(bar);
            setTimeout(function () {
                var clk = bar.querySelector(".ah-top__clocknum");
                say("clock", clk ? cps(txt(clk)) : "missing");
                /* 6. and a value that changes in place: a tick, not a new element */
                if (clk) clk.textContent = "10:41";
                setTimeout(function () {
                    say("tick", clk ? cps(txt(clk)) : "missing");
                    done("NUM-OK");
                }, 400);
            }, 500);
        }, 1500);
    }
});
