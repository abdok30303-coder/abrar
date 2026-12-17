/* first-run.js (v8.9.108, audit item 1) - ONE question the first time the app opens: "your country / city".
   Until now the city was silently Cairo (prayer.js cityKey() falls back to "cairo"), so a viewer anywhere else got
   Cairo's prayer times and Cairo's weather without being told. Now one remote-driven screen asks once.

   Rules:
     - Shown ONCE: the flag apl.firstrun.city is written the moment the screen closes, whatever the answer
       (a city, Skip, or Back). It never comes back by itself; the city stays changeable in Settings > Prayer.
     - Never shown to a viewer who already has a city (prayerCity or customPlace saved), nor after the automatic
       location chose one (apl.autoloc record).
     - One question, one screen, Arabic or English by APL.lang. Remote only: Up / Down, OK = choose, Back = Skip.
     - A choice goes through the same call as a choice by hand (APL.prayer.setCity), so the times, the weather and
       the Hijri calendar follow it. Skip keeps the default (Cairo) and is remembered as answered.
   Nothing here touches the alert, daemon or updater paths. */
(function (global) {
    "use strict";
    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var FLAG = "apl.firstrun.city";
    var box = null, items = [], f = 0, handler = null, listEl = null, doneEl = null, eatKeys = null;
    /* 14 Dec 2026 (measured at 1280x720): this screen drew its own ring but never entered the app's focus
       register. navigation.js adds its key handler on document in the capture phase at load, before this
       screen exists, and a handler added later on the same target runs AFTER it - so Down moved the ring on
       the page behind the question (activeElement was the hero card, then the bottom bar) and OK opened the
       screen behind it while «بلدك؟» stayed on the glass. The keys are taken on the window now (window
       capture runs before document capture) and the screen is pushed on the nav stack, so topNav() is this
       screen and nothing behind it can be reached. */
    var frNav = { tiles: [], index: 0, root: null,
        onKey: function () { return true; },                 /* this screen reads its own keys; nothing geometric */
        focus: function () {}, invalidateGeometry: function () {}, setTiles: function () {} };
    function ar() { return APL.lang === "ar"; }
    function TX(s) { return APL.tx ? APL.tx(s) : s; }   /* French: the English text is the key into lang-fr.js; missing = English */
    function ls() { try { return global.localStorage; } catch (e) { return null; } }

    /* Is this the first run, with no city chosen yet? Pure reads. */
    function shouldShow() {
        var s = ls();
        if (!s) return false;                                                    /* no storage: could not remember the answer, so never ask */
        try { if (s.getItem(FLAG)) return false; } catch (e0) { return false; }   /* already answered or skipped */
        /* N4: a torn or unreadable value used to end the whole check and the question was never asked again.
           A key that cannot be parsed is treated as absent, and only the absence of storage itself stops us. */
        try {
            var p = JSON.parse(s.getItem("apl.prefs") || "{}");
            if (p && typeof p === "object" && (Object.prototype.hasOwnProperty.call(p, "prayerCity") || Object.prototype.hasOwnProperty.call(p, "customPlace"))) return false;
        } catch (e1) {}
        try {
            var a = JSON.parse(s.getItem("apl.autoloc") || "null");
            if (a && typeof a === "object" && Object.keys(a).length) return false; /* the automatic mode already found a place */
        } catch (e2) {}
        return !!(global.APL_CITIES && global.APL_CITIES.length && APL.prayer && APL.prayer.setCity);
    }
    function markDone() { try { ls().setItem(FLAG, "1"); } catch (e) {} }

    function cityList() {
        var out = [], L = global.APL_CITIES || [], i;
        for (i = 0; i < L.length; i++) if (L[i] && L[i].key && L[i].key !== "custom") out.push(L[i]);
        return out;
    }

    /* ---------- 13 Dec 2026 (owner): the list was one column of 121 cities, 10 screens of scrolling and
       121 presses. It is a grid now: 4 columns x 6 rows = 24 tiles a page, a country first (Egypt first)
       then its cities, 382x104 tiles at 30px, RTL row by row, the focus on the top-right tile. */
    var COLS = 4, ROWS = 6, PER_PAGE = COLS * ROWS;
    var stage = "cc", ccSel = "", page = 0, g = 0, tiles = [];
    var titleEl = null, hintEl = null, gridEl = null, pageEl = null, backEl = null;
    /* 13 Dec 2026 (owner): Back worked on the remote key but there was nothing on screen to show it, so a
       viewer on a remote without a Back key (or who did not think to press it) was stuck in the question.
       The word «رجوع» sits next to the title; Up from the first row of the grid reaches it and OK presses it. */
    var onBack = false;
    var LIT = "rgba(255,255,255,.22)", DIM = "rgba(255,255,255,.06)";
    var RING = "0 0 0 2px #0A0F1A, 0 0 0 5px var(--ab-focus, #E8B64C)";
    var litEl = null, ringEl = null, builtStage = "", fitKey = "";
    var waiting = [], settled = false;
    function whenClosed(fn) {
        if (box || (!settled && shouldShow())) waiting.push(fn);
        else fn();
    }
    function release() {
        var q = waiting, i;
        waiting = []; settled = true;
        for (i = 0; i < q.length; i++) global.setTimeout(q[i], 0);   /* one task each */
    }

    function citiesOf(cc) {
        var L = cityList().filter(function (c) { return (c.cc || "") === cc; });
        /* 13 Dec 2026 (owner): the city the app already uses comes first - on a first run that is Cairo,
           the default, and it is the one the viewer is looking for, not the alphabetically first. */
        var dk = "";
        try { dk = (APL.prayer && APL.prayer.cityKey && APL.prayer.cityKey()) || ""; } catch (e) { dk = ""; }
        if (!dk) dk = "cairo";
        var i = -1, k;
        for (k = 0; k < L.length; k++) if (L[k].key === dk) { i = k; break; }
        if (i > 0) L.unshift(L.splice(i, 1)[0]);
        return L;
    }
    function countries() {
        var seen = {}, out = [], L = cityList(), i, cc;
        for (i = 0; i < L.length; i++) { cc = L[i].cc || ""; if (cc && !seen[cc]) { seen[cc] = 1; out.push(cc); } }
        /* Egypt first, then the rest as they come (the list already starts with Egypt) */
        /* 13 Dec 2026 (privacy): this promoted the owner's own country to the top of the country grid.
           No country is promoted now; the list keeps a stable alphabetical order. */
        out.sort(function (a, b) { return String(a).localeCompare(String(b)); });
        return out;
    }
    function ccName(cc) { try { return global.APL_COUNTRY_NAME(cc) || cc; } catch (e) { return cc; } }
    function itemsNow() { return stage === "cc" ? countries() : citiesOf(ccSel); }
    /* Touches only the elements whose look changes. */
    function paint() {
        var cur = tiles[g - page * PER_PAGE] || null, ring = onBack ? backEl : cur;
        if (cur !== litEl) {
            if (litEl) litEl.style.background = DIM;
            if (cur) cur.style.background = LIT;
            litEl = cur;
        }
        if (ring !== ringEl) {
            if (ringEl) ringEl.style.boxShadow = "none";
            if (ring) ring.style.boxShadow = RING;
            ringEl = ring;
        }
    }
    function header(total) {
        if (pageEl) {
            var pages = Math.max(1, Math.ceil(total / PER_PAGE));
            var n1 = APL.digits ? APL.digits(String(page + 1)) : String(page + 1), n2 = APL.digits ? APL.digits(String(pages)) : String(pages);
            /* "1 / 3" comes out as "3 / 1" in an RTL box; the Arabic side says "١ من ٣" instead */
            pageEl.textContent = pages > 1 ? (ar() ? n1 + " من " + n2 : n1 + " / " + n2) : "";
            pageEl.style.direction = ar() ? "rtl" : "ltr";
        }
        if (titleEl) titleEl.textContent = stage === "cc" ? (ar() ? "بلدك؟" : TX("Your country?")) : (ar() ? "مدينتك في " + ccName(ccSel) + "؟" : TX("Your city?") + " \u00b7 " + ccName(ccSel));
    }
    function focusRing() {
        /* the ring this screen draws is its own; the DOM focus goes with it, so a screen reader and the
           app's own activeElement both stay inside the question */
        frNav.tiles = tiles;
        frNav.index = Math.max(0, g - page * PER_PAGE);
        try {
            var cur = onBack ? backEl : tiles[frNav.index];
            if (cur && cur.focus) cur.focus({ preventScroll: true });

        } catch (eFoc) {}
    }
    /* Runs only when the page or the stage changes. */
    function render() {
        var d = global.document, all = itemsNow(), slice, i, t, item, key;
        page = Math.max(0, Math.min(page, Math.max(0, Math.ceil(all.length / PER_PAGE) - 1)));
        if (g < page * PER_PAGE) g = page * PER_PAGE;
        if (g > all.length - 1) g = Math.max(0, all.length - 1);
        page = Math.floor(g / PER_PAGE);
        slice = all.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
        if (stage === "cc") onBack = false;
        if (builtStage !== stage) {
            gridEl.innerHTML = ""; tiles = []; litEl = null;
            if (ringEl !== backEl) ringEl = null;
            builtStage = stage;
        }
        while (tiles.length > slice.length) gridEl.removeChild(tiles.pop());
        for (i = 0; i < slice.length; i++) {
            item = slice[i]; t = tiles[i];
            if (!t) {
                t = d.createElement("div");
                t.style.cssText = "width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:30px;line-height:1.2;border-radius:16px;background:rgba(255,255,255,.06);box-sizing:border-box;text-align:center;padding:0 14px;overflow:hidden;word-break:break-word";
                t.style.outline = "none";
                t.style.boxShadow = "none";
                t.setAttribute("tabindex", "-1");
                t.className = "fr__tile";
                t.setAttribute("role", "button");
                gridEl.appendChild(t); tiles.push(t);
            }
            t.textContent = stage === "cc" ? ccName(item) : (ar() ? (item.ar || item.en) : (item.en || item.ar));
            if (stage === "city") t.setAttribute("data-k", item.key);
            t.setAttribute("data-cc", stage === "cc" ? item : "");

        }
        header(all.length);
        paint();
        key = stage + ":" + Math.ceil(slice.length / COLS);
        if (key !== fitKey) { fitKey = key; fitGrid(); }   /* forced layout only when the row count can change */
        focusRing();
    }
    /* 14 Dec 2026 (measured at 1280x720): the box is 40px of padding, the title line, the hint, six grid rows
       and the page counter. The rows are sized from the WIDTH (clamp(52px, 5.4167vw, 104px)), so at 720 the six
       of them plus the rest came to 773px and «١ من ١١» sat at y=699..741 - cut by the bottom of the screen.
       The rows give way until the counter is on the glass; 1920x1080 has the room and keeps its authored rows. */
    function fitGrid() {
        if (!box || !gridEl || !pageEl) return;
        try {
            gridEl.style.gridAutoRows = "";
            var vh = global.innerHeight || 1080;
            var over = pageEl.getBoundingClientRect().bottom - vh;
            if (over <= 0) return;
            var cs = global.getComputedStyle(gridEl);
            var rowH = parseFloat(cs.gridAutoRows) || 69;
            gridEl.style.gridAutoRows = Math.max(40, Math.floor(rowH - Math.ceil(over / ROWS))) + "px";
        } catch (eFG) {}
    }
    /* 17 Dec 2026 (Claude review, measured on the grid): the old render() clamped g up to the page it was
       already on, so the first row of page 2 could not go back up and no key ever turned a page backwards -
       121 cities, 11 pages, and page 1 was reachable only by leaving the city question. The page now follows
       the cursor: a move that lands on another page is rendered as that page, in both directions. */
    function move(delta) {
        var n = itemsNow().length, next = g + delta, wasPage = page;
        if (next < 0) next = 0;
        if (next > n - 1) next = n - 1;
        if (next === g) return;
        g = next;
        page = Math.floor(g / PER_PAGE);
        if (page !== wasPage) { render(); return; }
        paint();
        focusRing();
    }
    function close(mark) {
        /* 17 Dec 2026 (review F3): close() always wrote the "answered" flag, and choose() called it after the two
           second line whether setCity worked or not - so a failure retired the question anyway. Only a real
           dismissal (Back, or a city that took) answers it now. */
        if (mark !== false) markDone();
        if (handler) { global.removeEventListener("keydown", handler, true); handler = null; }
        try { if (APL.popNav) APL.popNav(frNav); } catch (ePO) {}
        frNav.tiles = [];
        if (box && box.parentNode) box.parentNode.removeChild(box);
        if (doneEl && doneEl.parentNode) doneEl.parentNode.removeChild(doneEl);
        doneEl = null;
        if (eatKeys) { global.removeEventListener("keydown", eatKeys, true); eatKeys = null; }
        box = null; tiles = []; gridEl = null; titleEl = null; hintEl = null; pageEl = null; backEl = null; onBack = false;
        litEl = null; ringEl = null; builtStage = ""; fitKey = ""; release();
    }
    /* 13 Dec 2026 (owner): the screen used to vanish on OK with no word about what was chosen. It says so
       for two seconds and only then closes. The line follows the RESULT: the city is applied first and the
       screen says "done" only if that call did not fail, otherwise it says so and points at Settings. The
       answered flag is written first either way, so the question never comes back. */
    function choose(key) {
        if (box && box.__closing) return;
        var ok = false;
        try { APL.prayer.setCity(key); ok = true; } catch (e0) { ok = false; }
        /* N3: the "answered" flag used to be written before setCity ran, so a failure left the default city in
           place with the question already retired. It is written only when the city really took. */
        if (ok) markDone();
        var name = key;
        try { var c = global.APL_CITY ? global.APL_CITY(key) : null; if (c) name = ar() ? (c.ar || c.en) : (c.en || c.ar); } catch (e1) {}
        if (handler) { global.removeEventListener("keydown", handler, true); handler = null; }
        /* the overlay covers the screen for two seconds: it eats every key, so Back cannot reach the app
           underneath a screen the viewer cannot see */
        eatKeys = function (e) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); };
        global.addEventListener("keydown", eatKeys, true);
        if (box) {
            box.__closing = true;
            var done = global.document.createElement("div");
            done.className = "fr__done";
            done.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100000;background:#0A0F1A;color:#fff;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:700;text-align:center;padding:0 60px;box-sizing:border-box;direction:" + (ar() ? "rtl" : "ltr");
            done.textContent = ok
                ? (ar() ? "تم · المواقيت على " + name : TX("Done") + " \u00b7 " + TX("Times are set to") + " " + name)
                : (ar() ? "تعذّر ضبط المدينة — جرّب من الإعدادات" : TX("Could not set the city") + " — " + TX("try it in Settings"));
            doneEl = done;
            global.document.body.appendChild(done);
        }
        global.setTimeout(function () {
            close(ok);
            if (ok) { try { if (APL.toast) APL.toast(ar() ? "تم اختيار المدينة. تقدر تغيّرها من الإعدادات." : TX("City set. You can change it in Settings.")); } catch (e2) {} }
        }, 2000);
    }
    /* the one place the screen goes back: a city question returns to its country, the country question leaves */
    function backAction() {
        if (stage === "city") {
            stage = "cc"; g = Math.max(0, countries().indexOf(ccSel)); page = Math.floor(g / PER_PAGE); ccSel = ""; onBack = false; render();
        } else close();
    }
    function onKey(e) {
        var c = e.keyCode, K = APL.KEY || {};
        if (c === 447 || c === 448 || c === 449) return;                           /* volume keys stay with the TV */
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        /* RTL: the grid flows right to left, so Left is forward and Right is back */
        if (c === K.LEFT || c === 37) { if (onBack) { onBack = false; paint(); } else move(+1); }
        else if (c === K.RIGHT || c === 39) { if (onBack) { onBack = false; paint(); } else move(-1); }
        else if (c === K.DOWN || c === 40) {
            if (onBack) { onBack = false; paint(); } else move(+COLS);
        }
        else if (c === K.UP || c === 38) {
            if (onBack) return;
            if (g - COLS < page * PER_PAGE) { onBack = true; paint(); } else move(-COLS);
        }
        else if (c === K.ENTER || c === 13) {
            if (e.repeat) return;
            if (onBack) { backAction(); return; }
            if (stage === "cc") {
                var all = itemsNow(), cc = all[g];
                if (!cc) return;
                ccSel = cc; stage = "city"; g = 0; page = 0; render();
            } else {
                var L = itemsNow(), it = L[g];
                if (it) choose(it.key);
            }
        }
        else if (c === K.RETURN || c === K.ESC || c === K.BACKSPACE || c === 10009 || c === 27) {
            if (e.repeat) return;
            backAction();
        }
    }
    function open() {
        if (box) return false;
        var d = global.document, L = cityList();
        if (!L.length) return false;
        settled = false;
        stage = "cc"; ccSel = ""; page = 0; g = 0; tiles = [];
        box = d.createElement("div");
        box.setAttribute("role", "dialog");
        box.className = "fr is-open";          /* the app's own register of what is covering the screen */
        box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:#0A0F1A;color:#fff;display:flex;flex-direction:column;align-items:center;padding:40px 0 32px;font-family:inherit;direction:" + (ar() ? "rtl" : "ltr");
        titleEl = d.createElement("h1"); titleEl.style.cssText = "font-size:44px;margin:0 0 8px"; titleEl.textContent = ar() ? "بلدك؟" : TX("Your country?");
        /* the visible Back: a real element beside the title, focusable from the grid with Up, pressed with OK */
        backEl = d.createElement("div");
        backEl.className = "fr__back";
        backEl.setAttribute("tabindex", "-1");
        backEl.setAttribute("role", "button");
        backEl.setAttribute("data-fr-back", "1");
        backEl.style.cssText = "font-size:28px;line-height:1.2;padding:12px 30px;border-radius:16px;background:rgba(255,255,255,.06);box-sizing:border-box;margin:0 0 8px 28px";
        backEl.style.margin = ar() ? "0 0 8px 28px" : "0 28px 8px 0";
        backEl.style.boxShadow = "none";
        backEl.textContent = ar() ? "رجوع" : TX("Back");
        var headEl = d.createElement("div");
        headEl.style.cssText = "display:flex;align-items:center;justify-content:center;direction:" + (ar() ? "rtl" : "ltr");
        headEl.appendChild(titleEl); headEl.appendChild(backEl);
        hintEl = d.createElement("p"); hintEl.style.cssText = "font-size:28px;margin:0 0 20px;opacity:.8";
        hintEl.textContent = ar() ? "علشان مواقيت الصلاة والطقس تطلع صح. اضغط OK للاختيار، أو رجوع للتخطي." : TX("So the prayer times and the weather are right. OK to choose, Back to skip.");
        gridEl = d.createElement("div");
        /* 13 Dec 2026 (measured at 1280x720): four fixed 382px columns and 77px gaps are 1759px of grid inside a
           1280 box, so the grid centred itself off both edges (-239..1520) and two of the four columns were
           cut. The columns take the width the box has up to the authored 382 and the gaps give way first;
           at 1920 nothing changes. */
        /* the margin is the bars' own 4.1667vw (80 of 1920), so the grid lines up with the nav bar: 80..1840
           at 1920 and 53..1227 at 1280, instead of touching the edges of the screen */
        /* the rows and the vertical gap are the same authored px as the columns (104 and 24 of 1920), so they
           scale with the width too: 6 rows and 5 gaps are 744px at 1080 and 494px at 720, and the last two
           rows were off the bottom of a 720 screen with nothing to scroll them into view. */
        gridEl.style.cssText = "display:grid;grid-template-columns:repeat(" + COLS + ",minmax(0,382px));grid-auto-rows:clamp(52px,5.4167vw,104px);gap:clamp(10px,1.25vw,24px) clamp(24px,4vw,77px);justify-content:center;align-content:center;flex:1;width:100%;padding:0 4.1667vw;box-sizing:border-box";
        /* the page counter is "1 / 3": in an RTL box bidi paints it "3 / 1", so it is isolated left to right */
        pageEl = d.createElement("div"); pageEl.style.cssText = "font-size:28px;line-height:42px;opacity:.7;margin-top:12px;height:42px;direction:ltr;unicode-bidi:isolate";
        box.appendChild(headEl); box.appendChild(hintEl); box.appendChild(gridEl); box.appendChild(pageEl);
        d.body.appendChild(box);
        render();
        handler = onKey; global.addEventListener("keydown", handler, true);
        try { if (APL.pushNav) APL.pushNav(frNav); } catch (ePN) {}
        return true;
    }
    /* Called once the Home Screen is up; never throws. */
    function maybeAsk() {
        try { if (shouldShow()) open(); } catch (e) { release(); return; }
        if (!box) release();
    }

    APL.firstRun = { shouldShow: shouldShow, open: open, close: close, maybeAsk: maybeAsk, whenClosed: whenClosed, _flag: FLAG,
        isOpen: function () { return !!box; } };
    /* 13 Dec 2026 (owner): the question waited six seconds, by which time the viewer had already read Cairo's
       times and moved on - the city was decided for him by a default. It asks as soon as the Home Screen is
       up, and while it is open it holds the «what's new» alert back so two overlays never share the screen. */
    (function askEarly() {
        var tries = 0;
        (function tick() {
            var home = false;
            try { home = !!(global.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}
            if (home) { maybeAsk(); return; }
            if (tries++ < 200) global.setTimeout(tick, 50); else release();
        })();
    })();
})(window);
