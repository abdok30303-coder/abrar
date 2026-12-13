/* ============================================================
   js/remote-help.js — «أزرار الريموت»: one short screen that says what each key does.

   Design round 25 (Muse 15): the four colour keys on a Samsung remote did nothing. They now have
   one meaning on every screen - red back one step, green the Home Screen, yellow the tasbih, blue
   this help - and blue is the only one that needed a screen to explain itself. It is a short list,
   not a permanent bar: OK or Back closes it.

   12 Dec 2026 (owner, from the design agent's entry audit):
   - the screen had ONE way in, the blue key, and nothing on screen said so; it is now also a row in
     the Home Screen's «خيارات» drawer, beside «الحكمة»;
   - every key name was gold, which his rules reserve for the item that has the action. The names are
     cream now and gold marks the row the cursor is on - which is also the answer to the other
     finding: the rows were not focusable at all, so nothing told the reader this was a list. The rows
     are the tiles now, UP/DOWN walk them, and OK still closes the screen, as the line under them says.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;

    var open = false, root = null, nav = null, rows = [], fitBound = false;

    /* 13 Dec 2026 (measured at 1280x720, Arabic, English and French): this was the only screen whose
       .ab-screen__inner never took a --ab-s scale. The canvas stayed 1920x1080, so at 1280 it sat at
       -640..1280, twelve elements were off the left edge, and the bottom of the list was under the
       screen edge. Same one-line scale every other screen sets on its own root. */
    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    /* what the app actually does with each key - not what a TV manual says */
    function rowsData() {
        return [
            [L("▲ ▼ ◄ ►", "Up / Down / Left / Right"), L("تحريك المؤشر بين العناصر", "Move the cursor between items")],
            [L("OK", "OK"), L("فتح العنصر المحدد · الضغط المطوّل على آية يشغّل تلاوتها", "Open the selected item · hold OK on a verse to play its recitation")],
            [L("رجوع", "Back"), L("خطوة للخلف · ومن الرئيسية يقفل التطبيق", "One step back · on the Home Screen it closes the app")],
            [L("الأخضر", "Green"), L("الرئيسية من أي شاشة", "The Home Screen, from anywhere")],
            [L("الأصفر", "Yellow"), L("السبحة", "The tasbih")],
            [L("الأزرق", "Blue"), L("الشاشة دي", "This screen")],
            [L("خروج", "Exit"), L("يقفل أبرار ويرجّع التلفزيون للقناة", "Closes Abrar and puts the TV back on the channel")]
        ];
    }

    function build() {
        root = el("section", "ab-screen abhelp");
        root.setAttribute("role", "main");
        var inner = el("div", "ab-screen__inner abhelp__inner");
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); } }));
        var head = el("div", "abhelp__head");
        head.appendChild(el("h1", "abhelp__title", L("أزرار الريموت", "Remote buttons")));
        inner.appendChild(head);
        var list = el("div", "abhelp__list");
        rows = [];
        rowsData().forEach(function (r) {
            var row = el("div", "abhelp__row");
            row.setAttribute("role", "listitem");
            row.appendChild(el("span", "abhelp__k", r[0]));
            row.appendChild(el("span", "abhelp__d", r[1]));
            list.appendChild(row);
            rows.push(row);
        });
        list.setAttribute("role", "list");
        inner.appendChild(list);
        /* a line, not a button: OK and Back both close this screen from anywhere on it, so a single
           focusable «close» tile was one more stop that said what the line already says */
        root.appendChild(inner);
        document.body.appendChild(root);
        nav = new APL.Nav({
            rows: true,
            onSelect: close,
            onKey: function (code) {
                if (code === APL.KEY.RETURN || code === APL.KEY.ESC || code === APL.KEY.BACKSPACE) { close(); return true; }
                return false;   /* the arrows walk the rows; OK closes through onSelect */
            }
        });
    }

    function show() {
        if (open) return;
        build();
        fit();
        if (!fitBound) { fitBound = true; global.addEventListener("resize", fit); }
        open = true;
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        nav.setTiles(rows);
        if (rows.length) nav.focus(0);
    }
    function close() {
        if (!open) return;
        open = false;
        try { APL.popNav(nav); } catch (e) {}
        document.body.classList.remove("has-abrar-home");
        if (root && root.parentNode) root.parentNode.removeChild(root);
        root = null; nav = null; rows = [];
        function restore() {
            if (open) return;
            var parent = APL.topNav ? APL.topNav() : null;
            var item = parent && parent.current ? parent.current() : null;
            if (item && item.isConnected && parent.setFocus) parent.setFocus(item);
        }
        if (global.requestAnimationFrame) global.requestAnimationFrame(function () { global.requestAnimationFrame(restore); });
        else global.setTimeout(restore, 0);
    }

    APL.remoteHelp = { open: show, close: close, isOpen: function () { return open; } };
})(window);
