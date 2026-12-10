/* ============================================================
   abrar-home.js — the Home screen of design system v1.1.

   One authored grid (1920x1080) scaled to the screen:

     top bar   1760x96 at y=60   (menu + search, clock and date, brand)
     row 1     840x340           next prayer (gold) + qibla (static dial)
     row 2     5 x 168           the five prayer times
     row 3     3 x 164           Mushaf / Adhkar / Radio
     nav bar   1760x96 at y=924  8 items x 208x72

   The old launcher grid is still there underneath: the menu button closes
   this screen and shows it, so nothing that used to be reachable is lost.
   No sensor is read anywhere: the qibla is a fixed bearing for the city.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    if (!APL || !APL.Nav) return;

    var root = null, inner = null, nav = null, openFlag = false, ticker = null;
    var tiles = [], refs = {};

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function p() { return APL.prayer; }
    function L(ar, en) { return APL.lang === "ar" ? ar : en; }

    var SVG = {
        home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.2 12 4l9 7.2"/><path d="M6 10.4V20h12v-9.6"/></svg>',
        prayer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M6 20v-5.5a6 6 0 0 1 12 0V20"/><path d="M12 5.6V8"/><circle cx="12" cy="4" r="1.1"/></svg>',
        mushaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2 2 0 0 1 6 4h5v15H6a2 2 0 0 0-2 1.5z"/><path d="M20 5.5A2 2 0 0 0 18 4h-5v15h5a2 2 0 0 1 2 1.5z"/></svg>',
        hadith: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
        adhkar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c3 3.2 4.5 6 4.5 9a4.5 4.5 0 0 1-9 0c0-3 1.5-5.8 4.5-9z"/><path d="M12 20.5v-2"/></svg>',
        radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 16.5a6.4 6.4 0 0 0 0-9"/><path d="M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 19.2a10.2 10.2 0 0 0 0-14.4"/></svg>',
        calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8h7M8.5 12h1.5M14 12h1.5M8.5 16h1.5M14 16h1.5"/></svg>',
        settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
        menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
        search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
        star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.6l2.6 6.1 6.6.5-5 4.3 1.5 6.4-5.7-3.5-5.7 3.5 1.5-6.4-5-4.3 6.6-.5z"/></svg>',
        bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>'
    };

    var NAV_ITEMS = [
        { key: "home", ar: "الرئيسية", en: "Home", icon: "home", run: function () { if (nav) nav.focus(0); } },
        { key: "prayer", ar: "الصلاة", en: "Prayer", icon: "prayer", run: function () { if (APL.prayerPage) APL.prayerPage.open(); } },
        { key: "mushaf", ar: "المصحف", en: "Mushaf", icon: "mushaf", run: function () { if (APL.quran) APL.quran.open(); } },
        { key: "hadith", ar: "الحديث", en: "Hadith", icon: "hadith", run: function () { openHadith(); } },
        { key: "adhkar", ar: "الأذكار", en: "Adhkar", icon: "adhkar", run: function () { if (APL.prayerPage) APL.prayerPage.openAdhkar(); } },
        { key: "radio", ar: "الراديو", en: "Radio", icon: "radio", run: function () { if (APL.prayerPage) APL.prayerPage.openStations(); } },
        { key: "calc", ar: "الحسابات", en: "Calculators", icon: "calc", run: function () { openCalculators(); } },
        { key: "settings", ar: "الإعدادات", en: "Settings", icon: "settings", run: function () { if (APL.settings) APL.settings.open(); } }
    ];

    function openHadith() {
        if (APL.hadithPage && APL.hadithPage.open) { APL.hadithPage.open(); return; }
        if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad();
    }
    function openCalculators() {
        if (APL.calculators && APL.calculators.open) { APL.calculators.open(); return; }
        if (APL.prayerPage && APL.prayerPage.openOther) APL.prayerPage.openOther();
    }

    /* ---------- small helpers ---------- */
    function hms(ms) {
        var s = Math.max(0, Math.floor(ms / 1000));
        return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor((s % 3600) / 60)) + ":" + pad(s % 60);
    }
    function clockText() {
        var d = new global.Date();
        return pad(d.getHours()) + ":" + pad(d.getMinutes());
    }
    var MON_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    var MON_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    function dateText() {
        var d = new global.Date();
        return APL.lang === "ar"
            ? d.getDate() + " " + MON_AR[d.getMonth()] + " " + d.getFullYear()
            : d.getDate() + " " + MON_EN[d.getMonth()] + " " + d.getFullYear();
    }
    function hijriText() {
        try { if (p() && p().hijri) return p().hijri() || ""; } catch (e) {}
        return "";
    }
    function reg(node, run) { tiles.push({ el: node, run: run }); return node; }

    /* ---------- top bar ---------- */
    function buildTop() {
        var bar = el("div", "ah-top");
        var left = el("div", "ah-top__side");
        var menu = el("div", "ah-ico", SVG.menu);
        menu.setAttribute("role", "button");
        menu.setAttribute("aria-label", L("القائمة", "Menu"));
        menu.addEventListener("click", function () { close(); });
        reg(menu, function () { close(); });
        var search = el("div", "ah-ico", SVG.search);
        search.setAttribute("role", "button");
        search.setAttribute("aria-label", L("بحث", "Search"));
        search.addEventListener("click", function () { searchAction(); });
        reg(search, searchAction);
        left.appendChild(menu); left.appendChild(search);

        var center = el("div", "ah-top__center");
        refs.clock = el("span", "ah-top__clock", clockText());
        refs.date = el("span", "", dateText());
        refs.hijri = el("span", "", hijriText());
        center.appendChild(refs.date);
        center.appendChild(el("span", "ah-top__dot", "\u2022"));
        center.appendChild(refs.clock);
        center.appendChild(el("span", "ah-top__dot", "\u2022"));
        center.appendChild(refs.hijri);

        var brand = el("div", "ah-brand", '<span class="ah-brand__star">' + SVG.star + "</span><span>" + L("أبرار", "Abrar") + "</span>");
        bar.appendChild(left); bar.appendChild(center); bar.appendChild(brand);
        inner.appendChild(bar);
    }
    function searchAction() {
        if (APL.search && APL.search.open) { APL.search.open(); return; }
        close();
    }

    /* ---------- next prayer ---------- */
    function buildNext() {
        var n = p() ? p().next() : null;
        var card = el("div", "ab-card ab-card--gold ah-np");
        var head = el("div", "ah-np__head");
        head.appendChild(el("div", "ah-np__label", L("الصلاة القادمة", "Next prayer")));
        var chip = el("span", "ab-chip ab-chip--gold", '<span style="width:20px;height:20px;display:inline-flex">' + SVG.bell + "</span>" + L("التنبيه مفعّل", "Alert on"));
        head.appendChild(chip);
        card.appendChild(head);

        var mid = el("div", "ah-np__mid");
        mid.appendChild(el("div", "ah-np__name", n ? n.name : L("جارٍ التحميل", "Loading")));
        refs.npTime = el("div", "ah-np__time", n ? p().hhmm(n.time) : "--:--");
        mid.appendChild(refs.npTime);
        card.appendChild(mid);

        var foot = el("div", "ah-np__foot");
        var leftCol = el("div", "ah-np__left");
        leftCol.appendChild(el("div", "ah-np__cap", L("متبقي على الأذان", "Time to the adhan")));
        refs.npCount = el("div", "ah-np__count", n ? hms(n.ms) : "--:--:--");
        leftCol.appendChild(refs.npCount);
        foot.appendChild(leftCol);
        refs.npBar = el("div", "ah-np__bar", "<i style=\"width:0%\"></i>");
        foot.appendChild(refs.npBar);
        card.appendChild(foot);

        card.addEventListener("click", function () { if (APL.prayerPage) APL.prayerPage.open(); });
        reg(card, function () { if (APL.prayerPage) APL.prayerPage.open(); });
        return card;
    }

    /* ---------- qibla (a fixed dial, never a live compass) ---------- */
    function buildQibla() {
        var card = el("div", "ab-card ah-qib");
        var q = (APL.qibla && APL.qibla.label) ? APL.qibla.label(APL.lang !== "ar") : { text: "", point: "" };
        var info = el("div", "ah-qib__info");
        info.appendChild(el("div", "ah-qib__label", L("اتجاه القبلة", "Qibla direction")));
        info.appendChild(el("div", "ah-qib__deg", q.text || "\u2014"));
        info.appendChild(el("div", "ah-qib__from", q.point ? (L("من الشمال", "from north") + " \u00b7 " + L("مكة المكرمة", "Makkah")) : L("اختر المدينة", "Choose a city")));
        info.appendChild(el("div", "ah-qib__hint", L("قرص ثابت لمكة المكرمة \u00b7 OK للتفاصيل", "Fixed dial for Makkah \u00b7 OK for details")));
        card.appendChild(info);
        var dial = el("div", "ah-qib__dial");
        if (APL.qibla && APL.qibla.dial && q.bearing !== null && q.bearing !== undefined) dial.innerHTML = APL.qibla.dial(230, q.bearing);
        card.appendChild(dial);
        card.addEventListener("click", function () { if (APL.prayerPage) APL.prayerPage.open(); });
        reg(card, function () { if (APL.prayerPage) APL.prayerPage.open(); });
        return card;
    }

    /* ---------- the five times ---------- */
    function buildTimes() {
        var row = el("div", "ah-row ah-row--2");
        refs.times = [];
        var list = [];
        try { list = (p() ? p().list() : []).filter(function (t) { return t.key !== "sunrise"; }); } catch (e) { list = []; }
        var nx = p() ? p().next() : null;
        if (!list.length) {
            for (var k = 0; k < 5; k++) {
                var sk = el("div", "ab-card ab-t ah-t");
                row.appendChild(sk);
            }
            return row;
        }
        list.forEach(function (t) {
            var isNext = !!(nx && nx.today && nx.key === t.key);
            var card = el("div", "ab-card ah-t" + (isNext ? " is-next" : ""));
            var top = el("div", "ah-t__top");
            top.appendChild(el("div", "ah-t__name", t.name));
            var chip = t.past ? el("span", "ab-chip ab-chip--ok", "\u2713 " + L("أُدّيت", "Done"))
                : isNext ? el("span", "ab-chip ab-chip--gold", L("الآن", "Now"))
                : el("span", "ab-chip ab-chip--off", L("قادمة", "Next"));
            top.appendChild(chip);
            card.appendChild(top);
            card.appendChild(el("div", "ah-t__time", p().hhmm(t.time)));
            var run = function () { if (APL.prayerPage) APL.prayerPage.open(); };
            card.addEventListener("click", run);
            reg(card, run);
            row.appendChild(card);
        });
        return row;
    }

    /* ---------- shortcuts ---------- */
    function buildShortcuts() {
        var row = el("div", "ah-row ah-row--3");
        var items = [
            { icon: "mushaf", ar: "المصحف", en: "Mushaf", subAr: L("متابعة من حيث توقفت", "Continue where you left"), subEn: "Continue where you left", run: function () { if (APL.quran) APL.quran.open(); } },
            { icon: "adhkar", ar: "الأذكار", en: "Adhkar", subAr: L("أذكار الصباح والمساء", "Morning and evening"), subEn: "Morning and evening", run: function () { if (APL.prayerPage) APL.prayerPage.openAdhkar(); } },
            { icon: "radio", ar: "الراديو", en: "Radio", subAr: L("إذاعة القرآن الكريم", "Quran radio"), subEn: "Quran radio", run: function () { if (APL.prayerPage) APL.prayerPage.openStations(); } }
        ];
        items.forEach(function (it) {
            var card = el("div", "ab-card ah-s");
            var txt = el("div", "ah-s__txt");
            txt.appendChild(el("div", "ah-s__title", L(it.ar, it.en)));
            txt.appendChild(el("div", "ah-s__sub", L(it.subAr, it.subEn)));
            card.appendChild(txt);
            card.appendChild(el("div", "ah-s__ic", SVG[it.icon]));
            card.addEventListener("click", it.run);
            reg(card, it.run);
            row.appendChild(card);
        });
        return row;
    }

    /* ---------- bottom navigation ---------- */
    function buildNavBar() {
        var bar = el("div", "ah-nav");
        NAV_ITEMS.forEach(function (it) {
            var item = el("div", "ah-nav__item" + (it.key === "home" ? " is-current" : ""), SVG[it.icon] + "<span>" + L(it.ar, it.en) + "</span>");
            item.setAttribute("role", "button");
            item.addEventListener("click", it.run);
            reg(item, it.run);
            bar.appendChild(item);
        });
        inner.appendChild(bar);
    }

    /* ---------- render / live update ---------- */
    function render() {
        if (!inner) return;
        var keep = (nav && nav.index >= 0) ? nav.index : 0;
        inner.innerHTML = "";
        tiles = [];
        buildTop();
        var row1 = el("div", "ah-row ah-row--1");
        row1.appendChild(buildNext());
        row1.appendChild(buildQibla());
        inner.appendChild(row1);
        inner.appendChild(buildTimes());
        inner.appendChild(buildShortcuts());
        buildNavBar();
        if (nav) {
            nav.setTiles(tiles.map(function (t) { return t.el; }), true);
            nav.focus(Math.min(keep, tiles.length - 1));
        }
        update();
    }

    function progress() {
        try {
            var n = p().next();
            if (!n || !n.at) return 0;
            var now = new global.Date();
            var list = p().list();
            var prevAt = null;
            for (var i = 0; i < list.length; i++) if (list[i].at && list[i].at <= now) prevAt = list[i].at;
            if (!prevAt) return 0;
            var span = n.at.getTime() - prevAt.getTime();
            if (span <= 0) return 0;
            return Math.max(0, Math.min(100, ((now.getTime() - prevAt.getTime()) / span) * 100));
        } catch (e) { return 0; }
    }

    function update() {
        if (refs.clock) refs.clock.textContent = clockText();
        if (refs.date) refs.date.textContent = dateText();
        if (refs.hijri) refs.hijri.textContent = hijriText();
        var n = p() ? p().next() : null;
        if (n && refs.npCount) {
            refs.npCount.textContent = hms(n.ms);
            if (refs.npTime) refs.npTime.textContent = p().hhmm(n.time);
        }
        if (refs.npBar) {
            var fill = refs.npBar.firstChild;
            if (fill) fill.style.width = progress().toFixed(1) + "%";
        }
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function build() {
        root = el("section", "ab-screen");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner");
        root.appendChild(inner);
        document.body.appendChild(root);
        nav = new APL.Nav({
            onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
            onBack: function () { /* the Home screen is the bottom of the stack */ }
        });
        global.addEventListener("resize", fit);
    }

    function open() {
        if (!root) build();
        openFlag = true;
        render();
        fit();
        root.classList.add("is-open");
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        if (p() && p().refresh) {
            try { p().refresh().then(function () { if (openFlag) render(); }, function () {}); } catch (e) {}
        }
        if (ticker) clearInterval(ticker);
        ticker = setInterval(function () {
            if (!openFlag || document.hidden) return;
            update();
        }, 1000);
        /* the times can change under the screen (a new day, a new city) */
        if (!open.timer) open.timer = setInterval(function () { if (openFlag && !document.hidden) render(); }, 60000);
    }

    function close() {
        if (!openFlag) return;
        openFlag = false;
        if (ticker) { clearInterval(ticker); ticker = null; }
        if (open.timer) { clearInterval(open.timer); open.timer = null; }
        root.classList.remove("is-open");
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
    }

    APL.abrarHome = {
        open: open,
        close: close,
        toggle: function () { if (openFlag) close(); else open(); },
        isOpen: function () { return openFlag; },
        refresh: function () { if (openFlag) render(); }
    };

    /* The Home screen is what the app shows first. The boot splash owns the screen for
       about a second, so this waits for it instead of racing it. */
    function autoOpen() {
        if (openFlag) return;
        try { open(); } catch (e) {}
    }
    if (document.readyState === "complete") global.setTimeout(autoOpen, 1200);
    else global.addEventListener("load", function () { global.setTimeout(autoOpen, 1200); });
})(window);
