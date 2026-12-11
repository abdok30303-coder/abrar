window.addEventListener("load", function () {
    setTimeout(function () {
        var out = [];
        function cs(el, p) { return el ? getComputedStyle(el)[p] : "no-el"; }
        var row = document.createElement("div"); row.className = "pp2-row";
        var tm = document.createElement("span"); tm.className = "pp2-row__time ab-num"; tm.textContent = "٥:٢٧";
        row.appendChild(tm); document.body.appendChild(row);
        out.push("pp2_row_time=" + cs(tm, "fontSize"));
        var hint = document.createElement("div"); hint.className = "aplpage__hint"; hint.textContent = "x";
        document.body.appendChild(hint);
        out.push("aplpage_hint=" + cs(hint, "fontSize"));
        out.push("latinword=" + JSON.stringify(APL.numerals.convert("إذاعة mp3islam")));
        out.push("pct=" + JSON.stringify(APL.numerals.convert("42%")));
        try { APL.quran.open(); } catch (e) { out.push("open_failed=" + e.message); }
        setTimeout(function () {
            var eb = document.querySelector(".mq__eyebrow"), note = document.querySelector(".mq__surah-note");
            out.push("eyebrow=" + cs(eb, "fontSize") + " " + (eb ? JSON.stringify(eb.textContent) : "none"));
            out.push("surah_note=" + cs(note, "fontSize") + " " + (note ? JSON.stringify(note.textContent) : "none"));
            var pos = document.querySelector(".mq-read-head__pos");
            out.push("pos_before=" + (pos ? JSON.stringify(pos.textContent) : "none"));
            function key(code, k) { var e = new KeyboardEvent("keydown", { key: k, keyCode: code, which: code, bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(e); document.dispatchEvent(e); }
            key(39, "ArrowLeft");   /* in RTL the left button is the next page */
            setTimeout(function () {
                var pos2 = document.querySelector(".mq-read-head__pos");
                out.push("pos_after_left=" + (pos2 ? JSON.stringify(pos2.textContent) : "none"));
                key(37, "ArrowRight");
                setTimeout(function () {
                    var pos3 = document.querySelector(".mq-read-head__pos");
                    out.push("pos_after_right=" + (pos3 ? JSON.stringify(pos3.textContent) : "none"));
                    var log = document.createElement("script");
                    log.type = "text/plain"; log.id = "probelog";
                    log.textContent = "\n" + out.join("\n") + "\n";
                    document.body.appendChild(log);
                    document.title = "M-DONE";
                }, 700);
            }, 700);
        }, 1500);
    }, 5000);
});
