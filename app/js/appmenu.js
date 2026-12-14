/* ============================================================
   appmenu.js — Apple TV's small menu when you hold OK on an app,
   and the confirmation box ("Delete “X”?").

   APL.contextMenu.open(tileEl, [{ label, icon, destructive, run }])
   APL.alert({ title, message, buttons: [{ label, destructive, run }], focus })
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;

    function el(tag, cls) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        return e;
    }

    /* ---------- context menu ---------- */
    var menuRoot, menuPanel, menuNav, menuItems = [], menuOpen = false, menuOpener = null;

    /* v8.9.108 (Voice Guide): where the DOM focus was before a menu or box opened, so closing puts it back on that tile */
    function giveBack(el) {
        try { if (el && el.isConnected !== false && document.body.contains(el) && typeof el.focus === "function") el.focus({ preventScroll: true }); } catch (e) {}
    }

    function buildMenu() {
        menuRoot = el("div", "appmenu");
        menuPanel = el("div", "appmenu__panel");
        menuPanel.setAttribute("role", "menu");
        menuRoot.appendChild(menuPanel);
        document.body.appendChild(menuRoot);
        menuNav = new APL.Nav({
            onSelect: function (i) {
                var item = menuItems[i];
                closeMenu();
                if (item && item.run) item.run();
            },
            onBack: closeMenu
        });
    }

    function openMenu(anchor, items) {
        if (!menuRoot) buildMenu();
        /* 13 Dec 2026 (review): the two overlays could be open at once - the menu over an alert or the
           other way round - and whichever closed first left the other without its keys. One at a time. */
        try { if (APL.alert && APL.alert.isOpen && APL.alert.isOpen()) APL.alert.close(); } catch (eA) {}
        menuItems = items;
        if (!menuOpen) menuOpener = document.activeElement;
        menuPanel.innerHTML = "";
        var rows = items.map(function (it) {
            var row = el("div", "appmenu__item" + (it.destructive ? " is-destructive" : ""));
            var label = el("span", "appmenu__label");
            label.textContent = it.label;
            row.setAttribute("role", "menuitem");
            row.appendChild(label);
            var ico = el("span", "appmenu__icon");
            ico.setAttribute("aria-hidden", "true");
            ico.innerHTML = APL.icon(it.icon || "info", 34, 1.9);
            row.appendChild(ico);
            menuPanel.appendChild(row);
            return row;
        });

        // Below the icon if there is room, otherwise above it (as on tvOS).
        menuRoot.classList.remove("is-open", "is-above");
        menuRoot.style.visibility = "hidden";
        menuRoot.style.display = "block";
        /* v8.9.115: a long menu (the Tools list) must fit one screen. A panel taller than the screen makes the page
           scroll under it when the focus moves, which is what moved the focused row and drew a scroll bar at its edge. */
        menuPanel.style.removeProperty("--cm-rh");
        menuPanel.style.removeProperty("--cm-fs");
        // Position in the 1920×1080 screen (the PC preview shrinks it: scale back).
        var a = anchor.getBoundingClientRect(), o = document.body.getBoundingClientRect();
        var k = (o.width / (document.body.offsetWidth || o.width)) || 1;
        var r = { left: (a.left - o.left) / k, top: (a.top - o.top) / k, bottom: (a.bottom - o.top) / k };
        var w = menuPanel.offsetWidth, h = menuPanel.offsetHeight;
        var MAXH = 1000;
        if (h > MAXH && items.length) {
            var rh = Math.max(46, Math.floor((MAXH - 24) / items.length));
            menuPanel.style.setProperty("--cm-rh", rh + "px");
            menuPanel.style.setProperty("--cm-fs", Math.max(21, Math.min(31, Math.round(rh * 0.40))) + "px");
            h = menuPanel.offsetHeight;
        }
        var top = r.bottom + 26, above = false;
        if (top + h > 1040) { top = r.top - 26 - h; above = true; }
        top = Math.max(40, Math.min(top, 1040 - h));
        var left = Math.max(60, Math.min(1920 - 60 - w, r.left));
        menuPanel.style.left = Math.round(left) + "px";
        menuPanel.style.top = Math.round(top) + "px";
        menuRoot.classList.toggle("is-above", above);
        menuRoot.style.visibility = "";
        void menuRoot.offsetWidth;
        menuRoot.classList.add("is-open");

        menuNav.setTiles(rows);
        menuNav.focus(0);
        APL.pushNav(menuNav);
        menuOpen = true;
        /* nothing under the menu may scroll while it is open (the page scrolling is what moved the focused row) */
        document.documentElement.classList.add("apl-menu-open");
    }

    function closeMenu() {
        if (!menuOpen) return;
        menuOpen = false;
        document.documentElement.classList.remove("apl-menu-open");
        menuRoot.classList.remove("is-open");
        APL.popNav(menuNav);
        setTimeout(function () { if (!menuOpen) menuRoot.style.display = "none"; }, 220);
        giveBack(menuOpener); menuOpener = null;
    }

    /* ---------- confirmation box (tvOS alert) ---------- */
    var alertRoot, alertBox, alertTitle, alertMsg, alertMore, alertExtra, alertBtns, alertNav, alertSpec = null, alertOpener = null, alertHidden = [];

    /* 14 Dec 2026 (measured at 1280x720): .aplalert__box keeps its authored 1000px height inside a 720px
       screen, so «الجديد» opened with its title above the glass and its only button at y=750 - below it. The
       viewer saw a dark screen whose remote did nothing, because the ring sat on a button that was not on the
       screen, and only Back got out of it. The box is clamped to the viewport, so the title and the buttons
       are on the glass at every resolution; 1920x1080 keeps the authored 1000px. */
    function clampAlertBox() {
        if (!alertBox) return;
        try {
            alertBox.style.maxHeight = "";
            var vh = global.innerHeight || 1080;
            var room = Math.max(240, vh - 48);
            if (alertBox.getBoundingClientRect().height > room) alertBox.style.maxHeight = room + "px";
        } catch (eCB) {}
    }
    /* an overlay that takes the ring must have that ring on the glass: the button it is on has to be inside
       the viewport, not above or below it */
    function alertRingOnGlass() {
        try {
            var el = (alertBtns && alertBtns.querySelector(".is-focused")) || (alertRoot && alertRoot.querySelector(".is-focused"));
            if (!el) return null;
            var r = el.getBoundingClientRect(), vh = global.innerHeight || 1080;
            return r.height > 0 && r.top >= -1 && r.bottom <= vh + 1;
        } catch (eRG) { return null; }
    }

    /* v8.9.108 (Voice Guide): the rest of the page is hidden from a screen reader while the box is open (only what this code hid is restored) */
    function hideRest(on) {
        var i, n;
        if (on) {
            alertHidden = [];
            for (i = 0; i < document.body.children.length; i++) {
                n = document.body.children[i];
                if (n === alertRoot || n.hasAttribute("aria-hidden") || /^(SCRIPT|STYLE|LINK)$/.test(n.tagName)) continue;
                n.setAttribute("aria-hidden", "true"); alertHidden.push(n);
            }
        } else {
            alertHidden.forEach(function (x) { x.removeAttribute("aria-hidden"); });
            alertHidden = [];
        }
    }

    function buildAlert() {
        alertRoot = el("div", "aplalert");
        alertRoot.setAttribute("role", "dialog");
        alertRoot.setAttribute("aria-modal", "true");
        alertRoot.setAttribute("aria-labelledby", "aplalert-title");
        alertRoot.setAttribute("aria-describedby", "aplalert-msg");
        var box = el("div", "aplalert__box");
        alertTitle = el("h2", "aplalert__title");
        alertMsg = el("p", "aplalert__msg");
        alertTitle.id = "aplalert-title"; alertMsg.id = "aplalert-msg";
        alertMore = el("div", "aplalert__more");                // v8.7.34: "more below" hint for a long message
        alertMsg.addEventListener("scroll", updateMore);
        alertExtra = el("div", "aplalert__extra");              // spec.node: a picture under the message (a QR code)
        alertBtns = el("div", "aplalert__buttons");
        box.appendChild(alertTitle); box.appendChild(alertMsg); box.appendChild(alertMore); box.appendChild(alertExtra); box.appendChild(alertBtns);
        alertRoot.appendChild(box);
        alertBox = box;
        document.body.appendChild(alertRoot);
        try { global.addEventListener("resize", clampAlertBox); } catch (eAR) {}
        alertNav = new APL.Nav({
            onSelect: function (i) {
                var b = alertSpec && alertSpec.buttons[i];
                closeAlert();
                if (b && b.run) b.run();
            },
            onBack: closeAlert,
            /* v8.7.34: a long message (What's New) scrolls with Up / Down. Down scrolls until the end, then moves on
               to the buttons as before; Up scrolls back up and otherwise does what it always did. */
            onKey: function (code) {
                if (!alertMsg || (code !== 38 && code !== 40)) return false;
                var room = alertMsg.scrollHeight - alertMsg.clientHeight;
                if (room <= 12) return false;
                var top = alertMsg.scrollTop, step = Math.max(120, Math.round(alertMsg.clientHeight * 0.7));
                if (code === 40 && top < room - 2) { alertMsg.scrollTop = Math.min(room, top + step); updateMore(); return true; }
                if (code === 38 && top > 2) { alertMsg.scrollTop = Math.max(0, top - step); updateMore(); return true; }
                return false;
            }
        });
    }

    function updateMore() {
        if (!alertMore || !alertMsg) return;
        var room = alertMsg.scrollHeight - alertMsg.clientHeight, top = alertMsg.scrollTop;
        /* v8.7.40: only when the text really runs past the box (more than a few pixels), never for rounding */
        var real = alertMsg.style.display !== "none" && room > 12;
        var down = real && top < room - 6, up = real && top > 6;
        alertMore.textContent = down ? (up ? "\u25B2 \u25BC  " : "\u25BC  ") + APL.t("Press Down to read more") : (up ? "\u25B2  " + APL.t("Press Up to go back") : "");
        alertMore.style.display = (down || up) ? "block" : "none";
    }

    var alertNavPushed = false;
    function openAlert(spec) {
        if (!alertRoot) buildAlert();
        /* 13 Dec 2026 (review): a second alert overwrote the first without closing it - the first alert was
           lost with no closeAlert, and pushNav went in twice for the same nav object, so one closeAlert left
           a dead entry on the stack and the focus went back to an element that had already been replaced.
           A new alert now closes the old one properly and keeps the original opener. */
        if (alertSpec) {
            alertSpec = null;
            alertRoot.classList.remove("is-open");
            if (alertNavPushed) { try { APL.popNav(alertNav); } catch (eP) {} alertNavPushed = false; }
        } else {
            alertOpener = document.activeElement;
            hideRest(true);
        }
        try { if (APL.contextMenu && APL.contextMenu.isOpen && APL.contextMenu.isOpen()) APL.contextMenu.close(); } catch (eC) {}
        alertSpec = spec;
        alertTitle.textContent = APL.enx ? APL.enx(spec.title || "") : (spec.title || "");
        alertMsg.textContent = (APL.enx ? APL.enx(spec.message || "") : (spec.message || "")).replace(/\s+$/, "");
        alertMsg.style.display = spec.message ? "" : "none";
        alertMsg.scrollTop = 0;
        alertExtra.innerHTML = "";
        if (spec.node) alertExtra.appendChild(spec.node);
        alertExtra.style.display = spec.node ? "" : "none";
        alertBtns.innerHTML = "";
        var btns = spec.buttons.map(function (b) {
            var e = el("div", "aplalert__btn" + (b.destructive ? " is-destructive" : ""));
            e.textContent = APL.enx ? APL.enx(b.label) : b.label;
            alertBtns.appendChild(e);
            return e;
        });
        alertRoot.classList.add("is-open");
        clampAlertBox();
        updateMore();
        global.setTimeout(updateMore, 60);
        alertNav.setTiles(btns);
        alertNav.focus(spec.focus || 0);
        /* the clamp is measured after the content is in; if the ring still lands off the glass (a very short
           screen, a long message, a tall extra node) the box gives up more room and the ring is put back */
        if (alertRingOnGlass() === false) {
            try {
                var vh2 = global.innerHeight || 1080;
                alertBox.style.maxHeight = Math.max(200, vh2 - 160) + "px";
            } catch (eC2) {}
            alertNav.focus(spec.focus || 0);
            try { global.APL_ALERT_OFFGLASS = (alertRingOnGlass() === false); } catch (eC3) {}
        } else {
            try { global.APL_ALERT_OFFGLASS = false; } catch (eC4) {}
        }
        if (!alertNavPushed) { APL.pushNav(alertNav); alertNavPushed = true; }
    }

    function closeAlert() {
        if (!alertSpec) return;
        alertSpec = null;
        alertRoot.classList.remove("is-open");
        if (alertNavPushed) { APL.popNav(alertNav); alertNavPushed = false; }
        hideRest(false); giveBack(alertOpener); alertOpener = null;
    }

    APL.contextMenu = { open: openMenu, close: closeMenu, isOpen: function () { return menuOpen; } };
    APL.alert = openAlert;
    APL.alert.close = closeAlert;
    APL.alert.isOpen = function () { return !!alertSpec; };
})(window);
