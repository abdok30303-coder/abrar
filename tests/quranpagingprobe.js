/* D34, revised 12 Dec 2026 (owner): LEFT turns to the next page, UP turns back, and RIGHT opens the side
   drawer (the launcher's own read-view keys). The screen must show the new number every time. */
window.addEventListener("load", function () {
    setTimeout(function () {
        var out = [];
        /* v0.2.46: the 94px strip above the paper is gone; the page and the juz are printed by the surah
           header on the paper itself (.mq__subtitle), which is the same fact in the same words. */
        function pos() { var p = document.querySelector(".mq__subtitle") || document.querySelector(".mq-read-head__pos"); return p ? p.textContent : "none"; }
        function key(code) { document.dispatchEvent(new KeyboardEvent("keydown", { keyCode: code, which: code, bubbles: true, cancelable: true })); }
        try { if (APL.openQuran) APL.openQuran(); else APL.quran.open(); } catch (e) { out.push("open_failed=" + e.message); }
        setTimeout(function () {
            out.push("p0=" + pos());
            key(37);                                   /* left: the next page */
            setTimeout(function () {
                out.push("p1=" + pos());
                key(38);                               /* up: the page before */
                setTimeout(function () {
                    out.push("p2=" + pos());
                    key(38);
                    setTimeout(function () {
                        out.push("p3=" + pos());       /* already at page 1: must stay */
                        key(39);                   /* right: the side drawer's door */
                        out.push("p4=" + (document.querySelector(".mq") || {}).className);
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
