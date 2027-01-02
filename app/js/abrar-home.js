/* ============================================================
   abrar-home.js — the Home screen of design system v1.2.

   One authored grid (1920x1080) scaled to the screen:

     top bar  1760x96  at y=60    menu + search, clock and date, brand
     hero     1760x264 at y=180   one counter for the screen (review 1)
     times    1760x152 at y=460   the day's six times + the progress bar
     wisdom   1760x136 at y=628   «حكمة اليوم» with its source
     action   1760x120 at y=780   «متابعة من حيث توقفت»
     nav bar  1760x96  at y=924   nine items

   Review round on the Home screen (v1.2):
     1. one counter, the hero of the screen: the prayer name at 40px above it,
        the counter at 120px in light gold. The «since the last prayer» line is
        gone from Home entirely, and no second small counter competes with it.
     2. one 4px gold focus ring, a gold fill only on the active element, and no
        white frame anywhere.
     3. nine navigation items, label 22px, icon 40px, even spacing, and the
        unselected items at full contrast.
     4. secondary text in the cards is 28px #C7CDD8.
     5. the wisdom card is «حكمة اليوم» at 136px: 32px text, two lines at most,
        and its source at 22px under it. No religious text without a source.
     6. the times bar runs from the previous prayer to the next one, so after
        Isha it points at Fajr, not back at Asr.
     7. the clock is 54px and the date 30px.
     8. the cards that repeated the nav bar (Mushaf / Adhkar / Radio) are gone;
        the card is an action («متابعة من حيث توقفت»), not a shortcut.

   v0.2.46: there is no launcher grid underneath any more. The menu button opens
   Abrar's own side drawer (js/abrar-drawer.js).
   No sensor is read anywhere.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    if (!APL || !APL.Nav) return;

    var root = null, inner = null, nav = null, openFlag = false, ticker = null, primaryIdx = 0, openIdx = -1;
    var renderQueued = false;   /* worklist 20: one pending rebuild per frame */
    /* 14 Dec 2026 (owner): the two tiles the screen cares about by identity - the counter (bar's Home button)
       and the «آية اليوم» card (where the screen opens). Held as elements because the nav's list leaves out
       hidden tiles, so an index into `tiles` is not an index into the nav. */
    var heroEl = null, wisEl = null;
    var tiles = [], refs = {}, model = null;

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    /* P0 (review): the clock, the date and the countdown all read in the city's zone, never the TV's,
       so a TV set to Riyadh shows Cairo's clock beside Cairo's times. */
    function zone() {
        try { if (p() && p().tz) return p().tz() || "Africa/Cairo"; } catch (e) {}
        return "Africa/Cairo";
    }
    function cityName() {
        try { if (p() && p().cityName) return p().cityName() || ""; } catch (e) {}
        return "";
    }
    function cc() { return APL.cityClock; }
    /* owner v1.17: the date and the Hijri date read Latin digits like the clock */
    function arNum(s) { return String(s); }
    function p() { return APL.prayer; }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }

    var SVG = {
        home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.2 12 4l9 7.2"/><path d="M6 10.4V20h12v-9.6"/></svg>',
        prayer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M6 20v-5.5a6 6 0 0 1 12 0V20"/><path d="M12 5.6V8"/><circle cx="12" cy="4" r="1.1"/></svg>',
        /* 13 Dec 2026: the listening entry needs its own mark; the icon set in js/icons.js has headphones */
        headphones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15.5V12a8 8 0 0 1 16 0v3.5"/><rect x="3" y="14" width="4.6" height="6.6" rx="1.7"/><rect x="16.4" y="14" width="4.6" height="6.6" rx="1.7"/></svg>',
        mushaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2 2 0 0 1 6 4h5v15H6a2 2 0 0 0-2 1.5z"/><path d="M20 5.5A2 2 0 0 0 18 4h-5v15h5a2 2 0 0 1 2 1.5z"/></svg>',
        hadith: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
        hekam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h9a3 3 0 0 1 3 3v14H8a2 2 0 0 1-2-2z"/><path d="M6 3.5v15"/><path d="M9.5 8h5M9.5 11.5h5"/></svg>',
        adhkar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c3 3.2 4.5 6 4.5 9a4.5 4.5 0 0 1-9 0c0-3 1.5-5.8 4.5-9z"/><path d="M12 20.5v-2"/></svg>',
        radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 16.5a6.4 6.4 0 0 0 0-9"/><path d="M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 19.2a10.2 10.2 0 0 0 0-14.4"/></svg>',
        calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8h7M8.5 12h1.5M14 12h1.5M8.5 16h1.5M14 16h1.5"/></svg>',
        settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
        menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
        search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
        beads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.5" stroke-dasharray="2 3"/><circle cx="12" cy="12" r="2.4"/></svg>',
        star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.6l2.6 6.1 6.6.5-5 4.3 1.5 6.4-5.7-3.5-5.7 3.5 1.5-6.4-5-4.3 6.6-.5z"/></svg>',
        book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2 2 0 0 1 6 4h5v15H6a2 2 0 0 0-2 1.5z"/><path d="M20 5.5A2 2 0 0 0 18 4h-5v15h5a2 2 0 0 1 2 1.5z"/><path d="M12 8.5v6"/></svg>',
        chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>'
    };

    var NAV_ITEMS = [
        { key: "home", ar: "الرئيسية", en: "Home", icon: "home", run: function () { focusTile(heroEl, primaryIdx); } },
        { key: "prayer", ar: "الصلاة", en: "Prayer", icon: "prayer", run: function () { if (APL.prayerPage) APL.prayerPage.open(); } },
        { key: "mushaf", ar: "المصحف", en: "Mushaf", icon: "mushaf", run: function () { if (APL.quran) APL.quran.open(); } },
        /* 13 Dec 2026 (owner): the listening page had no entry of its own - it was reachable only from the prayer
           page's tools card and a home tile. It sits next to the Mushaf, where the owner asked for it. */
        { key: "listen", ar: "الاستماع", en: "Listen", icon: "headphones", run: function () { if (APL.openListen) APL.openListen(); } },
        { key: "adhkar", ar: "الأذكار", en: "Adhkar", icon: "adhkar", run: function () { if (APL.prayerPage) APL.prayerPage.openAdhkar(); } },
        { key: "tasbih", ar: "السبحة", en: "Tasbih", icon: "beads", run: function () { openTasbih(); } },
        { key: "hadith", ar: "الحديث", en: "Hadith", icon: "hadith", run: function () { openHadith(); } },
        /* 14 Dec 2026 (owner): «الحكم» in the bar, right after «الحديث», as a second door to the SAME wisdom
           page the «حكم ومواعظ» button opens (prayer-page openHekam) - no new screen and no new card. */
        { key: "hekam", ar: "الحكم", en: "Wisdom", icon: "hekam", run: function () { if (APL.prayerPage && APL.prayerPage.openHekam) APL.prayerPage.openHekam(); } },
        { key: "radio", ar: "الراديو", en: "Radio", icon: "radio", run: function () { if (APL.abrarRadio) APL.abrarRadio.open(); else if (APL.prayerPage) APL.prayerPage.openStations(); } },
        { key: "calc", ar: "الحسابات", en: "Calculators", icon: "calc", run: function () { if (APL.abrarCalc) APL.abrarCalc.open(); else openCalculators(); } },
        { key: "settings", ar: "الإعدادات", en: "Settings", icon: "settings", run: function () { if (APL.abrarSettings) APL.abrarSettings.open(); } }
    ];

    function openHadith() {
        if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad();
    }
    function openTasbih() {
        /* 2 Jan 2027 (main): the Home tile loaded the two files itself and threw both results away, so with
           js/tasbih.js missing the tile was a dead press with no message. One opener now - the bottom bar's,
           which names the file and retries on OK - so every entry fails the same visible way. */
        if (APL.openTasbih) { APL.openTasbih(); return; }
        if (APL.tasbih) { APL.tasbih.open(); return; }
        if (!APL.lazyLoad) return;
        APL.lazyLoad("js/tasbih-engine.js", function (ok) {
            if (!ok) return;
            APL.lazyLoad("js/tasbih.js", function (ok2) { if (ok2 && APL.tasbih) APL.tasbih.open(); });
        });
    }
    function openCalculators() {
        if (APL.abrarCalc && APL.abrarCalc.open) { APL.abrarCalc.open(); return; }
        if (APL.prayerPage && APL.prayerPage.openOther) APL.prayerPage.openOther();
    }

    /* ---------- small helpers ---------- */
    function hms(ms) {
        var s = Math.max(0, Math.floor(ms / 1000));
        return arN(pad(Math.floor(s / 3600)) + ":" + pad(Math.floor((s % 3600) / 60)) + ":" + pad(s % 60));
    }
    /* item 1: the times read 12-hour with ص/م by default; Settings › Clock Format can ask for 24-hour.
       The counter stays a plain duration (05:29:16), never a clock reading. */
    function use24() {
        try { return !!(APL.sys && APL.sys.pref && APL.sys.pref("clockFormat") === "24"); } catch (e) { return false; }
    }
    function suffix(h) { return h < 12 ? L("ص", "AM") : L("م", "PM"); }
    function hhmm(t) {
        var m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
        if (!m) return t || "--:--";
        var h = Number(m[1]);
        if (use24()) return arN(pad(h) + ":" + m[2]);
        var h12 = h % 12; if (!h12) h12 = 12;
        return arN(h12) + ":" + arN(m[2]) + " " + suffix(h);
    }
    /* v0.2.1 (design round 10, Muse): one line for every top bar. The Home Screen and the shared bar
       printed the same moment two different ways, so the formatting moved to abrar-chrome.js and both
       read it; these three keep their names because the rest of this file calls them. */
    function barParts() {
        try { if (APL.abrarChrome && APL.abrarChrome.barParts) return APL.abrarChrome.barParts(); } catch (e) {}
        return null;
    }
    function clockText(bp) {
        if (bp) return bp.clock;
        var c = cc(), t = "";
        if (c && c.hhmm) { try { t = c.hhmm(zone(), new global.Date()); } catch (e) { t = ""; } }
        if (!t) { var d = new global.Date(); t = pad(d.getHours()) + ":" + pad(d.getMinutes()); }
        return hhmm(t);
    }
    /* 14 Dec 2026 (measured): the bar's clock string carries its timezone badge («٣:٤٢ م • بتوقيت مكة») and the
       Home bar has two places that write it - the build and the tick. One function splits it, so the badge is
       its own box in both, and the tick cannot put it back inside the clock. */
    function clockSplit(bp) {
        var raw = String(clockText(bp) || ""), segs = raw.split(/[\u00b7\u2022]|\s{2,}/);
        return { time: segs.shift().trim(), badge: segs.join(" \u00b7 ").trim() };
    }
    /* design round 10 (Muse): the month names, the hijri suffix and the clock moved into
       abrar-chrome.js, where every top bar reads them. One line, one function - the Home Screen used to
       print a different one from the Mushaf. These three keep their names because the rest of this file
       calls them; the fallback below only runs if the shared bar was never loaded. */
    function dateText(bp) {
        if (bp) return bp.date;
        var d = new global.Date();
        return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
    }
    function hijriText(bp) {
        if (bp) return String(bp.hijri).replace(/\s*هـ\s*$/, " هـ");   /* design row 37: one space before «هـ», like the other four screens */
        var s = "";
        try { if (p() && p().hijri) s = p().hijri() || ""; } catch (e) { s = ""; }
        return s;
    }
    function reg(node, run) { tiles.push({ el: node, run: run }); return node; }

    /* 12 Dec 2026 (owner): the status rows (weather, prayer, tasks) and the two floating cards (wisdom,
       hadith) are part of the Home Screen and were click-only - the remote could not reach them at all.
       They arrive from js/home-status.js after this screen has been built, so they are kept here and
       appended to the Home's tiles. They are held by KEY, and the cursor is restored by key: a repaint
       that rebuilds a row, or the 60 s refresh, puts the ring back on the same row - never on whatever
       happens to sit at the same index. */
    var extraTiles = [];
    function allTiles() { return tiles.concat(extraTiles); }

    /* 14 Dec 2026 (owner): a card that is display:none is not a tile the remote can reach. The radio line
       is hidden whenever nothing is playing and it sat in the list as a 0x0 box at index 0, so the ring
       could land on nothing. The nav sees only the tiles that are actually drawn. */
    function navTileIndex(el) {
        if (!nav || !nav.tiles || !el) return -1;
        try { return nav.tiles.indexOf(el); } catch (e) { return -1; }
    }
    function focusTile(el, fallback) {
        if (!nav) return;
        var i = navTileIndex(el);
        nav.focus(i >= 0 ? i : (typeof fallback === "number" ? fallback : 0));
    }
    /* 17 Dec 2026: the cursor on one named button of the bottom bar, by the key the bar carries */
    var homeOpenedOnce = false;
    function focusBarKey(key) {
        try {
            var el2 = root && root.querySelector ? root.querySelector('.ah-nav__item[data-nav="' + key + '"]') : null;
            if (!el2 || !nav) return false;
            var i = navTileIndex(el2);
            if (i < 0) return false;
            nav.focus(i);
            return true;
        } catch (eB) { return false; }
    }
    function navTiles() {
        return allTiles().filter(function (t) {
            try { return !t || !t.el || t.el.style.display !== "none"; } catch (e) { return true; }
        });
    }
    function tileKey(t) {
        if (!t) return "";
        if (t.key) return t.key;
        try { return (t.el && t.el.getAttribute && (t.el.getAttribute("data-hsrow") || t.el.id)) || ""; } catch (e) { return ""; }
    }
    function indexOfKey(k) {
        if (!k) return -1;
        var a = navTiles();
        for (var i = 0; i < a.length; i++) if (tileKey(a[i]) === k) return i;
        return -1;
    }
    /* 12 Dec 2026 (measured): js/home-status.js rebuilds its rows on its own schedule, and every rebuild
       ended in nav.focus() - so a drawer or a page opened on top of Home lost its ring about a second
       after it appeared (measured on the adhkar page and on the «خيارات» drawer: the ring was on the right
       tile at 400 ms and back on Home's hero at 1600 ms). Home's own nav may only hold the ring while Home
       is the screen on top. */
    function homeOnTop() {
        try { return !APL.topNav || APL.topNav() === nav; } catch (e) { return true; }
    }
    /* the ring of whatever screen is on top of Home, kept across a Home rebuild: setTiles() takes the ring
       off the document and puts it on a Home tile, so a covered Home hands it straight back */
    function heldRing() { try { return homeOnTop() ? null : document.querySelector(".is-focused"); } catch (e) { return null; } }
    function restoreRing(held) {
        if (!held || !nav) return;
        try { if (held.isConnected && nav.setFocus) nav.setFocus(held); } catch (e) {}
    }
    function dropRingIfCovered() { restoreRing(heldRing()); }
    function applyTiles(keepKey, keepIdx) {
        if (!nav) return;
        var held = heldRing();
        nav.setTiles(navTiles().map(function (t) { return t.el; }), true);
        if (held) { restoreRing(held); return; }
        var byKey = indexOfKey(keepKey);
        var want = byKey >= 0 ? byKey : Math.min(typeof keepIdx === "number" ? keepIdx : 0, Math.max(0, navTiles().length - 1));
        nav.focus(want);
    }
    /* js/home-status.js calls this every time it rebuilds its rows */
    function setExtraTiles(list) {
        var keepKey = nav && nav.index >= 0 ? tileKey(navTiles()[nav.index]) : "";
        var keepIdx = nav ? nav.index : 0;
        extraTiles = (list || []).filter(function (t) { return t && t.el; });
        applyTiles(keepKey, keepIdx);
    }

    /* ---------- the day model: the previous prayer and the next one ----------
       The times bar used to run from Isha to Asr with Fajr as the next prayer,
       which reads as nonsense on screen. The model walks the lists of the day
       before, the day of the next prayer and the day after, so after midnight
       the previous prayer is last night's Isha and the next one is Fajr. */
    function shiftDay(iso, n) {
        var d = new global.Date(String(iso) + "T00:00:00Z");
        if (isNaN(d.getTime())) return iso;
        d.setUTCDate(d.getUTCDate() + n);
        return d.toISOString().slice(0, 10);
    }
    function dayKeyNow() {
        try {
            var t = APL.today && APL.today();
            if (t && /^\d{4}-\d{2}-\d{2}$/.test(String(t))) return String(t);
        } catch (e) {}
        var d = new global.Date();
        return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }
    function buildModel() {
        var now = new global.Date(), today = dayKeyNow();
        var out = { now: now, prev: null, next: null, rows: [], day: today, pct: 0, left: 0, st: null };
        if (!p() || !p().list) return out;
        var days = [shiftDay(today, -1), today, shiftDay(today, 1)], lists = {}, cands = [];
        days.forEach(function (iso) {
            var rows = [];
            try { rows = p().list(iso) || []; } catch (e) { rows = []; }
            lists[iso] = rows;
            rows.forEach(function (r) { if (r && r.at) cands.push(r); });
        });
        /* one answer for the counter, the strip and the bar (js/prayer-state.js) */
        var st = (APL.prayerState && APL.prayerState.of) ? APL.prayerState.of(cands, now) : null;
        out.st = st;
        out.prev = st ? st.current : null;
        out.next = st ? st.next : null;
        out.left = st ? st.left : 0;
        out.pct = st ? st.pct : 0;
        /* the strip shows the day whose prayer is next, the same day the Prayer page shows */
        var dayIso = today;
        if (out.next) {
            days.forEach(function (iso) {
                (lists[iso] || []).forEach(function (r) { if (r && r.at && r.at.getTime() === out.next.at) dayIso = iso; });
            });
        }
        out.day = dayIso;
        out.rows = lists[dayIso] || [];
        return out;
    }

    /* v0.2.46: the drawer is a screen of its own (js/abrar-drawer.js); the Home Screen only opens it */
    function openMenu(from) {
        try { if (APL.abrarDrawer) { APL.abrarDrawer.open(from); return; } } catch (e) {}
        if (APL.toast) APL.toast(L("القائمة مش متاحة", "The menu is not available"), true);
    }

    /* ---------- top bar ---------- */
    function buildTop() {
        var bar = el("div", "ah-top");
        var left = el("div", "ah-top__side");
        var menu = el("div", "ah-ico", SVG.menu + '<span class="ah-ico__t">' + L("خيارات", "Options") + "</span>");
        menu.setAttribute("role", "button");
        menu.setAttribute("aria-label", L("القائمة", "Menu"));
        /* v0.2.46 (owner 12 Dec 2026): this used to close the Home Screen and show the launcher's desktop
           behind it. That desktop is gone, so the button opens Abrar's own side drawer. */
        menu.addEventListener("click", function () { openMenu(menu); });
        reg(menu, function () { openMenu(menu); });
        left.appendChild(menu);

        var center = el("div", "ah-top__center");
        var bp = barParts();
        refs.city = el("span", "ah-top__city", bp ? bp.city : cityName());
        /* 14 Dec 2026 (measured on ar/en/fr@1920): clockText() carries the whole «٣:٣٩ م • بتوقيت مكة», and the
           Home bar put it in one box - so the timezone note rode inside the clock span and the shared bar's
           own split never ran here. The badge is its own box, as in the shared bar. */
        var cks = clockSplit(bp);
        refs.clock = el("span", "ah-top__clock", cks.time);
        /* 2 Jan 2027 (main): the Home bar's clock carries its own value beside its text, so nothing has to read
           the printed time back (the same shape the shared bar writes) */
        try {
            var cn = bp && bp.clockNow;
            if (cn && cn.ok) {
                refs.clock.setAttribute("data-h", String(cn.h));
                refs.clock.setAttribute("data-mi", String(cn.mi));
                refs.clock.setAttribute("data-pm", cn.pm ? "1" : "0");
            }
        } catch (eCN) {}
        /* v1.41: three boxes with a gap, like the shared bar: one string collapsed its spaces next to
           Arabic-Indic digits and the date read as one word («١١ديسمبر٢٠٢٦»). */
        /* design row 33: one element, non-breaking spaces (see abrar-chrome.js) */
        refs.date = el("span", "ah-top__date", String(dateText(bp)).replace(/[\s\u00A0]+/g, "\u00A0"));
        refs.hijri = el("span", "ah-top__date", hijriText(bp));
        center.appendChild(refs.city);
        center.appendChild(el("span", "ah-top__dot"));
        center.appendChild(refs.date);
        center.appendChild(el("span", "ah-top__dot"));
        center.appendChild(refs.clock);
        refs.tz = el("span", "ah-top__tz", cks.badge);
        if (cks.badge) center.appendChild(refs.tz);
        center.appendChild(el("span", "ah-top__dot"));
        /* 14 Dec 2026 (owner): «درجة الحرارة مش ظاهرة في البار العلوي». The shared bar has carried a
           temperature node (js/abrar-chrome.js .ah-top__wx, painted by its own 30 s tick) since 13 Dec, but
           the Home screen builds its OWN top bar and never added the node - so the one bar the viewer sees
           first was the one without it. Same node, same painter. */
        refs.wx = el("span", "ah-top__wx is-off", '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><b></b>');
        /* 14 Dec 2026 (measured): the separator after the temperature was a sibling of a node that hides itself
           when there is no reading, so with no reading the bar printed «••» - two dots in a row, in all three
           languages. The separator rides inside the temperature's own box and hides with it. */
        refs.wx.appendChild(el("span", "ah-top__dot"));
        center.appendChild(refs.wx);
        center.appendChild(refs.hijri);
        try { if (APL.paintWeather) APL.paintWeather(); } catch (eWx) {}

        var brand = el("div", "ah-brand", "<span>" + L("أبرار", "Abrar") + "</span>");
        bar.appendChild(brand); bar.appendChild(center); bar.appendChild(left);
        inner.appendChild(bar);

        /* 13 Dec 2026 (owner): the radio keeps playing when the viewer leaves its screen - that is what a
           radio should do - but the Home Screen said nothing about it, so the viewer thought he had stopped
           it. A line under the bar says it is on and OK stops it; it is a tile, so the remote can reach it.
           State comes from the same call the control centre reads (APL.radio.isPlaying). */
        refs.radioPill = el("div", "ab-card ah-radio-on");
        /* 13 Dec 2026: the line is about the SOUND, not about the radio: the Quran reader keeps playing too when
           the viewer leaves its screen, so the pill names whichever source is playing and OK stops that one. */
        refs.radioPillT = el("span", "ah-radio-on__t", L("الراديو: قيد التشغيل", "Radio: playing"));
        refs.radioPill.appendChild(refs.radioPillT);
        refs.radioPill.appendChild(el("span", "ah-radio-on__k", L("OK للإيقاف", "OK to stop")));
        /* 13 Dec 2026: it sat at top:104px, inside the top bar (the bar is 60..156), so it covered the clock, the
           date and the brand - measured: the pill's box 80..1840 x 104..160 against the bar's 80..1840 x 60..156.
           The only free strip on this screen is the 60px above the bar, so the line lives there. */
        refs.radioPill.style.cssText = "display:none;position:absolute;top:2px;right:80px;left:80px;" +
            "height:52px;align-items:center;justify-content:space-between;padding:0 26px;border-radius:16px;" +
            "font-size:28px;font-weight:600";
        /* 14 Dec 2026 (owner): the pill's three colours were written into the inline style, so «حبر الليل» kept the
           old gold #F5C842 on the Home screen while every other surface took the theme's copper. They are tokens
           now, with the old values as the fallback for the four shipped themes. */
        refs.radioPill.className = "ab-card ah-radio-on";
        inner.appendChild(refs.radioPill);
        var radioRun = function () {
            try {
                if (APL.quranAudio && APL.quranAudio.isPlaying && APL.quranAudio.isPlaying() && APL.quranAudio.pause) APL.quranAudio.pause();
                else if (APL.radio && APL.radio.stop) APL.radio.stop();
            } catch (eR) {}
            syncRadioPill();
        };
        refs.radioPill.addEventListener("click", radioRun);
        reg(refs.radioPill, radioRun);
        syncRadioPill();
    }

    /* the pill follows the radio: shown while it is really playing, hidden when it is not */
    function syncRadioPill() {
        if (!refs || !refs.radioPill) return;
        var radio = false, reader = false;
        try { radio = !!(APL.radio && APL.radio.isPlaying && APL.radio.isPlaying()); } catch (e) { radio = false; }
        try { reader = !!(APL.quranAudio && APL.quranAudio.isPlaying && APL.quranAudio.isPlaying()); } catch (e2) { reader = false; }
        refs.radioPill.style.display = (radio || reader) ? "flex" : "none";
        if (!(radio || reader) || !refs.radioPillT) return;
        var label;
        if (reader) {
            var nm = { ar: "", en: "" };
            try { nm = (APL.quranAudio.reciterNames && APL.quranAudio.reciterNames()) || nm; } catch (e3) {}
            label = nm.ar ? L("القارئ: " + nm.ar, "Reader: " + nm.en) : L("القارئ: قيد التشغيل", "Reader: playing");
        } else {
            label = L("الراديو: قيد التشغيل", "Radio: playing");
        }
        refs.radioPillT.textContent = label;
    }

    /* ---------- the hero: one counter for the screen ---------- */
    /* owner 16 Dec 2026: «عاوزين الخيار دا يطابق ويديجت الصلاة بالضبط». The second shape is not a restyle of
       this card any more - it is the launcher's prayer widget itself: the markup comes from
       APL.prayer.widgetHtml({variant:"home"}), which is the same function apl-plus-musalla's own home calls,
       so the six columns, their order, their icons and their relative sizes are the launcher's by
       construction and cannot drift from it. Only the frame around it is Abrar's glass. */
    function heroWidgetShape() {
        /* the default is the launcher widget (owner 16 Dec 2026); an install that predates it was pinned to
           "current" by the one-time migration in js/system.js, so only a new install lands here unset */
        try { return !!(APL.sys && APL.sys.pref && (APL.sys.pref("prayerCard") || "widget") === "widget"); } catch (e) { return false; }
    }
    function fillHeroWidget() {
        if (!refs.pwWrap) return;
        var html = "";
        try { html = (APL.prayer && APL.prayer.widgetHtml) ? APL.prayer.widgetHtml({ variant: "home" }) : ""; } catch (e) { html = ""; }
        /* the widget reads its own data; with no times yet it draws nothing, and an empty card would say
           nothing at all, so the reason is written in the card the same way the hero says it */
        refs.pwWrap.innerHTML = html || ('<div class="ah-pw__none">' + L("المواقيت غير متاحة: وصّل التلفاز بالإنترنت مرة واحدة.",
            "Times unavailable: connect the screen to the internet once.") + "</div>");
        /* the home is built before the prayer engine has its times (it starts ~1.8 s after boot), and the
           widget draws nothing without them. Remember which one this is, so update() keeps asking until the
           card really has the widget in it instead of leaving the frame empty. */
        refs.pwFilled = !!html;
        refs.pwAt = Date.now();
    }
    function buildHeroWidget() {
        var card = el("div", "ab-card ah-hero ah-hero--pw");
        var wrap = el("div", "ah-pw");
        refs.pwWrap = wrap;
        fillHeroWidget();
        card.appendChild(wrap);
        var run = function () { if (APL.prayerPage) APL.prayerPage.open(); };
        card.addEventListener("click", run);
        reg(card, run);
        return card;
    }
    function buildHero() {
        if (heroWidgetShape()) return buildHeroWidget();
        var m = model || buildModel();
        var card = el("div", "ab-card ah-hero");
        var main = el("div", "ah-hero__main");
        main.appendChild(el("div", "ah-hero__lab", L("الصلاة القادمة", "Next prayer")));
        /* item 2: the name and its adhan time sit on one small line; the counter is the only big number */
        var line = el("div", "ah-hero__line");
        /* v1.41: «5:27 ص» as one string put the «ص» under the digits in RTL. The number is isolated in its own
           span and the period follows it, the same way the top bar's clock is built. */
        refs.adhan = el("span", "ah-hero__adhan", L("أذان ", "Adhan ") + (m.next && m.next.name ? m.next.name : ""));
        if (m.next && m.next.time) {
            var hm = hhmm(m.next.at ? clockFromAt(m.next.at) : m.next.time).split(/\s+/), num = hm.shift(), per = hm.join(" ");
            var nspan = el("span", "ah-hero__time", num); nspan.setAttribute("dir", "ltr");
            refs.adhan.appendChild(document.createTextNode(" "));
            refs.adhan.appendChild(nspan);
            if (per) { refs.adhan.appendChild(document.createTextNode(" ")); refs.adhan.appendChild(el("span", "ah-hero__per", per)); }
        } else { refs.adhan.appendChild(document.createTextNode("--:--")); }
        line.appendChild(refs.adhan);
        main.appendChild(line);
        refs.count = APL.countBlocks(m.next ? m.left : 0, "ah-hero__count");
        if (!m.next) { for (var ci = 0; ci < refs.count._d.length; ci++) refs.count._d[ci].textContent = "--"; }
        main.appendChild(refs.count);
        /* v1.41: «--:--» with nothing beside it left the reader guessing. Say the reason in one line.
           13 Dec 2026 (review): it said "check the connection" whenever there was no next prayer, and the
           engine does not start until 1.8s after boot - so on the first run the card blamed the network
           while the app was still loading. The line is the reason only once the engine has really failed
           (APL.prayer.state(): ready and an error); while it is loading the card shows «--:--» and nothing
           else, and the status line under it already says what is happening. */
        var pst = (APL.prayer && APL.prayer.state) ? APL.prayer.state() : null;
        var failed = !!(pst && pst.ready && pst.error);
        if (!m.next && failed) {
            main.appendChild(el("div", "ah-hero__calc", L("لا توجد مواقيت محفوظة — تحقق من الاتصال",
                "No saved times — check the connection")));
        }
        /* v1.30: when no month is saved and there is no network the times are worked out on the TV.
           Say so, so a minute's difference from the online day reads as a source, not as an error. */
        if (APL.prayer && APL.prayer.isCalc && APL.prayer.isCalc()) {
            main.appendChild(el("div", "ah-hero__calc", L("مواقيت محسوبة محليًا", "Times calculated on this TV")));
        }

        /* v1.14 §16.10: the hero's other half carries the window itself — its name above an 8px
           line, and how much of it has passed below. No dead space, no decoration. */
        var side = el("div", "ah-hero__side");
        refs.range = el("div", "ah-hero__range", rangeText(m));
        side.appendChild(refs.range);
        var track = el("div", "ah-hero__track");
        refs.heroFill = el("i", "");
        setW(refs.heroFill, Math.round(m.pct) + "%");
        track.appendChild(refs.heroFill);
        side.appendChild(track);
        /* owner 14 Dec 2026 (Muse): how long ago the last adhan was, under the window's own line. It is the
           third child of the side column and the only thing that moves when it appears. */
        refs.elapsed = el("div", "ah-hero__elapsed", "");
        side.appendChild(refs.elapsed);

        card.appendChild(main);
        card.appendChild(side);
        var run = function () { if (APL.prayerPage) APL.prayerPage.open(); };
        card.addEventListener("click", run);
        reg(card, run);
        return card;
    }
    /* Draw numeric labels in the selected digit style before they are inserted. */
    function arN(x) { return APL.digits ? APL.digits(String(x)) : String(x); }
    /* «74%»: Latin digits and a Latin percent sign inside an LTR isolate, so the sign stays
       attached to its number and never jumps to the other side of it in the RTL line. */
    /* French puts a space before the sign («75 %»); Arabic and English do not. The isolate keeps the pair
       from flipping in an RTL line. */
    function pctText(v) {
        var n = Math.round(Number(v) || 0);
        /* the digits are born in the chosen set: writing Latin and letting the numerals pass convert
           them leaves one frame of Latin digits in an Arabic line */
        if (APL.pct) return APL.pct(n);      /* D30: one helper for every percentage in the app */
        if (APL.digits) n = APL.digits(String(n));
        return "\u2066" + n + (APL.lang === "fr" ? " %" : "%") + "\u2069";
    }
    function hm(ms) {
        var t = Math.max(0, Math.floor(ms / 1000));
        return Math.floor(t / 3600) + ":" + pad(Math.floor((t % 3600) / 60));
    }
    function rangeText(m) {
        if (!m.prev || !m.next) return "";
        return L("من ", "From ") + (m.prev.name || "") + L(" إلى ", " to ") + (m.next.name || "");
    }

    /* ---------- the times strip: three states, from the clock only ---------- */
    var STATE_WORD = {
        passed: function () { return L("مضت", "Passed"); },
        now: function () { return L("الآن", "Now"); },
        upcoming: function () { return L("قادمة", "Upcoming"); }
    };
    /* 18 Dec 2026 (owner): the hero's «أذان الفجر …» line and the times strip printed the row's saved
       «HH:MM» string, while the countdown was computed from the row's own Date. In one state on screen the
       two disagreed («٣:١٥ ص» beside a countdown that only works for «٥:٣١ ص») - two sources for one number.
       A row's clock time is now READ FROM ITS DATE, in the city's own zone, the same way the top bar's
       clock is; the saved string is only a fallback for a row that carries no Date. */
    function clockFromAt(at) {
        if (!at) return "";
        var d = new Date(at);
        try {
            var c = cc();
            if (c && c.hhmm) {
                var s = c.hhmm(zone(), d);
                if (s && /^\d{1,2}:\d{2}/.test(String(s))) return hhmm(s);
            }
        } catch (e) {}
        /* 18 Dec 2026 (measured): on a first paint the city-clock module may not be there yet, and the label then
           fell back to the row's saved string - which is how «٣:١٥ ص» survived beside a countdown computed from
           the row's Date. The fallback is now the Date itself, formatted in the city's zone: never the string. */
        try {
            var f = new Intl.DateTimeFormat("en-GB", { timeZone: zone(), hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
            if (/^\d{2}:\d{2}/.test(f)) return hhmm(f);
        } catch (e2) {}
        try { return hhmm(("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2)); } catch (e3) {}
        return "";
    }
    function timeParts(t) {
        var full = hhmm(t);
        var mm = /^(.*?)\s+(\S+)$/.exec(full);
        return mm ? { h: mm[1], s: mm[2] } : { h: full, s: "" };
    }
    function buildTimes() {
        var m = model || buildModel();
        var card = el("div", "ab-card ah-times");
        var row = el("div", "ah-times__row");
        /* owner decision 11 Dec 03:09: the Home row is the five prayers. Sunrise is not one of them and
           stays on the Prayer screen, where the whole day is laid out. */
        (m.rows || []).filter(function (r) { return !/^sunrise$/.test(String(r.key || "")); }).forEach(function (r) {
            var st = (APL.prayerState && APL.prayerState.stateOf) ? APL.prayerState.stateOf(m.st, r) : "";
            var next = !!(m.next && r.at && r.at.getTime() === m.next.at);
            var chip = el("div", "ah-t" + (next ? " is-next" : "") + (st ? " is-" + st : ""));
            var head = el("div", "ah-t__head");
            head.appendChild(el("span", "ah-t__n", r.name || ""));
            /* owner v1.20 review: every tile is exactly the same shape, name over time, both white.
               The countdown lives in the hero and nowhere else (one number per screen), «بعد 4:13» read
               like a clock time, and the coming prayer is marked by its gold frame and lighter fill only. */
            chip.appendChild(head);
            var tv = el("span", "ah-t__v");
            var tp = timeParts(r.at ? clockFromAt(r.at) : r.time);
            tv.appendChild(el("span", "ah-t__d", tp.h));
            if (tp.s) tv.appendChild(el("span", "ah-t__s", tp.s));
            chip.appendChild(tv);
            row.appendChild(chip);
        });
        card.appendChild(row);
        var run = function () { if (APL.prayerPage) APL.prayerPage.open(); };
        card.addEventListener("click", run);
        /* v0.2.1 (design round 6, Muse): «مواقيت اليوم» is not a focus station. It goes exactly where
           «الصلاة القادمة» goes, so a cursor stop on it is a stop that teaches nothing. A mouse or a
           touch can still use it; the remote skips it. */
        return card;
    }

    /* owner 14 Dec 2026 (ب), corrected 16 Dec 2026: the second shape of the next-prayer card is the
       launcher's own prayer widget, so the one class on <body> is what custom.css keys the frame on and
       buildHero() is what puts the launcher's markup inside it. The same call sets the flag the text area
       reads: with the widget's own six times on screen the strip is gone, and the texts take its place. */
    function paintShapeClasses() {
        try { document.body.classList.toggle("wis-none", homeTextKind() === "none"); } catch (eW) {}
        try { document.body.classList.toggle("hero-pw", heroWidgetShape()); } catch (ePC) {}
    }

    /* ---------- the three texts of the day (owner 17 Dec 2026) ----------
       «هيتعرض اية اليوم تحتها حديث تحتها حكمة»: the space the verse card used to take alone now holds three
       stacked cards - the verse, a hadith and a wisdom - each with its own small title and its own source
       line, each drawn from the same data the single card used and each loaded on its own so a slow pack
       never holds the other two. A press opens the full text in the reader that already exists for it. */
    function buildTextStack() {
        var stack = el("div", "ah-stack");
        var cards = {};
        var rows = [
            ["ayah", L("آية اليوم", "Verse of the day")],
            ["hadith", L("حديث اليوم", "Hadith of the day")],
            ["hikma", L("حكمة اليوم", "Wisdom of the day")]
        ];
        rows.forEach(function (row) {
            var card = el("div", "ab-card ah-scard ah-scard--" + row[0]);
            card.appendChild(el("div", "ah-scard__lab", row[1]));
            var t = el("div", "ah-scard__t"), src = el("div", "ah-scard__s");
            card.appendChild(t); card.appendChild(src);
            var run = function () { openTextOf(row[0]); };
            card.addEventListener("click", run);
            reg(card, run);
            cards[row[0]] = { card: card, t: t, s: src };
            stack.appendChild(card);
        });
        refs.stack = cards;
        fillStack();
        return stack;
    }
    /* the pack the card is showing, kept so a press can open exactly that one */
    var stackData = { ayah: null, hadith: null, hikma: null };
    var stackInflight = {};   /* 18 Dec 2026 (item 45): section files being fetched right now */
    function putText(kind, text, source) {
        var c = refs.stack && refs.stack[kind];
        if (!c) return;
        c.t.textContent = String(text || "");
        c.s.textContent = String(source || "");
        c.card.classList.toggle("is-empty", !text);
    }
    /* 17 Dec 2026 (review): every renderHome - the 60 s rebuild and every return to the Home - re-read the three
       texts from the packed data. The wisdom's two files went through the pack (a decompress each time) and the
       door was scanned again for the same hadith, for a text that only changes with the day. Both are held for the
       session now, keyed by the day index, and the three cards are filled independently so a late ayah no longer
       reloads the other two. */
    var stackCache = { day: null, secs: null, items: {}, hadith: null };
    function stackDay() { return dayIndex(1e9); }   /* the app's own day counter: changes at midnight only */

    function fillAyah() {
        try {
            if (!APL.dailyAyah) return;
            var v = APL.dailyAyah.today();
            if (v) {
                stackData.ayah = v;
                var ref = v.ref;
                try {
                    if (APL.lang !== "ar" && APL.quran && APL.quran.surahName && v.s) {
                        ref = (APL.lang === "fr" ? "Sourate " : "Surah ") + APL.quran.surahName(v.s) + (APL.lang === "fr" ? " : " : ": ") + v.a;
                    }
                } catch (eR) {}
                putText("ayah", v.text, ref);
            } else {
                /* only this card is redrawn when the verse arrives: the hadith and the wisdom are already there */
                APL.dailyAyah.load(function () { if (refs.stack) fillAyah(); });
            }
        } catch (e0) {}
    }

    function fillHadith() {
        /* 18 Dec 2026 (report item 45): the day reset cleared stackCache.hadith but nothing ever read or wrote it, so every
           rebuild of the Home asked APL.riyad for the same door and the same index again. */
        var landHadith = function () {
            try {
                APL.riyad.load(function (ok) {
                    /* 23 Dec 2026 (the server gate of 1.0.82 caught this): when the pack could not be read, the
                       card was left blank - no text and no source line, an empty frame on the Home with nothing
                       saying why. The wisdom card already says it in words (17 Dec), and the hadith does now. */
                    if (!ok || !APL.riyad.text) { putText("hadith", L("تعذّر جلب حديث اليوم — تحقق من الاتصال", "Could not load the hadith - check the connection"), L("من رياض الصالحين", "From Riyad as-Salihin")); return; }
                    var n = APL.riyad.count(1), i = dayIndex(n), t = APL.riyad.text(1, i);
                    if (!t) { putText("hadith", L("تعذّر جلب حديث اليوم — تحقق من الاتصال", "Could not load the hadith - check the connection"), L("من رياض الصالحين", "From Riyad as-Salihin")); return; }
                    stackCache.hadith = { door: 1, at: i, text: t };
                    stackData.hadith = { door: 1, at: i };
                    putText("hadith", t, L("من رياض الصالحين", "From Riyad as-Salihin"));
                });
            } catch (e1) {}
        };
        if (stackCache.hadith && stackCache.hadith.text) {
            stackData.hadith = { door: stackCache.hadith.door, at: stackCache.hadith.at };
            putText("hadith", stackCache.hadith.text, L("من رياض الصالحين", "From Riyad as-Salihin"));
            return;
        }
        if (APL.riyad) landHadith();
        else if (APL.lazyLoad) APL.lazyLoad("js/riyad.js", landHadith);
    }

    function fillHikma() {
        var get = function (url, done) {
            try {
                if (APL.fetchJSON) { APL.fetchJSON(url, 10000).then(function (d) { done(d); }, function () { done(null); }); return; }
            } catch (e2) {}
            done(null);
        };
        var paintSection = function (secs) {
            if (!secs || !secs.length || !refs.stack) return;
            /* 23 Dec 2026 (the server gate of 1.0.82 caught this, and it was a real Home fault): the day's
               section is picked from the whole library, and one of its sections carries no item at all
               (sec_207, count 0). The card then said «تعذّر جلب الحكمة — تحقق من الاتصال» with an empty
               source line - a connection message for a section that is simply empty, and a blank source
               under it. The day is picked from the sections that have something to show; an empty one is
               never the day's wisdom. */
            var use = secs.filter(function (x) { return !x || x.count === undefined || x.count > 0; });
            if (!use.length) use = secs;
            var si = dayIndex(use.length), sec = use[si];
            var put = function (d) {
                var items = (d && d.items) || [];
                /* 17 Dec 2026 (review 19.2/2): a failed or empty section left the card blank with no word. It says so
                   now, in the same place the text would have been, so the Home never shows an empty frame. */
                if (!items.length) { putText("hikma", L("تعذّر جلب الحكمة — تحقق من الاتصال", "Could not load the wisdom - check the connection"), (d && d.name) || sec.name || L("من الحِكم", "From the wisdom library")); return; }
                if (!refs.stack) return;
                var it = items[dayIndex(items.length)];
                stackData.hikma = { section: si, at: dayIndex(items.length) };
                putText("hikma", it.text || "", it.ref || d.name || sec.name || "");
            };
            if (stackCache.items[sec.file]) { put(stackCache.items[sec.file]); return; }
            /* 18 Dec 2026 (report item 45): two rebuilds in the same moment both asked for the same section file. One
               request per file is in flight at a time; the answer is cached, so the next paint uses it. */
            if (stackInflight[sec.file]) return;
            stackInflight[sec.file] = true;
            get("data/hekam/" + sec.file, function (d) {
                stackInflight[sec.file] = false;
                if (d) stackCache.items[sec.file] = d;
                put(d);
            });
        };
        if (stackCache.secs) { paintSection(stackCache.secs); return; }
        get("data/hekam/sections.json", function (secs) {
            if (secs && secs.length) stackCache.secs = secs;
            paintSection(secs);
        });
    }

    function fillStack() {
        /* the texts change with the day, so a new day drops what was held (and nothing else does) */
        var d = stackDay();
        /* 18 Dec 2026 (report item 45): the reset dropped the cache but left stackData, so yesterday's text could stay
           on the card and its press opened yesterday's verse, hadith or wisdom. */
        if (stackCache.day !== d) { stackCache.day = d; stackCache.items = {}; stackCache.hadith = null; stackInflight = {}; stackData = { ayah: null, hadith: null, hikma: null }; }
        fillAyah();
        fillHadith();
        fillHikma();
    }
    /* the press: the full text, in the reader that already exists for each of the three */
    function openTextOf(kind) {
        if (kind === "ayah") {
            var v = stackData.ayah;
            try {
                if (v && APL.quran && APL.quran.atVerse) { APL.quran.atVerse(v.s, v.a); return; }
                if (APL.quran) { APL.quran.open(); return; }
            } catch (eA) {}
            if (APL.prayerPage && APL.prayerPage.open) APL.prayerPage.open();
            return;
        }
        if (kind === "hadith") {
            var h = stackData.hadith;
            try {
                if (h && APL.riyad && APL.riyad.openHadith) { APL.riyad.openHadith(h.door, h.at); return; }
            } catch (eH) {}
            if (APL.prayerPage && APL.prayerPage.openRiyad) APL.prayerPage.openRiyad();
            return;
        }
        if (APL.prayerPage && APL.prayerPage.openHekam) APL.prayerPage.openHekam();
    }

    /* ---------- «حكمة اليوم»: a wisdom, with its source ----------
       A religious text never appears on this screen without its citation, so
       the card keeps the launcher's own markup (text + .sx-ayah__s) and only
       hides itself if that markup arrives without a source. */
    function buildWisdom() {
        /* Muse, 14 Dec 2026: with no text card the two rows above take its row back, so the flag the layout
           reads is set here, on every render, from the same choice the card itself reads. */
        paintShapeClasses();
        var card = el("div", "ab-card ah-wis");
        var lab = el("div", "ah-wis__lab", wisdomLabel());
        var box = el("div", "ah-wis__in");
        refs.hk = box;
        fillWisdom(box, card);
        card.appendChild(lab);
        card.appendChild(box);
        /* v0.2.1 (design round 6, Muse): the card shows one verse with its reference, so its press opens
           that verse in the mushaf - not the wisdom library, which is a different screen entirely. */
        var jump = function () {
            try {
                var v = APL.dailyAyah ? APL.dailyAyah.today() : null;
                if (v && APL.quran && APL.quran.atVerse) { APL.quran.atVerse(v.s, v.a); return; }
                if (APL.quran) { APL.quran.open(); return; }
            } catch (e) {}
            if (APL.prayerPage && APL.prayerPage.openHekam) APL.prayerPage.openHekam();
        };
        /* 18 Dec 2026 (Claude): OK on the card opens its source screen - the citation, a QR of the published
           link and the short link, since the card itself has no room for either. An ayah entry keeps its old
           jump to the verse: OK again inside the source screen. */
        var run = function () {
            var kind = homeTextKind(), e = kind === "none" ? null : packEntry(kind, box);
            if (e && APL.cardSource && APL.cardSource.open) {
                APL.cardSource.open(e, (e.type === "ayah" || kind === "ayah") ? jump : null);
                return;
            }
            jump();
        };
        card.addEventListener("click", run);
        reg(card, run);
        return card;
    }
    /* ---------- the card's text: a verse, a hadith, a wisdom, or nothing (owner 14 Dec 2026) ----------
       One choice, saved as the pref "homeText", and the same choice the mihrab reads. The hadith comes from
       the shipped Riyad as-Salihin pack and the wisdom from the shipped hekam sections; both are picked by
       the day of the year so the card changes daily without a timer and without a network call. */
    function homeTextKind() {
        var k = "ayah";
        try { if (APL.sys && APL.sys.pref) k = APL.sys.pref("homeText") || "ayah"; } catch (e) {}
        return (k === "hadith" || k === "hikma" || k === "none") ? k : "ayah";
    }
    function hkEsc(v) {
        return String(v === undefined || v === null ? "" : v).replace(/[&<>"]/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
        });
    }
    function hkBox(text, src) {
        return '<div class="sx-ev sx-ayah"><div class="sx-ayah__t">' + hkEsc(text) + '</div>' +
               '<div class="sx-ayah__s">' + hkEsc(src) + '</div></div>';
    }
    function dayIndex(n) {
        if (!n || n < 1) return 0;
        var d = new Date();
        var k = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
        return ((k % n) + n) % n;
    }
    function hadithMarkup(cb) {
        var run = function () {
            try {
                APL.riyad.load(function (ok) {
                    if (!ok || !APL.riyad.text) { cb(""); return; }
                    var n = APL.riyad.count(1), t = APL.riyad.text(1, dayIndex(n));
                    cb(t ? hkBox(t, L("من رياض الصالحين", "From Riyad as-Salihin")) : "");
                });
            } catch (e) { cb(""); }
        };
        if (APL.riyad) { run(); return; }
        if (APL.lazyLoad) { APL.lazyLoad("js/riyad.js", function () { run(); }); return; }
        cb("");
    }
    function hikmaMarkup(cb) {
        var get = function (url, done) {
            try {
                if (APL.fetchJSON) { APL.fetchJSON(url, 10000).then(function (d) { done(d); }, function () { done(null); }); return; }
            } catch (e) {}
            done(null);
        };
        get("data/hekam/sections.json", function (secs) {
            if (!secs || !secs.length) { cb(""); return; }
            var s = secs[dayIndex(secs.length)];
            get("data/hekam/" + s.file, function (d) {
                var items = (d && d.items) || [];
                if (!items.length) { cb(""); return; }
                var it = items[dayIndex(items.length)];
                cb(hkBox(it.text || "", it.ref || d.name || ""));
            });
        });
    }
    function wisdomLabel() {
        var k = homeTextKind();
        if (k === "hadith") return L("حديث اليوم", "Hadith of the day");
        if (k === "hikma") return L("حكمة اليوم", "Wisdom of the day");
        return L("آية اليوم", "Verse of the day");
    }
    /* the one place that puts text into the card: the ayah path, the hadith path and the wisdom path all
       land here, so the empty state and the fit are written once. */
    /* the one place that puts text into the card: the ayah path, the hadith path and the wisdom path all
       land here, so the empty state and the fit are written once. */
    function paintWisdom(box, card, html) {
        if (!box) return;
        if (!html || html.indexOf("sx-ayah__s") < 0) {
            box.innerHTML = "";
            if (card) card.classList.add("is-empty");
            if (inner) inner.classList.add("no-wis");   /* the card below takes the space, no empty hole */
            return;
        }
        box.innerHTML = html;
        if (card) card.classList.remove("is-empty");
        if (inner) inner.classList.remove("no-wis");
        fitWisdom(box);
        /* 12 Dec 2026: the fit ran while the card was still being built, when clientHeight can read 0, so the
           loop exited at 48px and the verse was clipped by its own overflow. Measured on the built Home at the
           design system's 136px card: «زِدْنِي عِلْمًا» was cut through the descenders. Once the card is laid
           out the fit is run again. */
        if (global.requestAnimationFrame) global.requestAnimationFrame(function () { try { fitWisdom(box); } catch (eF) {} });
    }
    /* The home re-renders while these load, and a box that is replaced mid-fetch would never be painted.
       The text is kept per kind for the session, so the second render paints from memory at once - and the
       card does not read the 3MB hadith pack again on every render. */
    var hkCache = {};
    /* 18 Dec 2026 (main): the verified card pack first. One text a day tied to the date, the same one the
       mihrab shows, and only an entry measured to fit the column in three lines - a religious text is never
       cut with an ellipsis. The older per-kind packs stay as the fallback when the pack has nothing. */
    function packEntry(kind, box) {
        try {
            if (!APL.cardToday) return null;
            var w = (box && box.clientWidth) || 0;
            var d = new Date();
            return APL.cardToday(kind, w, d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate());
        } catch (eP) { return null; }
    }
    function packMarkup(kind, box) {
        var e = packEntry(kind, box);
        if (!e) return "";
        return hkBox(e.arabic, APL.lang === "ar" ? e.label_ar : e.label_latin);
    }
    function fillWisdom(box, card) {
        var kind = homeTextKind();
        if (kind === "none") { paintWisdom(box, card, ""); return; }
        var pk = packMarkup(kind, box);
        if (pk) { paintWisdom(box, card, pk); return; }
        if (kind !== "ayah") {
            if (hkCache[kind]) { paintWisdom(box, card, hkCache[kind]); return; }
            /* the box this fetch started for can be gone by the time it lands: the home re-renders while the
               3MB hadith pack or a hekam section is still being read. refs.hk is the box on screen now. */
            var land = function (h) {
                if (h) hkCache[kind] = h;
                var live = (refs && refs.hk) || box;
                paintWisdom(live, (live && live.parentNode) || card, h);
            };
            if (kind === "hadith") { hadithMarkup(land); return; }
            hikmaMarkup(land);
            return;
        }
        var html = "";
        /* the only text this card shows is a verse from the shipped Quran data, with its reference */
        try {
            if (APL.dailyAyah) {
                var v = APL.dailyAyah.today();
                if (!v) { APL.dailyAyah.load(function () { if (refs.hk) { fillWisdom(refs.hk, refs.hk.parentNode); if (refs.hk.parentNode) refs.hk.parentNode.classList.remove("is-empty"); } }); }
                else html = APL.dailyAyah.markup(v) || "";
            }
        } catch (e) { html = ""; }
        paintWisdom(box, card, html);
    }
    /* review 9: 44px, two lines at most; a longer text steps down a little, it is never cut mid-verse */
    function fitWisdom(box) {
        var t = box.querySelector(".sx-ayah__t");
        if (!t) return;
        /* 14 Dec 2026 (owner 5:30): the text card took the row the «متابعة» card held, so this fit no longer
           has to squeeze the verse into 108px and started reaching 48px - bigger than the card's own type.
           The ceiling is the design system's 40px from abrar-screens.css, which is the size the card was
           drawn at; the fit still steps down below it for a long text. */
        var size = 40;
        t.style.fontSize = size + "px";
        while (size > 28 && box.scrollHeight > box.clientHeight + 1) {
            size -= 1;
            t.style.fontSize = size + "px";
        }
    }

    /* ---------- the tasks card: today's real count, beside the wisdom ---------- */
    function buildTasksCard() {
        var card = el("div", "ab-card ah-tasks");
        card.appendChild(el("div", "ah-tasks__lab", L("المهام", "Tasks")));
        var st = { doneToday: 0, totalToday: 0 };
        try { if (APL.tasks && APL.tasks.stats) st = APL.tasks.stats(); } catch (e) {}
        /* an empty card is a hole in the row, not information: with nothing on today's list the card is
           not built and the wisdom beside it takes the whole width */
        if (!st.totalToday) return null;
        {
            var pct = Math.round(st.doneToday * 100 / st.totalToday);
            card.appendChild(el("div", "ah-tasks__n",
                "<b>" + arN(st.doneToday) + "</b> " + L("من ", "of ") + arN(st.totalToday) + " " + L("مهام", "tasks")));
            var track = el("div", "ah-tasks__track");
            var fill = el("i", "");
            setW(fill, pct + "%");
            track.appendChild(fill);
            card.appendChild(track);
        }
        var run = function () { if (APL.tasksPage && APL.tasksPage.open) APL.tasksPage.open(); };
        card.addEventListener("click", run);
        reg(card, run);
        return card;
    }

    /* the card's far end says where the reading is now; it is refreshed by the one-second tick, because the
       screen is not rebuilt when the mushaf closes and the card would otherwise keep the position it was
       built with (measured: read to page 3, come back, the card still said «ابدأ القراءة»). */
    function goPosText() {
        if (!refs.goPos) return;
        var page = 1, juz = 0;
        try { if (APL.khatma) { page = (APL.khatma.state() || {}).page || 1; juz = APL.khatma.juzOf ? APL.khatma.juzOf(page) : 0; } } catch (e) {}
        var started = page > 1;
        if (refs.goT) refs.goT.textContent = started
            ? L("متابعة من حيث توقفت", "Continue where you left off")
            : L("ابدأ القراءة", "Start reading");
        if (refs.goS) {
            /* with a position to show, the far end carries it and this line would repeat it */
            refs.goS.textContent = started ? "" : L("من أول المصحف", "From the first page");
            refs.goS.style.display = started ? "none" : "";
        }
        if (started) {
            refs.goPos.textContent = L("الموضع الحالي: صفحة ", "Reading position: page ") + page + (juz ? L(" · الجزء ", " · Juz ") + juz : "");
            refs.goPos.style.display = "";
        } else {
            refs.goPos.textContent = "";
            refs.goPos.style.display = "none";
        }
    }

    /* ---------- the action card ---------- */
    function buildAction() {
        var card = el("div", "ab-card ah-go");
        var txt = el("div", "ah-go__txt");
        var page = 1, juz = 0;
        try { if (APL.khatma) { page = (APL.khatma.state() || {}).page || 1; juz = APL.khatma.juzOf ? APL.khatma.juzOf(page) : 0; } } catch (e) {}
        /* panel 8 (12 Dec 2026): «متابعة من حيث توقفت» over «صفحة ١ · الجزء ١» is a promise to continue
           something that was never started. Before the first page is read the card says what pressing it
           actually does; the «page/juz» line only appears once there is a page to go back to. */
        var started = page > 1;
        refs.goT = el("div", "ah-go__t", "");
        refs.goS = el("div", "ah-go__s", "");
        txt.appendChild(refs.goT);
        txt.appendChild(refs.goS);
        /* 12 Dec 2026 (panel 9): the card's text filled 187px of its 1680 - 89% empty. The far end carries
           the reading position, which is the one fact this card is about. With nothing read yet there is no
           position to show, and the end stays empty rather than inventing one. */
        refs.goPos = el("div", "ah-go__pos", "");
        txt.appendChild(refs.goPos);
        goPosText();
        card.appendChild(el("div", "ah-go__ic", SVG.book));
        card.appendChild(txt);
        /* 12 Dec 2026 (owner decision): the design system 16.4 lists the card's parts as the icon,
           «متابعة» and the arrow. The arrow is the one that tells the user the card opens something,
           so it is drawn at the card's far end - after the position, which sits at that end too. */
        card.appendChild(el("div", "ah-go__chev", SVG.chev));
        /* v0.2.1 (design round 6, Muse): the card says «متابعة من حيث توقفت» and it used to open the
           khatma plan. It opens the mushaf on the saved verse now; the khatma plan keeps its own way in
           from the bar and from the reading screen. */
        var run = function () {
            try {
                if (APL.quran && APL.quran.resume) { APL.quran.resume(); return; }
                if (APL.khatma && APL.khatma.open) { APL.khatma.open(page); return; }
                if (APL.quran) APL.quran.open(page);
            } catch (e) {}
        };
        card.addEventListener("click", run);
        reg(card, run);
        return card;
    }

    /* ---------- bottom navigation: nine items ---------- */
    function buildNavBar() {
        var bar = el("div", "ah-nav");
        NAV_ITEMS.forEach(function (it) {
            var item = el("div", "ah-nav__item" + (it.key === "home" ? " is-current" : ""), SVG[it.icon] + "<span>" + L(it.ar, it.en) + "</span>");
            item.setAttribute("role", "button");
            /* 17 Dec 2026: the button's own key, so the first open can put the cursor on «السبحة» by name */
            item.setAttribute("data-nav", it.key);
            item.addEventListener("click", it.run);
            reg(item, it.run);
            bar.appendChild(item);
        });
        inner.appendChild(bar);
    }

    /* ---------- render / live update ---------- */
    function render() { renderHome(false); }
    function renderHome(first) {
        if (!inner) return;
        var keep = (nav && nav.index >= 0) ? nav.index : primaryIdx;
        var keepKey = (nav && nav.index >= 0) ? tileKey(navTiles()[nav.index]) : "";
        model = buildModel();
        inner.innerHTML = "";
        tiles = [];
        refs = {};
        /* the shape classes decide what the text area and the strip do, so they are set before anything is
           built - and here rather than inside the text card, because in the widget shape that card is not
           built at all and the class would never be set (measured 17 Dec 2026: the strip stayed on screen). */
        paintShapeClasses();
        buildTop();
        primaryIdx = tiles.length;
        heroEl = buildHero();
        inner.appendChild(heroEl);
        inner.appendChild(buildTimes());
        /* 14 Dec 2026 (owner): the screen opens on the «آية اليوم» card, not on the counter. The Home button
           in the bar still goes to the hero; only the open moves. */
        if (heroWidgetShape()) {
            /* 17 Dec 2026: the widget's own times are on the card above, so the strip is not drawn and the
               three texts take its place and the verse card's */
            var stack = buildTextStack();
            inner.appendChild(stack);
            wisEl = (refs.stack && refs.stack.ayah && refs.stack.ayah.card) || stack;
        } else {
            wisEl = buildWisdom();
            inner.appendChild(wisEl);
        }
        var tasksCard = buildTasksCard();
        if (tasksCard) inner.appendChild(tasksCard);
        /* 14 Dec 2026 (owner, 5:30): the «متابعة من حيث توقفت» card is gone from the screen - the text card
           takes its place. buildAction() is kept for the reading position logic but is no longer mounted. */
        buildNavBar();
        if (nav) {
            /* the status rows are rebuilt by js/home-status.js on its own schedule, so the cursor is
               restored by the tile's KEY first and only falls back to the index */
            nav.setTiles(navTiles().map(function (t) { return t.el; }), true, first === true);
            /* 14 Dec 2026 (measured on the remote): a Home rebuild under an open page put the ring back on a
               Home tile, so Settings opened with no cursor on it and the first Down landed on the second
               section. A Home that something else is covering draws itself but does not take the cursor. */
            if (first !== true && !(APL.homeCovered && APL.homeCovered())) {
                var byKey = indexOfKey(keepKey);
                /* the 60 s rebuild must not take the ring from a screen on top of Home */
                var heldRing60 = heldRing();
                nav.focus(byKey >= 0 ? byKey : Math.min(keep, navTiles().length - 1));
                restoreRing(heldRing60);
            }
            /* 12 Dec 2026 (focus bug the owner could feel): the async prayer refresh can land while the
               screen root is still out of the document, so the ring is put on a tile that is not on
               screen - the class is there, nothing is drawn, and no key brings it back. After the rebuild
               the ring is checked once more, when the root is in the document. */
            global.setTimeout(function () { if (openFlag) reassertRingSoon(); }, 0);
        }
        update();
    }

    /* the cursor is the only thing that tells a viewer where OK goes: if no tile carries the ring while the
       Home is up, put it back on the tile the screen opened on.
       12 Dec 2026 (infinall, on the engine - and measured): the old check asked the WHOLE document
       (`document.querySelector(".is-focused")`), so a page on its way out - it keeps its DOM and its ring
       - counted as "the Home has a ring" and the Home came back with none, until the viewer pressed an
       arrow. The question is about THIS nav's tiles, and only about tiles that are really on screen.
       It also ran once: a screen that closed after that one check left the Home with no ring for good, so
       it now asks again twice, at 420 ms and 900 ms, and stops as soon as a visible tile carries it. */
    /* 18 Dec 2026 (worklist 19): the progress bar wrote style.width every second whether or not the percentage had
       moved, and a style write is a layout invalidation. It writes only when the value changes. */
    function setW(el, v) { try { if (el && el.style.width !== v) el.style.width = v; } catch (e) {} }
    function homeRingVisible() {
        /* 18 Dec 2026 (worklist 21): offsetParent was read inside the loop, so every tile forced a layout flush. The
           focused tile is found by class first, and layout is read once, for it. */
        var tl = (nav && nav.tiles) || [], focused = null, i;
        for (i = 0; i < tl.length; i++) {
            var t = tl[i];
            if (t && t.classList && t.classList.contains("is-focused")) { focused = t; break; }
        }
        return !!(focused && focused.isConnected && focused.offsetParent !== null);
    }
    function reassertRing() {
        try {
            if (!openFlag || !nav || !nav.tiles || !nav.tiles.length) return;
            /* 12 Dec 2026 (measured): this ran 420 and 900 ms after Home opened and asked only «does a
               Home tile carry the ring?» - so a drawer or a page opened on top of Home in that window had
               its ring taken back to Home's hero, and the viewer saw a screen with no cursor. The question
               is only about a Home that is really on top. */
            if (APL.topNav && APL.topNav() !== nav) return;
            if (homeRingVisible()) return;
            nav.focus(Math.min(nav.index >= 0 ? nav.index : primaryIdx, nav.tiles.length - 1));
        } catch (e) {}
    }
    function reassertRingSoon() {
        reassertRing();
        global.setTimeout(function () { if (openFlag && !homeRingVisible()) reassertRing(); }, 420);
        global.setTimeout(function () { if (openFlag && !homeRingVisible()) reassertRing(); }, 900);
    }

    function updateText(node, value) {
        if (node.textContent !== value) node.textContent = value;
    }
    /* the time since the last adhan, in the reader's own words: «مضى ٤ ساعات و٢٠ دقيقة» / "4 h 20 min ago" /
       "il y a 4 h 20 min". Arabic-Indic digits in Arabic only, the same rule as every other number here. */
    function elapsedText() {
        var mins = -1;
        try {
            var list = (APL.prayer && APL.prayer.list) ? APL.prayer.list() : [], now = Date.now(), i, best = null;
            for (i = 0; i < list.length; i++) {
                if (list[i].key === "sunrise" || !list[i].at) continue;
                var t = list[i].at.getTime();
                if (t <= now && (best === null || t > best)) best = t;
            }
            if (best !== null) mins = Math.floor((now - best) / 60000);
        } catch (e) { mins = -1; }
        if (mins < 0) return "";
        var h = Math.floor(mins / 60), m = mins % 60;
        var n = function (v) { return APL.digits ? APL.digits(String(v)) : String(v); };
        if (APL.lang === "ar") {
            if (mins < 1) return "مضت دقيقة واحدة";
            /* «مضت ساعة» for one hour, «مضى ٤ ساعات» above it: the verb and the noun agree with the number, and
               the digit is left out where the word already says it */
            if (h === 1) return "مضت ساعة" + (m ? " و" + (m === 1 ? "دقيقة واحدة" : n(m) + (m <= 10 ? " دقايق" : " دقيقة")) : "");
            /* 18 Dec 2026 (owner, measured): «مضى ٢ ساعتان و١٦ دقيقة» is not written Arabic - the dual word
               already says two, so it takes no digit; and 11 to 99 take the singular («٢٣ ساعة», not «٢٣ ساعات»). */
            var out = "مضى ";
            if (h === 2) out += "ساعتان";
            else if (h) out += n(h) + (h <= 10 ? " ساعات" : " ساعة");
            if (h && m) out += " و";
            if (m) out += (m === 1 ? "دقيقة واحدة" : (m === 2 ? "دقيقتان" : n(m) + (m <= 10 ? " دقايق" : " دقيقة")));
            return out;
        }
        if (APL.lang === "fr") {
            if (mins < 1) return "il y a 1 minute";
            return "il y a " + (h ? h + " h " : "") + (m || (h ? 0 : 1)) + " min";
        }
        if (mins < 1) return "1 minute ago";
        return (h ? h + " h " : "") + (m || (h ? 0 : 1)) + " min ago";
    }
    function update() {
        var bp = barParts();
        if (refs.elapsed) {
            var et = elapsedText();
            if (refs.elapsed._t !== et) { refs.elapsed._t = et; refs.elapsed.textContent = et; }
        }
        if (refs.clock) {
            var cks2 = clockSplit(bp);
            updateText(refs.clock, cks2.time);
            /* the value rides with the text on every tick, or the bar would print one time and carry another */
            try {
                var cn2 = bp && bp.clockNow;
                if (cn2 && cn2.ok) {
                    refs.clock.setAttribute("data-h", String(cn2.h));
                    refs.clock.setAttribute("data-mi", String(cn2.mi));
                    refs.clock.setAttribute("data-pm", cn2.pm ? "1" : "0");
                }
            } catch (eCN2) {}
            if (refs.tz) updateText(refs.tz, cks2.badge);
        }
        if (refs.city) updateText(refs.city, bp ? bp.city : cityName());
        if (refs.date) {
            /* the tick rebuilds the three boxes; assigning textContent would flatten them back into one word.
               round 22: only when the words actually changed - the date changes once a day, and rebuilding
               it every second was four DOM writes a second nobody could see. */
            var dtx = String(dateText(bp));
            if (refs.date._dtx !== dtx) {
                refs.date._dtx = dtx;
                refs.date.textContent = String(dtx).replace(/[\s\u00A0]+/g, "\u00A0");
            }
        }
        if (refs.hijri) updateText(refs.hijri, hijriText(bp));
        if (refs.pwWrap) {
            /* the widget carries its own "since" and "left" lines; the launcher redraws it on every refresh,
               and so does this - once every 15 s, the cadence the launcher's own home uses - and every tick
               while it is still empty, because an empty frame is the one thing this card may not show */
            if (!refs.pwFilled || !refs.pwAt || Date.now() - refs.pwAt > 15000) fillHeroWidget();
        }
        if (refs.heroFill && model) setW(refs.heroFill, Math.round(model.pct) + "%");
        goPosText();
        if (refs.count && model && model.next) {
            var left = model.next.at - new global.Date().getTime();
            if (refs.count._set) refs.count._set(left > 0 ? left : 0);
            if (left <= 0) { render(); return; }   /* the prayer arrived: rebuild on the next one */
        }
        /* the wisdom library loads a section at a time: keep trying while the card is empty */
        if (refs.hk && !refs.hk.innerHTML && APL.dailyAyah && !refs.hkAsked) {
            refs.hkAsked = true;
            var card = refs.hk.parentNode;
            fillWisdom(refs.hk, card);
            if (refs.hk.innerHTML && card) card.classList.remove("is-empty");
        }
    }

    /* the countdown, recomputed from the clock - the one function every path back to a correct number uses */
    function refreshCount() {
        try {
            if (!openFlag || !model || !model.next || !refs.count || !refs.count._set) return;
            var left = model.next.at - new global.Date().getTime();
            refs.count._set(left > 0 ? left : 0);
            if (left <= 0) render();
        } catch (e) {}
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function build() {
        /* v1.46 (owner 12 Dec 2026): «الحاسبات مش شغالة يمكن تكون بتفتح بالخلفية». Every screen is z-index
           45, so which one is on top came down to DOM order and a re-render could put the Home back over a
           page. The Home Screen is the base layer now and every page sits above it by number, not by order. */
        root = el("section", "ab-screen ab-screen--home");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner");
        root.appendChild(inner);
        document.body.appendChild(root);
        nav = new APL.Nav({
            onSelect: function (i) { var t = navTiles()[i]; if (t && t.run) t.run(); },
            onBack: function (code) { if (code === APL.KEY.RETURN && APL.exitApp) APL.exitApp(); }
        });
        /* 18 Dec 2026 (worklist 22): every resize event ran fit() and wrote a custom property on the screen root. A
           TV fires them in bursts while the picture settles; one run per 150 ms is enough. */
        var fitTimer = 0;
        global.addEventListener("resize", function () {
            if (fitTimer) return;
            fitTimer = global.setTimeout(function () { fitTimer = 0; fit(); }, 150);
        });
    }

    function open() {
        if (global.APL_MARK) global.APL_MARK("home:open");
        /* 14 Dec 2026 (measured, Muse 26): the bar's «Home» button did nothing on the calculator screen -
           the calculator stays open over Home, so the press changed no pixel. Every other screen's open()
           closes what is under it (APL.closeScreens); Home's did not, because Home is the one screen that is
           always there. It closes the others now and keeps itself. */
        if (APL.closeScreens) APL.closeScreens("home");
        var fresh = !root;
        if (fresh) build();
        var first = !openFlag;   /* v1.30: the screen opens on its own content, never on the top bar */
        openFlag = true;
        renderHome(first);
        if (global.APL_MARK) global.APL_MARK("home:render");
        fit();
        (APL.showScreen ? APL.showScreen(root, fresh) : root.classList.add("is-open"));
        /* On the first open the layout is now visible. Focus the hero once,
           instead of focusing hidden tiles and laying out the screen again. */
        /* 14 Dec 2026 (owner): every open of this screen lands on «آية اليوم» - the first one and the ones
           that come back to it from another screen (open() closes whatever was on top). A 60 s rebuild does
           not come through here, so it never steals the ring. */
        /* 17 Dec 2026 (owner): «لما نفتح ابرار يبقي الريموت واقف بشكل افتراضي على زر السبحة بس من غير ميفتحها
           علشان نسهل الحركة» - the app opens with the cursor on «السبحة» in the bottom bar, the screen stays
           Home and nothing opens. Only the FIRST open of a run: coming back from another screen still lands
           on the day's verse, and the 60 s rebuild never comes through here at all. */
        var firstOfRun = first && !homeOpenedOnce;
        homeOpenedOnce = true;
        if (!(firstOfRun && focusBarKey("tasbih"))) focusTile(wisEl, primaryIdx);
        reassertRingSoon();
        /* Holds fn while the first-run question is up or still due; otherwise runs it now. */
        var whenFree = function (fn) {
            if (APL.firstRun && APL.firstRun.whenClosed) APL.firstRun.whenClosed(fn);
            else fn();
        };
        /* two frames after the class goes on is the first frame the user can actually see */
        if (global.APL_MARK && global.requestAnimationFrame) {
            global.requestAnimationFrame(function () {
                global.requestAnimationFrame(function () {
                    global.APL_MARK("home:painted");
                    /* v0.2.1 (AI round 5): the shelf the boot held back is drawn now that the Home Screen
                       is on screen. It is a fallback and a settings surface, not the first thing shown. */
                    whenFree(function () {
                        if (global.APL_DRAW_SHELF) { var draw = global.APL_DRAW_SHELF; global.APL_DRAW_SHELF = null; global.setTimeout(draw, 0); }
                    });
                    /* v0.2.1 (AI round 9): the mushaf's index is fetched while the TV sits on the Home
                       Screen, so the first press on «المصحف» does not wait for it. */
                    /* design round 21: on an idle callback rather than a flat 1.5s, so the index is
                       usually there before the first press (the mushaf's cold open measured 380ms with
                       the index still pending and 140ms with it loaded) and never competes with the
                       Home Screen's own paint. The timeout is the guarantee, not the schedule. */
                    whenFree(function () {
                        var go = function () { try { if (APL.quran && APL.quran.prewarm) APL.quran.prewarm(); } catch (eP) {} };
                        try {
                            if (global.requestIdleCallback) global.requestIdleCallback(go, { timeout: 2500 });
                            else global.setTimeout(go, 1500);
                        } catch (eI) { global.setTimeout(go, 1500); }
                    });
                    /* v0.2.1 (AI round 11, session-resume): the TV tore the webview down on the screen the
                       reader was on; the Home Screen is up and quiet, so put that screen back - silently,
                       once, and only if it is still a screen this build can open. */
                    /* 14 Dec 2026 (measured): this ran on EVERY Home open, not only at start-up. Pressing the

                       bar's «Home» from the calculator closed the calculator, and 250ms later this reopened
                       it from the record the calculator itself had written - so the press changed nothing on
                       the glass. It runs only on the cold-start open now, the one that builds the screen. */
                    if (fresh && APL.sessionResume && APL.sessionResume.resume) {
                        whenFree(function () {
                            global.setTimeout(function () { try { APL.sessionResume.resume(); } catch (eR) {} }, 250);
                        });
                    }
                });
            });
        }
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        if (p() && p().refresh) {
            /* 17 Dec 2026: the re-render after the prayer refresh stays immediate. Deferring it behind the
               first-run question left the Home's prayer widget empty until the question was answered - the
               city-behaviour test caught it (the next prayer read "" for ten seconds). What the question
               really shared the thread with was the shelf draw, the prewarm and session resume, and those
               still wait. */
            try { p().refresh().then(function () { if (openFlag) render(); }, function () {}); } catch (e) {}
        }
        if (ticker) { clearInterval(ticker); ticker = null; }
        /* 2 Jan 2027 (main): the bar's clock prints MINUTES, but this ran every second - 59 of 60 updates per minute
           redrew the same digits, and every one of them repainted the bar. The one-second cadence now lives only in
           the last minute before the adhan, where the design shows seconds; the rest of the time one tick lands on
           the minute boundary. The tick body is unchanged. */
        function tickBody() {
            if (!openFlag) return;
            /* round 22: a full-screen page covers the Home Screen - its own bar carries the clock, so the
               Home behind it has nothing to update. */
            if (APL.homeCovered && APL.homeCovered()) return;
            syncRadioPill();
            update();
            /* 18 Dec 2026 (owner): the bar's countdown to the next occasion is refreshed on this tick */
            if (APL.abrarChrome && APL.abrarChrome.updateCountdown) APL.abrarChrome.updateCountdown();
        }
        scheduleMinuteTick();
        /* the minute-boundary tick: one update when the minute changes, and a 1 s cadence inside the last minute
           before the next adhan (the design shows seconds there). Re-armed from inside itself, so it cannot drift. */
        function scheduleMinuteTick() {
            if (open.mtick) { clearTimeout(open.mtick); open.mtick = null; }
            var nowMs = Date.now();
            var toMinute = 60000 - (nowMs % 60000) + 30;
            var nearAdhan = false;
            try {
                if (APL.prayer && APL.prayer.countdown) { var cd = APL.prayer.countdown(); nearAdhan = !!(cd && cd.ms >= 0 && cd.ms <= 60000); }
            } catch (eCd) {}
            var delay = nearAdhan ? 1000 : toMinute;
            open.mtick = setTimeout(function () {
                open.mtick = null;
                if (!openFlag) return;
                try { tickBody(); } catch (eU) {}
                scheduleMinuteTick();
            }, delay);
        }
        /* the times can change under the screen (a new day, a new city) */
        if (!open.timer) open.timer = setInterval(function () { if (openFlag) render(); }, 60000);
        /* 18 Dec 2026 (main): the count is recomputed from Date.now() - never decremented - on a minute tick
           that ignores document.hidden, and on every return to the screen or remote key press. Three
           independent ways back to a correct number, so a throttled or killed interval cannot freeze it. */
        if (!open.minute) open.minute = setInterval(refreshCount, 60000);
        if (!open.onVis) { open.onVis = function () { refreshCount(); }; document.addEventListener("visibilitychange", open.onVis); }
        /* a remote press refreshes the whole card, clock included - the cheapest way back to a correct screen
           if the platform throttled the interval while nobody was pressing anything */
        if (!open.onKey) { open.onKey = function () { try { update(); } catch (e) {} refreshCount(); }; document.addEventListener("keydown", open.onKey, true); }
    }

    function close() {
        if (!openFlag) return;
        openFlag = false;
        if (ticker) { clearInterval(ticker); ticker = null; }
        if (open.timer) { clearInterval(open.timer); open.timer = null; }
        if (open.minute) { clearInterval(open.minute); open.minute = null; }
        if (open.mtick) { clearTimeout(open.mtick); open.mtick = null; }
        if (open.onVis) { document.removeEventListener("visibilitychange", open.onVis); open.onVis = null; }
        if (open.onKey) { document.removeEventListener("keydown", open.onKey, true); open.onKey = null; }
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
    }

    /* main 12 Dec 2026, 19:45: the panel had a key of its own - 0 - and the owner's remote has no such
       key, so it could never open on his set. The opener now lives in abrar-diag-screen.js, next to the red
       key it reads: two red presses. ?debug=1, #diag and APL.diagScreen.show() still open it. */

    /* 14 Dec 2026 (Muse): the mihrab shows the same text as the home card, from the same choice and the same
       data - one reader, two screens, so they can never show different things. Plain strings, not markup. */
    APL.homeTextGet = function (cb) {
        var kind = homeTextKind();
        if (kind === "none") { cb(null); return; }
        var done = function (html) {
            if (!html) { cb(null); return; }
            var t = document.createElement("div");
            t.innerHTML = html;
            var b = t.querySelector(".sx-ayah__t"), s2 = t.querySelector(".sx-ayah__s");
            var text = b ? b.textContent.trim() : "";
            cb(text ? { text: text, src: s2 ? s2.textContent.trim() : "", kind: kind } : null);
        };
        /* 18 Dec 2026 (main): the verified pack is the one source for both screens, so the mihrab shows exactly
           the card's text. The older per-kind packs stay as the fallback when the pack has nothing. */
        var pkM = packMarkup(kind, null);
        if (pkM) { done(pkM); return; }
        if (kind === "hadith") { hadithMarkup(done); return; }
        if (kind === "hikma") { hikmaMarkup(done); return; }
        var html = "";
        try { if (APL.dailyAyah) { var v = APL.dailyAyah.today(); html = v ? (APL.dailyAyah.markup(v) || "") : ""; } } catch (e) {}
        done(html);
    };
    APL.navIcons = SVG;          /* v8.9.122: every screen's bar reads the icons from here */
    /* 18 Dec 2026 (worklist 20): mark the screen dirty and let one frame do the single build. */
    function scheduleRender() {
        if (!openFlag || renderQueued) return;
        renderQueued = true;
        var run = function () { renderQueued = false; if (openFlag) { try { render(); } catch (eR) {} } };
        if (global.requestAnimationFrame) global.requestAnimationFrame(run); else global.setTimeout(run, 16);
    }
    APL.abrarHome = {
        /* js/home-status.js registers its rows and cards here: they become Home tiles and the cursor
           survives their repaint by key */
        setExtraTiles: setExtraTiles,
        navIcons: SVG,          /* v8.9.122: the nine bar icons live in one place; every screen's bar draws them */
        open: open,
        close: close,
        toggle: function () { if (openFlag) close(); else open(); },
        isOpen: function () { return openFlag; },
        /* 18 Dec 2026 (worklist 20): refresh() built the Home once per caller, and a preference change calls it for
           several prefs in one turn. The screen is marked dirty and one animation frame does the single build. */
        refresh: function () { scheduleRender(); },
        /* round 22: the Home screen is itself an .ab-screen, so "is a page covering Home" has to be able to
           tell the two apart. This is the Home's own root, and nothing else counts as covering it. */
        root: function () { return root; },
        _model: function () { return buildModel(); }
    };

    /* The Home screen is what the app shows first. The boot splash owns the screen for
       about a second, so this waits for it instead of racing it. */
    function autoOpen() {
        if (openFlag) return;
        var said = false;
        /* v0.2.1 (stability round 6): since the shelf is drawn after this screen's first frame, a Home
           Screen that cannot open must hand the shelf back - otherwise the one fallback the boot held
           back is never drawn and a broken screen sits on a screen that has nothing on it. */
        var shelfBack = function () {
            if (!global.APL_DRAW_SHELF) return;
            var draw = global.APL_DRAW_SHELF;
            global.APL_DRAW_SHELF = null;
            try { global.setTimeout(draw, 0); } catch (eS) { try { draw(); } catch (eT) {} }
        };
        try { open(); } catch (e) {
            /* The home screen is the app. If it cannot build itself, say so on the screen
               instead of leaving a black TV: no launcher home, no other app. */
            said = true;
            try { console.error("abrarHome: " + (e && e.message)); } catch (eL) {}
            if (global.APL && APL.fatalScreen) APL.fatalScreen("تعذر فتح الشاشة الرئيسية", e && e.message, "Abrar could not open its home screen");
            shelfBack();
        }
        if (!openFlag && !said) {
            /* open() returned without opening anything (a missing dependency, not a throw) */
            try { console.error("abrarHome: did not open"); } catch (eL) {}
            if (global.APL && APL.fatalScreen) APL.fatalScreen("تعذر فتح الشاشة الرئيسية", "home did not open", "Abrar could not open its home screen");
            shelfBack();
        }
    }
    /* v0.2.1: it used to wait a flat 1200 ms "for the boot splash". Measured, that was the whole gap:
       the shell finished at 451 ms, the splash came off at 571 ms, and this timer did not open the Home
       Screen until 1700 ms - so the launcher shelf the shell had just drawn sat on the TV for over a
       second before Abrar's own screen replaced it. The splash is a plain layer: the Home Screen can be
       built underneath it and be the first thing under the splash when it lifts. */
    if (document.readyState === "complete") global.setTimeout(autoOpen, 0);
    else {
        /* The shipped bundle completes before the next task. Build Home then,
           without waiting for auxiliary loads. Keep the load hook as fallback. */
        global.setTimeout(function () { if (global.APL_BUNDLE_END) autoOpen(); }, 0);
        global.addEventListener("load", function () { global.setTimeout(autoOpen, 0); });
    }
})(window);
