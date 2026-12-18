/* card-source.js - the card's source screen.
   18 Dec 2026 (Claude, on the shape): the card's press opens one screen that carries the source name, its
   reference, a QR of the published link and the short link itself. On the card a QR or a link would eat the
   three lines the text is allowed, and a TV remote has no pointer, so OK on the card is the shortest way in.
   The text stays Arabic only and the translation stays a link out (rights); the QR is for a phone on the sofa. */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    var root = null, open = false, entry = null, onVerse = null;

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined && text !== null) n.textContent = String(text);
        return n;
    }
    /* the published page a viewer can open on a phone: sunnah.com for a hadith, ihyaussunnah for a wisdom */
    function linkFor(e) {
        if (!e || e.type === "ayah") return null;
        var u = String(e.url || "");
        return /^https?:\/\//.test(u) ? u : null;
    }
    function arDigits(v) {
        return String(v).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".charAt(+d); });
    }
    /* the one line under the title that is not a repeat of it */
    function detailLine(e) {
        if (!e) return "";
        var ar = APL.lang === "ar", ref = String(e.reference || "");
        if (e.type === "ayah") {
            var num = (ref.match(/[0-9\u0660-\u0669]+/g) || []).pop();
            if (!num) return ar ? "الآية" : "Verse";
            return ar ? "الآية " + arDigits(num) : "Verse " + num;
        }
        if (e.type === "hadith") {
            var parts = ref.split("،").map(function (x) { return x.trim(); }).filter(Boolean);
            var book = parts.filter(function (x) { return !/^حديث/.test(x); });
            return book.length ? book.join("، ") : "";
        }
        var name = String(e.source_name || "");
        var dash = name.indexOf("—");
        if (dash >= 0) { var who = name.slice(dash + 1).trim(); if (who && who !== e.label_ar) return who; }
        var p2 = ref.split("،").map(function (x) { return x.trim(); }).filter(function (x) { return x && !/رقم/.test(x); });
        return p2.length ? p2.join("، ") : (name && name !== e.label_ar ? name : "");
    }
    function shortUrl(u) {
        return String(u || "").replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    }
    function build() {
        root = el("section", "ab-screen ab-cardsrc");
        root.setAttribute("role", "dialog");
        root.setAttribute("aria-label", APL.lang === "ar" ? "مصدر النص" : "Text source");
        var inner = el("div", "ab-screen__inner ab-cardsrc__inner");
        root.appendChild(inner);
        document.body.appendChild(root);
    }
    function render() {
        if (!root || !entry) return;
        var inner = root.querySelector(".ab-cardsrc__inner");
        inner.textContent = "";
        var box = el("div", "ab-cardsrc__box");
        /* 18 Dec 2026 (main, on the shots): three lines said the same thing. One title line and one line that
           carries something new - the book for a hadith, the verse number for an ayah, the author for a
           wisdom - then the QR. */
        box.appendChild(el("div", "ab-cardsrc__lab", APL.lang === "ar" ? entry.label_ar : entry.label_latin));
        var detail = detailLine(entry);
        if (detail) box.appendChild(el("div", "ab-cardsrc__ref", detail));
        /* an ayah's url in the pack is the API endpoint, not a page a phone can read: the verse itself is in
           the app's own mushaf, so an ayah carries no link and no QR - only the reference and the OK path. */
        var link = linkFor(entry);
        if (link && APL.qr && APL.qr.canvas) {
            try {
                var q = APL.qr.canvas(link, 260);
                q.className = "ab-cardsrc__qr";
                box.appendChild(q);
            } catch (eQ) {}
        }
        if (link) box.appendChild(el("div", "ab-cardsrc__url", shortUrl(link)));
        box.appendChild(el("div", "ab-cardsrc__hint",
            onVerse ? (APL.lang === "ar" ? "OK يفتح الآية في المصحف · رجوع يقفل" : "OK opens the verse in the mushaf · Back closes")
                    : (APL.lang === "ar" ? "امسح الكود بموبايلك · رجوع يقفل" : "Scan the code with your phone · Back closes")));
        inner.appendChild(box);
    }
    /* the screen is authored on the 1920x1080 canvas like every other one: the scale is written on its own root
       from innerWidth/1920, or at 1280 the left half of the card sits off the screen. */
    function fitScale() {
        try {
            var w = global.innerWidth || 1920;
            if (root) root.style.setProperty("--ab-s", w / 1920);
        } catch (e) {}
    }
    function show(e, verseRun) {
        if (!e) return;
        entry = e; onVerse = verseRun || null;
        if (!root) build();
        open = true;
        render();
        fitScale();
        if (APL.showScreen) APL.showScreen(root, true); else root.classList.add("is-open");
        if (APL.focusScreen) { try { APL.focusScreen(root); } catch (eF) {} }
    }
    function close() {
        if (!root) return;
        open = false;
        root.classList.remove("is-open");
        try { if (root.parentNode) root.parentNode.removeChild(root); } catch (e) {}
        root = null;
        if (APL.showScreen && APL.homeScreen) { try { APL.homeScreen.open(); } catch (eH) {} }
    }
    function onKey(e) {
        if (!open) return false;
        var code = e.keyCode || e.which;
        var K = APL.KEY || {};
        if (code === K.RETURN || code === 10009 || code === K.ESC || code === K.BACKSPACE) { close(); return true; }
        if (code === K.ENTER) { if (onVerse) { var f = onVerse; onVerse = null; close(); try { f(); } catch (eR) {} return true; } }
        return true;   /* the screen holds the keys while it is open */
    }
    global.addEventListener("keydown", function (e) { if (open && onKey(e)) { try { e.preventDefault(); } catch (x) {} } }, true);
    APL.cardSource = { open: show, close: close, isOpen: function () { return open; } };
    if (APL.registerScreen) APL.registerScreen("cardSource", APL.cardSource);
})(window);
