window.addEventListener("load", function () {
    setTimeout(function () {
        var out = [];
        function pos() { var p = document.querySelector(".mq-read-head__pos"); return p ? p.textContent : "none"; }
        function key(code) { var e = new KeyboardEvent("keydown", { keyCode: code, which: code, bubbles: true, cancelable: true }); document.dispatchEvent(e); }
        try { APL.quran.open(); } catch (e) {}
        setTimeout(function () {
            out.push("p0=" + pos());
            key(37);                     /* left: the next page */
            setTimeout(function () {
                out.push("p1=" + pos());
                key(37);
                setTimeout(function () {
                    out.push("p2=" + pos());
                    key(39);             /* right: back */
                    setTimeout(function () {
                        out.push("p3=" + pos());
                        var log = document.createElement("script");
                        log.type = "text/plain"; log.id = "probelog";
                        log.textContent = "\n" + out.join("\n") + "\n";
                        document.body.appendChild(log);
                        document.title = "M-DONE";
                    }, 700);
                }, 700);
            }, 700);
        }, 1500);
    }, 5000);
});
