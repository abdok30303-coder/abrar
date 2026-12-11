/* ============================================================
   abrar-khatma.js — «الختمة» for design system v1.20.

   Two cards on the 1760 grid (860 each, 40 apart):

     right  «ورد اليوم»   what today asks, its share, and when the khatma lands
     left   «أنت في»      the hero number: the page you stopped at

   Rules this screen follows:
     - one gold number on the screen, the hero: «45 من 604»
     - no slash inside a number: «45 من 604 صفحة», «14 من 20 صفحة»
     - every number appears once: the juz lives in «أنت في», the daily plan in
       «ورد اليوم», and «الختم المتوقع» is one line, not two cards repeating it
     - inside a card: title, label, the number right under it, the bar, the button
     - the bar fills from the right and is 24px thick
     - «متابعة القراءة» is the gold primary button in «أنت في» (v1.19.4)
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root = null, inner = null, nav = null, tiles = [], openFlag = false;

    var PAGES = 604;
    var PLANS = [21, 10, 7, 4, 2];

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function num(n) { return String(n); }
    function K() { return APL.khatma; }
    function reg(node, run) { tiles.push({ el: node, run: run }); return node; }
    function state() {
        try { return (K() && K().state()) || { page: 1, plan: 20 }; } catch (e) { return { page: 1, plan: 20 }; }
    }
    function readToday() { try { return K().today() || 0; } catch (e) { return 0; } }
    function juzOf(p) { try { return K().juzOf(p); } catch (e) { return 1; } }
    /* «1 صفحة / صفحتان / 3 صفحات / 11 صفحة» — the count agrees with the word */
    function plural(n, one, two, few, many) {
        var c = APL.cityClock;
        if (c && c.plural) { try { return c.plural(n, one, two, few, many); } catch (e) {} }
        return num(n) + " " + many;
    }
    function pagesText(n) {
        return plural(n, L("صفحة", "page"), L("صفحتان", "pages"), L("صفحات", "pages"), L("صفحة", "pages"));
    }
    /* CONVENTION (written down because the design has not fixed it yet):
       today counts as the first reading day. The pages still unread are divided by the daily share, and
       the last of those days is the day the khatma lands, so the date is today + (days - 1).
       With page 1 of 604 and a share of 21 that is ceil(603/21) = 29 days, and 29 days from 1 Rajab
       lands on 30 Rajab — the same answer the owner worked out by hand. If the design later says the
       reading starts tomorrow, only this one line changes: + days instead of + (days - 1). */
    function expected() {
        var st = state(), left = Math.max(0, PAGES - (st.page || 1)), plan = st.plan || 20;
        var days = Math.max(1, Math.ceil(left / plan));
        var d = new Date();
        d.setDate(d.getDate() + (days - 1));
        var txt = "";
        try {
            if (APL.islamic && APL.islamic.toHijri) {
                var h = APL.islamic.toHijri(d.getFullYear(), d.getMonth() + 1, d.getDate());
                if (h) txt = num(h.d) + " " + ((APL.islamic.monthName && APL.islamic.monthName(h.m)) || "");
            }
        } catch (e) { txt = ""; }
        if (!txt) txt = num(d.getDate()) + "/" + num(d.getMonth() + 1);
        return txt;
    }

    function bar(pct) {
        var w = el("div", "abk__bar");
        var f = el("i", "");
        f.style.width = Math.max(0, Math.min(100, pct)) + "%";
        w.appendChild(f);
        return w;
    }

    /* the three lines under the cards: how many khatmas came before, the longest run of days,
       and when the daily share is reminded. Each number agrees with its word. */
    function blocks() {
        var st = state();
        var done = Math.max(0, parseInt(st.done, 10) || 0);
        var streak = 0, best = 0;
        try {
            streak = (K() && K().streak && K().streak()) || 0;
            best = (K() && K().bestStreak && K().bestStreak()) || streak;
        } catch (e) { streak = 0; best = 0; }
        var dayWord = function (n) { return plural(n, L("يوم", "day"), L("يومان", "two days"), L("أيام", "days"), L("يومًا", "days")); };
        var row = el("div", "abk__blocks");

        var b1 = el("div", "ab-card abk__blk");
        b1.appendChild(el("div", "abk__blklab", L("ختمات سابقة", "Previous khatmas")));
        b1.appendChild(el("div", "abk__blkval", done ? plural(done, L("ختمة", "khatma"), L("ختمتان", "two"), L("ختمات", "khatmas"), L("ختمة", "khatmas")) : L("لم تُختم بعد", "None yet")));

        var b2 = el("div", "ab-card abk__blk");
        b2.appendChild(el("div", "abk__blklab", L("أطول سلسلة", "Longest streak")));
        b2.appendChild(el("div", "abk__blkval", best ? dayWord(best) : L("لا توجد سلسلة بعد", "None yet")));
        /* the current run sits under the record, so a reader who broke a long run sees both numbers */
        b2.appendChild(el("div", "abk__blknote", L("الحالية: ", "Now: ") + (streak ? dayWord(streak) : L("لا شيء", "none"))));

        var b3 = el("div", "ab-card abk__blk");
        b3.appendChild(el("div", "abk__blklab", L("تذكير الورد", "Daily reminder")));
        b3.appendChild(el("div", "abk__blkval", L("بعد المغرب", "After Maghrib")));

        row.appendChild(b1); row.appendChild(b2); row.appendChild(b3);
        return row;
    }

    /* ---------- «ورد اليوم» ---------- */
    function cardToday() {
        var st = state(), plan = st.plan || 20, done = Math.min(readToday(), plan);
        var pct = plan ? Math.round(done * 100 / plan) : 0;
        var card = el("div", "ab-card abk__card abk__card--today");

        card.appendChild(el("div", "abk__title", L("ورد اليوم", "Today's share")));
        card.appendChild(el("div", "abk__lab", L("قرأت اليوم", "Read today")));
        var line = el("div", "abk__line");
        line.appendChild(el("span", "abk__big", num(done) + " " + L("من", "of") + " " + num(plan) + " " + L("صفحة", "pages")));
        line.appendChild(el("span", "abk__pct", APL.pct ? APL.pct(pct) : num(pct) + "%"));
        card.appendChild(line);
        card.appendChild(bar(pct));

        var exp = el("div", "ab-card ab-card--inner abk__exp");
        exp.appendChild(el("span", "abk__explab", L("الختم التقديرى", "Expected completion")));
        exp.appendChild(el("span", "abk__expval", expected()));
        card.appendChild(exp);

        var btn = el("div", "abk__btn2", L("ضبط الورد اليومي", "Set the daily share"));
        var run = function () {
            var i = PLANS.indexOf(state().plan);
            var next = PLANS[(i + 1 + PLANS.length) % PLANS.length];
            try { if (K().setPlan) K().setPlan(next); } catch (e) {}
            render(nav && nav.index >= 0 ? nav.index : 0);
        };
        btn.addEventListener("click", run);
        reg(btn, run);
        card.appendChild(btn);
        return card;
    }

    /* ---------- «أنت في» ---------- */
    function cardWhere() {
        var st = state(), page = st.page || 1, juz = juzOf(page);
        var card = el("div", "ab-card abk__card abk__card--where");

        card.appendChild(el("div", "abk__title", L("أنت في", "You are at")));
        card.appendChild(el("div", "abk__lab", L("الصفحة الحالية", "Current page")));
        /* v1.43 (D19): the screen said «١ من ٦٠٤» beside «لم تُختم بعد» and «٠٪». Nothing has been read yet,
           so the position is zero and every number on the screen agrees. Once a page is read it is the page. */
        var done = 0;
        try { done = parseInt((K() && K().state().done), 10) || 0; } catch (e0) { done = 0; }
        var started = page > 1 || readToday() > 0 || done > 0;
        var shownPage = started ? page : 0;
        card.appendChild(el("div", "abk__hero", num(shownPage) + " " + L("من", "of") + " " + num(PAGES)));
        card.appendChild(el("div", "abk__juz", L("الجزء ", "Juz ") + num(juz) + L(" من ", " of ") + num(30)));
        card.appendChild(bar(shownPage * 100 / PAGES));

        var btn = el("div", "abk__btn1", L("متابعة القراءة", "Continue reading"));
        var run = function () { try { if (K() && K().open) K().open(page); } catch (e) {} };
        btn.addEventListener("click", run);
        reg(btn, run);
        card.appendChild(btn);
        return card;
    }

    var NAV = null;
    function navItems() {
        if (NAV) return NAV;
        NAV = [
            { ar: "الرئيسية", icon: "home", en: "Home", run: function () { close(); } },
            { ar: "الصلاة", icon: "prayer", en: "Prayer", run: function () { if (APL.prayerPage) APL.prayerPage.open(); } },
            { ar: "المصحف", icon: "mushaf", en: "Mushaf", run: function () { if (APL.quran) APL.quran.open(); } },
            { ar: "الحديث", icon: "hadith", en: "Hadith", run: function () { if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad(); } },
            { ar: "الأذكار", icon: "adhkar", en: "Adhkar", run: function () { if (APL.prayerPage) APL.prayerPage.openAdhkar(); } },
            { ar: "السبحة", icon: "beads", en: "Tasbih", run: function () { if (APL.openTasbih) APL.openTasbih(); } },
            { ar: "الراديو", icon: "radio", en: "Radio", run: function () { if (APL.abrarRadio) APL.abrarRadio.open(); else if (APL.prayerPage) APL.prayerPage.openStations(); } },
            { ar: "الحسابات", icon: "calc", en: "Calculators", run: function () { if (APL.abrarCalc && APL.abrarCalc.open) APL.abrarCalc.open(); } },
            { ar: "الإعدادات", icon: "settings", en: "Settings", run: function () { if (APL.abrarSettings) APL.abrarSettings.open(); } }
        ];
        return NAV;
    }

    function buildNavBar() {
        var bar = el("div", "ah-nav abset__nav");
        navItems().forEach(function (it, i) {
            var item = el("div", "ah-nav__item" + (i === 2 ? " is-current" : ""), ((APL.navIcons || {})[it.icon] || ""));
            item.appendChild(el("span", "abset__navt", L(it.ar, it.en)));
            item.addEventListener("click", it.run);
            reg(item, it.run);
            bar.appendChild(item);
        });
        inner.appendChild(bar);
    }

    function build() {
        root = el("section", "ab-screen abk");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner abk__inner");
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); } }));
        var top = el("div", "abk__top");
        top.appendChild(el("h1", "abk__title-page", L("الختمة", "Khatma")));
        inner.appendChild(top);
        var wrap = el("div", "abk__wrap");
        wrap.appendChild(cardToday());
        wrap.appendChild(cardWhere());
        inner.appendChild(wrap);
        inner.appendChild(blocks());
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
        var wrap = inner.querySelector(".abk__wrap");
        var bar = inner.querySelector(".ah-nav");
        /* v1.43: build() lays the block row out once, and every render added a second copy - the three
           blocks («لم تُختم بعد» / «لا توجد سلسلة بعد» / «بعد المغرب») were in the DOM twice. */
        var oldBlocks = inner.querySelectorAll(".abk__blocks");
        for (var bi = 0; bi < oldBlocks.length; bi++) oldBlocks[bi].parentNode.removeChild(oldBlocks[bi]);
        if (wrap) wrap.parentNode.removeChild(wrap);
        if (bar) bar.parentNode.removeChild(bar);
        wrap = el("div", "abk__wrap");
        wrap.appendChild(cardToday());
        wrap.appendChild(cardWhere());
        inner.appendChild(wrap);
        inner.appendChild(blocks());
        buildNavBar();
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        nav.focus(tiles.length ? Math.min(keep, tiles.length - 1) : 0);
    }

    function primaryIndex() {
        for (var i = 0; i < tiles.length; i++) {
            if (tiles[i].el && tiles[i].el.classList && tiles[i].el.classList.contains("abk__btn1")) return i;
        }
        return 0;
    }

    function open() {
        if (!root) build();
        openFlag = true;
        render(primaryIndex());
        fit();
        root.classList.add("is-open");
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
    }
    function close() {
        if (!openFlag) return;
        openFlag = false;
        root.classList.remove("is-open");
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
    }

    APL.abrarKhatma = { open: open, close: close, isOpen: function () { return openFlag; } };
})(window);
