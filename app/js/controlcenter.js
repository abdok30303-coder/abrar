/* ============================================================
   controlcenter.js — Control Center in the style of tvOS 26 / 27.

   Glass tiles float at the top right, over the Home Screen:
     Sleep (large square) · Wi-Fi · Do Not Disturb
     Audio (sound output: screen, AirPods…) · Sleep Timer
     ○ Game Mode (direct)  ○ Accessibility  ○ AirPlay and iPhone  ○ Sources
     Brightness (real, through Vetro)
     Screen Saver · Settings
   "Audio" opens the list of outputs: the screen's speakers and paired
   Bluetooth devices (AirPods, headphones, speakers), connected with one
   click, and the search to pair new ones, right here.
   "AirPlay and iPhone" explains screen mirroring and the iPhone as a
   remote.

   Opening: Play/Pause, holding Home or the red button (C on the keyboard
   in the preview). Closing: the same button or Back.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL.sys, K = APL.KEY;
    var root, panel, timeEl, avatarEl, viewport, body, captionEl, nav;
    var items = [], view = "main", lastMainIndex = 2, scrollY = 0;
    var isOpen = false;

    var TIMERS = [0, 15, 30, 60, 90, 120];
    var ALL = APL.t("All Settings"), CNX = ALL + " › " + APL.t("Connection");

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    function samsung(path, hint) {
        return function () {
            sys.openSamsungSettings(path).then(function () {
                close();
                APL.toast(hint || APL.t("Samsung settings opened — {path}", { path: path }), true);
            }, function (e) { APL.toast(e.message); });
        };
    }
    function openSettings(section) { return function () { close(); APL.abrarSettings.open(); }; }

    /* ---------- Bluetooth (AirPods, headphones, speakers) ----------
       The screen has no BlueZ on D-Bus: the list, the search and pairing go through
       the Tizen API (tizen.bluetooth), the sound connection through Samsung's Bluetooth
       manager (root command through Vetro). */
    var keepFocus = false;   /* after an action: focus stays on the same row */
    var gameState = { on: false, pending: false, busy: false };
    function gameRefresh() {
        return sys.game.get().then(function (g) {
            gameState.on = g.on;
            gameState.pending = !!g.pending;
            if (isOpen && view === "main") refresh();
        }, function () {});
    }
    function gameToggle() {
        if (gameState.busy) return;
        gameState.busy = true;
        var want = !gameState.on;
        APL.toast(want ? APL.t("Turning on Game Mode…") : APL.t("Turning off Game Mode…"), true);
        sys.game.set(want).then(function (g) {
            gameState.busy = false;
            gameState.on = g.on;
            gameState.pending = !!g.pending;
            if (g.pending) APL.toast(APL.t("Game Mode requested: it will turn on as soon as you switch to HDMI or USB-C"), true);
            else APL.toast(g.on ? APL.t("Game Mode on") : APL.t("Game Mode off"), true);
            if (isOpen) refresh();
            // Game Mode has its own brightness: the slider picks up the screen's
            nav.tiles.forEach(function (t) {
                if (t._item.type === "backlight") sys.tvItem("backlight").then(function (m) { if (m && isOpen) drawBacklight(t, m.value, m); }, function () {});
            });
        }, function (e) {
            gameState.busy = false;
            APL.toast(e.message);
        });
    }

            /* ---------- views ---------- */
    /* v8.9.121: Adaptive Picture (the screen's own light sensor) from the Control Center, next to Search. Off by default: the
       screen's setting is only changed when the viewer asks. Everything here is bounded and quiet: if the screen or Vetro
       cannot answer, the tile says Unavailable and does nothing; a refused change leaves the tile showing what the screen
       really has, never what was asked for. */
    var ap = { known: false, on: false, busy: false, reading: false, at: 0 };
    function apRead() {
        var N = APL.sys && APL.sys.native;
        if (!N || !N.get) return Promise.resolve();
        return Promise.race([
            N.get("adaptive"),
            new Promise(function (ok) { setTimeout(function () { ok(undefined); }, 6000); })
        ]).then(function (n) {
            if (n === undefined) { ap.known = false; return; }
            ap.known = true; ap.on = !!n;
        }, function () { ap.known = false; });
    }
    function apRefresh() {
        if (ap.busy || ap.reading) return;
        if (ap.known && Date.now() - ap.at < 30000) return;
        ap.reading = true;
        apRead().then(function () { ap.reading = false; ap.at = Date.now(); show("main"); });
    }
    function apToggle() {
        if (ap.busy) return;
        if (!ap.known) { try { APL.toast(APL.t("Unavailable"), true); } catch (e) {} return; }
        var want = ap.on ? 0 : 1;
        ap.busy = true; show("main");
        var N = APL.sys && APL.sys.native;
        var setP = (N && N.set) ? N.set("adaptive", want) : Promise.reject(new Error(APL.t("Unavailable")));
        Promise.race([setP, new Promise(function (ok, no) { setTimeout(function () { no(new Error(APL.t("Unavailable"))); }, 8000); })])
            .then(function () { return N.get("adaptive"); })
            .then(function (n) {
                ap.busy = false; ap.known = true; ap.on = !!n; ap.at = Date.now();
                if (ap.on && !APL.sys.pref("adaptiveHinted")) {
                    APL.sys.setPref("adaptiveHinted", true);
                    try { APL.toast(APL.t("Adaptive Picture adjusts the screen to the light in the room.")); } catch (e2) {}
                }
                show("main");
            }, function (e) {
                ap.busy = false; ap.at = 0;                 /* the next render re-reads the real state */
                try { APL.toast((e && e.message) || APL.t("Unavailable"), true); } catch (e3) {}
                show("main");
            });
    }

    function mainItems() {
        apRefresh();                      /* the screen's own value, read once when the panel opens */
        return [
            { cls: "big", icon: "power", title: APL.t("Sleep"),
              select: function () { sys.sleepNow().catch(function (e) { APL.toast(e.message); }); } },
            { cls: "pill", icon: "wifi", title: "Wi-Fi", tint: "#0a84ff",
              sub: function () { var n = sys.network(); return n.connected ? (n.type === "Wi-Fi" ? n.ssid : n.type) : APL.t("Disconnected"); },
              on: function () { return sys.network().connected; }, select: openSettings(APL.t("Connection")) },
            { cls: "pill", icon: "moon", title: APL.t("Do Not Disturb"), tint: "#5e5ce6",
              sub: function () { return sys.pref("dnd") ? APL.t("On") : APL.t("Off"); },
              on: function () { return sys.pref("dnd"); }, select: function () { sys.setPref("dnd", !sys.pref("dnd")); } },
            
            { cls: "round", icon: "gamepad", title: APL.t("Game Mode"), tint: "#30d158",
              sub: function () { return gameState.pending ? APL.t("When you switch to HDMI or USB-C") : gameState.on ? APL.t("On") : APL.t("Off"); },
              on: function () { return gameState.on; }, select: gameToggle },
            { cls: "round", icon: "access", title: APL.t("Accessibility"), select: openSettings(APL.t("General & Privacy")) },
            { cls: "round", icon: "source", title: "Sources", select: function () { close(); APL.openSources(); } },
            { cls: "slider", type: "backlight", icon: "sun", title: APL.t("Brightness") },
            { cls: "pill", icon: "airplayAudio", title: APL.t("Quran Radio"), tint: "#0f8a5f",
              sub: function () { return APL.radio && APL.radio.isPlaying() ? APL.t("Playing") : APL.t("Stopped"); },
              on: function () { return !!(APL.radio && APL.radio.isPlaying()); },
              select: function () {
                  if (!APL.radio) return;
                  APL.radio.toggle().then(function () { show("main"); }, function (e) { APL.toast(e.message); });
              } },
            /* v8.9.108 (review 12/51): the panel said nothing about the next prayer. A pill like the Tasks one:
               the name and what is left, and OK opens the prayer page. */
            { cls: "pill", icon: "mosque", title: APL.t("Next prayer"), tint: "#e0b45c",
              /* the pill's sub line is one short line: the name and the clock time (the countdown is on the Home widget) */
              sub: function () {
                  var n = APL.prayer && APL.prayer.next ? APL.prayer.next() : null;
                  if (!n) return APL.t("No data");
                  var hm = APL.prayer && APL.prayer.hhmm ? APL.prayer.hhmm(n.time) : n.time;
                  return n.name + " · " + hm;
              },
              on: function () { return !!(APL.prayer && APL.prayer.next && APL.prayer.next()); },
              select: function () { close(); if (APL.prayerPage && APL.prayerPage.open) APL.prayerPage.open(); } },
            { cls: "pill", icon: "timer", title: APL.t("Tasks"), tint: "#2563eb",
              sub: function () {
                  var nx = APL.tasks && APL.tasks.next();
                  if (nx) return APL.tasks.left(nx.ms);
                  var msd = APL.tasks && APL.tasks.missed ? APL.tasks.missed() : null;
                  return msd ? APL.t("missed its time") : APL.t("Add Task");
              },
              on: function () { return !!(APL.tasks && APL.tasks.next()); },
              select: function () { close(); if (APL.tasksPage) APL.tasksPage.open(); } },
            { cls: "pill", icon: "photo", title: APL.t("Screensaver"), sub: function () { return APL.t("Start"); },
              select: function () { close(); if (APL.screensaver) APL.screensaver.start(); } },
            { cls: "pill", icon: "gear", title: APL.t("Settings"), sub: function () { return APL.t("All settings"); },
              select: openSettings() },
            { cls: "pill", icon: "eye", title: APL.t("Adaptive Picture"), tint: "#0a84ff",
              sub: function () { return ap.busy ? APL.t("Applying…") : !ap.known ? APL.t("Unavailable") : ap.on ? APL.t("On") : APL.t("Off"); },
              on: function () { return !!(ap.known && ap.on); },
              select: apToggle }
        ];
    }

                function show(v) {
        if (view === "main") lastMainIndex = nav.index;
        view = v;
        render();
    }

    /* ---------- rendering ---------- */
    /* A tile's content is written without touching its glass. innerHTML also wiped
       the pane glass.js lays in each tile, and the Control Center redraws every
       tile every 15 s and after each OK: all the buttons showed their plain fill
       until their panes came back, half a second on the M8. Content that has not
       changed is not written at all. */
    function fill(t, html) {
        if (t.__html === html) return;
        t.__html = html;
        var panes = [], i;
        for (i = 0; i < t.children.length; i++) {
            if (t.children[i].classList.contains("cg__glass")) panes.push(t.children[i]);
        }
        t.innerHTML = html;
        for (i = panes.length - 1; i >= 0; i--) t.insertBefore(panes[i], t.firstChild);
    }

    function esc(v) { return String(v === null || v === undefined ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

    function draw(it, t) {
        if (it.cls === "avatar") return;
        var on = it.on && it.on();
        t.classList.toggle("is-on", !!on);
        if (it.on) t.setAttribute("aria-pressed", on ? "true" : "false");   /* v8.9.108 (Voice Guide): the state in words for a screen reader */
        if (it.tint) t.style.setProperty("--tint", it.tint);
        if (it.cls === "slider") { drawBacklight(t, null, null); return; }
        /* v8.9.108 (audit A12): a circle that has an on/off state says it in words too; before this the
           Game Mode tile carried its "On"/"Off" in it.sub and draw() dropped it, so the state was colour only. */
        if (it.cls === "round") {
            fill(t, APL.icon(it.icon, 44, 1.9) + (it.on ? '<span class="cc__state">' + esc(it.on() ? APL.t("On") : APL.t("Off")) + "</span>" : ""));
            return;
        }
        if (it.cls === "big") {
            fill(t, '<span class="cc__bigico">' + APL.icon(it.icon, 92, 1.7) + '</span><span class="cc__title">' + esc(it.title) + '</span>');
            return;
        }
        var check = it.check ? '<span class="cc__check">' + (it.check() ? APL.icon("check", 30, 2.6) : "") + '</span>' : "";
        fill(t, '<span class="cc__ico">' + APL.icon(it.icon, it.cls === "row" ? 32 : 38, 2) + '</span>' +
            '<span class="cc__txt"><span class="cc__title">' + esc(it.title) + '</span>' +
            (it.sub ? '<span class="cc__sub">' + esc(it.sub()) + '</span>' : '') + '</span>' + check);
    }

    function drawBacklight(t, v, meta) {
        if (meta) { t.setAttribute("aria-valuemin", String(meta.min)); t.setAttribute("aria-valuemax", String(meta.max)); }
        if (v !== null && v !== undefined) { t.setAttribute("aria-valuenow", String(v)); t.setAttribute("aria-valuetext", String(v)); }
        var pct = (v === null || !meta) ? 0 : Math.round(100 * (v - meta.min) / Math.max(1, meta.max - meta.min));
        fill(t, '<span class="cc__ico">' + APL.icon("sun", 38, 2) + '</span>' +
            '<span class="cc__bar"><i style="width:' + pct + '%"></i></span>' +
            '<span class="cc__val">' + (v === null ? "—" : v) + '</span>');
    }

    function render() {
        var keep = nav.index;                  // Bluetooth search: the list grows, focus stays in place
        items = mainItems();
        body.innerHTML = "";
        body.className = "cc__body cc__body--" + view;
        scrollY = 0;
        body.style.transform = "translateY(0)";
        var focusables = [], rounds = null;
        captionEl = null;
        items.forEach(function (it) {
            if (it.cls === "head") {
                var h = el("div", "cc__sheethead", APL.icon("chevron", 30, 2.6) + "<span></span>");
                h.lastChild.textContent = it.title;
                body.appendChild(h);
                return;
            }
            if (it.cls === "section") {
                var s = el("div", "cc__section");
                s.textContent = it.title;
                body.appendChild(s);
                return;
            }
            var t = el("div", "cc__t cc__t--" + it.cls);
            t._item = it;
            /* v8.9.108 (Voice Guide): name and role for a screen reader (the circles have no visible label) */
            t.setAttribute("role", it.cls === "slider" ? "slider" : "button");
            t.setAttribute("aria-label", String(it.title || it.icon || ""));
            draw(it, t);
            if (it.cls === "round") {
                if (!rounds) { rounds = el("div", "cc__rounds"); body.appendChild(rounds); }
                if (it.start) rounds.style.justifyContent = "flex-start";      // Search sits at the left edge
                rounds.appendChild(t);
            } else {
                if (rounds && it.cls !== "round") {
                    captionEl = el("div", "cc__caption");
                    captionEl.__group = rounds;             // the circles this label names
                    body.appendChild(captionEl);
                    rounds = null;
                }
                body.appendChild(t);
            }
            focusables.push(t);
        });
        /* A row with one circle (Search sits on its own) does not need the height
           of a row of four: it stays the small button it was. */
        [].forEach.call(body.querySelectorAll(".cc__rounds"), function (r) {
            if (r.children.length === 1) r.classList.add("cc__rounds--solo");
        });
        /* A round row can be the last group (Search sits on its own): it needs
           its caption all the same, since the circles carry no label. */
        if (rounds) {
            captionEl = el("div", "cc__caption");
            captionEl.__group = rounds;
            body.appendChild(captionEl);
        }
        focusables.forEach(function (t) {
            if (t._item.type === "backlight") {
                sys.tvItem("backlight").then(function (m) {
                    if (m && isOpen) drawBacklight(t, m.target !== undefined ? m.target : m.value, m);
                }, function () {});
            }
        });
        if (view === "main") {
            // The avatar at the top right: the household's profiles
            avatarEl._item = { cls: "avatar", title: APL.t("Profiles"), select: function () { close(); if (APL.profilesUI) APL.profilesUI.open(); } };
            focusables.unshift(avatarEl);
        }
        nav.setTiles(focusables);
        var start = Math.min(lastMainIndex, focusables.length - 1);
        if (keepFocus) start = Math.min(keep || 0, focusables.length - 1);
        nav.focus(start);
        paintCaption(nav.current());
        /* The new tiles get their glass in this same frame: waiting for glass.js
           to notice them showed their plain fill for a moment as the panel opened. */
        if (APL.glass && APL.glass.paint) APL.glass.paint();
    }

    function captionOf(it) {
        if (!it || it.cls !== "round") return "";
        return it.sub ? it.title + " · " + it.sub() : it.title;
    }

    /* The round buttons carry no label of their own, so the row under them does.
       There is more than one round row (Game Mode… Sources, then Search), so the
       label is written on the caption that belongs to the focused circle's row
       and every other one is left empty. */
    function paintCaption(t) {
        var caps = body ? body.querySelectorAll(".cc__caption") : [], i, g;
        for (i = 0; i < caps.length; i++) {
            g = caps[i].__group;
            caps[i].textContent = (t && g && g.contains(t)) ? captionOf(t._item) : "";
        }
    }

    function refresh() {
        nav.tiles.forEach(function (t) { if (t._item.type !== "backlight") draw(t._item, t); });
        paintCaption(nav.current());
        var d = new Date(), h = d.getHours(), m = ((d.getMinutes()) < 10 ? "0" : "") + d.getMinutes();
        timeEl.textContent = sys.pref("clockFormat") === "24" ? ((h) < 10 ? "0" : "") + h + ":" + m : ((h % 12) || 12) + ":" + m;
        if (APL.profilesUI) APL.profilesUI.paint(avatarEl, sys.profiles.current());
    }

    function ensureVisible(t) {
        var view = (viewport && viewport.clientHeight ? viewport.clientHeight - 24 : 800), top = t.offsetTop, h = t.offsetHeight;
        if (top + scrollY < 0) scrollY = -top + 10;
        else if (top + h + scrollY > view) scrollY = view - top - h;
        body.style.transform = "translateY(" + scrollY + "px)";
    }

    function buildDom() {
        root = el("section", "cc");
        root.appendChild(el("div", "cc__dim"));
        panel = el("div", "cc__panel");
        var head = el("header", "cc__head");
        timeEl = el("div", "cc__time");
        var icons = el("div", "cc__heads");
        icons.appendChild(el("span", "cc__headico", APL.icon("sliders", 28, 2)));
        avatarEl = el("span", "cc__avatar");
        icons.appendChild(avatarEl);
        head.appendChild(timeEl); head.appendChild(icons);
        viewport = el("div", "cc__viewport");
        body = el("div", "cc__body");
        viewport.appendChild(body);
        panel.appendChild(head); panel.appendChild(viewport);
        root.appendChild(panel);
        document.body.appendChild(root);

        nav = new APL.Nav({
            rows: true,     /* v7.0.5: LEFT/RIGHT stay in the row (no diagonal jumps in the tile grid) */
            onFocus: function (i, t) {
                ensureVisible(t);
                paintCaption(t);
            },
            onSelect: function (i, t) {
                var it = t._item;
                if (it.type === "backlight") {
                    sys.tvItem("backlight").then(function (m) { if (!m || !m.writable) APL.toast(APL.t("Brightness unavailable right now")); },
                                                 function (e) { APL.toast(e.message); });
                    return;
                }
                if (it.select) it.select();
                if (isOpen && nav.tiles.indexOf(t) !== -1) refresh();
            },
            canHold: function (i) { var t = nav.tiles[i]; return !!(t && t._item && t._item.hold); },
            onLongPress: function (i, t) { if (t._item.hold) t._item.hold(); },
            onBack: function () {
                if (view !== "main") { view = "main"; render(); return; }
                close();
            },
            onKey: function (code) {
                var t = nav.current(), it = t && t._item;
                if (it && it.type === "backlight" && (code === K.LEFT || code === K.RIGHT)) {
                    sys.tvAdjust("backlight", code === K.RIGHT ? 2 : -2, function (v, meta) { drawBacklight(t, v, meta); })
                        .catch(function (e) { APL.toast(e.message); });
                    return true;
                }
                return false;
            }
        });
    }

    function open() {
        if (!root) buildDom();
        view = "main";
        /* v8.9.108 (audit): the place the viewer left is kept between openings (it was reset to 2 every time, wiping what show()
           saved). The first opening, and a last place on "Sleep" (1), start on Wi-Fi (2): never "Sleep" by mistake. */
        if (!(lastMainIndex >= 0) || lastMainIndex === 1) lastMainIndex = 2;
        render();
        refresh();
        root.classList.add("is-open");
        document.body.classList.add("has-cc");
        try { if (APL.glass && APL.glass.paint) APL.glass.paint(); } catch (e) {}      // v8.6.6: the tiles' glass in the same frame as the panel, not 40-90 ms later
        APL.pushNav(nav);
        isOpen = true;
        gameRefresh();
    }

    function close() {
        if (!isOpen) return;
        scanStop();
        root.classList.remove("is-open");
        document.body.classList.remove("has-cc");
        APL.popNav(nav);
        isOpen = false;
    }

    APL.timers.every("cc-refresh", 15000, function () { if (isOpen) refresh(); });   // v1.2.100: shared timer

    APL.controlCenter = {
        open: open, close: close, isOpen: function () { return isOpen; },
        toggle: function () { if (isOpen) close(); else open(); }
    };
})(window);
