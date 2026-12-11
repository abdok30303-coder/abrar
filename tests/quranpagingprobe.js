/* D34: left turns to the next page, right turns back - and the screen shows the new number. */
window.addEventListener("load", function () {
    setTimeout(function () {
        var out = [];
        function pos() { var p = document.querySelector(".mq-read-head__pos"); return p ? p.textContent : "none"; }
        function key(code) { document.dispatchEvent(new KeyboardEvent("keydown", { keyCode: code, which: code, bubbles: true, cancelable: true })); }
        try { APL.quran.open(); } catch (e) { out.push("open_failed=" + e.message); }
        setTimeout(function () {
            out.push("p0=" + pos());
            key(37);                                   /* left: the next page */
            setTimeout(function () {
                out.push("p1=" + pos());
                key(39);                               /* right: the page before */
                setTimeout(function () {
                    out.push("p2=" + pos());
                    key(39);
                    setTimeout(function () {
                        out.push("p3=" + pos());       /* already at page 1: must stay */
                        var log = document.createElement("script");
                        log.type = "text/plain"; log.id = "probelog";
                        log.textContent = "\n" + out.join("\n") + "\n";
                        document.body.appendChild(log);
                        document.title = "PAGE-DONE";
                    }, 700);
                }, 700);
            }, 700);
        }, 1500);
    }, 5000);
});
