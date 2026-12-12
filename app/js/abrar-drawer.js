/* ============================================================
   abrar-drawer.js — the Home Screen's side drawer (v0.2.46, owner 12 Dec 2026).

   The «خيارات» button used to close Abrar's Home Screen and show the launcher's desktop behind it.
   That desktop is gone, so the button is a door now: it slides a drawer in from the side with the
   app's own entries, the first of them «الحكمة» - the wisdom screen the owner asked to be reachable
   from the Home Screen's drawer.

   Keys, the same as the mushaf's drawer: Back or LEFT closes it and puts the focus back where it was,
   UP/DOWN move between the rows, OK runs the row.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    if (!APL || !APL.Nav) return;

    var root = null, panel = null, nav = null, rows = [], openFlag = false, returnTo = null, items = null;

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }

    /* the entries. One list, in one place, so adding a row later is one line and no new screen. */
    function list() {
        if (items) return items;
        items = [];
        if (APL.prayerPage && APL.prayerPage.openHekam) {
            items.push({
                key: "hekam",
                label: L("الحكمة", "Wisdom"),
                icon: "adhkar",
                run: function () {
                    close();
                    try { APL.prayerPage.open(); APL.prayerPage.openHekam(); } catch (e) {}
                }
            });
        }
        /* 12 Dec 2026 (owner, via the design agent's entry audit): «أزرار الريموت» had ONE way in -
           the blue key - and nothing on screen said so. A screen that explains the remote is no use
           hidden behind a key nobody knows, so it gets a row here, beside «الحكمة». */
        /* 12 Dec 2026 (owner): the Living Mihrab had no door at all - it could only start by itself
           after the idle delay, from the Control Center, or from the prayer lock. One row, and its
           settings live in Abrar's own settings screen under «المحراب الحي». */
        if (APL.screensaver && APL.screensaver.start) {
            items.push({
                key: "mihrab",
                label: L("المحراب الحي", "Living Mihrab"),
                icon: "mihrab",
                run: function () {
                    close();
                    try { APL.screensaver.start({ style: "mihrab" }); } catch (e) {}
                }
            });
        }
        if (APL.remoteHelp && APL.remoteHelp.open) {
            items.push({
                key: "remote-help",
                label: L("أزرار الريموت", "Remote buttons"),
                icon: "remote",
                run: function () {
                    close();
                    try { APL.remoteHelp.open(); } catch (e) {}
                }
            });
        }
        return items;
    }

    function build() {
        root = el("div", "ah-drawer");
        root.setAttribute("role", "dialog");
        root.setAttribute("aria-label", L("القائمة", "Menu"));
        panel = el("div", "ah-drawer__panel");
        panel.appendChild(el("div", "ah-drawer__head", "<span>" + L("القائمة", "Menu") + "</span>"));
        var box = el("div", "ah-drawer__rows");
        panel.appendChild(box);
        root.appendChild(panel);
        document.body.appendChild(root);
        nav = new APL.Nav({
            onSelect: function (i) { var r = rows[i]; if (r && r._run) r._run(); },
            onBack: function () { close(); return true; }
        });
        /* built once, filled on every open: the rows depend on which screens this build has */
        root._box = box;
    }

    function fill() {
        var box = root._box;
        box.textContent = "";
        rows = [];
        list().forEach(function (it) {
            var row = el("div", "ah-drawer__row");
            row.setAttribute("role", "button");
            row.setAttribute("tabindex", "0");
            row.appendChild(el("span", "ah-drawer__label", it.label));
            var ico = el("span", "ah-drawer__ico");
            /* the same icon set the Home Screen's own bar uses, so the drawer cannot drift to a second one */
            try {
                var set = APL.navIcons || {};
                ico.innerHTML = set[it.icon] || (APL.icon ? APL.icon(it.icon, 34, 1.9) : "");
            } catch (e) {}
            row.appendChild(ico);
            row._run = it.run;
            box.appendChild(row);
            rows.push(row);
        });
        nav.setTiles(rows);
    }

    function open(from) {
        if (!root) build();
        returnTo = from || document.activeElement;
        fill();
        openFlag = true;
        root.classList.add("is-open");
        document.body.classList.add("has-ah-drawer");
        APL.pushNav(nav);
        if (rows.length) nav.focus(0);
    }

    function close() {
        if (!openFlag) return;
        openFlag = false;
        root.classList.remove("is-open");
        document.body.classList.remove("has-ah-drawer");
        APL.popNav(nav);
        try { if (returnTo && returnTo.focus) returnTo.focus(); } catch (e) {}
    }

    APL.abrarDrawer = {
        open: open,
        close: close,
        isOpen: function () { return openFlag; },
        /* a screen that opens over the Home Screen takes the drawer with it */
        dismiss: function () { close(); }
    };
})(window);
