/* ============================================================
   js/mihrab-screen.js — «المحراب الحي»: its own screen (12 Dec 2026).

   The Living Mihrab is the app's screen saver (js/ambient.js, started by js/screensaver.js). After the
   launcher's desktop was deleted its settings screen went with it: screensaverDelay, mihrabIqama,
   mihrabPan, mihrabShift and mihrabRadio all still existed and still drove the screen, and nothing in
   Abrar could reach them. The owner's words: «المحراب مش لاقي زرار ليه ولا تحكم في إعداداته».

   Every row here writes a pref that already existed, with its own default and its own behaviour - no
   new key and no new rule. The screen is reached from Settings > «المظهر» > «المحراب الحي», and the
   Home Screen's drawer starts the Mihrab directly.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL, fitBound = false;
    if (!APL || !APL.Nav) return;

    var open = false, root = null, nav = null, rows = [], barRows = [];

    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function pref(k) { try { return APL.sys.pref(k); } catch (e) { return undefined; } }
    function setPref(k, v) { try { APL.sys.setPref(k, v); } catch (e) {} }
    function num(n) { return APL.digits ? APL.digits(String(n)) : String(n); }

    /* the launcher's own list, verbatim (js/settings-tree.js: Screen Saver > Start After):
       Never, 2, 5, 10, 15, 30 minutes. No value added, none dropped. */
    var DELAYS = [0, 2, 5, 10, 15, 30];
    function delay() {
        var n = parseInt(pref("screensaverDelay"), 10);
        return (n >= 0 && n <= 60) ? n : 5;
    }
    function delayLabel() {
        var n = delay();
        return n ? L(num(n) + " دقايق", num(n) + " min") : L("أبدًا", "Never");
    }
    function delayNext() {
        setPref("screensaverDelay", DELAYS[(DELAYS.indexOf(delay()) + 1) % DELAYS.length]);
    }
    function startMihrab() {
        try { if (APL.screensaver && APL.screensaver.start) APL.screensaver.start({ style: "mihrab" }); } catch (e) {}
    }
    function onOff(v) { return v ? L("مفعّل", "On") : L("مطفأ", "Off"); }

    /* the launcher's own six styles, verbatim (js/settings-tree.js: Screen Saver > Type) */
    var STYLES = [["mihrab", "المحراب الحي", "Living Mihrab"], ["wallpaper", "صور الرئيسية", "Wallpapers"],
                  ["art", "صور التطبيق", "App artwork"], ["black", "شاشة سوداء", "Black screen"],
                  ["clock", "ساعة كبيرة فوق الصور", "Large clock over the artwork"], ["dark", "ساعة على أسود", "Clock on black"]];
    function styleIdx() {
        var v = String(pref("screensaverStyle") || "mihrab");
        for (var i = 0; i < STYLES.length; i++) if (STYLES[i][0] === v) return i;
        return 0;
    }
    function styleLabel() { var r = STYLES[styleIdx()]; return L(r[1], r[2]); }
    function styleNext() { setPref("screensaverStyle", STYLES[(styleIdx() + 1) % STYLES.length][0]); }

    /* the launcher's clock-move list: Off, then a minute value 1..5 */
    var CLOCK_MOVE = [0, 1, 2, 3, 4, 5];
    function clockMove() {
        var n = parseInt(pref("screensaverClockMove"), 10);
        return (n >= 0 && n <= 5) ? n : 0;
    }
    function clockMoveLabel() {
        var n = clockMove();
        return n ? L("كل " + num(n) + " دقيقة", "every " + num(n) + " min") : L("ثابتة", "Still");
    }
    function clockMoveNext() { setPref("screensaverClockMove", CLOCK_MOVE[(CLOCK_MOVE.indexOf(clockMove()) + 1) % CLOCK_MOVE.length]); }

    /* the rows: an action row runs something, a switch row writes one pref, a heading groups the rest.
       One list, one place. Every key here already existed with its own default. */
    function rowsData() {
        return [
            { label: L("شغّل المحراب دلوقتي", "Start the Mihrab now"), value: function () { return L("شاشة التوقف", "Screen saver"); },
              action: L("تشغيل", "Start"), run: function () { close(); startMihrab(); } },
            { heading: L("شاشة التوقف", "Screen saver") },
            { label: L("نوع شاشة التوقف", "Screen saver type"), value: styleLabel, action: L("تغيير", "Change"), run: styleNext },
            { label: L("شاشة التوقف بعد", "Screen saver after"), value: delayLabel, action: L("تغيير", "Change"), run: delayNext },
            { label: L("تقريب صورة شاشة التوقف", "Slow zoom of the saver picture"),
              value: function () { return onOff(pref("saverPan") === true); },
              sw: { on: function () { return pref("saverPan") === true; }, set: function (v) { setPref("saverPan", v); } } },
            { label: L("حركة ساعة شاشة التوقف", "Move the saver clock"), value: clockMoveLabel, action: L("تغيير", "Change"), run: clockMoveNext },
            { label: L("وقت الإقامة على المحراب", "Iqama time on the Mihrab"),
              value: function () { return onOff(pref("mihrabIqama") === true); },
              sw: { on: function () { return pref("mihrabIqama") === true; }, set: function (v) { setPref("mihrabIqama", v); } } },
            { label: L("تقريب الصورة ببطء", "Slow zoom of the Mihrab picture"),
              value: function () { return onOff(pref("mihrabPan") === true); },
              sw: { on: function () { return pref("mihrabPan") === true; }, set: function (v) { setPref("mihrabPan", v); } } },
            { label: L("تحريك المحراب (شاشات OLED)", "Shift the Mihrab (OLED)"),
              value: function () { return onOff(pref("mihrabShift") === true); },
              sw: { on: function () { return pref("mihrabShift") === true; }, set: function (v) { setPref("mihrabShift", v); } } },
            { label: L("OK يشغّل إذاعة القرآن", "OK starts the Quran radio"),
              value: function () { return onOff(pref("mihrabRadio") !== false); },
              sw: { on: function () { return pref("mihrabRadio") !== false; }, set: function (v) { setPref("mihrabRadio", v); } } }
        ];
    }

    /* the screen is authored on the 1920x1080 canvas, so it carries the same --ab-s scale every other
       screen sets on its own root. Without it the canvas kept its 1920px width on a 1280 screen: measured
       at 1280x720 the inner sat at -640..1280 and the top bar at -560..1200, and every value on the page
       was off the left edge. */
    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function build() {
        root = el("section", "ab-screen abmih");
        root.setAttribute("role", "main");
        var inner = el("div", "ab-screen__inner abmih__inner");
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); } }));
        var head = el("div", "abmih__head");
        head.appendChild(el("h1", "abmih__title", L("المحراب الحي", "Living Mihrab")));
        inner.appendChild(head);
        root._list = el("div", "abmih__list");
        inner.appendChild(root._list);
        /* 14 Dec 2026 (owner, measured): this screen built no bottom bar - zero references to
           buildNav/attachBars in the file - so the remote had nothing to reach. Same builder and the same
           nine items as the calculators, the radio and the settings screens. */
        if (APL.abrarChrome && APL.abrarChrome.buildNav) {
            inner.appendChild(APL.abrarChrome.buildNav({
                current: "mihrab",
                reg: function (node, run) { barRows.push({ el: node, _barRun: run }); }
            }));
        }
        root.appendChild(inner);
        document.body.appendChild(root);
        fit();
        if (!fitBound) { fitBound = true; global.addEventListener("resize", fit); }
        nav = new APL.Nav({
            rows: true,
            onSelect: function (i) {
                var all = rows.concat(barTiles());
                var r = all[i];
                if (r && String(r.className || "").indexOf("ah-nav__item") >= 0) { r.click(); return; }
                if (!r || !r._data || r._data.heading) return;
                if (r._data.sw) r._data.sw.set(!r._data.sw.on());
                else if (r._data.run) r._data.run();
                refresh(i);
            },
            onBack: function () { close(); return true; },
            onKey: function (code) {
                if (code === APL.KEY.RETURN || code === APL.KEY.ESC || code === APL.KEY.BACKSPACE) { close(); return true; }
                return false;
            }
        });
    }

    /* the bar's own items, read from the DOM: build() runs once and close() clears the arrays, so a
       cached list went stale and the nav kept only the rows (measured: 19 tiles, 0 bar items). */
    function barTiles() {
        return root && root.querySelectorAll ? [].slice.call(root.querySelectorAll(".ah-nav .ah-nav__item")) : [];
    }
    function refresh(focus) {
        var list = root._list;
        list.textContent = "";
        rows = [];
        rowsData().forEach(function (d, i) {
            if (d.heading) {
                list.appendChild(el("div", "abmih__group", d.heading));
                return;
            }
            var row = el("div", "abmih__row" + (d.sw && d.sw.on() ? " is-on" : ""));
            row.appendChild(el("span", "abmih__label", d.label));
            row.appendChild(el("span", "abmih__value", d.value()));
            if (d.sw) {
                var s = el("span", "abset__sw" + (d.sw.on() ? " is-on" : ""));
                s.appendChild(el("i", ""));
                s.setAttribute("role", "switch");
                s.setAttribute("aria-checked", d.sw.on() ? "true" : "false");
                row.appendChild(s);
            } else {
                row.appendChild(el("span", "abmih__act", d.action || ""));
            }
            row._data = d;
            list.appendChild(row);
            rows.push(row);
        });
        nav.setTiles(rows.concat(barTiles()));
        if (rows.length) nav.focus(Math.max(0, Math.min(focus || 0, rows.length - 1)));
    }

    function show() {
        if (open) return;
        build();
        fit();
        open = true;
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        /* 23 Dec 2026: the Mihrab never opens onto a recitation screen (the launcher's 8.9.256 rule) */
        try { if (APL.abrarTalawat && APL.abrarTalawat.closeReels) APL.abrarTalawat.closeReels(); } catch (eMR) {}
        APL.pushNav(nav);
        refresh(0);
    }
    function close() {
        if (!open) return;
        open = false;
        try { APL.popNav(nav); } catch (e) {}
        document.body.classList.remove("has-abrar-home");
        if (root && root.parentNode) root.parentNode.removeChild(root);
        root = null; nav = null; rows = []; barRows = [];
        function restore() {
            if (open) return;
            var parent = APL.topNav ? APL.topNav() : null;
            var item = parent && parent.current ? parent.current() : null;
            if (item && item.isConnected && parent.setFocus) parent.setFocus(item);
        }
        if (global.requestAnimationFrame) global.requestAnimationFrame(function () { global.requestAnimationFrame(restore); });
        else global.setTimeout(restore, 0);
    }

    APL.mihrabScreen = { open: show, close: close, isOpen: function () { return open; } };
    if (APL.registerScreen) APL.registerScreen("mihrab", APL.mihrabScreen);
})(window);
