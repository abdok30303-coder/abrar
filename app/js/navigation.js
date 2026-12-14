/* ============================================================
   navigation.js — remote focus engine.

   - Nav: a list of focusable elements. The arrows go to the
     nearest element in that direction (on-screen geometry).
   - Screen stack: the Home Screen, Settings and Control Center
     each have their own Nav. Only the top screen gets the keys.
     APL.pushNav(nav) on opening, APL.popNav(nav) on closing.
   - Global shortcuts (APL.hotkeys): handled before the active screen.
   - Long press on OK (onLongPress option), as on Apple TV: a short
     press opens on release, a held press opens the menu.
   - v7.0.5: opt-in { rows: true }: LEFT/RIGHT stay inside the visible row.
   ============================================================ */
(function (global) {
    "use strict";

    var KEY = {
        LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40,
        ENTER: 13,
        RETURN: 10009,          // Back key on the Samsung remote
        EXIT: 10182,            // Samsung's EXIT key: close the app, back to the broadcasting channel
        MEDIA_PLAY: 415,
        MEDIA_PLAY_PAUSE: 10252,
        RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406,
        INFO: 457,
        // PC preview: Esc / Backspace = Back key
        ESC: 27, BACKSPACE: 8
    };

    function Nav(opts) {
        opts = opts || {};
        this.tiles = [];
        this.index = -1;
        this.onFocus = opts.onFocus || function () {};
        this.onSelect = opts.onSelect || function () {};
        this.onBack = opts.onBack || function () {};
        this.onEdge = opts.onEdge || function () {};   // arrow with no neighbour
        this.onKey = opts.onKey || null;               // intercepts a key before navigation
        this.onLongPress = opts.onLongPress || null;   // OK held (context menu)
        this.canHold = opts.canHold || null;           // does this tile have a long-press action?
        this.onHoldStart = opts.onHoldStart || null;   // OK pressed: visual feedback without waiting
        this.onHoldCancel = opts.onHoldCancel || null; // it turned out to be a long press
        this.crossWeight = opts.crossWeight || 3;
        /* Some Tizen 6.5 remotes stamp each physical UP/DOWN event as a
           rapid repeat. Screens that are explicit vertical lists can opt out
           of the global repeat filter, so every press reaches their own list
           step exactly as the remote sent it. */
        this.rawArrowKeys = opts.rawArrowKeys === true;
        /* v7.0.5 "rows" mode (opt-in, default off = old behaviour): LEFT/RIGHT only go to a tile that shares
           the current tile's visible row (the boxes overlap vertically) and STOP at the row's end, instead of
           jumping diagonally into another row. UP/DOWN stay the normal geometric choice. Works in RTL too
           (on-screen x). Found with tools/arrows-audit.py (Control Center, Tasks, Search). */
        this.rows = opts.rows === true;
        this.looseRows = !!opts.looseRows;
    }

    /* ---------- long press on OK ----------
       The M8's infrared remote (measured on the screen): "released" only arrives 250 to
       340 ms after the press, even a short one. A held press gives "pressed, released, pressed…"
       with less than 5 ms between the release and the next press. Waiting longer than GAP_MS after
       a release is therefore pointless: it's a single press, and the action fires right away. */
    var LONG_MS = 600;
    var GAP_MS = 45;
    /* review (infinall, 14 Dec 2026): 250 was below LONG_MS, so two presses 250-600ms apart - the M8 sends its
       release 250-340ms late, so the second press lands while the first is still pending - read as "the repeat
       that confirms a long press" and opened the long-press menu on a double click. A repeat can only confirm a
       hold after the hold itself would have fired. */
    var HOLD_MIN_MS = LONG_MS + 150;
    var seenKeyUp = false;     // the remote does send "key released"
    var swallowEnter = 0;      // after a long press: OK ignored while it stays pressed
    var holding = null;        // screen waiting for OK to be released

    /* ---------- one press = one action ----------
       A short press is only "released" 250 to 340 ms later, and a slightly long press gives
       system repeats and "released, pressed" pairs less than 5 ms apart: a single press sometimes
       moved two tiles, or three. These repeats only count after ARROW_HOLD_MS, at a
       steady pace, and only for the arrows. A real second press always counts: it
       arrives after a real release, or before HOLD_MIN_MS. */
    var ARROW_HOLD_MS = 600, ARROW_EVERY_MS = 170, REPRESS_GAP_MS = 20;
    var lastKey = 0, pressedAt = 0, actedAt = 0, releasedAt = 0;

    function isArrow(code) { return code >= KEY.LEFT && code <= KEY.DOWN; }

    function counts(e) {
        var code = e.keyCode, now = e.timeStamp;
        // Samsung remotes may report a held arrow as a rapid keyup/keydown pair
        // (typically <5 ms apart). A normal second press of the same arrow is a
        // new action even when the remote's keyup itself arrived 250–340 ms late.
        // The old 20 ms / 600 ms test classified many quick, separate presses as
        // a held-key repeat, making long vertical settings pages appear frozen.
        var rapidRepeat = code === lastKey && (e.repeat || now - releasedAt < 8);
        if (!rapidRepeat) {
            lastKey = code;
            pressedAt = actedAt = now;
            return true;
        }
        if (!isArrow(code) || now - pressedAt < ARROW_HOLD_MS || now - actedAt < ARROW_EVERY_MS) return false;
        actedAt = now;
        return true;
    }

    Nav.prototype.press = function (silent) {
        if (!silent && global.APL.sound) global.APL.sound.select();
        if (this.current()) this.onSelect(this.index, this.current());
    };

    Nav.prototype.holdStart = function () {
        var cur = this._hold;
        if (cur) {                                                // repeat during the press
            cur.rep = true;
            if (cur.release) { clearTimeout(cur.release); cur.release = null; }   // this "release" was a repeat
            if (Date.now() - cur.at >= HOLD_MIN_MS) this.holdFire(cur);           // the repeat confirms the long press
            return;
        }
        // Nothing to do on a long press here (row without a menu): OK acts right away
        if (this.canHold && !this.canHold(this.index)) { this.press(); return; }
        var self = this, h = this._hold = { idx: this.index, rep: false, release: null, at: Date.now() };
        holding = this;
        // The sound and the tile react as soon as it's pressed, without waiting to know if it will be long
        if (global.APL.sound) global.APL.sound.select();
        if (this.onHoldStart) this.onHoldStart(this.index);
        h.t = setTimeout(function () {
            if (self._hold !== h) return;
            if (h.release && !h.rep) return;                       // really released just before: single press
            // With no "release" and no repeat, there's no telling: single press.
            if (!h.rep && !seenKeyUp) { clearTimeout(h.t); self._hold = null; holding = null; self.press(true); return; }
            self.holdFire(h);
        }, LONG_MS);
    };

    Nav.prototype.cancelHold = function () {
        var h = this._hold;
        if (!h) return;
        clearTimeout(h.t);
        if (h.release) clearTimeout(h.release);
        this._hold = null;
        if (holding === this) holding = null;
        /* Auto-repeat from this press must not start another hold on the new tile. */
        this._enterActed = true;
        if (this.onHoldCancel) this.onHoldCancel(h.idx);
    };

    Nav.prototype.holdFire = function (h) {
        clearTimeout(h.t);
        if (h.release) { clearTimeout(h.release); h.release = null; }
        this._hold = null; holding = null;
        if (this.onHoldCancel) this.onHoldCancel(h.idx);
        if (top() !== this) return;                                // another screen opened in the meantime
        swallowEnter = Date.now();
        if (this.tiles[h.idx]) this.onLongPress(h.idx, this.tiles[h.idx]);
    };

    Nav.prototype.holdEnd = function () {
        var h = this._hold;
        if (!h) return;
        clearTimeout(h.t);
        if (h.release) clearTimeout(h.release);
        this._hold = null; holding = null;
        if (top() !== this) return;                                /* v8.9.99: another screen opened while OK was held; the press must not land on it */
        this.press(true);
    };

    /* OK released: single press, unless OK comes back right away (held press repeating). */
    Nav.prototype.holdRelease = function () {
        var h = this._hold, self = this;
        if (!h) return;
        if (h.release) clearTimeout(h.release);
        h.release = setTimeout(function () { if (self._hold === h) self.holdEnd(); }, GAP_MS);
    };

    Nav.prototype.setTiles = function (tiles, keepIndex, deferFocus) {
        if (this._hold && this.tiles[this._hold.idx] !== tiles[this._hold.idx]) this.cancelHold();
        var prev = this.current();
        var oldTiles = this.tiles || [];
        if (prev) prev.classList.remove("is-focused");
        var prevIdx = this.index;
        this.tiles = tiles;
        this.invalidateGeometry();
        /* 14 Dec 2026 (measured, on the remote): clearRings() swept the WHOLE document, so a Home Screen that
           rebuilt underneath an open page wiped that page's ring - the viewer saw a screen with no cursor for
           about half a second and then the Home tile lit up under the page. Only this nav's own tiles are
           cleared here; a ring on another screen is that screen's business. */
        for (var z = 0; z < oldTiles.length; z++) {
            try { if (oldTiles[z] && oldTiles[z].classList) oldTiles[z].classList.remove("is-focused"); } catch (eZT) {}
        }
        if (ringEl && oldTiles.indexOf(ringEl) >= 0) ringEl = null;
        /* v8.9.108 (Voice Guide): a screen reader sees roles and names, not a CSS class. A tile with no role is a button; an icon-only tile
           takes its name from title / data-title. Nothing here changes how the arrows or OK behave. */
        for (var k = 0; k < tiles.length; k++) {
            var tl = tiles[k];
            try {
                if (!tl.hasAttribute("role") && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(tl.tagName)) tl.setAttribute("role", "button");
                if (!tl.hasAttribute("aria-label") && !String(tl.textContent || "").replace(/\s+/g, "")) {
                    var nm = tl.getAttribute("title") || tl.getAttribute("data-title");
                    if (nm) tl.setAttribute("aria-label", nm);
                }
            } catch (eA) {}
        }
        /* v1.0.24 (infinall finding 1): keepIndex kept the NUMBER of the tile, not the tile. A list that
           rebuilds with a row added or removed above the cursor left the ring on whatever tile slid into that
           number, so OK opened something the viewer was not looking at. The ring now follows the element it
           was on; the number is only the fallback for a tile that left the list. */
        var i = 0;
        if (keepIndex && prevIdx >= 0) {
            var at = prev ? Array.prototype.indexOf.call(tiles, prev) : -1;
            i = at >= 0 ? at : Math.min(prevIdx, tiles.length - 1);
        }
        this.index = -1;
        if (tiles.length && !deferFocus) this.focus(i);
    };

    /* design round 25 (Muse 15): ONE function puts the ring on the screen, and it takes the ring off
       everything else first. The Home Screen runs several Nav instances of its own (the prayer card, the
       shelf, the radio tiles) and a page opens its own on top of them, so "remove the previous tile" left
       two or three rings in the DOM at once - one of them on a tile nobody can see. The cursor is the only
       thing telling a viewer where OK goes, so a second ring is a lie about where the press lands. */
    /* v1.46 (owner 12 Dec 2026): the ring was swept off the whole document on every press -
       querySelectorAll(".is-focused") over the page, per key. One variable holds the element that carries
       the ring, so a press removes it from that element and nothing else. The old sweep is still there for
       the moments a screen opens or closes (clearRings), where a stray ring from another screen must go. */
    var ringEl = null;
    function setFocus(el) {
        if (!el) return;
        /* 14 Dec 2026 (measured on the remote): a Home Screen that something else is covering still painted
           its own ring - a rebuild or a re-assert under Settings took the cursor off the open page, which is
           why Settings opened with nothing focused and the first Down landed on the second section. A covered
           Home never takes the ring. */
        try {
            var hr = global.APL && global.APL.abrarHome && global.APL.abrarHome.root ? global.APL.abrarHome.root() : null;
            if (hr && hr.contains && hr.contains(el) && global.APL && global.APL.homeCovered && global.APL.homeCovered()) return;
        } catch (eH) {}
        if (!ringEl || ringEl === el) {
            /* first ring of this screen, or the same element again: one sweep, not one per press */
            try {
                if (document.querySelectorAll) {
                    var all = document.querySelectorAll(".is-focused");
                    for (var i = 0; i < all.length; i++) if (all[i] !== el) all[i].classList.remove("is-focused");
                }
            } catch (e) {}
        } else {
            try { ringEl.classList.remove("is-focused"); } catch (e2) {}
        }
        el.classList.add("is-focused");
        ringEl = el;
    }
    /* 14 Dec 2026 (infinall 6): the sweep was moved out of here when the ring became one variable, but the
       variable was only forgotten - the element kept .is-focused until some later setFocus swept the
       document, and a screen that closed with no focus after it left a second ring on the glass. This is the
       one place that must actually take the class off, exactly as the comment above it says. */
    function clearRings() {
        try {
            if (document.querySelectorAll) {
                var all = document.querySelectorAll(".is-focused");
                for (var i = 0; i < all.length; i++) all[i].classList.remove("is-focused");
            }
        } catch (e) {}
        ringEl = null;
    }
    /* design row 10 (Muse): a page that arrives slides in from the right (the lists inside it already do,
       +26 px at 220 ms), and a page that leaves on Back slides out to the left. Nothing here decides when a
       screen closes - the Back key marks the next 300 ms so the page on its way out animates the other way,
       and pushNav clears the mark so a screen opening straight after a Back still enters from the right. */
    var backMarkTimer = 0, backMarkEnd = null;
    /* 12 Dec 2026 (Gemini, on the code): the exit slide is a 200ms transform on the page shells, and the
       class that starts it was taken off by a flat 300ms timer. On a TV that drops frames the transition
       outlives the timer, the class comes off mid-flight and the slide snaps to its end. The class comes
       off when the transition actually ends now, with an 800ms fallback for a TV that never sends the
       event (four times the transition, so a slow frame does not cut it either). Measured before: the
       class was on for exactly 300ms whatever the transition did. */
    function endBackMark(b) {
        if (backMarkTimer) { global.clearTimeout(backMarkTimer); backMarkTimer = 0; }
        if (backMarkEnd) {
            try { b.removeEventListener("transitionend", backMarkEnd); b.removeEventListener("animationend", backMarkEnd); } catch (e0) {}
            backMarkEnd = null;
        }
        try { b.classList.remove("apl-back"); } catch (e1) {}
    }
    function markBack() {
        try {
            if (!global.document || !global.document.body) return;
            var b = global.document.body;
            if (backMarkEnd) endBackMark(b);          /* a second Back inside the slide starts a clean one */
            b.classList.add("apl-back");
            backMarkEnd = function (ev) {
                var tg = ev && ev.target;
                /* only the page shell's own transform ends the mark; every child transition bubbles here */
                if (!tg || !tg.classList) return;
                if (!(tg.classList.contains("ab-screen") || tg.classList.contains("aplpage"))) return;
                if (ev.propertyName && ev.propertyName !== "transform") return;
                endBackMark(b);
            };
            try { b.addEventListener("transitionend", backMarkEnd); b.addEventListener("animationend", backMarkEnd); } catch (e2) {}
            /* the fallback follows the slide the page actually has: a screen with no transition is done in
               one frame, and a slow TV that stretches the 200ms slide still has room before this fires */
            var dur = 0;
            try {
                var el = (stack.length && stack[stack.length - 1] && stack[stack.length - 1].root) ||
                         document.querySelector(".ab-screen.is-open, .aplpage.is-open");
                if (el) {
                    var d = String(getComputedStyle(el).transitionDuration || "0s").split(",");
                    for (var di = 0; di < d.length; di++) {
                        var v = parseFloat(d[di]) || 0;
                        if (/ms\s*$/.test(d[di].trim())) v = v / 1000;
                        if (v > dur) dur = v;
                    }
                }
            } catch (e3) {}
            var fallback = Math.max(300, Math.min(Math.round(dur * 1000 * 2 + 200), 1200));
            backMarkTimer = global.setTimeout(function () { endBackMark(b); }, fallback);
        } catch (e) {}
    }
    function clearBackMark() {
        try {
            var b = global.document && global.document.body;
            if (b) endBackMark(b);
        } catch (e) {}
    }

    /* round 22: is a full-screen page covering the Home Screen right now? The Home widgets used to keep
       rebuilding behind it - the status panel re-rendered every second and the wisdom widget re-measured
       every 2.5s - which is work nobody can see and frames the page on top can lose on a TV. One query,
       used by the Home timers to stand down. */
    function homeCovered() {
        try {
            var d = global.document;
            if (!d || !d.querySelectorAll) return false;
            /* the Home Screen is itself an .ab-screen, so it is excluded by identity, not by class */
            var homeRoot = global.APL && global.APL.abrarHome && global.APL.abrarHome.root ? global.APL.abrarHome.root() : null;
            /* 14 Dec 2026 (measured): the first-run question («بلدك؟», a full-screen dialog) was not in this
               list, so the Home Screen kept rebuilding and taking the ring under it. It covers the screen, so it
               counts like every other full-screen page. */
            var open = d.querySelectorAll(".aplpage.is-open, .ab-screen.is-open, .mq.is-open, .cc.is-open, .fr.is-open");
            for (var i = 0; i < open.length; i++) if (open[i] !== homeRoot) return true;
            return false;
        } catch (e) { return false; }
    }
    global.APL_homeCovered = homeCovered;
    if (global.APL) global.APL.homeCovered = homeCovered;

    global.APL_setFocus = setFocus;
    if (global.APL) global.APL.setFocus = setFocus;

    Nav.prototype.current = function () { return this.tiles[this.index] || null; };

    /* design round 18 (Muse): Back out of a modal left the ring and the DOM focus inside the panel that had
       just closed - three elements held focus at once - because popNav only had "remove one .is-focused inside
       this nav's root and add the class on the opener". A Nav now exposes setFocus(el), which goes through the
       same single ring-setter as every other move (so every other ring comes off, the closed panel's included)
       and puts the DOM focus back on the element that opened the panel. */
    Nav.prototype.setFocus = function (el) {
        if (!el) return;
        var at = this.tiles ? Array.prototype.indexOf.call(this.tiles, el) : -1;
        if (at >= 0) { this.focus(at); return; }
        if (el !== this.current()) this.cancelHold();
        this.__lastRing = el;
        setFocus(el);
        try {
            if (!el.hasAttribute("tabindex") && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute("tabindex", "-1");
            if (typeof el.focus === "function") el.focus({ preventScroll: true });
        } catch (e) {}
    };

    Nav.prototype.focus = function (i) {
        if (i < 0 || i >= this.tiles.length) return;
        if (this._hold && i !== this._hold.idx) this.cancelHold();
        var prev = this.tiles[this.index];
        var prevEl = prev;
        if (prev) prev.classList.remove("is-focused");
        this.index = i;
        var el = this.tiles[i];
        /* 14 Dec 2026 (owner, measured): the screen that opens next takes the ring onto its own first tile while
           it builds, which happens BEFORE it pushes its Nav - so pushNav found no ring on this screen and recorded
           no opener. Back from the listening page then landed on «Mushaf» instead of the «Écouter» tile that was
           pressed (measured at 1920: opener x=530, after Back x=378). The nav keeps the last tile it ringed, and
           pushNav falls back to it. */
        this.__lastRing = el;
        setFocus(el);
        /* v8.9.108 (Voice Guide): move the DOM focus with the visual one so a screen reader follows. tabindex=-1 once (not in the Tab
           order, so nothing else changes); preventScroll keeps the scrolling below the only scroller; never steals focus from a text
           field being typed in; the key handler preventDefaults OK/arrows, so a focused element adds no native click. */
        try {
            var ae0 = document.activeElement;
            if (!el.hasAttribute("tabindex") && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute("tabindex", "-1");
            if (typeof el.focus === "function" && !(ae0 && ae0 !== el && /^(INPUT|TEXTAREA|SELECT)$/.test(ae0.tagName))) el.focus({ preventScroll: true });
        } catch (eF) {}
        try {
            if (!el.closest || !el.closest(".settings__list, .settings__listwrap")) {
                var scroller = this.scroller();
                if (scroller) {
                    var scrollWas = scroller.scrollTop;
                    var er = el.getBoundingClientRect();
                    var sr = scroller.getBoundingClientRect();
                    var pad = parseInt(scroller.getAttribute("data-scrollpad"), 10) || 50;   // v8.7.67: a list whose tiles have a caption below can ask for more margin
                    if (er.top < sr.top + pad) {
                        scroller.scrollTop -= (sr.top + pad - er.top);
                    } else if (er.bottom > sr.bottom - pad) {
                        scroller.scrollTop += (er.bottom - (sr.bottom - pad));
                    }
                    /* the list moved under the ring: every cached box is stale from here */
                    if (scroller.scrollTop !== scrollWas) this.invalidateGeometry();
                    /* 14 Dec 2026 (owner, measured at 1280x720 on the prayer page): the walk stopped on the last
                       tile the cursor can reach in the list and left the lines under it - «الثلث الأخير من
                       الليل», «يبدأ ١:٣٢ ص» - 72 px below the bottom edge, with nothing focusable under them to
                       pull the list any further. A TV has no manual scrolling, so that text could never be read.
                       Measured: max scroll 258, the walk stopped at 186. When the cursor LEAVES a list (it steps
                       out to the bar), the list goes to its end: everything focusable has been seen, and the
                       rest of the page becomes readable. */
                } else if (typeof el.scrollIntoView === "function") {
                    /* 12 Dec 2026 (Gemini, on the code): scrollIntoViewIfNeeded is a Blink legacy method, not
                       a standard. The standard call with block/inline "nearest" scrolls the least amount
                       needed, which is what the fallback wanted. Measured on the built app: the focused
                       tile's top on the Settings list walks 354,432,510,588,666,744,822,936 - identical
                       before and after the change; the Qur'an grid does not move at all (283 throughout). */
                    el.scrollIntoView({ block: "nearest", inline: "nearest" });
                }
                /* 14 Dec 2026 (owner, measured at 1280x720 on the prayer page): the walk stopped on the last tile
                   the cursor can reach in the list and left the lines under it - «الثلث الأخير من الليل»,
                   «يبدأ ١:٣٢ ص» - 72 px below the bottom edge, with nothing focusable under them to pull the list
                   any further (max scroll 258, the walk stopped at 186). A TV has no manual scrolling, so that
                   text could never be read. When the cursor LEAVES a list - it steps out to the bar - the list
                   goes to its end: everything focusable in it has been seen, and the rest of the page is
                   readable. 1920x1080 has no scroll to begin with, so nothing changes there. */
                if (prevEl && !scrollerContains(prevEl, el)) {
                    var leftList = scrollerOf(prevEl);
                    if (leftList && leftList.scrollTop < leftList.scrollHeight - leftList.clientHeight) {
                        leftList.scrollTop = leftList.scrollHeight;
                        this.invalidateGeometry();
                    }
                }
            }
        } catch (e) {}
        this.onFocus(i, el);
    };

    /* v1.46 (owner 12 Dec 2026): neighbour() measured every tile on every press - one
       getBoundingClientRect per tile, a forced layout each time (measured: 10 reads per press on the Home
       Screen, 10 tiles). The boxes are measured once per nav and reused. They are thrown away when the
       tiles are replaced, when a screen opens or closes, when the window is resized, and when the list
       under the ring actually scrolled - a stale box would put the ring in the wrong place, so every one
       of those cases invalidates instead of guessing. */
    Nav.prototype.geometry = function () {
        /* 12 Dec 2026: the cache used to trust the COUNT. A screen that rebuilds its tiles with the same
           number of them (the Home Screen does, every time its prayer data refreshes) kept the old boxes,
           so the arrows steered by where the old tiles used to be. The identity of the tiles decides now -
           it costs a reference compare per tile and no layout. */
        var stale = !this._geo || this._geo.length !== this.tiles.length || !this._geoFor;
        if (!stale) {
            for (var i = 0; i < this.tiles.length; i++) { if (this._geoFor[i] !== this.tiles[i]) { stale = true; break; } }
        }
        if (stale) {
            this._geo = this.tiles.map(box);
            this._geoFor = this.tiles.slice();
            var sc = this.scroller();
            this._geoTop = sc ? sc.scrollTop : 0;
            this._geoSc = sc;
        }
        return this._geo;
    };
    Nav.prototype.invalidateGeometry = function () { this._geo = null; this._geoFor = null; this._sc = undefined; };
    /* the same walk as scroller(), for an element that is not the current one (the stop the cursor just left) */
    function scrollerContains(prevEl, el) {
        var sc = scrollerOf(prevEl);
        return !!(sc && sc.contains(el));
    }
    function scrollerOf(el) {
        var p = el && el.parentElement, found = null, guard = 0;
        while (p && p !== document.body && p !== document.documentElement && guard++ < 12) {
            var o = window.getComputedStyle(p).overflowY;
            if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 10) { found = p; break; }
            p = p.parentElement;
        }
        return found;
    }
    Nav.prototype.scroller = function () {
        /* 13 Dec 2026 (measured at 1920x1080 on the Sahaba list): this looked for the scrolling list by
           walking up from tiles[0] - and on a launcher page tiles[0] is the «تشغيل» button in the header,
           not in the list. It answered null, so the boxes were never thrown away when the list scrolled:
           the last row kept the box it had while it was still off screen, Down found nothing under it, and
           the fixed bottom bar could not be entered at all (114 of 128 tiles reached). It walks up from the
           tile the cursor is on now, and a miss is not cached, so a later press can still find the list. */
        if (this._sc) return this._sc;
        var from = this.current() || this.tiles[0];
        var p = from && from.parentElement, found = null, guard = 0;
        while (p && p !== document.body && p !== document.documentElement && guard++ < 12) {
            var o = window.getComputedStyle(p).overflowY;
            if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 10) { found = p; break; }
            p = p.parentElement;
        }
        if (found) this._sc = found;
        return found;
    };

    function box(el) {
        var r = el.getBoundingClientRect();
        /* 12 Dec 2026 (Arena, on the code): a tile that is not on screen measures 0x0, so its centre is (0,0)
           and it can win "nearest neighbour" and take the cursor somewhere nobody can see. Measured: no
           screen carries such a tile today (home 13, prayer 18, quran 25, settings 20, calc 13 tiles - 0
           zero-rect, 0 offsetParent null), so this is insurance, not a fix. */
        return { l: r.left, r: r.right, t: r.top, b: r.bottom, x: r.left + r.width / 2, y: r.top + r.height / 2,
                 /* a tile with either side at zero has no visible centre, so it must never win "nearest
                    neighbour" - measured: none on the five screens, this is the guard for the day one
                    appears (Arena's report) */
                 hidden: (r.width <= 0 || r.height <= 0) || el.offsetParent === null };
    }
    /* Distance between position p and the interval [a, b] (0 if p is inside). */
    function gap(p, a, b) { return p < a ? a - p : (p > b ? p - b : 0); }
    /* Distance between two intervals, 0 when they overlap.
       12 Dec 2026 (measured): the cross-axis penalty used gap(a.x, c.l, c.r) - the distance from the
       current tile's CENTRE to the candidate's band. Under a wide card the centre is nowhere near the
       column the eye is on, so a tile in the same column lost to one far to the side. Measured on the
       built screens: الحسابات card 2 pressed DOWN landed on tile 6 instead of 4 (skipping the card
       beside it), card 3 on 10 instead of 8; the prayer page 0 -> 2 instead of 1, 4 -> 12 instead of
       11; tasks 1 -> 3 instead of 2. With interval-to-interval the overlapping column scores 0 and the
       nearest row wins. */
    function igap(a1, a2, b1, b2) { return b1 > a2 ? b1 - a2 : (a1 > b2 ? a1 - b2 : 0); }

    /* Nearest neighbour in a direction. The element must lie in that
       direction; the gap on the other axis is penalised most, measured by
       overlap (a full-width tile just below is "aligned"
       even if its centre is elsewhere), then a little the distance between centres. */
    Nav.prototype.neighbour = function (dir) {
        var from = this.current();
        if (!from) return -1;
        /* 13 Dec 2026 (measured at 1920x1080 on the Sahaba list): the boxes were only thrown away when a
           FOCUS moved the list. Once the list reached its end the last row kept the box it had while it was
           still far below the screen, so Down found nothing underneath and the fixed bottom bar could not be
           entered at all (114 of 128 tiles). Any scroll since the boxes were taken makes them stale. */
        var scNow = this.scroller();
        if (scNow && this._geo && (this._geoSc !== scNow || this._geoTop !== scNow.scrollTop)) this.invalidateGeometry();
        /* 13 Dec 2026 (measured at 1920x1080 on the Sahaba list): the fixed bottom bar sits ON TOP of the
           scrolling list. Pressing RIGHT on a bar item landed on a story row hidden behind the bar - the
           row's centre was a few pixels closer than the next bar item's - so 8 of the 10 bar items could
           not be reached at all (120 of 128 tiles). A bar is one row: sideways keys stay inside it, and a
           row in the page does not jump sideways into the bar. Up and Down still cross between them. */
        var fromBar = null;
        try { fromBar = from.closest && from.closest(".ah-nav, .ah-top"); } catch (eB) {}
        var sideways = (dir === "left" || dir === "right");
        var g = this.geometry();
        var a = g[this.index] || box(from);
        /* 14 Dec 2026 (owner, on his TV): «آخر اسم بالإذاعة لما أضغط تحت مبيحركنيش للبار». The content and the
           fixed bottom bar are two regions, not two rows of one grid: the last station row is 1716px wide, so
           its centre is level with the MIDDLE of the bar and the nearest-centre rule landed on the sixth
           button - five Left presses away from the first one. Down from the LAST content tile enters the bar
           at its first button, and Down inside a one-row bar stays where it is instead of searching again.
           Gated on "this is the last content tile", so a two-column screen (Settings) keeps its own rules
           until its last row, and nothing else changes. */
        if (!sideways && dir === "down") {
            var barEl = null;
            try { barEl = global.document.querySelector(".ah-nav"); } catch (eBar) {}
            if (barEl) {
                /* only the BOTTOM bar counts here: the top bar's icons are tiles too (the radio keeps «خيارات»
                   at index 220, after the bar), and treating them as the content's last tile made the rule
                   miss the station rows - and returning "stay" from a top-bar icon killed Down there. */
                /* the screen's tiles point at ITS bar; document.querySelector(".ah-nav") can return the Home
                   screen's hidden twin, so the tiles themselves decide what the bar is. */
                var inBar = function (n) { try { return !!(n && n.closest && n.closest(".ah-nav")); } catch (eIn) { return false; } };
                var inTop = function (n) { try { return !!(n && n.closest && n.closest(".ah-top")); } catch (eT) { return false; } };
                if (inBar(from)) return this.index;                   /* a one-row bar: Down does not move */
                var lastContent = -1;
                for (var li = 0; li < this.tiles.length; li++) {
                    if (inBar(this.tiles[li]) || inTop(this.tiles[li])) continue;
                    var lc = g[li] || box(this.tiles[li]);
                    if (lc.hidden) continue;
                    lastContent = li;
                }
                if (this.index === lastContent) {
                    for (var fi = 0; fi < this.tiles.length; fi++) {
                        if (!inBar(this.tiles[fi])) continue;
                        var fc = g[fi] || box(this.tiles[fi]);
                        if (fc.hidden) continue;
                        return fi;
                    }
                }
            }
        }
        /* 13 Dec 2026 (measured at 1920x1080): a page built as two columns (rows:true) has to keep the
           cursor sensible in BOTH directions, and the two rules have to be symmetric.
           - Left/Right stay on the row you are on. The tasks screen's empty row sits in the right column
             level with nothing in the left one, and the row rule made it unreachable from anywhere (5 of 6
             tiles): the row is still preferred, and a tile that is not on the row is the fallback for when
             the row has nothing beside it.
           - Up/Down stay in your column. Without that, Up from «إضافة مهمة» went to «رجوع» in the header,
             which scores closer, and the empty row below it could never be entered. */
        var best = -1, bestScore = Infinity, offBest = -1, offScore = Infinity, colBest = -1, colScore = Infinity;
        var staleVisibility = false;
        for (var i = 0; i < this.tiles.length; i++) {
            if (i === this.index) continue;
            var c = g[i] || box(this.tiles[i]);
            if (c.hidden) continue;                 /* not on screen: it cannot be the next stop */
            if (sideways) {
                var inBar = null;
                try { inBar = this.tiles[i].closest && this.tiles[i].closest(".ah-nav, .ah-top"); } catch (eC) {}
                if (fromBar ? inBar !== fromBar : !!inBar) continue;
            }
            var dx = c.x - a.x, dy = c.y - a.y, primary, cross, ok;
            switch (dir) {
                case "left":  ok = dx < -4; primary = -dx; cross = igap(a.t, a.b, c.t, c.b) * this.crossWeight + Math.abs(dy) * 0.3; break;
                case "right": ok = dx > 4;  primary = dx;  cross = igap(a.t, a.b, c.t, c.b) * this.crossWeight + Math.abs(dy) * 0.3; break;
                /* 13 Dec 2026 (review): up/down measured the distance between CENTRES, so a tall row below
                   lost to anything whose centre happened to be closer - on the hadith doors page at 150% the
                   fixed nav bar (centre 972) beat the fourth row of doors (centre 1047) and five doors could
                   not be reached with Down at all. The distance to the near edge is the right measure when
                   the candidate is wholly beyond the current box; when the boxes overlap on that axis the
                   centre distance is kept, which is exactly what the old code did. */
                case "up":    ok = dy < -4; primary = (c.b <= a.t) ? (a.t - c.b) : -dy; cross = igap(a.l, a.r, c.l, c.r) * this.crossWeight + Math.abs(dx) * 0.3; break;
                case "down":  ok = dy > 4;  primary = (c.t >= a.b) ? (c.t - a.b) : dy;  cross = igap(a.l, a.r, c.l, c.r) * this.crossWeight + Math.abs(dx) * 0.3; break;
            }
            if (!ok) continue;
            var score = primary + cross;
            var onRow = !(gap(a.y, c.t, c.b) > 0 && gap(c.y, a.t, a.b) > 0);
            var onCol = igap(a.l, a.r, c.l, c.r) === 0;
            var bucket = 0;   /* 0 = the preferred one for this direction, 1 = the fallback */
            if (this.rows) {
                /* 14 Dec 2026 (owner, on his TV, the radio): a row with nothing beside it used to fall through
                   to a tile one row away - the letter rail under the three mode buttons - so Left at the end of
                   a row jumped into the row below instead of doing nothing. Off-row is no longer a sideways
                   candidate unless the screen asks for it with looseRows, which the tasks screen does: its
                   empty row sits alone in the second column and has nothing beside it on its own row. */
                if (sideways && !onRow) {
                    if (!this.looseRows) continue;
                    bucket = 1;
                }
                if (!sideways && onCol) bucket = 2;
            }
            var curBest = bucket === 1 ? offBest : best, curScore = bucket === 1 ? offScore : bestScore;
            if (score >= curScore) continue;
            /* A tile can be hidden after its box is cached. Only recheck contenders, so a warm move still
               avoids remeasuring tiles. */
            if (this.tiles[i].offsetParent === null) { staleVisibility = true; continue; }
            if (bucket === 1) { offScore = score; offBest = i; }
            else {
                bestScore = score; best = i;
                if (bucket === 2 && score < colScore) { colScore = score; colBest = i; }
            }
        }
        if (staleVisibility) this.invalidateGeometry();
        if (this.rows) {
            if (!sideways && colBest !== -1) return colBest;   /* same column first */
            if (sideways && best !== -1) return best;          /* same row first */
            if (sideways) return offBest;
        }
        return best;
    };

    Nav.prototype.move = function (dir) {
        /* a tiles list that shrank under a stale index would make current() null and neighbour() answer -1
           before it looked at anything: the arrows would look dead. The index is put back first. */
        if (this.index >= this.tiles.length || this.index < -1) { this.index = -1; if (this.tiles.length) this.focus(0); return; }
        var n = this.neighbour(dir);
        if (n !== -1) { this.focus(n); if (global.APL.sound) global.APL.sound.tick(); }
        else {
            if (global.APL.sound) global.APL.sound.edge();
            this.onEdge(dir);
        }
    };

    /* v8.9.108 (audit A9): a remote that repeats OK within a few milliseconds (a bouncing key, or a synthetic
       key-up/key-down pair) must not activate two rows in a row. On an option row that means changing a setting
       and then firing whatever the previous screen had focused. Screens with a long press keep their own path. */
    Nav.prototype.handleKey = function (e) {
        var code = e.keyCode;
        /* 14 Dec 2026 (owner, on his TV, twice): «زرار الصلاة وأنا فاتح صفحة الحديث مبيفتحش»، and on the
           doors pages only two or three of the eleven bar buttons responded to OK. A page's own key handler
           claims the key first, and it has no idea the cursor has stepped out of its content onto the bar, so
           it swallowed OK there. The bar belongs to the nav, not to the page: while the cursor is on a bar
           tile the page's handler is not asked at all, and the nav's own select runs the button. */
        var curTile = this.current();
        var onBar = false;
        try { onBar = !!(curTile && curTile.closest && curTile.closest(".ah-nav, .ah-top")); } catch (eBar) {}
        if (!onBar && this.onKey && this.onKey(code, e) === true) { e.preventDefault(); return; }
        /* 14 Dec 2026 (owner's decision, ب): the bar is the last row on every screen, so Down on it went
           nowhere (measured on Settings: Down on «الرئيسية» in the bar moved nothing, while Up reached the
           last section). Down on a bar tile comes back to the screen's first tile now - the same rule the
           last content tile already follows into the bar. The page's own handler stays out of it: while the
           cursor is on the bar the bar owns the keys. */
        if (onBar && code === KEY.DOWN) {
            /* 14 Dec 2026 (independent checker, measured): on Home this landed on the radio line that sits
               ABOVE the top bar (y=1-2) - it is a content tile, but it is not the screen's first row. The
               target is the first content tile that starts below the top bar. */
            var topBottom = 0;
            try {
                var tops = this.tiles.length ? this.tiles[0].ownerDocument.querySelectorAll(".ah-top") : [];
                for (var tb2 = 0; tb2 < tops.length; tb2++) {
                    var tr = tops[tb2].getBoundingClientRect();
                    if (tr.height > 0) topBottom = Math.max(topBottom, tr.bottom);
                }
            } catch (eTb) { topBottom = 0; }
            var firstContent = -1;
            for (var fc = 0; fc < this.tiles.length; fc++) {
                var t2 = this.tiles[fc], inBar = false, r2 = null;
                try { inBar = !!(t2 && t2.closest && t2.closest(".ah-nav, .ah-top")); } catch (eFc) { inBar = false; }
                if (inBar || !t2) continue;
                try { r2 = t2.getBoundingClientRect(); } catch (eR2) { r2 = null; }
                if (!r2 || r2.height <= 0) continue;
                if (topBottom && r2.top < topBottom - 2) continue;   /* above the top bar: not the first row */
                firstContent = fc;
                break;
            }
            if (firstContent >= 0) { this.focus(firstContent); if (global.APL.sound) global.APL.sound.tick(); e.preventDefault(); return; }
        }
        /* Left/Right on the bar walk the bar and never step into the page. Measured on Settings before this:
           Left or Right from «الرئيسية» in the bar jumped to the last section of the list, because the
           geometry picked the nearest tile anywhere on the screen. The bar is one row, so its own order is
           the answer; the DOM order runs with the reading direction (RTL: index+1 is to the LEFT). */
        /* a screen may say where Up from the bar should land. Settings needs it: in English and French the
           tile directly above the bar is a settings row, so Up from «Home» in the bar landed on a row
           instead of the last section (measured en/fr, 1080 and 720). */
        if (onBar && code === KEY.UP && typeof this.barUpTarget === "function") {
            var upTo = -1;
            try { upTo = this.barUpTarget(); } catch (eUp) { upTo = -1; }
            if (typeof upTo === "number" && upTo >= 0) { this.focus(upTo); if (global.APL.sound) global.APL.sound.tick(); e.preventDefault(); return; }
        }
        if (onBar && (code === KEY.LEFT || code === KEY.RIGHT)) {
            var rtl = false;
            try { rtl = (global.document.documentElement.getAttribute("dir") || "").toLowerCase() === "rtl"; } catch (eRtl) { rtl = false; }
            var step = (code === KEY.LEFT) ? (rtl ? 1 : -1) : (rtl ? -1 : 1);
            var j = this.index + step;
            var isBarTile = false;
            /* 14 Dec 2026 (independent checker, measured): from the last bar item one more Left/Right landed on
               «خيارات» in the TOP bar (y=70) and, on the prayer page, inside the page again - the test called
               both .ah-nav and .ah-top a bar. Only the bottom bar is walked here. */
            try { isBarTile = !!(this.tiles[j] && this.tiles[j].closest && this.tiles[j].closest(".ah-nav")); } catch (eJ) { isBarTile = false; }
            if (isBarTile) { this.focus(j); if (global.APL.sound) global.APL.sound.tick(); }
            else if (global.APL.sound) global.APL.sound.edge();
            e.preventDefault();
            return;
        }
        /* v8.9.108 (review 1): the guard is per screen and per item. One module-wide stamp let an OK on one screen
           swallow the next OK on another screen within 180 ms, and screens with a long press - the Home tiles,
           where the double activation was actually reported - were left out of the guard entirely. */
        /* v8.9.108 (audit): holding OK on an item with no long-press action used to run its action again on every key
           repeat (the 180 ms guard below lets a repeat through once it is slower than that). A key the remote marks as
           a repeat of an OK that already acted is ignored; a real new press (repeat false) always counts. */
        if (code === KEY.ENTER) {
            if (!e.repeat) this._enterActed = false;
            else if (this._enterActed) { e.preventDefault(); return; }
        }
        if (code === KEY.ENTER) {
            var nowMs = Date.now();
            if (this._enterAt && nowMs - this._enterAt < 180 && this._enterIdx === this.index) { e.preventDefault(); return; }
            this._enterAt = nowMs; this._enterIdx = this.index;
        }
        switch (code) {
            case KEY.LEFT:  this.move("left");  break;
            case KEY.RIGHT: this.move("right"); break;
            case KEY.UP:    this.move("up");    break;
            case KEY.DOWN:  this.move("down");  break;
            case KEY.ENTER:
                if (this.onLongPress) { this.holdStart(); this._enterActed = !this._hold; break; }
                this.press();
                this._enterActed = true;
                break;
            case KEY.MEDIA_PLAY:
                this.press();
                break;
            case KEY.RETURN:
            case KEY.ESC:
            case KEY.BACKSPACE:
                if (global.APL.sound && global.APL.sound.back) global.APL.sound.back();
                this.onBack(code);
                break;
            default: return;
        }
        e.preventDefault();
    };

    /* ---------- screen stack ---------- */
    var stack = [];
    var hotkeys = [];

    /* 12 Dec 2026 (the bug the owner could feel: «التحكم مش شغال»). A screen that closes without popping its
       nav leaves it on top of the stack, and its tiles go with the screen's DOM. Every key then goes to a nav
       whose tiles are not in the document: the ring is removed from the tile it used to be on and put on a
       node nobody can see, so the cursor vanishes and the screen looks dead. Measured on the built Home: the
       nav taking the keys had 10 tiles and 0 of them connected. A nav with no connected tile cannot be the
       one the viewer is looking at, so it is taken off the stack here - and the nav below gets its ring back
       if the screen has none. */
    function top() {
        while (stack.length > 1) {
            var n = stack[stack.length - 1], live = false, real = false;
            /* 12 Dec 2026 (Gemini): a nav whose screen is no longer rendered is a dead nav - it keeps
               taking the remote's keys and can put the ring back on a screen nobody can see. Measured
               after opening and closing the adhkar and the hadith: the stack stayed at 2 with one screen
               open. offsetParent is null for anything display:none, and it costs one property read. */
            try {
                /* 14 Dec 2026 (measured on the tasbih): offsetParent is null for a POSITION:FIXED root as well as
                   for a display:none one, so a fixed overlay's Nav was popped the moment it was pushed and
                   APL.topNav() went on answering with the Home Screen's Nav - fifteen tiles, all 0x0. What
                   decides "dead" is whether the root is rendered at all: a hidden element has no client rects,
                   a fixed one has its own. */
                if (n && n.root && n.root.offsetParent === null) {
                    var rects = 0;
                    try { rects = n.root.getClientRects ? n.root.getClientRects().length : 0; } catch (eRC) { rects = 0; }
                    if (!rects) { stack.pop(); continue; }
                }
            } catch (eHidden) {}
            if (!n || !n.tiles || !n.tiles.length) break;
            for (var i = 0; i < n.tiles.length; i++) {
                var tl0 = n.tiles[i];
                if (!tl0) continue;
                if (typeof tl0.isConnected === "boolean") real = true;   /* a real element, not a test stub */
                if (tl0.isConnected) { live = true; break; }
            }
            if (live || !real) break;   /* a live tile, or tiles that are not elements at all: leave the stack alone */
            stack.pop();
            var below = stack[stack.length - 1];
            try {
                if (below && below.tiles && below.tiles.length && !document.querySelector(".is-focused")) {
                    below.focus(Math.min(below.index >= 0 ? below.index : 0, below.tiles.length - 1));
                }
            } catch (eR) {}
        }
        return stack[stack.length - 1] || null;
    }

    function pushNav(nav) {
        clearBackMark();
        /* 12 Dec 2026 (measured): a long press sets swallowEnter so the release does not count as a fresh
           OK on the SAME screen - but the long press is usually what opens the next screen, and there the
           first OK within 450 ms was swallowed too: the viewer pressed OK on the page he had just opened
           and nothing happened. A new screen starts with a clean key state. */
        swallowEnter = 0;
        var prevNav = top();
        /* 14 Dec 2026 (owner, measured): this block needed prevNav.root, and the Home's own nav has none (root is
           null), so every page opened from a Home tile recorded no opener at all and Back fell through to
           focusGuard - which rings whatever sits at the Home nav's index. Measured before the fix: «Écouter»
           (x=530) -> Back -> «Mushaf» (x=378). The root is now optional. */
        if (prevNav) {
            var curF = prevNav.root && prevNav.root.querySelector ? prevNav.root.querySelector(".is-focused") : null;
            /* 14 Dec 2026 (owner, measured): a screen that rings its own first tile while it builds does it before
               it pushes its Nav, so the ring was already off this screen here and no opener was recorded - Back
               from the listening page landed on «Mushaf», one tile off the «Écouter» tile that was pressed. The
               nav's own memory of the last tile it ringed is the opener in that case. */
            if (!curF) {
                try {
                    var lr = prevNav.__lastRing;
                    if (lr && lr.isConnected && (!prevNav.root || !prevNav.root.contains || prevNav.root.contains(lr))) curF = lr;
                } catch (eLR) {}
            }
            if (curF) {
                var par = curF.parentNode;
                var idx = par ? Array.prototype.indexOf.call(par.children, curF) : 0;
                /* the opener is held by element, and by its stable key for the case where the screen underneath
                   rebuilt that row while the page was open and the element is no longer in the document */
                var rk = "";
                try { rk = curF.getAttribute("data-hsrow") || curF.getAttribute("data-key") || curF.id || ""; } catch (eRK) {}
                nav.__ret = { el: curF, parent: par, idx: idx, key: rk };
            }
        }
        var i = stack.indexOf(nav);
        if (i !== -1) stack.splice(i, 1);
        stack.push(nav);
        /* 14 Dec 2026 (owner, measured): the radio, the calculator, the complaint form, the sahaba list and the
           tasks page all set their focus while the screen was still hidden, and setFocus() refuses a covered
           Home - so each of them opened with the document's only ring on the Home hero, hidden at 0,0, and
           nothing on the screen in front of the viewer. Measured before the fix on all five: 1 ring, the Home
           hero. By the time a screen pushes its Nav the screen is visible, so this is the point where the ring
           can be put on the tile the screen itself already chose - and only when the screen has no ring yet,
           so a screen that focused correctly is left alone. */
        try {
            /* 14 Dec 2026 (measured on the calculators): a Nav does not have to carry a root - the calculator's does
               not - and requiring one skipped this re-assert there, so the screen still opened with its ring left on
               the covered Home card (1 ring, the Home hero, 0x0). The tiles are the honest test for "does this screen
               already have a ring". */
            if (nav && nav.current && nav.focus) {
                var ringed = false;
                for (var ri = 0; nav.tiles && ri < nav.tiles.length; ri++) {
                    if (nav.tiles[ri] && nav.tiles[ri].classList && nav.tiles[ri].classList.contains("is-focused")) { ringed = true; break; }
                }
                if (nav.root && nav.root.querySelector(".is-focused")) ringed = true;
                if (!ringed) {
                    var c0 = nav.current();
                    var r0 = c0 && c0.getBoundingClientRect ? c0.getBoundingClientRect() : null;
                    if (c0 && r0 && r0.width > 0 && r0.height > 0) nav.focus(nav.index >= 0 ? nav.index : 0);
                }
            }
        } catch (eRing) {}
    }
    function popNav(nav) {
        var i = stack.indexOf(nav);
        if (i !== -1) stack.splice(i, 1);
        if (nav && nav.cancelHold) nav.cancelHold();
        /* 12 Dec 2026: a closed page keeps its DOM, so its ring stayed on a tile nobody can see - the screen
           underneath then looked dead until the next arrow press. Measured: after RETURN from the Prayer page
           the only open screen was the Home, and the ring was still on the prayer page's hero (862x411,
           offsetParent not null, because the page is hidden by its own opacity/transform). The ring comes off
           the closed nav's tiles here; the focusGuard below then puts it on whatever is now on top. */
        try {
            var tks = (nav && nav.tiles) || [];
            for (var k = 0; k < tks.length; k++) { if (tks[k] && tks[k].classList) tks[k].classList.remove("is-focused"); }
        } catch (eC) {}
        try { if (global.APL && global.APL.lifecycle) global.APL.lifecycle.navClosed(nav); } catch (e) {}

        var ret = nav ? nav.__ret : null;
        if (ret) {
            var returningTo = top();
            global.requestAnimationFrame(function () {
                var targetNav = top();
                /* The opener belongs to the screen exposed by this pop, not
                   to a different screen pushed before this frame ran. */
                if (!targetNav || targetNav !== returningTo) return;
                if (ret.el && ret.el.offsetParent !== null) {
                    if (targetNav.setFocus) targetNav.setFocus(ret.el);
                    else {
                        var old = targetNav.root ? targetNav.root.querySelector(".is-focused") : null;
                        if (old) old.classList.remove("is-focused");
                        ret.el.classList.add("is-focused");
                    }
                } else if (ret.key && targetNav.root && targetNav.root.querySelector) {
                    /* the row was rebuilt under the open page: put the ring on the tile with the same key, not on
                       whatever slid into the old index */
                    var byK = null;
                    try { byK = targetNav.root.querySelector('[data-hsrow="' + ret.key + '"]') || (targetNav.root.querySelector("#" + ret.key)); } catch (eBK) {}
                    if (byK) { if (targetNav.setFocus) targetNav.setFocus(byK); else byK.classList.add("is-focused"); }
                    else focusGuard(targetNav);
                } else if (ret.parent && ret.parent.children && ret.parent.children.length) {
                    var safeIdx = Math.min(ret.idx, ret.parent.children.length - 1);
                    var fallback = ret.parent.children[safeIdx];
                    if (fallback) {
                        if (targetNav.setFocus) targetNav.setFocus(fallback);
                        else fallback.classList.add("is-focused");
                    }
                } else {
                    focusGuard(targetNav);
                }
            });
        } else {
            global.requestAnimationFrame(function () {
                var targetNav = top();
                if (targetNav) focusGuard(targetNav);
            });
        }

        // v1.99.0: a page or panel closed (Back): the Home Screen cards show the right time at once
        try { if (global.APL && global.APL.refreshWidgets) global.setTimeout(function () { global.APL.refreshWidgets(false); }, 0); } catch (e) {}
    }

    /* v8.7.6: Remote key acceleration for long list navigation (Quran, Hekam) */
    function keyAccel(onMove) {
        var last = 0, key = 0, held = 0, pending = 0, dir = 0, raf = 0, t0 = 0;
        function flush() {
            raf = 0;
            if (!pending) return;
            var n = pending;
            pending = 0;
            onMove(dir, n);
        }
        return {
            down: function (code, d) {
                var now = Date.now(), rep = (code === key && now - last <= 150);
                held = rep ? held + 1 : 0;
                if (!rep) t0 = now;
                key = code;
                last = now;
                dir = d;
                var hold = now - t0;
                var step = held < 3 ? 1 : hold < 1000 ? 2 : hold < 2000 ? 4 : 8;
                pending += step;
                if (!raf) raf = global.requestAnimationFrame(flush);
            },
            up: function () {
                held = 0;
                key = 0;
            }
        };
    }

    /* v8.7.6: Focus Guard (Layer 1 safety net) — restores focus if .is-focused was lost or detached */
    function focusGuard(nav) {
        if (!nav) return;
        /* 12 Dec 2026: this returned early for any nav without a `root`, and the Home Screen's nav has none -
           so after a page or a menu closed, the Home came back with no ring at all. A nav's own tiles are
           enough to put the cursor back. */
        if (!nav.root) {
            var ft = null, tl = nav.tiles || [];
            for (var i = 0; i < tl.length; i++) {
                var t1 = tl[i];
                if (t1 && t1.classList && typeof t1.classList.contains === "function" && t1.classList.contains("is-focused") && onScreen(t1)) { ft = t1; break; }
            }
            if (ft) return;
            if (tl.length) {
                /* 12 Dec 2026 (infinall, on the engine): the restore accepted `isConnected` as proof that a
                   tile can take the cursor. "Still in the document" is not "on screen" - a tile inside a
                   closed drawer or a hidden page is connected and invisible, and the ring went to it.
                   The fallback now walks to the nearest tile that is really visible. */
                var start = Math.min(nav.index >= 0 ? nav.index : 0, tl.length - 1), pick = -1;
                for (var k = 0; k < tl.length; k++) {
                    var cand = tl[(start + k) % tl.length];
                    if (onScreen(cand)) { pick = (start + k) % tl.length; break; }
                }
                if (pick >= 0) {
                    if (nav.setFocus) nav.setFocus(tl[pick]);
                    else if (nav.focus) nav.focus(pick);
                    else tl[pick].classList.add("is-focused");
                }
            }
            return;
        }
        var f = nav.root.querySelector(".is-focused");
        if (f && onScreen(f)) return;
        /* 12 Dec 2026 (infinall): the first candidate was whatever the selector matched first in the
           root, and setFocus ran without asking whether that candidate's container is open. A page with a
           closed drawer or a hidden panel above its content therefore put the ring somewhere nobody can
           see. Candidates are checked one by one and the first visible one wins. */
        var cands = nav.root.querySelectorAll(nav.focusSelector || "[data-focusable], .pw-btn, .aplx-card, .qa-pill, .dock__item, .tile, button");
        for (var c = 0; c < cands.length; c++) {
            if (!onScreen(cands[c])) continue;
            if (nav.setFocus) nav.setFocus(cands[c]);
            else cands[c].classList.add("is-focused");
            return;
        }
    }
    /* a real visibility test: in the document, laid out, and with a box on screen */
    function onScreen(el) {
        if (!el || !el.isConnected) return false;
        if (el.offsetParent === null) {
            /* a fixed-position element has no offsetParent and is still on screen */
            var p = global.getComputedStyle ? global.getComputedStyle(el).position : "";
            if (p !== "fixed") return false;
        }
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    }

    /* ---------- Samsung's EXIT key ----------
       The remote's EXIT key arrives as code 10182, and Samsung's rule for it is: close the app and put
       the screen back on the broadcasting channel. It is handled here, in the one key path every screen
       goes through, before the repeat filter and before any screen's own keys, so it works on every
       screen and even while a field is being typed in. tvinputdevice delivers the key only because
       system.js registers "Exit" with the other remote keys (registerKeys). */
    function exitApp() {
        var how = "";
        try {
            var app = global.tizen && global.tizen.application ? global.tizen.application.getCurrentApplication() : null;
            if (app && typeof app.exit === "function") { app.exit(); how = "exit"; }
        } catch (e) { how = ""; }
        if (!how) { try { global.close(); how = "close"; } catch (e2) {} }
        return how;
    }

    function navKeyDown(e) {
        /* The EXIT key leaves the app from any screen, before anything else can take the key. */
        if (e.keyCode === KEY.EXIT) {
            e.preventDefault();
            exitApp();
            return;
        }
        // Typing in a field (a profile's name): the keys go to the field
        var ae = document.activeElement;
        if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
            /* 12 Dec 2026 (Claude #24, Gemini, Arena - three independent reports): there is no pointer on
               a television, so the remote's back key is the only way out of a field, and it was swallowed
               here with every other key. The viewer typed a name and the app was closed over him until
               EXIT. Back leaves the field; so do the vertical arrows, except on a number field, where up
               and down are how the value changes. Letters and digits still go to the field. */
            /* 12 Dec 2026 (measured, and it cost the viewer his typing): the vertical arrows blurred a
               text field on purpose, and a field that blurs is a field that closes - the profile name box
               saves/closes 250 ms after blur, so an arrow thrown the prompt away mid-name. Only Back
               leaves a field now; the arrows do nothing inside it, which is what a text field should do
               with up and down anyway. */
            var k = e.keyCode;
            var leaves = (k === KEY.RETURN || k === KEY.ESC);
            if (leaves) {
                try { ae.blur(); } catch (eBlur) {}
                e.preventDefault();
                return;
            }
            return;
        }
        /* design round 25 (Muse 15): the four colour keys did nothing at all. One meaning on every
           screen: red is back one step, green is the Home Screen, yellow is the tasbih, blue is the
           short «أزرار الريموت» screen. */
        if (e.keyCode === KEY.RED || e.keyCode === KEY.GREEN || e.keyCode === KEY.YELLOW || e.keyCode === KEY.BLUE) {
            e.preventDefault();
            try {
                if (e.keyCode === KEY.RED) {
                    /* Back's own call. The panel reads the press first: two reds open it, and on the Home
                       Screen red is only counted - it does not close the app the way Back does. */
                    var tRed = top();
                    markBack();
                    var redAct = function () {
                        if (tRed && tRed.handleKey) tRed.handleKey({ keyCode: KEY.RETURN, timeStamp: e.timeStamp || 0,
                            preventDefault: function () {}, stopPropagation: function () {}, stopImmediatePropagation: function () {} });
                    };
                    /* 12 Dec 2026 (owner): the tasbih reads red first too - two reds open its measuring
                       box (the panel's own gesture, since a .wgt has no address bar for ?diag=1) and one
                       red is still «back», one window later. */
                    var redConsumed = false;
                    try { if (global.APL.tasbih && global.APL.tasbih.redPress) redConsumed = !!global.APL.tasbih.redPress(); } catch (eT) {}
                    if (!redConsumed && !(global.APL.diagScreen && global.APL.diagScreen.redPress())) redAct();
                } else if (e.keyCode === KEY.GREEN) {
                    if (global.APL && global.APL.abrarHome && global.APL.abrarHome.open) global.APL.abrarHome.open();
                } else if (e.keyCode === KEY.YELLOW) {
                    if (global.APL && global.APL.openTasbih) global.APL.openTasbih();
                } else if (global.APL && global.APL.remoteHelp) {
                    global.APL.remoteHelp.open();
                }
            } catch (eC) {}
            return;
        }
        // OK keeps its own tracking: the long press. Settings and Prayer
        // have deterministic list/grid handlers; let their physical arrows
        // through even when the TV reports a rapid synthetic key-up/key-down.
        var activeNav = top();
        var rawArrow = !!(activeNav && activeNav.rawArrowKeys && isArrow(e.keyCode));
        if (e.keyCode !== KEY.ENTER && !rawArrow && !counts(e)) { e.preventDefault(); return; }
        if (e.keyCode === KEY.ENTER && swallowEnter) {
            // OK still held after the menu opened: nothing is activated.
            if (Date.now() - swallowEnter < 450) { swallowEnter = Date.now(); e.preventDefault(); return; }
            swallowEnter = 0;
        }
        if (global.APL.onAnyKey) global.APL.onAnyKey(e);
        for (var i = 0; i < hotkeys.length; i++) {
            if (hotkeys[i](e.keyCode, e) === true) { e.preventDefault(); return; }
        }
        var t = activeNav || top();
        if (t) {
            focusGuard(t);
            if (e.keyCode === KEY.RETURN) markBack();
            t.handleKey(e);
        }
        /* 12 Dec 2026: a key can close a menu or a page, and the ring goes with it - the screen underneath
           then had no cursor at all until the next press. One check on the next frame, only when the
           document carries no ring, puts it back on whatever is on top. */
        function ringBack() {
            try { if (!document.querySelector(".is-focused")) { var tt = top(); if (tt) focusGuard(tt); } } catch (eF) {}
        }
        if (global.requestAnimationFrame) global.requestAnimationFrame(ringBack);
        /* a menu that closes with a 220-300 ms animation is still in the document on the next frame, so the
           ring can land on it and leave with it. One more check after the animation's own time. */
        global.setTimeout(ringBack, 420);
    }
    var timedNavKey = null;
    global.addEventListener("keydown", function (e) {
        var diag = global.APL.diagScreen;
        if (diag && !timedNavKey) timedNavKey = diag.wrapKey(navKeyDown, "remote");
        return (timedNavKey || navKeyDown)(e);
    }, false);

    global.addEventListener("keyup", function (e) {
        if (e.keyCode === lastKey) releasedAt = e.timeStamp;
        if (e.keyCode !== KEY.ENTER) return;
        seenKeyUp = true;
        // After a long press, OK is ignored until it is really released
        if (swallowEnter && Date.now() - swallowEnter < 450) { swallowEnter = Date.now(); e.preventDefault(); return; }
        swallowEnter = 0;
        if (holding) { holding.holdRelease(); e.preventDefault(); }
    }, false);

    // Mouse (PC preview): right-click = long press.
    global.addEventListener("contextmenu", function (e) {
        var t = top();
        if (!t || !t.onLongPress || !t.tiles) return;   /* a screen made by hand (Quran audio) has no tiles */
        for (var el = e.target; el && el !== document; el = el.parentNode) {
            var idx = t.tiles.indexOf(el);
            if (idx !== -1) { e.preventDefault(); t.focus(idx); t.onLongPress(idx, el); return; }
        }
    }, false);

    // Mouse (PC preview only): click = focus + OK on the top screen.
    global.addEventListener("click", function (e) {
        var t = top();
        /* Error Log fix: a screen pushed as a plain object (the Quran audio page) has no tiles: every click used to throw
           "Cannot read property 'indexOf' of undefined". Nothing to focus there, so the click is left alone. */
        if (!t || !t.tiles || typeof t.tiles.indexOf !== "function") return;
        for (var el = e.target; el && el !== document; el = el.parentNode) {
            var idx = t.tiles.indexOf(el);
            if (idx !== -1) { t.focus(idx); t.onSelect(idx, el); return; }
        }
    }, false);

    Nav.prototype.attach = function () { pushNav(this); };

    global.APL = global.APL || {};
    global.APL.Nav = Nav;
    global.APL.KEY = KEY;
    global.APL.pushNav = pushNav;
    global.APL.popNav = popNav;
    /* the stack size, so "one Nav per open screen" is a number that can be measured instead of believed */
    global.APL.navStackSize = function () { top(); return stack.length; };
    global.APL.topNav = top;
    global.APL.exitApp = exitApp;
    global.APL.keyAccel = keyAccel;
    global.APL.addHotkey = function (fn) { hotkeys.push(fn); };

    /* v1.46 (owner 12 Dec 2026): «الحاسبات مش شغالة يمكن تكون بتفتح بالخلفية». Measured on the built app:
       the calc screen had .is-open and matched .ab-screen.is-open, but its computed opacity stayed 0 and
       visibility hidden while it was open - the 200ms transition never advanced, so the screen kept the
       state it had before the class went on. A screen that is open must BE open: the state is written
       inline as well, and cleared again when the screen closes. */
    global.APL.invalidateNavGeometry = function () {
        try { for (var i = 0; i < stack.length; i++) if (stack[i].invalidateGeometry) stack[i].invalidateGeometry(); } catch (e) {}
        /* 14 Dec 2026 (measured on the remote): this runs on every resize, and it cleared the ring of the
           screen on top without putting it back - Settings opened and lost its cursor about a quarter of a
           second later, so nothing looked focused and the first Down moved to the second section. The boxes
           are what is stale here, not the cursor: the top screen keeps its ring. */
        var keep = null;
        try { var t = top(); if (t && t.tiles && t.index >= 0) keep = { nav: t, i: t.index }; } catch (eT) {}
        clearRings();
        if (keep) { try { keep.nav.focus(keep.i); } catch (eF) {} }
    };
    try { global.addEventListener("resize", function () { global.APL.invalidateNavGeometry(); }); } catch (eR) {}
    /* v1.0.4 (owner 13 Dec 2026, a TV showing the whole app inside a small card at the top-left): a Tizen
       window can change size WITHOUT a resize event - the preview card the TV draws while an app starts is
       exactly that - and every screen computes its scale from innerWidth once, when it is built. So the
       screens were left at the preview's scale. One synthetic resize covers them all: the screens already
       listen for it, and this only makes it fire when the document box changes, when the app becomes
       visible again, and on the first frames after start. */
    (function () {
        function refit() { try { global.dispatchEvent(new Event("resize")); } catch (e1) {} }
        try { document.addEventListener("visibilitychange", function () { if (!document.hidden) refit(); }); } catch (e2) {}
        try { if (global.ResizeObserver) new global.ResizeObserver(refit).observe(document.documentElement); } catch (e3) {}
        [0, 250, 900, 2500].forEach(function (ms) { try { global.setTimeout(refit, ms); } catch (e4) {} });
    })();
    /* 12 Dec 2026 (Muse, measured): the home screen stayed composed under every sub-screen - .ah-hero
       1760x260, .ah-times 1760x136, .ah-wis and .ah-go - with .ah-hero still carrying is-focused while the
       calculators were on screen. Every frame on every screen was paying for a blurred, shadowed card under
       the screen the viewer is looking at. The home is taken out of layout while another screen is open and
       put back when the last one closes. display, not visibility: only display stops the compositing. */
    function homeScreenEl() {
        try { return global.document.querySelector(".ab-screen--home"); } catch (e) { return null; }
    }
    /* the home screen carries is-open too, so it must not count as "another screen is open" -
       measured: with the plain query the home stayed display:none after BACK and the set went blank */
    /* 12 Dec 2026 (client: «خلي المصحف يفتح بشاشة كاملة زي صلاة لانشر»): the home must be gone whenever
       anything else owns the screen - an .ab-screen, or one of the launcher's own windows, which announce
       themselves with a body class (has-quran for the mushaf, tb-modal for the tasbih, has-settings,
       has-cc, has-search, the blackout and the mihrab). Measured: after BACK from the mushaf the home
       stayed display:none, because the mushaf's close path never called hideScreen - so the rule cannot
       hang on the callers any more; it is read off the body and re-applied whenever that changes. */
    var HOME_AWAY = /(^|\s)(has-quran|has-aplpage|has-settings|has-cc|has-search|has-blackout|blackout-active|mihrab-active|screensaver-active|tb-modal)(\s|$)/;
    function syncHome() {
        try {
            var home = homeScreenEl();
            if (!home) return;
            var away = HOME_AWAY.test(String(global.document.body.className || "")) ||
                       !!global.document.querySelector(".ab-screen.is-open:not(.ab-screen--home)");
            var want = away ? "none" : "";
            if (home.style.display !== want) home.style.display = want;
        } catch (eSync) {}
    }
    global.APL.syncHome = syncHome;
    try {
        if (global.MutationObserver && global.document.body) {
            new global.MutationObserver(syncHome).observe(global.document.body, { attributes: true, attributeFilter: ["class"] });
        }
    } catch (eObs) {}

    function anyScreenOpen() {
        try {
            var all = global.document.querySelectorAll(".ab-screen.is-open"), home = homeScreenEl(), i;
            for (i = 0; i < all.length; i++) if (all[i] !== home) return true;
            return false;
        } catch (e) { return true; }
    }
    /* 14 Dec 2026 (owner): a closed screen kept the white «you are here» pill on its own bar, so the
       document held two .is-current elements - the visible bar's and the hidden screen's. Any count or
       rule that reads .is-current saw two answers. The mark is taken off the bar while its screen is
       closed and put back, by position, when the screen opens again. */
    function dropCurrent(root) {
        try {
            var els = root.querySelectorAll(".is-current");
            var idx = [];
            for (var i = 0; i < els.length; i++) {
                var list = els[i].parentNode ? els[i].parentNode.children : null;
                idx.push(list ? Array.prototype.indexOf.call(list, els[i]) : -1);
                els[i].classList.remove("is-current");
            }
            root.__curIdx = idx;
        } catch (e) {}
    }
    function restoreCurrent(root) {
        try {
            var idx = root.__curIdx || [], i;
            for (i = 0; i < idx.length; i++) {
                var els = root.querySelectorAll(".ah-nav");
                for (var b = 0; b < els.length; b++) {
                    var it = els[b].children[idx[i]];
                    if (it && it.classList) it.classList.add("is-current");
                }
            }
            root.__curIdx = null;
        } catch (e) {}
    }
    /* 14 Dec 2026: a window that brings its own bars (the tasbih) is not a screen, so the marks on the
       screens under it were never dropped - measured two .is-current in the document, one on Home's hidden
       bar. These two are the same helpers showScreen/hideScreen use, published for that case. */
    global.APL.dropScreenCurrent = function (root) { try { dropCurrent(root); } catch (e) {} };
    global.APL.restoreScreenCurrent = function (root) { try { restoreCurrent(root); } catch (e) {} };
    global.APL.showScreen = function (root, fresh) {
        if (!root) return root;
        try { restoreCurrent(root); } catch (eC) {}
        /* the bar declares its current item while the screen is built hidden; the pill is painted only
           now that the screen is really opening */
        try {
            var decl = root.querySelectorAll("[data-current]");
            for (var di = 0; di < decl.length; di++) decl[di].classList.add("is-current");
        } catch (eDc) {}
        /* every screen that is not open loses the pill, so the document holds exactly one .is-current:
           the one on the screen the viewer is looking at */
        try {
            var closed = document.querySelectorAll(".ab-screen");
            for (var ci = 0; ci < closed.length; ci++) if (closed[ci] !== root) dropCurrent(closed[ci]);
        } catch (eCl) {}
        global.APL.invalidateNavGeometry();
        if (fresh === true) root.style.transition = "none";
        try { root.classList.add("is-open"); } catch (e) {}
        try { syncHome(); } catch (eH) {}
        try {
            /* 12 Dec 2026 (Gemini): forcing one reflow between the class and the inline state is what makes
               the swap land on Chromium 85 without having to disable the transition for good. */
            if (fresh !== true) void root.offsetHeight;
            /* the transition is what left the screen at its old state: with it on, the computed opacity
               stayed 0 and visibility hidden for as long as the screen was open. The open state is not
               animated - it is applied - but the transition is put back on the next frame, because a
               screen that keeps transition:none also kills every animation inside it (a sub-window, a
               menu) and fights the apl-back class. */
            root.style.transition = "none";
            root.style.opacity = "1";
            root.style.visibility = "visible";
            root.style.transform = "none";
            root.style.pointerEvents = "auto";
            if (global.requestAnimationFrame) {
                global.requestAnimationFrame(function () { try { root.style.transition = ""; } catch (eT) {} });
            }
        } catch (e2) {}
        /* 14 Dec 2026 (owner, measured on the radio, the calculator, the complaint form, the sahaba list and
           the tasks page): every one of them called nav.focus() BEFORE this function made the screen visible,
           and setFocus() above refuses a Home tile while the Home is covered - so the screen opened with the
           only ring in the document still painted on the covered Home card (hidden at 0,0) and nothing at all
           on the screen the viewer was looking at. Measured before: 1 ring, the Home hero, on all five.
           The screen's own Nav has already chosen its tile by the time we get here, so one re-assert after
           the screen is really visible puts the ring where the screen meant it to be. */
        try {
            var tn = global.APL && global.APL.topNav ? global.APL.topNav() : null;
            var cur = tn && tn.current ? tn.current() : null;
            if (cur && root.contains && root.contains(cur) && tn.focus) {
                var mine = 0;
                var all = document.querySelectorAll ? document.querySelectorAll(".is-focused") : [];
                for (var fi = 0; fi < all.length; fi++) if (root.contains(all[fi])) mine++;
                if (!mine) tn.focus(tn.index >= 0 ? tn.index : 0);
            }
        } catch (eR) {}
        return root;
    };
    global.APL.hideScreen = function (root) {
        if (!root) return root;
        try { dropCurrent(root); } catch (eC) {}
        /* the screen underneath comes back: its own mark is painted again (a page that closes without
           going through showScreen left Home with no pill at all - measured 0) */
        try {
            var under = document.querySelectorAll(".ab-screen.is-open");
            for (var ui = 0; ui < under.length; ui++) if (under[ui] !== root) restoreCurrent(under[ui]);
        } catch (eUn) {}
        global.APL.invalidateNavGeometry();
        try { root.classList.remove("is-open"); } catch (e) {}
        try {
            /* 12 Dec 2026 (Gemini): a screen that closes without popNav leaves its Nav on the stack - it keeps
               taking the remote's keys and putting the ring back on a screen nobody can see. Measured this
               morning: ten tiles, none of them in the document, taking every key. The root cause is a close
               path that forgets popNav, so hideScreen pops it here whatever the caller did. */
            for (var si = stack.length - 1; si >= 0; si--) {
                if (stack[si] && stack[si].root === root) popNav(stack[si]);
            }
        } catch (ePop) {}
        try { syncHome(); } catch (eH2) {}
        try {
            root.style.transition = "";
            root.style.opacity = "";
            root.style.visibility = "";
            root.style.transform = "";
            root.style.pointerEvents = "";
        } catch (e2) {}
        return root;
    };

    /* v1.46 note: a cached-geometry / ring-variable version of focus() lived here for one round. Measured
       with the same 20-press probe on both trees it gave the same numbers (10 getBoundingClientRect reads,
       3 querySelectorAll), so the gain could not be shown and it was taken out again - a focus engine that
       might put the ring somewhere stale is worse than a slow one. */

    /* v1.46 (owner 12 Dec 2026): «ويدجات بتفتح تحت بعض زي الحديث فوق والراديو تحت».
       Every full screen added .is-open on itself and trusted whoever called it to have closed the one
       before. Opening from the bar, a widget, a menu or a remote key could leave two open at once, and
       the one underneath stayed painted. One register, and one call that closes everything except the
       screen that is opening - called at the top of each screen's own open(). */
    global.APL.screens = global.APL.screens || [];
    global.APL.registerScreen = function (name, api) {
        if (!name || !api) return api;
        for (var i = 0; i < global.APL.screens.length; i++) {
            if (global.APL.screens[i].name === name) { global.APL.screens[i].api = api; return api; }
        }
        global.APL.screens.push({ name: name, api: api });
        return api;
    };
    global.APL.screenIsOpen = function (name) {
        var list = global.APL.screens;
        for (var i = 0; i < list.length; i++) {
            if (list[i].name !== name) continue;
            try { return !!(list[i].api && list[i].api.isOpen && list[i].api.isOpen()); } catch (e) { return false; }
        }
        return false;
    };
    global.APL.closeScreens = function (except) {
        var list = global.APL.screens, closed = 0, i, a;
        for (i = 0; i < list.length; i++) {
            if (list[i].name === except) continue;
            a = list[i].api;
            try { if (a && a.close && a.isOpen && a.isOpen()) { a.close(); closed++; } } catch (e) {}
        }
        return closed;
    };

})(window);
