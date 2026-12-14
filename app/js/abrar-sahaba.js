/* ============================================================
   abrar-sahaba.js — «قصص الصحابة», a page of the radio.

   It is the radio's own shape, not a new one: the same wrap, the same one wide
   column, the same 52px rows at 28px type, the same empty line, key hint and focus
   ring (css/abrar-radio.css). This file adds the list and the two buttons above it;
   it draws no row and no button of its own size.

   No letter strip here, unlike the station list: 106 of the 114 names begin with
   «الصحابي/الصحابية», so a strip built from their first letter would carry one dead
   chip. The favourites button is the only filter.

   Playback is the radio's engine, APL.radio — no second player. A story is
   registered with APL.radioStations (js/sahaba-stories.js), so the engine finds its
   address, keeps its position per story, and resumes it on the next play. The name
   on this page comes from the address that is really playing
   (APL.radio.state().url), never from the saved choice: a station that failed to
   open leaves the saved choice pointing at something that is not sounding.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root = null, inner = null, nav = null, tiles = [], openFlag = false;
    var favOnly = false;
    var FAVKEY = "sahabaFavs";
    /* the list steps by a row and its gap when it scrolls to the story that is playing */
    var ROW_STEP = 60;

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function num(n) { return String(n); }
    function countLabel(n) { return (Number(n) === 1) ? L("قصة", "story") : L("قصة", "stories"); }
    function S() { return APL.sahabaStories; }
    function R() { return APL.radio; }
    function rs() { try { return (R() && R().state()) || {}; } catch (e) { return {}; } }
    function toast(m) { try { APL.toast(m, true); } catch (e) {} }

    /* ---------- favourites (this page's own list, never the stations' one) ---------- */
    function favList() {
        var a = sys.pref(FAVKEY), out = [], i;
        if (!Array.isArray(a)) return out;
        for (i = 0; i < a.length; i++) if (typeof a[i] === "string" && S().get(a[i]) && out.indexOf(a[i]) < 0) out.push(a[i]);
        return out;
    }
    function isFav(id) { return favList().indexOf(id) >= 0; }
    function toggleFav(id) {
        var f = favList(), at = f.indexOf(id);
        if (at >= 0) { f.splice(at, 1); toast(L("اتشالت من المفضلة", "Removed from favourites")); }
        else { f.push(id); toast(L("اتضافت للمفضلة", "Added to favourites")); }
        sys.setPref(FAVKEY, f);
        /* the star is the only thing that changed: repaint the rows rather than rebuild the list */
        if (favOnly) render(nav && nav.index); else paintRows();
    }

    /* ---------- which story is sounding ----------
       the address the engine is really on, not the saved choice */
    function liveStory() {
        var s = rs();
        if (!s.playing && !s.starting) return null;
        return S().byUrl(s.url || "");
    }
    function chosenStory() { return S().get(sys.pref("radioStation")); }
    function focusedStory() {
        var t = (nav && tiles[nav.index]) || null;
        return (t && t.sid) ? S().get(t.sid) : null;
    }
    /* the button acts on what is sounding; otherwise on the row the ring is on; otherwise on the
       last story chosen here */
    function mainStory() { return liveStory() || focusedStory() || chosenStory(); }

    /* ---------- the list ---------- */
    function all() { return (S() && S().list) || []; }
    function items() {
        var base = all(), out = [], i;
        if (!favOnly) return base.slice();
        for (i = 0; i < base.length; i++) if (isFav(base[i].id)) out.push(base[i]);
        return out;
    }

    function paintRows() {
        if (!inner) return;
        var body = inner.querySelector(".ard__lbody"), live = liveStory(), i, row, id, star, dot;
        if (body) {
            for (i = 0; i < body.children.length; i++) {
                row = body.children[i];
                id = row.getAttribute("data-sid");
                if (!id) continue;
                row.classList.toggle("is-playing", !!(live && live.id === id));
                star = row.querySelector(".ard__rfav");
                if (star) star.hidden = !isFav(id);
                dot = row.querySelector(".ard__rdot");
                if (dot) dot.hidden = !(live && live.id === id);
            }
        }
        paintLive();
    }
    function paintLive() {
        if (!inner) return;
        var np = inner.querySelector("[data-np]"), btn = inner.querySelector("[data-mainbtn]");
        if (np) np.innerHTML = npLine();
        if (btn) btn.innerHTML = mainLabel();
    }
    function npLine() {
        var live = liveStory(), s = rs();
        if (live) {
            var head = (s.starting && !s.playing) ? L("جارٍ التشغيل… ", "Starting… ") : L("يُشغَّل الآن: ", "Playing: ");
            return '<span class="ard__dot is-on"></span>' + head + S().name(live);
        }
        return '<span class="ard__dot"></span>' + L("غير مشغّل", "Not playing");
    }
    /* the button says «إيقاف» only when a press on it would really stop something: the same rule pick()
       uses, so the label can never promise a stop that turns into a play */
    function mainLabel() {
        var m = mainStory(), s = rs();
        if (!m) return L("تشغيل", "Play");
        return (m.id === (sys.pref("radioStation") || "") && (s.playing || s.starting || s.wanted)) ? L("إيقاف", "Stop") : L("تشغيل", "Play");
    }

    function fillRows(body, list) {
        var i, o, row, main, star, dot, run, sid;
        while (body.firstChild) body.removeChild(body.firstChild);
        if (!list.length) {
            body.appendChild(el("div", "ard__empty", L("لا مفضلة بعد — اضغط OK مطوّلاً على أي قصة لإضافتها",
                                                       "No favourites yet - hold OK on a story to add it")));
            return;
        }
        for (i = 0; i < list.length; i++) {
            o = list[i];
            row = el("div", "ard__row");
            row.setAttribute("data-sid", o.id);
            main = el("div", "ard__rmain");
            main.appendChild(el("div", "ard__rname", S().name(o)));
            row.appendChild(main);
            star = el("span", "ard__rfav", "\u2605");
            star.hidden = !isFav(o.id);
            row.appendChild(star);
            dot = el("span", "ard__rdot");
            dot.hidden = true;
            row.appendChild(dot);
            sid = o.id;
            run = (function (id) { return function () { pick(id); }; })(sid);
            row.addEventListener("click", run);
            tiles.push({ el: row, run: run, sid: sid, hold: (function (id) { return function () { toggleFav(id); }; })(sid) });
            body.appendChild(row);
        }
    }

    /* ---------- playback (the radio's engine) ---------- */
    function pick(id) {
        var r = R(), s = rs(), o = S().get(id), prev = sys.pref("radioStation") || "";
        if (!r || !o) return;
        /* the radio screen's own rule, taken from js/abrar-radio.js pick(): OK on the station that is
           chosen AND sounding stops it. It is the engine's state and the saved choice that decide - not
           the address, which is empty for the first moments of a connect. */
        if ((id || "") === prev && (s.playing || s.starting || s.wanted)) {
            try { r.stop(); } catch (e0) {}
            toast(L("تم إيقاف القصة", "Story stopped"));
            return;
        }
        sys.setPref("radioStation", id);
        toast(L("جاري تشغيل: ", "Playing: ") + S().name(o) + " …");
        try { r.stop(); } catch (e1) {}
        /* the same beat the radio screen gives the player between one station and the next */
        setTimeout(function () {
            try {
                r.play().then(paintLive, function (e) {
                    try { APL.toast((e && e.message) || L("القصة تحتاج إنترنت", "The story needs the internet"), false, "error"); } catch (e2) {}
                    paintLive();
                });
            } catch (e2) {}
        }, 350);
    }

    /* ---------- the screen ---------- */
    function build() {
        tiles = [];
        root = el("section", "ab-screen ard sah");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner ard__inner");
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); }, title: L("الراديو", "Radio") }));
        root.appendChild(inner);
        document.body.appendChild(root);
        nav = new APL.Nav({
            onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
            /* Back removes the favourites filter before it leaves the page, like the radio */
            onBack: function () { if (favOnly) clearFilter(); else close(); },
            canHold: function (i) { return !!(tiles[i] && tiles[i].hold); },
            onLongPress: function (i) { if (tiles[i] && tiles[i].hold) tiles[i].hold(); }
        });
        global.addEventListener("resize", fit);
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function clearFilter() { favOnly = false; render(0); }

    function render(keepIdx) {
        if (!inner) return;
        var keep = (keepIdx !== undefined && keepIdx !== null && keepIdx >= 0) ? keepIdx : 0;
        tiles = [];
        var wrap = inner.querySelector(".ard__wrap"), bar = inner.querySelector(".ah-nav");
        if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (bar && bar.parentNode) bar.parentNode.removeChild(bar);

        wrap = el("div", "ard__wrap ard__wrap--one");
        var title = el("div", "ard__title", L("قصص الصحابة", "Companions' stories"));
        title.appendChild(el("span", "ard__lcount", " \u00b7 " + num(all().length) + " " + countLabel(all().length)));
        wrap.appendChild(title);

        var top = el("div", "ard__top");
        var np = el("div", "ard__listen");
        np.setAttribute("data-np", "1");
        np.innerHTML = npLine();
        top.appendChild(np);

        var btns = el("div", "ard__btns");
        var mainBtn = el("div", "ard__btn ard__btn--sah-main");
        mainBtn.setAttribute("data-mainbtn", "1");
        mainBtn.innerHTML = mainLabel();
        /* 14 Dec 2026 (infinall): on a fresh device mainStory() is null three times over - no story is
           sounding, the ring is on this very button (a row carries the sid, not the button) and no story was
           ever chosen here - so the button that says «تشغيل» did nothing at all: no toast, no change. It
           falls back to the first story in the list, which is what the button means when nothing is playing. */
        var mainRun = function () { var s = mainStory() || items()[0]; if (s) pick(s.id); };
        mainBtn.addEventListener("click", mainRun);
        tiles.push({ el: mainBtn, run: mainRun });
        btns.appendChild(mainBtn);

        var favBtn = el("div", "ard__btn ard__btn--sah-fav" + (favOnly ? " is-on" : ""),
            favOnly ? L("المفضلة · مفعّل", "Favourites · On") : L("المفضلة", "Favourites"));
        favBtn.setAttribute("aria-pressed", favOnly ? "true" : "false");
        var favIndex = tiles.length;
        var favRun = function () { favOnly = !favOnly; render(favIndex); };
        favBtn.addEventListener("click", favRun);
        tiles.push({ el: favBtn, run: favRun });
        btns.appendChild(favBtn);
        top.appendChild(btns);
        wrap.appendChild(top);

        var list = el("div", "ard__list ard__list--flat");
        var body = el("div", "ard__lbody");
        list.appendChild(body);
        wrap.appendChild(list);
        fillRows(body, items());

        wrap.appendChild(el("div", "ard__hint", L("الأسهم للتنقل · OK للتشغيل والإيقاف · اضغط OK مطوّل للمفضلة ★ · رجوع للإلغاء",
                                                 "Arrows move · OK to play or stop · hold OK for favourite ★ · Back to cancel")));
        inner.appendChild(wrap);
        inner.appendChild(APL.abrarChrome.buildNav({ current: "radio", reg: function (node, run) { tiles.push({ el: node, run: run }); } }));
        paintRows();
        scrollToPlaying();
        if (APL.abrarChrome && APL.abrarChrome.withBarTiles) APL.abrarChrome.withBarTiles(tiles, inner);
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        nav.focus(tiles.length ? Math.min(keep, tiles.length - 1) : 0);
    }

    /* the story that is playing is brought into view when the page opens on 114 rows */
    function scrollToPlaying() {
        var body = inner.querySelector(".ard__lbody"), row = inner.querySelector(".ard__row.is-playing");
        if (!body || !row) return;
        var rb = row.getBoundingClientRect(), bb = body.getBoundingClientRect();
        var y = Math.max(0, body.scrollTop + (rb.top - bb.top) - 140);
        body.scrollTop = Math.round(y / ROW_STEP) * ROW_STEP;
    }

    /* where the page opens: the main button, as on the radio screen */
    function primaryIndex() {
        for (var i = 0; i < tiles.length; i++) if (tiles[i].el && tiles[i].el.getAttribute && tiles[i].el.getAttribute("data-mainbtn")) return i;
        return 0;
    }

    function open() {
        if (APL.closeScreens) APL.closeScreens("sahaba");
        if (!root) build();
        openFlag = true;
        render(0);
        if (nav) nav.focus(primaryIndex());
        if (APL.sessionResume) APL.sessionResume.note("sahaba");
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
        /* the radio drops its own screen on close for the same reason: a closed screen left in the
           document is carried by every other screen */
        try { if (root && root.parentNode) root.parentNode.removeChild(root); } catch (eDrop) {}
        root = null; inner = null; nav = null;
    }

    /* the engine's change listener is registered once, at load: radio.js keeps every listener it is
       handed, so a page that registered on each open would run them all */
    if (R() && R().onChange) R().onChange(function () { if (openFlag) paintRows(); });

    APL.abrarSahaba = { open: open, close: close, isOpen: function () { return openFlag; } };
    if (APL.registerScreen) APL.registerScreen("sahaba", APL.abrarSahaba);
})(window);
