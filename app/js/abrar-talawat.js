/* ============================================================
   abrar-talawat.js — «تلاوات مختارة», a page of the radio.

   It plays the content of شبكة تلاوة (tilawah.net) inside Abrar: the reciters, every recording of
   theirs, the 114 surahs with their recordings, the complete mushafs, the radio stations and the
   live channels. The data lives in js/talawat-data.js; this file is the screen.

   Shape: the radio's own page (js/abrar-sahaba.js is the same shape) - the shared top bar, one wide
   column of .ard__ rows at 28px, the shared bottom bar, the owner's one focus ring. It draws no new
   row and no new button size; what it adds is the tab strip, the letter strip and the keyboard, in
   css/abrar-talawat.css, on the theme's own tokens so the four themes paint it without a rule here.

   The remote: arrows walk the screen, OK chooses, OK held on a reciter's name adds or removes him
   from the favourites (the radio's own gesture), Back leaves a view before it leaves the page.

   Playback is Abrar's radio engine (js/radio.js) through js/talawat-data.js: a recording keeps
   playing when the page closes, and the line above the list says what is playing.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root = null, inner = null, nav = null, tiles = [], openFlag = false;
    var tabId = "home", letter = "", view = null;
    var D = { home: null, authors: null, surahs: null, stations: null, live: null, rewayat: null, munshids: null, majlis: null };
    var busy = {};

    /* the order the site's own app opens on, then its lists; the owner named these eight */
    var TABS = [
        { id: "home", ar: "مختارة", en: "Featured" },
        { id: "reciters", ar: "القراء", en: "Reciters" },
        /* 23 Dec 2026 (owner): the ninth tab, in the launcher's own order - a supplication is not a
           recitation, so it is a section of its own and never mixed into the reciters' list */
        { id: "munshids", ar: "ابتهالات وتواشح", en: "Supplications" },
        { id: "surahs", ar: "السور", en: "Surahs" },
        { id: "mushafs", ar: "المصاحف", en: "Mushafs" },
        { id: "stations", ar: "الإذاعات", en: "Stations" },
        { id: "live", ar: "البث", en: "Live" },
        { id: "fav", ar: "مفضلتي", en: "My list" },
        { id: "about", ar: "عن الصفحة", en: "About" }
    ];
    var KB_ROWS = ["ابتثجحخد", "ذرزسشصضط", "ظعغفقكلم", "نهوي"];

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function dg(n) { return APL.digits ? APL.digits(String(n)) : String(n); }
    function toast(m) { try { APL.toast(m, true); } catch (e) {} }
    function TD() { return APL.talawatData; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return c === "&" ? "&amp;" : (c === "<" ? "&lt;" : (c > ">" ? "&gt;" : "&quot;")); }); }
    function count(n, arOne, arMany, enOne, enMany) { return dg(n) + " " + (Number(n) === 1 ? L(arOne, enOne) : L(arMany, enMany)); }

    /* ---------- which recording is sounding ---------- */
    function nowPlaying() { try { return TD().current(); } catch (e) { return { item: null, id: "", playing: false }; } }
    function isPlayingItem(a) {
        var n = nowPlaying();
        if (!n.item || !a) return false;
        var u = TD().urlOf(a);
        return !!u && u === n.item.url;
    }

    /* ---------- the screen ---------- */
    function build() {
        tiles = [];
        root = el("section", "ab-screen ard tlw");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner ard__inner");
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); }, title: L("تلاوات مختارة", "Selected recitations") }));
        root.appendChild(inner);
        document.body.appendChild(root);
        nav = new APL.Nav({
            onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
            /* Back leaves the view it is in before it leaves the page, and a letter filter before both */
            onBack: function () {
                if (view) { view = null; render({ focus: "list" }); return; }
                if (letter) { letter = ""; render({ focus: "list" }); return; }
                close();
            },
            /* the reels are a screen of their own: while they are up, the remote is theirs */
            onKey: function (code) {
                if (!REEL) return false;
                var K = APL.KEY || {};
                var back = code === (K.RETURN || 10009) || code === (K.ESC || 27) || code === (K.BACKSPACE || 8);
                if (back) { closeReel(); render({ focus: "keep" }); return true; }
                if (code === (K.ENTER || 13) || code === 10252 || code === 415) { reelToggle(); return true; }
                /* ten seconds either way: in Arabic the timeline reads right to left, so the LEFT arrow is
                   forward and the RIGHT arrow is back - the same rule the launcher's screen uses */
                if (code === K.LEFT || code === 37 || code === K.RIGHT || code === 39) {
                    var right = (code === K.RIGHT || code === 39);
                    reelNudge((right !== (APL.lang === "ar") ? 1 : -1) * 10);
                    return true;
                }
                reelCtlShow();
                return true;
            },
            canHold: function (i) { return !!(tiles[i] && tiles[i].hold); },
            onLongPress: function (i) { if (tiles[i] && tiles[i].hold) tiles[i].hold(); }
        });
    }

    /* ---------- the shared pieces ---------- */
    function reg(node, run, extra) {
        var t = { el: node, run: run }, k;
        if (extra) for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) t[k] = extra[k];
        tiles.push(t);
        return node;
    }
    /* a row: the radio's own .ard__row, one line of 28px name and a 28px line beside it */
    function row(opts) {
        var r = el("div", "ard__row" + (opts.playing ? " is-playing" : "") + (opts.fav ? " is-fav" : ""));
        if (opts.mono !== undefined && opts.mono !== null && opts.mono !== "") {
            r.appendChild(el("span", "tlw-mono", esc(opts.mono)));
        }
        var main = el("div", "ard__rmain");
        main.appendChild(el("div", "ard__rname", esc(opts.name || "")));
        if (opts.sub) main.appendChild(el("div", "ard__rsub", esc(opts.sub)));
        r.appendChild(main);
        if (opts.badge) r.appendChild(el("span", "tlw-badge", esc(opts.badge)));
        if (opts.playing) r.appendChild(el("span", "ard__rdot"));
        if (opts.star) r.appendChild(el("span", "ard__rfav is-on", "\u2605"));
        else if (opts.side) r.appendChild(el("span", "tlw-side", esc(opts.side)));
        if (opts.run) r.addEventListener("click", opts.run);
        if (opts.run || opts.hold) reg(r, opts.run || function () {}, { hold: opts.hold || null });
        return r;
    }
    function note(txt) { return el("div", "ard__empty", esc(txt)); }
    function sectionLabel(txt) { return el("div", "tlw-sec", esc(txt)); }

    /* the tab strip, and beside it the line that says what is playing */
    function tabStrip() {
        var bar = el("div", "tlw-tabs");
        var strip = el("div", "tlw-tabrow");
        TABS.forEach(function (t) {
            var b = el("div", "tlw-tab" + (t.id === tabId ? " is-on" : ""), esc(L(t.ar, t.en)));
            var run = function () { openTab(t.id); };
            b.addEventListener("click", run);
            reg(b, run, { tab: t.id });
            strip.appendChild(b);
        });
        bar.appendChild(strip);
        /* the way into the typed search: one chip on the tab row, beside the tabs, so it is one press
           away from every tab and costs no line of its own on a screen that already carries a strip */
        var sb = el("div", "tlw-search", L("بحث", "Search"));
        var sbRun = function () { openSearch(); };
        sb.addEventListener("click", sbRun);
        reg(sb, sbRun);
        bar.appendChild(sb);
        bar.appendChild(nowLine());
        return bar;
    }
    function nowLine() {
        var n = nowPlaying();
        var line = el("div", "tlw-now" + (n.item ? " is-on" : ""));
        if (!n.item) return line;
        line.appendChild(el("span", "tlw-now__dot"));
        line.appendChild(el("span", "tlw-now__t", esc(n.playing ? L("يُشغَّل الآن: ", "Playing: ") + n.item.title : L("متوقّف: ", "Paused: ") + n.item.title)));
        var stop = el("div", "tlw-now__stop", L("إيقاف", "Stop"));
        var run = function () { TD().stop(); render({ focus: "keep" }); };
        stop.addEventListener("click", run);
        reg(stop, run);
        line.appendChild(stop);
        return line;
    }
    function lettersStrip(list) {
        var letters = TD().lettersOf(list);
        var bar = el("div", "ard__letters tlw-letters");
        var all = el("div", "ard__lt ard__lt--all" + (letter ? "" : " is-on"), L("الجميع", "All"));
        var allRun = function () { letter = ""; render({ focus: "list" }); };
        all.addEventListener("click", allRun);
        reg(all, allRun, { letter: "" });
        bar.appendChild(all);
        letters.forEach(function (ch) {
            var b = el("div", "ard__lt" + (letter === ch ? " is-on" : ""), ch);
            var run = function () { letter = ch; render({ focus: "list" }); };
            b.addEventListener("click", run);
            reg(b, run, { letter: ch });
            bar.appendChild(b);
        });
        return bar;
    }
    /* the reciters the owner keeps: their names above the letter row, as the radio's favourites sit
       above its strip. OK opens one, OK held on a name takes it off. */
    function favStrip() {
        var list = TD().favs();
        if (!list.length) return null;
        var bar = el("div", "tlw-favs");
        list.forEach(function (a) {
            var pill = el("div", "tlw-favp", esc(a.name));
            var run = function () { openAuthor(a); };
            var hold = function () { TD().favToggle(a); toast(L("اتشال من المفضلين", "Removed from favourites")); render({ focus: "list" }); };
            pill.addEventListener("click", run);
            reg(pill, run, { hold: hold });
            bar.appendChild(pill);
        });
        return bar;
    }
    function titleLine(txt, sub) {
        var t = el("div", "ard__title", esc(txt));
        if (sub) t.appendChild(el("span", "ard__lcount", " \u00b7 " + esc(sub)));
        return t;
    }

    /* ---------- one render for every state ---------- */
    /* opts.focus: "list" (first row), "keep" (same index), "tab" (the strip) */
    function render(opts) {
        opts = opts || {};
        if (!inner) return;
        var keep = (nav && nav.index >= 0) ? nav.index : 0;
        var old = inner.querySelector(".tlw-wrap");
        if (old && old.parentNode) old.parentNode.removeChild(old);
        var oldBar = inner.querySelector(".ah-nav");
        if (oldBar && oldBar.parentNode) oldBar.parentNode.removeChild(oldBar);
        tiles = [];

        var wrap = el("div", "ard__wrap ard__wrap--one tlw-wrap");
        wrap.appendChild(tabStrip());
        var body = el("div", "ard__list ard__list--flat tlw-list");
        var lb = el("div", "ard__lbody");
        body.appendChild(lb);
        var hint = el("div", "ard__hint");

        if (view) {
            viewBody(lb, hint);
        } else if (tabId === "reciters") {
            var favs = favStrip();
            if (favs) wrap.appendChild(favs);
            wrap.appendChild(lettersStrip(D.authors || []));
            recitersBody(lb, hint);
        } else {
            tabBody(lb, hint);
        }
        wrap.appendChild(body);
        wrap.appendChild(hint);
        inner.appendChild(wrap);
        if (APL.abrarChrome && APL.abrarChrome.buildNav) {
            inner.appendChild(APL.abrarChrome.buildNav({ current: "radio", reg: function (node, run) { reg(node, run); } }));
        }
        if (APL.abrarChrome && APL.abrarChrome.withBarTiles) APL.abrarChrome.withBarTiles(tiles, inner);
        if (!nav) return;
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        var target = 0;
        if (opts.focus === "keep") target = Math.min(keep, tiles.length - 1);
        else if (opts.focus === "tab") target = 0;
        nav.focus(tiles.length ? Math.max(0, Math.min(target, tiles.length - 1)) : 0);
    }

    /* ---------- opening a tab ---------- */
    function openTab(id) {
        tabId = id; view = null; letter = "";
        loadTab(id);
        render({ focus: "list" });
    }
    function still(where) {
        return function () { return openFlag && !view && tabId === where; };
    }
    function loadTab(id) {
        var ok = still(id);
        if (id === "home") {
            if (D.home) return;
            TD().home(function (good, d) { if (!good || !d) { D.home = { failed: true }; } else D.home = d; if (ok()) render({ focus: "keep" }); });
        } else if (id === "reciters") {
            if (!D.majlis) TD().majlisIndex(function (index) { D.majlis = index; if (ok()) render({ focus: "keep" }); });
            if (D.authors) return;
            TD().authors(function (list) { D.authors = list || []; if (ok()) render({ focus: "keep" }); });
        } else if (id === "surahs") {
            if (D.surahs) return;
            TD().surahs(function (good, d) { D.surahs = (good && d && d.data) ? d.data : (good && d ? d : []); if (ok()) render({ focus: "keep" }); });
        } else if (id === "stations") {
            if (D.stations) return;
            TD().stations(function (good, d) { D.stations = (good && d && d.data) ? d.data : []; if (ok()) render({ focus: "keep" }); });
        } else if (id === "live") {
            if (D.live) return;
            TD().live(function (good, d) { D.live = (good && d) ? (d.data || d) : []; if (ok()) render({ focus: "keep" }); });
        } else if (id === "munshids") {
            if (D.munshids) return;
            TD().munshids(function (list) { D.munshids = list || []; if (ok()) render({ focus: "keep" }); });
        } else if (id === "mushafs") {
            if (D.rewayat) return;
            TD().rewayat(function (good, d) { D.rewayat = (good && d) ? (d.data || d) : []; if (ok()) render({ focus: "keep" }); });
        }
    }

    /* ---------- the eight tabs ---------- */
    function tabBody(lb, hint) {
        if (tabId === "home") return homeBody(lb, hint);
        if (tabId === "munshids") return munshidsBody(lb, hint);
        if (tabId === "surahs") return surahsBody(lb, hint);
        if (tabId === "mushafs") return mushafsBody(lb, hint);
        if (tabId === "stations") return stationsBody(lb, hint);
        if (tabId === "live") return liveBody(lb, hint);
        if (tabId === "fav") return favBody(lb, hint);
        return aboutBody(lb, hint);
    }

    /* the feed the site's app opens on: its featured recordings, then the latest it added */
    function homeBody(lb, hint) {
        if (!D.home) { lb.appendChild(note(L("جارٍ تحميل المختارات…", "Loading the featured recordings…"))); hint.textContent = ""; return; }
        if (D.home.failed) { lb.appendChild(note(L("تعذّر تحميل المختارات · رجوع للخروج", "Couldn't load the featured recordings"))); hint.textContent = ""; return; }
        var f = TD().uniqAudios(D.home.featured_audios || []);
        var l = TD().uniqAudios(D.home.latest_audios || []);
        var n = 0;
        if (f.length) {
            lb.appendChild(sectionLabel(L("مختارة من شبكة تلاوة", "Featured on Tilawah")));
            TD().sortAudios(f).forEach(function (a) { audioRow(lb, a, a.author || null); n++; });
        }
        if (l.length) {
            lb.appendChild(sectionLabel(L("أحدث ما أضيف", "Latest added")));
            TD().sortAudios(l).forEach(function (a) { audioRow(lb, a, a.author || null); n++; });
        }
        if (!n) { lb.appendChild(note(L("مفيش مختارات الآن", "Nothing featured right now"))); hint.textContent = ""; return; }
        hint.textContent = count(n, "تسجيل", "تسجيلاً", "recording", "recordings") + " · " + L("OK للتشغيل", "OK to play");
    }

    /* the reciters: the letter the strip filtered to, then the names - never an image in a row */
    /* the 44 names of Majlis al-Qurra that Tilawah does not carry are reciters of their own here: the
       source is one more list beside the first, never a replacement, so nothing it has is lost */
    function majlisOnly() {
        var idx = D.majlis, out = [];
        if (!idx) return out;
        idx.reciters.forEach(function (m) {
            var best = 0;
            (D.authors || []).forEach(function (a) { var sc = TD().nameScore(a.name, m.name); if (sc > best) best = sc; });
            if (!(best >= 0.8)) out.push(m);
        });
        return out;
    }
    function recitersBody(lb, hint) {
        var all = (D.authors || []).slice();
        if (!all.length) { lb.appendChild(note(L("جارٍ تحميل القراء…", "Loading the reciters…"))); hint.textContent = ""; return; }
        majlisOnly().forEach(function (m) { all.push({ slug: "", name: m.name, maj: m }); });
        all.sort(function (a, b) { var ka = TD().sortKey(a.name), kb = TD().sortKey(b.name); return ka < kb ? -1 : (ka > kb ? 1 : 0); });
        var list = letter ? all.filter(function (a) { return TD().letterOf(a.name) === letter; }) : all;
        if (!list.length) { lb.appendChild(note(L("مفيش قارئ بالحرف ده", "No reciter with this letter"))); hint.textContent = ""; return; }
        list.forEach(function (a) {
            var playing = false;
            var r = row({
                mono: TD().monogram(a.name),
                name: a.name,
                sub: a.maj ? count(a.maj.n, "تسجيل", "تسجيلاً", "recording", "recordings") + " · " + L("مجلس القرّاء", "Majlis al-Qurra")
                    : (a.audios_count ? count(a.audios_count, "تسجيل", "تسجيلاً", "recording", "recordings") : L("افتح قائمة تسجيلاته", "Open his recordings")),
                side: APL.lang === "ar" ? "\u2039" : "\u203A",
                fav: TD().favHas(a.slug),
                playing: playing,
                run: function () { openAuthor(a); },
                hold: function () {
                    var added = TD().favToggle(a);
                    toast(added ? L("اتضاف للمفضلين", "Added to favourites") : L("اتشال من المفضلين", "Removed from favourites"));
                    render({ focus: "keep" });
                }
            });
            lb.appendChild(r);
        });
        hint.textContent = count(list.length, "قارئ", "قارئ", "reciter", "reciters") + (letter ? " · " + letter : "") +
            " · " + L("OK يفتح · اضغط OK مطوّلاً للمفضلة ★", "OK opens · hold OK for favourite ★");
    }

    /* ابتهالات وتواشح: the munshids of the Egyptian radio from archive.org, alphabetical, each with his
       count; every recording of his opens on the record - a supplication carries no ayah timing */
    function munshidsBody(lb, hint) {
        var list = (D.munshids || []).slice();
        if (!list.length) { lb.appendChild(note(L("جارٍ تحميل الابتهالات…", "Loading the supplications…"))); hint.textContent = ""; return; }
        list.sort(function (a, b) { var ka = TD().sortKey(a.name), kb = TD().sortKey(b.name); return ka < kb ? -1 : (ka > kb ? 1 : 0); });
        list.forEach(function (r) {
            lb.appendChild(row({
                mono: TD().monogram(r.name),
                name: r.name,
                sub: count((r.tracks || []).length, "ابتهال وتوشيح", "ابتهال وتوشيح", "supplication", "supplications"),
                side: APL.lang === "ar" ? "\u2039" : "\u203A",
                run: function () { openMunshid(r); }
            }));
        });
        hint.textContent = count(list.length, "مبتهل", "مبتهل", "munshid", "munshids") + " · " + L("OK لتسجيلاته", "OK for his recordings");
    }

    /* the 114 surahs, each with the count of its recordings */
    function surahsBody(lb, hint) {
        var list = (D.surahs || []).slice().sort(function (a, b) { return (a.id || 0) - (b.id || 0); });
        if (!list.length) { lb.appendChild(note(L("جارٍ تحميل السور…", "Loading the surahs…"))); hint.textContent = ""; return; }
        list.forEach(function (s) {
            lb.appendChild(row({
                mono: dg(s.id),
                name: s.name,
                sub: dg(s.ayah) + " " + L("آية", "verses") + (s.revelation ? " · " + s.revelation : ""),
                side: dg(s.audios_count),
                run: function () { openSurah(s); }
            }));
        });
        hint.textContent = count(list.length, "سورة", "سورة", "surah", "surahs") + " · " + L("OK لتلاواتها", "OK for its recordings");
    }

    /* the complete mushafs: the site's catalogue by rewaya; the TV lists them and plays nothing that
       is not a stream, so a rewaya opens its own list and a reciter's own mushaf carries a QR */
    function mushafsBody(lb, hint) {
        var list = (D.rewayat || []).slice();
        if (!list.length) { lb.appendChild(note(L("جارٍ تحميل الروايات…", "Loading the rewayat…"))); hint.textContent = ""; return; }
        list.forEach(function (r) {
            lb.appendChild(row({
                mono: L("م", "M"),
                name: r.name,
                sub: L("مصاحف كاملة بهذه الرواية", "the complete mushafs in this rewaya"),
                side: APL.lang === "ar" ? "\u2039" : "\u203A",
                run: function () { openRewaya(r); }
            }));
        });
        hint.textContent = count(list.length, "رواية", "رواية", "rewaya", "rewayat") + " · " + L("OK لعرض مصاحفها", "OK for its mushafs");
    }

    /* the site's 15 radio stations, live, on the same engine the radio screen uses */
    function stationsBody(lb, hint) {
        var list = (D.stations || []).slice().sort(function (a, b) { return (a.id || 0) - (b.id || 0); });
        if (!list.length) { lb.appendChild(note(L("جارٍ تحميل الإذاعات…", "Loading the stations…"))); hint.textContent = ""; return; }
        list.forEach(function (s) {
            lb.appendChild(row({
                mono: "\u25CF",
                name: s.name,
                sub: L("إذاعة مباشرة", "Live radio"),
                badge: L("مباشر", "LIVE"),
                playing: nowPlaying().item && nowPlaying().item.title === s.name,
                run: function () { TD().playLive(s.link, s.name); toast(L("جاري تشغيل: ", "Playing: ") + s.name); render({ focus: "keep" }); }
            }));
        });
        hint.textContent = count(list.length, "إذاعة", "إذاعة", "station", "stations") + " · " + L("OK للتشغيل", "OK to play");
    }

    /* the live channels: HLS streams the TV opens natively */
    function liveBody(lb, hint) {
        var list = (D.live || []).slice().sort(function (a, b) {
            return ((a.sort_order || 99) - (b.sort_order || 99)) || ((a.id || 0) - (b.id || 0));
        });
        if (!list.length) { lb.appendChild(note(L("جارٍ تحميل البث…", "Loading the live channels…"))); hint.textContent = ""; return; }
        list.forEach(function (s) {
            lb.appendChild(row({
                mono: "\u25CF",
                name: s.name,
                sub: L("بث مباشر · HLS", "Live stream · HLS"),
                badge: L("مباشر", "LIVE"),
                run: function () { TD().playLive(s.stream_url, s.name); toast(L("جاري تشغيل: ", "Playing: ") + s.name); render({ focus: "keep" }); }
            }));
        });
        hint.textContent = count(list.length, "قناة", "قناة", "channel", "channels") + " · " + L("OK للتشغيل", "OK to play");
    }

    /* my list: the reciters kept, then what was listened to */
    function favBody(lb, hint) {
        var f = TD().favs(), h = TD().hist(), i;
        if (f.length) {
            lb.appendChild(sectionLabel(L("القراء المفضلون", "Favourite reciters")));
            for (i = 0; i < f.length; i++) {
                (function (a) {
                    lb.appendChild(row({
                        mono: TD().monogram(a.name),
                        name: a.name,
                        side: APL.lang === "ar" ? "\u2039" : "\u203A",
                        run: function () { openAuthor(a); },
                        hold: function () { TD().favToggle(a); toast(L("اتشال من المفضلين", "Removed from favourites")); render({ focus: "keep" }); }
                    }));
                })(f[i]);
            }
        }
        if (h.length) {
            lb.appendChild(sectionLabel(L("آخر ما سمعت", "Recently played")));
            for (i = 0; i < h.length; i++) {
                (function (a) {
                    var playing = isPlayingItem(a);
                    lb.appendChild(row({
                        name: a.title || "",
                        sub: [a.author, a.duration ? TD().mmss(a.duration) : ""].filter(Boolean).join(" · "),
                        side: a.url ? "\u25B6" : "",
                        playing: playing,
                        run: function () { TD().play(a, a.author); TD().histPush(a, a.author); render({ focus: "keep" }); }
                    }));
                })(h[i]);
            }
        }
        if (!f.length && !h.length) {
            lb.appendChild(note(L("لسه مفيش حاجة — دوسة طويلة على اسم القارئ تضيفه للمفضلين", "Nothing saved yet - hold OK on a reciter's name to add him")));
            hint.textContent = "";
            return;
        }
        hint.textContent = count(f.length, "قارئ مفضل", "قارئ مفضل", "favourite reciter", "favourite reciters") + " · " +
            count(h.length, "في السجل", "في السجل", "in history", "in history") + " · " + L("دوسة طويلة تشيل", "hold OK to remove");
    }

    /* about: what this page is, where every word of it comes from, and what it cannot do */
    function aboutBody(lb, hint) {
        var wrap = el("div", "tlw-about");
        var stat = "";
        if (D.home && D.home.stats) {
            var s0 = D.home.stats;
            stat = '<p class="tlw-about__stat">' + esc(count(s0.authors_count, "قارئ", "قارئ", "reciter", "reciters") + " · " +
                count(s0.audios_count, "تسجيل", "تسجيلاً", "recording", "recordings") + " · " +
                count(s0.stations_count, "إذاعة", "إذاعة", "station", "stations")) + "</p>";
        }
        wrap.innerHTML = stat +
            "<p>" + esc(L("المحتوى كله من شبكة تلاوة (tilawah.net): نفس القراء والتسجيلات والسور والمصاحف والإذاعات اللي في تطبيقها.",
                          "All the content is Tilawah's (tilawah.net): the same reciters, recordings, surahs, mushafs and stations as in its app.")) + "</p>" +
            "<p>" + esc(L("الصفحة بتحمّل القوائم مرة وتخزنها على التلفزيون، وبعد كده بتفتح بسرعة. الصوت بيتشغّل من الشبكة مباشرة، ومفيش أي حاجة بتتنزّل على الشاشة.",
                          "The page loads the lists once and keeps them on the TV, so the next open is quick. The audio streams from the network; nothing is downloaded to the screen.")) + "</p>" +
            "<p>" + esc(L("المصاحف الكاملة بتنزل على الموبايل بكود QR من صفحة القارئ، والتلفزيون بيعرضها وبيشغّل التسجيلات.",
                          "Complete mushafs download on a phone by the QR on a reciter's page; the TV lists them and plays the recordings.")) + "</p>" +
            '<p class="tlw-about__src">' + esc(L("المصادر:", "Sources:")) + "</p>" +
            '<p class="tlw-about__src">' + esc(L("· التلاوات والقوائم والإذاعات: شبكة تلاوة — tilawah.net", "· Recitations, lists and stations: Tilawah - tilawah.net")) + "</p>" +
            '<p class="tlw-about__src">' + esc(L("· أقسام بعض القراء (المجوّد، الحلقات، الإذاعية، المحافل، ابتهالات الاستوديو): تطبيق مجلس القرّاء — minshawihighcouncil.com", "· Some reciters' sections (mujawwad, halaqat, radio, assemblies, studio supplications): the Majlis al-Qurra app - minshawihighcouncil.com")) + "</p>" +
            '<p class="tlw-about__src">' + esc(L("· ابتهالات وتواشيح المبتهلين: تسجيلات مرفوعة على أرشيف الإنترنت — archive.org", "· The munshids' supplications: recordings uploaded to the Internet Archive - archive.org")) + "</p>" +
            '<p class="tlw-about__gap">' + esc(L("مش موجود هنا، وبصراحة: المساعد الذكي · جدول البث اليومي · المصحف النصي بتقليب الصفحات · توثيق المكان والتاريخ لكل تلاوة.",
                                                 "Not here, plainly: the AI assistant · the daily broadcast schedule · the text mushaf with page turning · the place and date note on each recording.")) + "</p>";
        lb.appendChild(wrap);
        hint.textContent = L("رجوع للخروج", "Back to close");
    }

    /* ---------- one recording in a list ---------- */
    function audioRow(lb, a, who) {
        var url = TD().urlOf(a);
        var parts = [];
        if (who && who.name) parts.push(who.name);
        if (a.surahs && a.surahs.length) {
            var names = [];
            a.surahs.forEach(function (s) { if (s && s.label) names.push(s.label); });
            if (names.length) parts.push(names.join(" · "));
        }
        if (a.duration) parts.push(TD().mmss(a.duration));
        if (a.plays_count) parts.push(dg(a.plays_count) + " " + L("استماع", "plays"));
        var playing = isPlayingItem(a);
        var r = row({
            name: a.title || a.slug || "",
            sub: parts.join(" · "),
            side: url ? (playing ? "" : "\u25B6") : "",
            playing: playing,
            /* 23 Dec 2026 (owner): every recitation opens on the whole screen, as in the launcher */
            run: url ? function () {
                openReelFor(a, who || a.author || null, true);
            } : null
        });
        lb.appendChild(r);
    }

    /* ---------- one view at a time: a reciter, a surah, a rewaya, the search, a code ---------- */
    function viewBody(lb, hint) {
        if (!view) return;
        if (view.kind === "author") return authorView(lb, hint);
        if (view.kind === "surah") return surahView(lb, hint);
        if (view.kind === "rewaya") return rewayaView(lb, hint);
        if (view.kind === "section") return sectionView(lb, hint);
        if (view.kind === "munshid") return munshidView(lb, hint);
        if (view.kind === "search") return searchView(lb, hint);
        if (view.kind === "qr") return qrView(lb, hint);
    }

    function headRow(name, sub) {
        var r = el("div", "tlw-headrow");
        r.appendChild(el("span", "tlw-mono tlw-mono--lg", esc(TD().monogram(name))));
        var main = el("div", "ard__rmain");
        main.appendChild(el("div", "ard__rname", esc(name)));
        var s = el("div", "ard__rsub", esc(sub || ""));
        main.appendChild(s);
        r.appendChild(main);
        r.__sub = s;
        return r;
    }
    function backRow(label) {
        return row({
            mono: APL.lang === "ar" ? "\u203A" : "\u2039",
            name: label || L("رجوع", "Back"),
            run: function () { view = null; render({ focus: "list" }); }
        });
    }
    function moreRow(label, run) {
        var r = el("div", "ard__row tlw-more");
        var main = el("div", "ard__rmain");
        main.appendChild(el("div", "ard__rname", esc(label)));
        r.appendChild(main);
        r.addEventListener("click", run);
        reg(r, run);
        return r;
    }

    /* one reciter: his name and his whole count, his complete mushafs as codes, then his recordings a
       page at a time. Nothing is left outside: the site's own count is printed and every page is reachable. */
    function openAuthor(a) {
        if (!a) return;
        view = { kind: "author", a: a, audios: [], page: 0, last: 1, total: a.audios_count || 0, mushafs: [], loading: true, failed: false, maj: a.maj || null, majTried: false };
        var v = view;
        render({ focus: "list" });
        if (a.slug) loadAuthor(view, 1);
        if (a.slug) loadAuthorMushafs(view);
        if (a.maj) return;   /* a Majlis name: his sections are already in hand */
        /* the Majlis al-Qurra sections, when this man is one of its 44: matched on the words of his name,
           never on the exact text («الشحات انور» is «الشحات محمد أنور»). The index is in the package, so the
           sections are on screen a moment after the page opens; the recordings come from the hosted file
           the first time a section is opened. */
        TD().majlisIndex(function (index) {
            if (view !== v) return;
            v.majTried = true;
            v.maj = TD().majlisFor(a.name, index);
            if (v.maj) render({ focus: "keep" });
        });
    }

    /* one section of a Majlis reciter: its recordings, fetched once and kept on the TV */
    function openSection(v, sec) {
        view = { kind: "section", a: v.a, sec: sec, maj: v.maj, tracks: null, loading: true, failed: false };
        render({ focus: "list" });
        var s2 = view;
        TD().majlisReciter(v.maj.slug, function (ok, d) {
            if (view !== s2) return;
            s2.loading = false;
            if (!ok || !d || !d.tracks) { s2.failed = true; render({ focus: "keep" }); return; }
            s2.tracks = d.tracks.filter(function (t) { return t.s === sec.id; });
            render({ focus: "keep" });
        });
    }
    function mmssOf(d) {
        var t = String(d || "").trim(), parts = t.split(":"), i, out = 0;
        for (i = 0; i < parts.length; i++) out = out * 60 + (parseInt(parts[i], 10) || 0);
        return out;
    }
    function trackAsAudio(t, slug) {
        return { id: slug + "_" + t.s + "_" + t.n, slug: slug + "_" + t.s + "_" + t.n, title: t.t || "", url: t.u || "", duration: mmssOf(t.d) };
    }
    function sectionView(lb, hint) {
        var v = view;
        lb.appendChild(headRow(v.a.name, v.sec.name + " · " + count(v.sec.n, "تسجيل", "تسجيلاً", "recording", "recordings")));
        if (v.loading && v.tracks === null) { lb.appendChild(note(L("جارٍ تحميل التسجيلات…", "Loading the recordings…"))); hint.textContent = ""; return; }
        if (v.failed) {
            /* one sentence, in the place the list would be - never an empty screen */
            lb.appendChild(note(L("تعذّر تحميل تسجيلات القسم — جرّب تاني", "Couldn't load this section's recordings - try again")));
            lb.appendChild(moreRow(L("حاول تاني", "Try again"), function () { openSection({ a: v.a, maj: v.maj }, v.sec); }));
            hint.textContent = "";
            return;
        }
        var list = (v.tracks || []).slice().sort(function (a, b) { return mmssOf(b.d) - mmssOf(a.d); });
        list.forEach(function (t) {
            var au = trackAsAudio(t, v.maj.slug);
            lb.appendChild(row({
                name: au.title,
                sub: au.duration ? TD().mmss(au.duration) : "",
                side: au.url ? "\u25B6" : "",
                run: au.url ? function () { openReelFor(au, { name: v.a.name }, false); } : null
            }));
        });
        hint.textContent = count(list.length, "تسجيل", "تسجيلاً", "recording", "recordings") + " · " + L("OK للتشغيل · رجوع للخروج", "OK to play · Back to leave");
    }

    /* one munshid: his supplications, longest first, and each one opens on the record - no verse ever */
    function openMunshid(r) {
        view = { kind: "munshid", r: r };
        render({ focus: "list" });
    }
    function munshidView(lb, hint) {
        var v = view;
        var tracks = (v.r.tracks || []).slice().sort(function (a, b) { return mmssOf(b.d) - mmssOf(a.d); });
        lb.appendChild(headRow(v.r.name, count(tracks.length, "ابتهال وتوشيح", "ابتهال وتوشيح", "supplication", "supplications")));
        tracks.forEach(function (t) {
            var au = trackAsAudio(t, "munshid_" + (v.r.name || ""));
            lb.appendChild(row({
                name: au.title,
                sub: au.duration ? TD().mmss(au.duration) : "",
                side: au.url ? "\u25B6" : "",
                run: au.url ? function () { openReelFor(au, { name: v.r.name }, false); } : null
            }));
        });
        hint.textContent = count(tracks.length, "تسجيل", "تسجيلاً", "recording", "recordings") + " · " + L("OK للتشغيل · رجوع للخروج", "OK to play · Back to leave");
    }
    function loadAuthor(v, page) {
        TD().author(v.a.slug, page, function (good, d) {
            if (!good || !d) {
                v.loading = false;
                if (!v.audios.length) v.failed = true;
                if (view === v) render({ focus: "keep" });
                return;
            }
            v.loading = false;
            v.failed = false;
            v.page = page;
            v.total = d.total;
            v.last = d.last;
            v.audios = page === 1 ? d.audios : v.audios.concat(d.audios);
            v.muratal = d.muratal;
            v.mujawad = d.mujawad;
            if (view === v) render({ focus: "keep" });
        });
    }
    function loadAuthorMushafs(v) {
        /* the rewayat only arrive with the first page; the mushafs are asked for once they do */
        var tries = 0;
        (function wait() {
            if (view !== v) return;
            if (!v.muratal && !v.mujawad) {
                if (++tries > 40) return;
                global.setTimeout(wait, 250);
                return;
            }
            TD().authorMushafs(v.a.slug, { muratal: v.muratal || [], mujawad: v.mujawad || [] }, function (list) {
                if (view !== v) return;
                v.mushafs = list || [];
                render({ focus: "keep" });
            });
        })();
    }
    function authorView(lb, hint) {
        var v = view;
        var head = headRow(v.a.name, v.total ? count(v.total, "تسجيلاً", "تسجيلاً", "recording", "recordings") : L("جارٍ التحميل…", "Loading…"));
        lb.appendChild(head);
        if (v.failed) {
            lb.appendChild(note(L("تعذّر التحميل · OK للمحاولة تاني", "Couldn't load · OK to retry")));
            lb.appendChild(moreRow(L("حاول تاني", "Try again"), function () { v.failed = false; v.loading = true; render({ focus: "keep" }); loadAuthor(v, 1); }));
            hint.textContent = "";
            return;
        }
        if (v.maj && v.maj.sections && v.maj.sections.length) {
            lb.appendChild(sectionLabel(L("الأقسام", "Sections") + " · " + L("مجلس القرّاء", "Majlis al-Qurra")));
            var grid = el("div", "tlw-secs");
            v.maj.sections.forEach(function (sec) {
                var c = el("div", "ab-card tlw-sec-card",
                    '<span class="tlw-sec-card__n">' + esc(sec.name) + "</span>" +
                    '<span class="tlw-sec-card__c">' + dg(sec.n) + " " + L("تسجيل", "recordings") + "</span>");
                var run = function () { openSection(v, sec); };
                c.addEventListener("click", run);
                reg(c, run);
                grid.appendChild(c);
            });
            lb.appendChild(grid);
            lb.appendChild(sectionLabel(L("كل تسجيلاته", "All his recordings")));
        }
        if (v.mushafs && v.mushafs.length) {
            lb.appendChild(sectionLabel(L("المصاحف الكاملة", "Complete mushafs")));
            v.mushafs.forEach(function (m) {
                lb.appendChild(row({
                    name: m.name,
                    sub: L("مصحف كامل", "Complete mushaf") + " · " + m.rewaya + " · " + m.label,
                    badge: "QR",
                    run: function () {
                        openQr(m.name, L("امسح الكود تنزّل المصحف كامل على الموبايل", "Scan to download the whole mushaf on a phone"), m.link);
                    }
                }));
            });
        }
        var list = TD().sortAudios(TD().uniqAudios(v.audios));
        list.forEach(function (a) { audioRow(lb, a, v.a); });
        if (v.loading && !list.length) lb.appendChild(note(L("جارٍ تحميل التلاوات…", "Loading the recordings…")));
        if (v.page < v.last) {
            lb.appendChild(moreRow(L("المزيد…", "More…"), function () { v.loading = true; loadAuthor(v, v.page + 1); }));
        }
        hint.textContent = (v.total ? count(v.total, "تسجيلاً", "تسجيلاً", "recording", "recordings") + " · " : "") + L("OK للتشغيل · رجوع للخروج", "OK to play · Back to leave");
    }

    /* one surah: every recording of it the site carries, the reciter's name beside each */
    function openSurah(s) {
        view = { kind: "surah", s: s, audios: [], page: 0, last: 1, total: s.audios_count || 0, loading: true, failed: false };
        render({ focus: "list" });
        loadSurah(view, 1);
    }
    function loadSurah(v, page) {
        TD().surah(v.s.id, page, function (good, d) {
            if (!good || !d) {
                v.loading = false;
                if (!v.audios.length) v.failed = true;
                if (view === v) render({ focus: "keep" });
                return;
            }
            v.loading = false;
            v.failed = false;
            v.page = page;
            v.total = d.total;
            v.last = d.last;
            v.audios = page === 1 ? d.audios : v.audios.concat(d.audios);
            if (view === v) render({ focus: "keep" });
        });
    }
    function surahView(lb, hint) {
        var v = view;
        lb.appendChild(headRow(v.s.name, dg(v.s.ayah) + " " + L("آية", "verses") + (v.s.revelation ? " · " + v.s.revelation : "")));
        if (v.failed) {
            lb.appendChild(note(L("تعذّر التحميل · OK للمحاولة تاني", "Couldn't load · OK to retry")));
            lb.appendChild(moreRow(L("حاول تاني", "Try again"), function () { v.failed = false; v.loading = true; render({ focus: "keep" }); loadSurah(v, 1); }));
            hint.textContent = "";
            return;
        }
        var list = TD().sortAudios(TD().uniqAudios(v.audios));
        list.forEach(function (a) { audioRow(lb, a, a.author || null); });
        if (v.loading && !list.length) lb.appendChild(note(L("جارٍ تحميل التلاوات…", "Loading the recordings…")));
        if (v.page < v.last) lb.appendChild(moreRow(L("المزيد…", "More…"), function () { v.loading = true; loadSurah(v, v.page + 1); }));
        hint.textContent = (v.total ? count(v.total, "تلاوة", "تلاوة", "recording", "recordings") + " · " : "") + L("OK للتشغيل · رجوع للخروج", "OK to play · Back to leave");
    }

    /* one rewaya: the complete mushafs the site carries in it. A mushaf is an archive, not a stream,
       so a row opens its download code for a phone - the TV itself lists them and nothing more. */
    function openRewaya(r) {
        view = { kind: "rewaya", r: r, list: null };
        render({ focus: "list" });
        TD().rewayaMushafs(r.id, function (good, d) {
            if (view && view.kind === "rewaya" && view.r === r) {
                view.list = (good && d) ? (d.data || d) : [];
                view.failed = !good;
                render({ focus: "keep" });
            }
        });
    }
    function rewayaView(lb, hint) {
        var v = view;
        lb.appendChild(headRow(v.r.name, v.list === null ? L("جارٍ التحميل…", "Loading…") : count(v.list.length, "مصحف", "مصحفاً", "mushaf", "mushafs")));
        if (v.list === null) { hint.textContent = ""; return; }
        if (!v.list.length) { lb.appendChild(note(L("تعذّر تحميل المصاحف", "Couldn't load the mushafs"))); hint.textContent = ""; return; }
        v.list.forEach(function (m) {
            lb.appendChild(row({
                name: m.name,
                sub: (m.type_label || m.type_text || "") + (m.rewaya_id ? "" : ""),
                badge: "QR",
                run: function () {
                    openQr(m.name, L("امسح الكود تنزّل المصحف كامل على الموبايل", "Scan to download the whole mushaf on a phone"),
                        m.download_link || ("https://tilawah.net"));
                }
            }));
        });
        hint.textContent = count(v.list.length, "مصحف", "مصحفاً", "mushaf", "mushafs") + " · " + L("OK لعرض كود التنزيل", "OK for the download code");
    }

    /* the search: a keyboard the remote can walk, the reciters that match as the letters arrive, and
       the site's own search for the recordings when the query is done */
    function openSearch() {
        view = { kind: "search", q: "", results: null, busy: false, local: [] };
        render({ focus: "list" });
    }
    function searchView(lb, hint) {
        var v = view;
        lb.appendChild(headRow(L("بحث", "Search"), v.q || L("اكتب بالريموت تحت", "Type with the remote below")));
        var pad = el("div", "tlw-kb");
        KB_ROWS.forEach(function (line) {
            var r = el("div", "tlw-kb__row");
            line.split("").forEach(function (ch) {
                var b = el("div", "tlw-kb__k", ch);
                var run = function () { v.q += ch; v.local = localMatches(v.q); render({ focus: "keep" }); };
                b.addEventListener("click", run);
                reg(b, run);
                r.appendChild(b);
            });
            pad.appendChild(r);
        });
        var acts = el("div", "tlw-kb__row");
        function key(label, run, wide) {
            var b = el("div", "tlw-kb__k" + (wide ? " tlw-kb__k--w" : ""), esc(label));
            b.addEventListener("click", run);
            reg(b, run);
            acts.appendChild(b);
        }
        key(L("مسافة", "Space"), function () { v.q += " "; v.local = localMatches(v.q); render({ focus: "keep" }); }, true);
        key(L("مسح", "Delete"), function () { v.q = v.q.slice(0, -1); v.local = localMatches(v.q); render({ focus: "keep" }); }, true);
        key(L("بحث في الموقع", "Search the site"), function () { runSearch(v); }, true);
        pad.appendChild(acts);
        lb.appendChild(pad);
        if (v.local && v.local.length) {
            lb.appendChild(sectionLabel(count(v.local.length, "قارئ", "قارئ", "reciter", "reciters")));
            v.local.slice(0, 30).forEach(function (a) {
                lb.appendChild(row({
                    mono: TD().monogram(a.name),
                    name: a.name,
                    sub: a.audios_count ? count(a.audios_count, "تسجيل", "تسجيلاً", "recording", "recordings") : "",
                    side: APL.lang === "ar" ? "\u2039" : "\u203A",
                    run: function () { openAuthor(a); }
                }));
            });
        }
        if (v.results) {
            lb.appendChild(sectionLabel(count(v.results.length, "نتيجة", "نتيجة", "result", "results")));
            v.results.forEach(function (r) {
                lb.appendChild(row({
                    mono: TD().monogram(r.name),
                    name: r.name,
                    sub: count((r.audios || []).length, "تلاوة في النتيجة", "تلاوة في النتيجة", "recording in the result", "recordings in the result"),
                    side: APL.lang === "ar" ? "\u2039" : "\u203A",
                    run: function () { openAuthor({ slug: r.slug, name: r.name }); }
                }));
                (r.audios || []).slice(0, 3).forEach(function (a) {
                    var url = TD().urlOf(a);
                    lb.appendChild(row({
                        name: a.title || "",
                        sub: [r.name, a.surah_name || ""].filter(Boolean).join(" · "),
                        side: url ? "\u25B6" : "",
                        run: url ? function () { TD().play(a, r.name); TD().histPush(a, r.name); toast(L("جاري تشغيل: ", "Playing: ") + (a.title || "")); render({ focus: "keep" }); } : null
                    }));
                });
            });
        }
        hint.textContent = L("اكتب حرفاً · OK مطوّل على القارئ للمفضلة · رجوع للخروج", "Type a letter · hold OK on a reciter for favourites · Back to leave");
    }
    function localMatches(q) {
        var t = String(q || "").replace(/\s+/g, "");
        if (!t) return [];
        var norm = TD().sortName(t);
        return (D.authors || []).filter(function (a) {
            return TD().sortName(a.name).replace(/\s+/g, "").indexOf(norm) >= 0;
        });
    }
    function runSearch(v) {
        var q = String(v.q || "").trim();
        if (!q || v.busy) return;
        v.busy = true;
        TD().search(q, function (good, list) {
            v.busy = false;
            if (view !== v) return;
            if (!good) { toast(L("تعذّر البحث", "The search failed")); render({ focus: "keep" }); return; }
            v.results = list || [];
            render({ focus: "keep" });
        });
    }

    /* a code for the phone: the mushaf an archive, the site itself */
    function openQr(title, sub, url) {
        view = { kind: "qr", title: title, sub: sub, url: url || "" };
        render({ focus: "list" });
    }
    function qrView(lb, hint) {
        var v = view;
        var wrap = el("div", "tlw-about tlw-qr");
        wrap.appendChild(el("p", "", "<b>" + esc(v.title) + "</b>"));
        wrap.appendChild(el("p", "", esc(v.sub)));
        var cell = el("div", "tlw-qr__c");
        try {
            if (APL.qr && APL.qr.canvas && v.url) {
                var cv = APL.qr.canvas(v.url, 260);
                if (cv) cell.appendChild(cv);
            }
        } catch (e) {}
        cell.appendChild(el("span", "", esc(L("امسح بالكاميرا", "Scan with the camera"))));
        wrap.appendChild(cell);
        wrap.appendChild(el("p", "tlw-qr__url", esc(v.url)));
        lb.appendChild(wrap);
        lb.appendChild(backRow(L("رجوع", "Back")));
        hint.textContent = L("رجوع للخروج", "Back to close");
    }


    /* ---------- the reels: one recitation on the whole screen ----------
       Ported from the launcher (8.9.249-259), with the two rules the owner settled there:
         - a recording whose timing we do not have NEVER shows a verse. The verse needs one file per ayah
           (everyayah) AND the surah's text; anything less opens on the record. Majlis al-Qurra's 14,708
           recordings and the munshids' 210 carry no timing at all, so they always open on the record.
         - the controls are thin gold circles over the dark picture, and they leave it three seconds after
           the last press.
       The look is the launcher's: a dark cinema screen, never the page's glass. The gold is Abrar's own
       token (--ab-gold), so the mark follows the theme. */
    var REEL = null, REEL_TICK = 260, CTL_MS = 3000;
    var QURAN = { meta: null, juz: {}, recs: null, byName: {} };

    function getLocal(path, cb) {
        var x = new XMLHttpRequest(), done = false;
        function fin(ok, d) { if (done) return; done = true; cb(!!ok, d || null); }
        try {
            x.open("GET", path, true);
            x.timeout = 12000;
            x.onload = function () { if (x.status === 200 || x.status === 0) { try { fin(true, JSON.parse(x.responseText)); } catch (e) { fin(false); } } else fin(false); };
            x.onerror = function () { fin(false); };
            x.ontimeout = function () { fin(false); };
            x.send();
        } catch (e) { fin(false); }
    }
    function quranMeta(done) {
        if (QURAN.meta) { done(true); return; }
        getLocal("data/quran/meta.json", function (ok, d) {
            if (ok && d && d.surahs) QURAN.meta = d;
            done(!!QURAN.meta);
        });
    }
    function quranRecs(done) {
        if (QURAN.recs) { done(true); return; }
        getLocal("data/quran/reciters.json", function (ok, d) { if (ok && d) QURAN.recs = d; done(!!QURAN.recs); });
    }
    function juzOf(g) {
        var b = QURAN.meta.juz, i;
        for (i = 0; i < b.length - 1; i++) if (g >= b[i] && g < b[i + 1]) return i + 1;
        return 30;
    }
    function pad3(n) { n = String(n); return ("00" + n).slice(-3); }
    function ayahUrl(rec, surah, ayah) { return "https://everyayah.com/data/" + rec.key + "/" + pad3(surah) + pad3(ayah) + ".mp3"; }
    function lettersOf(t) { var m = String(t || "").replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, "").match(/[\u0621-\u064A]/g); return m ? m.length : 1; }
    function stripBasmala(t) {
        var w = String(t || "").split(/\s+/).filter(Boolean);
        if (w.length > 4 && w[0].replace(/[\u064B-\u0652\u0670\u0640]/g, "") === "\u0628\u0633\u0645") return w.slice(4).join(" ");
        return t;
    }
    /* every ayah of a surah, from the Uthmani text in the package (one file per juz, read once) */
    function surahVerses(surah, done) {
        quranMeta(function (ok) {
            var sm = ok && QURAN.meta ? QURAN.meta.surahs[surah - 1] : null;
            if (!sm) { done(null); return; }
            var first = sm[1], last = sm[1] + sm[2] - 1, i, need = [];
            for (i = juzOf(first); i <= juzOf(last); i++) if (!QURAN.juz[i]) need.push(i);
            var left = need.length;
            function fin() {
                var out = [], g, d;
                for (g = first; g <= last; g++) {
                    d = QURAN.juz[juzOf(g)];
                    out.push(d && d.verses ? (d.verses[g - d.start] || "") : "");
                }
                if (surah !== 1 && surah !== 9 && out.length) out[0] = stripBasmala(out[0]);
                done(out);
            }
            if (!left) { fin(); return; }
            need.forEach(function (n) {
                getLocal("data/quran/juz/" + (n < 10 ? "0" : "") + n + ".json", function (ok2, d) {
                    if (ok2 && d) QURAN.juz[n] = d;
                    if (--left <= 0) fin();
                });
            });
        });
    }
    /* is this reciter one of everyayah's 42? the names are the same names, written a little differently */
    function reelRec(name) {
        if (!QURAN.recs) return null;
        var mine = TD().nameTokens(name), key = mine.join(" ");
        if (QURAN.byName.hasOwnProperty(key)) return QURAN.byName[key];
        var best = null, bestScore = 0;
        var SKIP = ["مجود", "مرتل", "معلم", "المصحف", "تلاوات"];
        QURAN.recs.forEach(function (r) {
            var theirs = TD().nameTokens(r.name_ar).filter(function (t) { return SKIP.indexOf(t) < 0; });
            if (!theirs.length) return;
            var hit = 0;
            theirs.forEach(function (t) { if (mine.indexOf(t) >= 0) hit++; });
            var score = hit / theirs.length;
            if (score > bestScore) { bestScore = score; best = r; }
        });
        var out = bestScore >= 0.6 ? best : null;
        if (out && bestScore < 1 && mine.length < 2) out = null;   /* one shared word is not the same man */
        QURAN.byName[key] = out;
        return out;
    }
    function normAr(x) {
        return String(x || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "")
            .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627").replace(/[\u0649\u0626]/g, "\u064A")
            .replace(/\u0629/g, "\u0647").replace(/[^\u0621-\u064A0-9]+/g, " ").replace(/^\s+|\s+$/g, "");
    }
    function surahFromTitle(t) {
        if (!QURAN.meta) return 0;
        var n = normAr(t);
        if (!n) return 0;
        var toks = n.split(" "), best = 0, bestLen = 0, i, j;
        for (i = 0; i < QURAN.meta.surahs.length; i++) {
            var nm = normAr(QURAN.meta.surahs[i][0]);
            if (!nm) continue;
            var want = nm.split(" ");
            if (want[0].length > 2 && want[0].indexOf("ال") === 0) want[0] = want[0].slice(2);
            if (want.length === 1 && want[0].length <= 2) {
                var alone = toks.filter(function (w) { return w !== "سوره" && !/^[0-9]+$/.test(w); });
                if (alone.length === 1 && alone[0] === want[0] && bestLen < 3) { best = i + 1; bestLen = 3; }
                continue;
            }
            for (j = 0; j + want.length <= toks.length; j++) {
                var hit = true, k;
                for (k = 0; k < want.length; k++) {
                    var a = toks[j + k], b = want[k];
                    if (a.indexOf("و") === 0 && a.length > 4) a = a.slice(1);
                    if (a.indexOf("ال") === 0 && a.length > 3) a = a.slice(2);
                    if (a !== b) { hit = false; break; }
                }
                if (hit && nm.length > bestLen) { best = i + 1; bestLen = nm.length; break; }
            }
        }
        return best;
    }

    /* the screen opens first: the picture, the name and the controls are on the TV before a single ayah is
       known; the sound starts at once and the text follows when it arrives */
    function openReelFor(a, who, timed) {
        if (!a) return;
        var url = TD().urlOf(a);
        if (!url) { toast(L("مفيش رابط صوت للتسجيل ده", "This recording has no audio link")); return; }
        if (REEL) closeReel();
        TD().stop();                       /* the reels take the sound: the page's engine gives way */
        REEL = {
            mode: "disc", a: a, who: (who && who.name) || (a.author && a.author.name) || "",
            surah: TD().surahNo(a), name: "", count: 0, ayah: 0, verses: [], weights: [], plan: [],
            url: url, dur: a.duration || 0, wEls: [], wW: [], wIdx: -1, tick: 0, ready: false,
            timed: timed !== false, ctlTimer: 0
        };
        TD().histPush(a, REEL.who);
        buildReel();
        startReel(url);
        /* the verse needs a surah, its text AND one file per ayah: anything less stays on the record */
        if (!REEL.timed) { paintDisc(); return; }
        var r = REEL;
        quranMeta(function () {
            if (REEL !== r) return;
            var surah = r.surah;
            if (!(surah >= 1 && surah <= 114)) surah = surahFromTitle(a.title);
            if (!(surah >= 1 && surah <= 114) || !QURAN.meta) { paintDisc(); return; }
            r.surah = surah;
            r.name = QURAN.meta.surahs[surah - 1][0];
            surahVerses(surah, function (verses) {
                if (REEL !== r) return;
                quranRecs(function () {
                    if (REEL !== r) return;
                    var rec = reelRec(r.who);
                    if (!verses || !verses.length || !rec) { paintDisc(); return; }
                    r.verses = verses;
                    r.weights = verses.map(lettersOf);
                    r.count = verses.length;
                    r.ready = true;
                    r.rec = rec;
                    r.mode = "exact";
                    if (r.whoEl) r.whoEl.textContent = (r.who ? r.who + " · " : "") + r.name;
                    r.footEl.textContent = L("OK تشغيل/إيقاف · ◀ ▶ آية قبل/بعد · رجوع للخروج", "OK play/pause · ◀ ▶ previous/next ayah · Back to leave");
                    reelExact(1);
                });
            });
        });
    }
    function buildReel() {
        var b = el("div", "tlw-reel");
        b.setAttribute("data-reel", "1");
        b.setAttribute("tabindex", "-1");
        var base = el("div", "tlw-reel__base");
        b.appendChild(base);
        var bg = el("div", "tlw-reel__bg");
        bg.style.backgroundImage = "url('images/wallpapers/wp33-quran-page.webp')";
        b.appendChild(bg);
        b.appendChild(el("div", "tlw-reel__warm"));
        b.appendChild(el("div", "tlw-reel__grain"));
        b.appendChild(el("div", "tlw-reel__flick"));
        b.appendChild(el("div", "tlw-reel__scr tlw-reel__scr--a"));
        b.appendChild(el("div", "tlw-reel__scr tlw-reel__scr--b"));
        b.appendChild(el("div", "tlw-reel__roll"));
        b.appendChild(el("div", "tlw-reel__scrim"));
        b.appendChild(el("div", "tlw-reel__vig"));
        b.appendChild(el("div", "tlw-reel__bar tlw-reel__bar--t"));
        b.appendChild(el("div", "tlw-reel__bar tlw-reel__bar--b"));
        var top = el("div", "tlw-reel__top");
        var whoEl = el("span", "tlw-reel__who"), nEl = el("span", "tlw-reel__n");
        top.appendChild(whoEl); top.appendChild(nEl);
        b.appendChild(top);
        var body = el("div", "tlw-reel__ayah");
        b.appendChild(body);
        var player = el("div", "tlw-reel__player");
        var pbar = el("div", "tlw-reel__pbar"), pfill = el("div", "tlw-reel__pfill");
        pbar.appendChild(pfill);
        var prow = el("div", "tlw-reel__prow");
        var back = el("div", "tlw-reel__pbtn", "\u21BA<span class=\"tlw-reel__p10\">10</span>");
        var state = el("div", "tlw-reel__pbtn tlw-reel__pstate", "\u25B6");
        var fwd = el("div", "tlw-reel__pbtn", "<span class=\"tlw-reel__p10\">10</span>\u21BB");
        prow.appendChild(back); prow.appendChild(state); prow.appendChild(fwd);
        player.appendChild(pbar); player.appendChild(prow);
        b.appendChild(player);
        var foot = el("div", "tlw-reel__foot");
        b.appendChild(foot);
        document.body.appendChild(b);
        try { document.body.classList.add("reels-active"); } catch (e) {}
        REEL.box = b; REEL.bgEl = bg; REEL.whoEl = whoEl; REEL.nEl = nEl; REEL.bodyEl = body;
        REEL.pfill = pfill; REEL.pstate = state; REEL.playerEl = player; REEL.footEl = foot;
        back.addEventListener("click", function () { reelNudge(-10); });
        fwd.addEventListener("click", function () { reelNudge(10); });
        state.addEventListener("click", function () { reelToggle(); });
        b.addEventListener("mousemove", function () { reelCtlShow(); });
        REEL.whoEl.textContent = (REEL.who ? REEL.who + " · " : "") + (REEL.a.title || "");
        REEL.footEl.textContent = L("OK تشغيل/إيقاف · ◀ ▶ عشر ثوانٍ · رجوع للخروج", "OK play/pause · ◀ ▶ ten seconds · Back to leave");
        reelCtlShow();
    }
    /* the record: a disc that turns, the recording's name and the reciter - never a verse */
    function paintDisc() {
        var r = REEL;
        if (!r || !r.bodyEl) return;
        r.mode = "disc";
        r.bodyEl.innerHTML = "";
        r.bodyEl.className = "tlw-reel__ayah tlw-reel__ayah--disc";
        var wrap = el("div", "tlw-reel__discwrap");
        var disc = el("div", "tlw-reel__disc");
        disc.appendChild(el("i", "", ""));
        wrap.appendChild(disc);
        wrap.appendChild(el("div", "tlw-reel__dname", esc(r.a.title || "")));
        wrap.appendChild(el("div", "tlw-reel__dwho", esc(r.who || "")));
        r.bodyEl.appendChild(wrap);
        if (r.nEl) r.nEl.textContent = "";
        if (r.footEl) r.footEl.textContent = L("OK تشغيل/إيقاف · ◀ ▶ عشر ثوانٍ · رجوع للخروج", "OK play/pause · ◀ ▶ ten seconds · Back to leave");
    }
    function reelPaintAyah(txt, n) {
        var r = REEL;
        if (!r || !r.bodyEl) return;
        r.bodyEl.className = "tlw-reel__ayah";
        r.bodyEl.innerHTML = "";
        r.wEls = []; r.wW = []; r.wIdx = -1;
        String(txt || "").split(/\s+/).filter(Boolean).forEach(function (w) {
            var sp = el("span", "w", esc(w));
            r.bodyEl.appendChild(sp);
            r.bodyEl.appendChild(document.createTextNode(" "));
            r.wEls.push(sp); r.wW.push(lettersOf(w));
        });
        if (n) r.bodyEl.appendChild(el("span", "tlw-reel__m", "\uFD3F" + dg(n) + "\uFD3E"));
    }
    function paintWords(t, t0, t1) {
        var r = REEL;
        if (!r || !r.wEls.length) return;
        var span = (t1 || 0) - (t0 || 0), i, idx = 0, tot = 0, acc = t0 || 0;
        if (span > 0) {
            for (i = 0; i < r.wW.length; i++) tot += r.wW[i];
            idx = r.wEls.length - 1;
            for (i = 0; i < r.wEls.length; i++) {
                acc += span * (r.wW[i] || 1) / tot;
                if (t < acc) { idx = i; break; }
            }
        }
        if (idx === r.wIdx) return;
        for (i = 0; i < r.wEls.length; i++) r.wEls[i].className = i <= idx ? "w on" : "w";
        r.wIdx = idx;
    }
    /* the sound: the reel's own element (the page's engine has already given way) */
    function startReel(url) {
        var r = REEL;
        r.audio = new Audio();
        try { r.audio.setAttribute("playsinline", ""); } catch (e) {}
        r.audio.preload = "auto";
        r.audio.src = url;
        r.audio.addEventListener("playing", function () { paintReelState(); });
        r.audio.addEventListener("pause", function () { paintReelState(); });
        r.audio.addEventListener("error", function () { if (REEL) toast(L("تعذّر تشغيل التلاوة", "This recitation cannot play")); });
        r.audio.addEventListener("timeupdate", reelTime);
        try { var p = r.audio.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
        if (r.tick) clearInterval(r.tick);
        r.tick = setInterval(reelTick, REEL_TICK);
    }
    function paintReelState() {
        var r = REEL;
        if (!r || !r.pstate) return;
        r.pstate.textContent = (r.audio && !r.audio.paused) ? "\u23F8" : "\u25B6";
    }
    function reelToggle() {
        var r = REEL;
        if (!r || !r.audio) return;
        try { if (r.audio.paused) r.audio.play(); else r.audio.pause(); } catch (e) {}
        paintReelState(); reelCtlShow();
    }
    /* ten seconds either way, in both modes. The clock is the audio's own currentTime, never a counter of
       ours, and it is never allowed past either end of the file: at the end it stops 0.3s short, and in the
       synced (one file per ayah) way it steps to the next or the previous ayah instead of running off. */
    function reelNudge(sec) {
        var r = REEL;
        if (!r || !r.audio) return;
        reelCtlShow();
        var a = r.audio, d = a.duration || 0, t = (a.currentTime || 0) + sec;
        if (t < 0) {
            if (r.mode === "exact" && r.ayah > 1) { reelExact(r.ayah - 1); return; }
            t = 0;
        }
        if (d && isFinite(d) && t > d - 0.3) {
            if (r.mode === "exact" && r.ayah < r.count) { reelExact(r.ayah + 1); return; }
            t = Math.max(0, d - 0.3);
        }
        try { a.currentTime = t; } catch (e) {}
        paintReelState();
    }
    function reelTime() {
        var r = REEL;
        if (!r || !r.pfill || !r.audio) return;
        var d = r.audio.duration, c = r.audio.currentTime || 0;
        if (isFinite(d) && d > 0) r.pfill.style.width = Math.max(0, Math.min(100, c * 100 / d)).toFixed(1) + "%";
    }
    /* the exact way: one file per ayah, so the ayah on screen is the ayah being said */
    function reelExact(n) {
        var r = REEL;
        if (!r || r.mode !== "exact") return;
        if (n < 1) n = 1;
        if (n > r.count) { closeReel(); return; }
        r.ayah = n;
        if (r.nEl) r.nEl.textContent = dg(n) + " / " + dg(r.count);
        reelPaintAyah(r.verses[n - 1] || "", n);
        if (r.audio) { try { r.audio.pause(); } catch (e) {} }
        r.audio = new Audio();
        try { r.audio.setAttribute("playsinline", ""); } catch (e2) {}
        r.audio.preload = "auto";
        r.audio.src = ayahUrl(r.rec, r.surah, n);
        r.audio.addEventListener("ended", function () { if (REEL === r) reelExact(r.ayah + 1); });
        r.audio.addEventListener("playing", paintReelState);
        r.audio.addEventListener("pause", paintReelState);
        r.audio.addEventListener("timeupdate", reelTime);
        try { var p = r.audio.play(); if (p && p.catch) p.catch(function () {}); } catch (e3) {}
        paintReelState();
    }
    function reelTick() {
        var r = REEL;
        if (!r || !r.audio) return;
        if (r.mode === "exact") {
            var d = r.audio.duration, c = r.audio.currentTime || 0;
            if (d && isFinite(d)) paintWords(c, 0, d);
        }
    }
    /* three seconds of controls, then a clean picture; any press brings them back */
    function reelCtlShow() {
        var r = REEL;
        if (!r) return;
        if (r.box) r.box.classList.remove("ctl-off");
        if (r.ctlTimer) clearTimeout(r.ctlTimer);
        r.ctlTimer = setTimeout(function () { if (REEL && REEL.box) REEL.box.classList.add("ctl-off"); }, CTL_MS);
    }
    function closeReel() {
        var r = REEL;
        if (!r) return;
        var playing = !!(r.audio && !r.audio.paused), at = (r.audio && r.audio.currentTime) || 0;
        if (r.tick) { clearInterval(r.tick); r.tick = 0; }
        if (r.ctlTimer) { clearTimeout(r.ctlTimer); r.ctlTimer = 0; }
        try { if (r.audio) { r.audio.pause(); r.audio.src = ""; } } catch (e) {}
        if (r.box && r.box.parentNode) r.box.parentNode.removeChild(r.box);
        REEL = null;
        try { document.body.classList.remove("reels-active"); } catch (e2) {}
        /* leaving the reels hands the sound back to Abrar's engine, from where it had reached: the page's
           own line and the rest of the app keep one player, not two */
        if (playing) { try { TD().handover(r.a, r.who, at); } catch (e3) {} }
    }
    function reelOpen() { return !!REEL; }

    /* ---------- the page opens and closes ---------- */
    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }
    function open() {
        if (APL.closeScreens) APL.closeScreens("talawat");
        if (!root) build();
        openFlag = true;
        tabId = "home"; view = null; letter = "";
        loadTab("home");
        render({ focus: "list" });
        if (APL.sessionResume) APL.sessionResume.note("talawat");
        fit();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        /* the screen was built hidden, so the ring is put on its first row once it is on the TV */
        if (nav && tiles.length) nav.focus(0);
    }
    function close() {
        if (!openFlag) return;
        openFlag = false;
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
        try { if (root && root.parentNode) root.parentNode.removeChild(root); } catch (eDrop) {}
        root = null; inner = null; nav = null; tiles = [];
        view = null;
    }

    /* the engine reports every change of state; the page repaints only when what it shows changes
       (which recording is sounding, or whether it is playing), never on a silent tick. */
    var lastShown = "";
    function shownKey() {
        var n = nowPlaying();
        return (n.item ? n.item.id : "") + (n.playing ? "|1" : "|0");
    }
    if (APL.radio && APL.radio.onChange) {
        APL.radio.onChange(function () {
            if (!openFlag || !inner) return;
            var k = shownKey();
            if (k === lastShown) return;
            lastShown = k;
            render({ focus: "keep" });
        });
    }

    /* the keyboard opens from the reciters tab: the search is a way into the same 346 names and the
       site's own search, not a second page */
    global.APL_TALAWAT_OPEN_SEARCH = function () { if (openFlag) openSearch(); };

    APL.abrarTalawat = {
        open: open,
        close: close,
        isOpen: function () { return openFlag; },
        /* the screen saver and the Mihrab close a recitation screen the moment they start */
        closeReels: function () { if (REEL) { closeReel(); return true; } return false; },
        isReelsOpen: reelOpen,
        /* the tests read the rules, not the pixels: the order of the tabs, the letter key and the sort */
        __tabs: function () { return TABS.map(function (t) { return t.id; }); },
        /* the nav, so a test can press what a remote presses without a document-wide key handler */
        __nav: function () { return nav; },
        __reel: function () { return REEL; }
    };
    if (APL.registerScreen) APL.registerScreen("talawat", APL.abrarTalawat);
})(window);
