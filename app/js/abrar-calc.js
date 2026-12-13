/* ============================================================
   abrar-calc.js — «الحسابات» for design system v1.20.

     title    «الحسابات» 40px at y=56
     note     «إرشاد حسابي وليس فتوى» on its own line under the title (v1.20 §16.9.5)
     cards    four 848x236 cards, two by two, 40px apart, starting at y=168
     footer   a plain informational line, no card and no border (v1.20 §16.9.6)
     nav      the same nine items as Home

   Each card is one target (v1.20 §16.9.1): the whole card runs its calculator.
   The «ابدأ» button is part of the card, gold and filled only while the card is
   focused, quiet on the three others (v1.20 §16.9.2). The word is «ابدأ» —
   alef, beh, dal, alef with a hamza on top (v1.21 §16.20.1).
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    if (!APL) return;

    var root = null, inner = null, nav = null, tiles = [], openFlag = false;

    var ICO = {
        zakat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 7h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8"/></svg>',
        mawarith: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M12 8v4M6 16v-2h12v2"/></svg>',
        kaffara: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16M4 14h16M8 9v5M16 9v5"/><path d="M5 19h14"/></svg>',
        qada: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="8" r=".9" fill="currentColor"/></svg>'
    };

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function reg(node, run) { tiles.push({ el: node, run: run }); return node; }

    /* 12 Dec 2026: these four calculators live in their own files and are loaded on first use. Calling
       APL.zakat.open() on a module that is not there yet was a dead tap with no message, which is exactly
       what the owner saw on the set. The loader is asked for the module; if even the loader is missing,
       the tap says so instead of doing nothing. */
    function openCalc(kind) {
        var loader = { zakat: "openZakat", maw: "openMaw", qada: "openQada", tracker: "openTracker" }[kind];
        var mod = { zakat: "zakat", maw: "mawareeth", qada: "qada", tracker: "tracker" }[kind];
        try {
            if (typeof APL[loader] === "function") { APL[loader](); return; }
            if (APL[mod] && typeof APL[mod].open === "function") { APL[mod].open(); return; }
        } catch (e) {}
        if (APL.toast) APL.toast(L("تعذّر فتح هذه الصفحة", "Couldn't open this page"), true);
    }

    var CARDS = [
        {
            ar: "الزكاة", en: "Zakat",
            dar: "زكاة المال والذهب والأنعام", den: "Zakat on money, gold and livestock",
            icon: "zakat", run: function () { openCalc("zakat"); }
        },
        {
            ar: "الميراث", en: "Inheritance",
            dar: "توزيع التركة على الورثة", den: "Shares of an estate between heirs",
            icon: "mawarith", run: function () { openCalc("maw"); }
        },
        {
            ar: "الكفارة", en: "Expiation",
            dar: "كفارة اليمين والفطر", den: "Expiation for an oath or a broken fast",
            icon: "kaffara", run: function () { openCalc("qada"); }
        },
        {
            ar: "قضاء الصلوات", en: "Missed prayers",
            dar: "عدّ الصلوات الفائتة وقضاؤها", den: "Count and make up missed prayers",
            icon: "qada", run: function () { openCalc("tracker"); }
        }
    ];

    var NAV = null;
    function navItems() {
        if (NAV) return NAV;
        NAV = [
            { ar: "الرئيسية", icon: "home", en: "Home", run: function () { close(); } },
            { ar: "الصلاة", icon: "prayer", en: "Prayer", run: function () { if (APL.prayerPage) APL.prayerPage.open(); } },
            { ar: "المصحف", icon: "mushaf", en: "Mushaf", run: function () { if (APL.quran) APL.quran.open(); } },
            { ar: "الأذكار", icon: "adhkar", en: "Adhkar", run: function () { if (APL.prayerPage) APL.prayerPage.openAdhkar(); } },
            { ar: "السبحة", icon: "beads", en: "Tasbih", run: function () { if (APL.openTasbih) APL.openTasbih(); } },
            { ar: "الحديث", icon: "hadith", en: "Hadith", run: function () { if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad(); } },
            { ar: "الراديو", icon: "radio", en: "Radio", run: function () { if (APL.abrarRadio) APL.abrarRadio.open(); else if (APL.prayerPage) APL.prayerPage.openStations(); } },
            { ar: "الحسابات", icon: "calc", en: "Calculators", run: function () { } },
            { ar: "الإعدادات", icon: "settings", en: "Settings", run: function () { if (APL.abrarSettings) APL.abrarSettings.open(); } }
        ];
        return NAV;
    }

    function buildNavBar() {
        var bar = el("div", "ah-nav abset__nav");
        navItems().forEach(function (it, i) {
            var item = el("div", "ah-nav__item" + (i === 7 ? " is-current" : ""), ((APL.navIcons || {})[it.icon] || ""));
            item.appendChild(el("span", "abset__navt", L(it.ar, it.en)));
            item.addEventListener("click", it.run);
            reg(item, it.run);
            bar.appendChild(item);
        });
        inner.appendChild(bar);
    }

    function cardEl(c) {
        var card = el("div", "ab-card abc__card");
        var ic = el("div", "abc__ic", ICO[c.icon]);
        card.appendChild(ic);
        var body = el("div", "abc__body");
        body.appendChild(el("div", "abc__t", L(c.ar, c.en)));
        body.appendChild(el("div", "abc__d", L(c.dar, c.den)));
        card.appendChild(body);
        var btn = el("div", "abc__btn", L("ابدأ", "Start"));
        card.appendChild(btn);
        var run = function () { try { c.run(); } catch (e) {} };
        card.addEventListener("click", run);
        reg(card, run);
        return card;
    }

    function build() {
        root = el("section", "ab-screen abc");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner abc__inner");

        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar());
        inner.appendChild(el("h1", "abc__title", L("الحسابات", "Calculators")));
        var note = el("div", "abc__note");
        /* design round 29 (Muse 26): the 24px info mark beside «إرشاد حسابي وليس فتوى» is decoration - the
           sentence next to it already says the thing. It carries no aria of its own, and a screen reader
           announcing an unlabelled graphic in the middle of that line adds noise, not meaning. */
        var noteIc = el("span", "abc__noteic", ICO.info);
        noteIc.setAttribute("aria-hidden", "true");
        note.appendChild(noteIc);
        note.appendChild(el("span", "abc__notet", L("إرشاد حسابي وليس فتوى", "A calculation, not a religious ruling")));
        inner.appendChild(note);

        var grid = el("div", "abc__grid");
        CARDS.forEach(function (c) { grid.appendChild(cardEl(c)); });
        inner.appendChild(grid);

        /* the owner's 11 December decision: an empty «لا توجد حسابات محفوظة» line is not information.
           There is no saved-calculations list in the app yet, so the line is not built at all; when one
           arrives it brings its own empty state. */

        buildNavBar();
        root.appendChild(inner);
        document.body.appendChild(root);

        nav = new APL.Nav({
            rows: true,
            onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
            onBack: function () { close(); }
        });
        global.addEventListener("resize", fit);
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function render(keepIdx) {
        if (!inner) return;
        var keep = (keepIdx !== undefined && keepIdx !== null) ? keepIdx : ((nav && nav.index >= 0) ? nav.index : 0);
        tiles = [];
        var grid = inner.querySelector(".abc__grid");
        var bar = inner.querySelector(".ah-nav");
        if (grid) grid.parentNode.removeChild(grid);
        if (bar) bar.parentNode.removeChild(bar);
        grid = el("div", "abc__grid");
        CARDS.forEach(function (c) { grid.appendChild(cardEl(c)); });
        inner.appendChild(grid);
        buildNavBar();
        if (APL.abrarChrome && APL.abrarChrome.withBarTiles) APL.abrarChrome.withBarTiles(tiles, inner);
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        nav.focus(tiles.length ? Math.min(keep, tiles.length - 1) : 0);
    }

    function open() {
        /* v1.46: one screen open at a time - see APL.closeScreens in js/navigation.js */
        if (APL.closeScreens) APL.closeScreens("calc");
        if (!root) build();
        openFlag = true;
        render(0);
        if (APL.sessionResume) APL.sessionResume.note("calc");
        fit();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
    }
    function close() {
        if (!openFlag) return;
        openFlag = false;
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
    }

    APL.abrarCalc = { open: open, close: close, isOpen: function () { return openFlag; } };

    /* design round 27: the calculator screen is built from scratch on the first press - a title, a note,
       nine cards and their focus rows, which measured 310ms, the slowest first open left. It is built
       while the TV sits idle after the Home Screen instead; the built screen stays closed until open()
       adds is-open, and open() still renders and fits, so nothing is measured while hidden. */
    try {
        var warm = function () { try { if (!root) build(); } catch (e) {} };
        if (global.requestIdleCallback) global.requestIdleCallback(warm, { timeout: 8000 });
        else global.setTimeout(warm, 3000);
    } catch (e2) { global.setTimeout(function () { try { if (!root) build(); } catch (e3) {} }, 3000); }
    /* v1.46: this screen is in the one-screen register (js/navigation.js) */
    if (APL.registerScreen) APL.registerScreen("calc", APL.abrarCalc);
})(window);
