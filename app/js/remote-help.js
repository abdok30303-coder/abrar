/* ============================================================
   js/remote-help.js — «أزرار الريموت»: one short screen that says what each key does.

   Design round 25 (Muse 15): the four colour keys on a Samsung remote did nothing. They now have
   one meaning on every screen - red back one step, green the Home Screen, yellow the tasbih, blue
   this help - and blue is the only one that needed a screen to explain itself. It is a short list,
   not a permanent bar: OK or Back closes it.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;

    var open = false, root = null, nav = null, closeButton = null;

    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    /* what the app actually does with each key - not what a TV manual says */
    function rows() {
        return [
            [L("▲ ▼ ◄ ►", "Up / Down / Left / Right"), L("تحريك المؤشر بين العناصر", "Move the cursor between items")],
            [L("OK", "OK"), L("فتح العنصر المحدد · الضغط المطوّل على آية يشغّل تلاوتها", "Open the selected item · hold OK on a verse to play its recitation")],
            [L("رجوع", "Back"), L("خطوة للخلف · وفي الرئيسية تبقى فيها", "One step back · stays on the Home Screen if already there")],
            [L("الأحمر", "Red"), L("رجوع خطوة (زي زر رجوع)", "Back one step (same as Back)")],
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
        rows().forEach(function (r) {
            var row = el("div", "abhelp__row");
            row.appendChild(el("span", "abhelp__k", r[0]));
            row.appendChild(el("span", "abhelp__d", r[1]));
            list.appendChild(row);
        });
        inner.appendChild(list);
        closeButton = el("button", "abhelp__hint", L("إغلاق · OK أو رجوع", "Close · OK or Back"));
        closeButton.type = "button";
        closeButton.addEventListener("click", close);
        inner.appendChild(closeButton);
        root.appendChild(inner);
        document.body.appendChild(root);
        nav = new APL.Nav({
            rows: true,
            onSelect: close,
            onKey: function (code) {
                if (code === APL.KEY.RETURN || code === APL.KEY.ESC || code === APL.KEY.BACKSPACE) { close(); return true; }
                return code !== APL.KEY.ENTER;   /* the static key legend has no other actions */
            }
        });
    }

    function show() {
        if (open) return;
        build();
        open = true;
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        nav.setTiles([closeButton]);
    }
    function close() {
        if (!open) return;
        open = false;
        try { APL.popNav(nav); } catch (e) {}
        document.body.classList.remove("has-abrar-home");
        if (root && root.parentNode) root.parentNode.removeChild(root);
        root = null; nav = null; closeButton = null;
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
