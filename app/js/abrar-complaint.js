/* ============================================================
   abrar-complaint.js — «عندك مشكلة؟» (v1.0.2)

   Why this screen exists: the two repos carried zero issues and the app had no way to report
   anything, so a viewer with a broken screen had nowhere to go. This is the address.

   Rules it follows:
     - the address is written out (t.me/Raaadddbot) at 44px, because a TV cannot open a link
     - the QR is a generated SVG inside this file: no network, no image file, works offline
     - one line says what to send: the problem and the TV model
     - no text input anywhere: the remote only moves and leaves
     - every string is Arabic / English / French (French in lang-fr.js)
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root = null, inner = null, nav = null, tiles = [], openFlag = false;

    var LINK = "t.me/Raaadddbot";
    /* generated once with segno (error correction M, 25x25) for https://t.me/Raaadddbot and drawn as one
       filled path so it stays crisp at any size and needs nothing from the network */
    var QR = '<svg viewBox="0 0 29 29" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="29" height="29" fill="#fff"/><path d="M2 2h7v1h-7zM10 2h1v1h-1zM12 2h1v1h-1zM15 2h2v1h-2zM20 2h7v1h-7zM2 3h1v1h-1zM8 3h1v1h-1zM11 3h2v1h-2zM14 3h1v1h-1zM16 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM26 3h1v1h-1zM2 4h1v1h-1zM4 4h3v1h-3zM8 4h1v1h-1zM10 4h2v1h-2zM15 4h4v1h-4zM20 4h1v1h-1zM22 4h3v1h-3zM26 4h1v1h-1zM2 5h1v1h-1zM4 5h3v1h-3zM8 5h1v1h-1zM13 5h1v1h-1zM15 5h2v1h-2zM20 5h1v1h-1zM22 5h3v1h-3zM26 5h1v1h-1zM2 6h1v1h-1zM4 6h3v1h-3zM8 6h1v1h-1zM11 6h1v1h-1zM13 6h4v1h-4zM20 6h1v1h-1zM22 6h3v1h-3zM26 6h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM13 7h2v1h-2zM16 7h1v1h-1zM18 7h1v1h-1zM20 7h1v1h-1zM26 7h1v1h-1zM2 8h7v1h-7zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM18 8h1v1h-1zM20 8h7v1h-7zM11 9h1v1h-1zM13 9h2v1h-2zM2 10h1v1h-1zM4 10h1v1h-1zM8 10h2v1h-2zM12 10h1v1h-1zM14 10h1v1h-1zM17 10h2v1h-2zM21 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM2 11h1v1h-1zM4 11h1v1h-1zM9 11h4v1h-4zM17 11h2v1h-2zM20 11h1v1h-1zM23 11h1v1h-1zM25 11h2v1h-2zM2 12h1v1h-1zM7 12h3v1h-3zM11 12h3v1h-3zM15 12h1v1h-1zM17 12h1v1h-1zM21 12h4v1h-4zM26 12h1v1h-1zM2 13h1v1h-1zM6 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM20 13h2v1h-2zM23 13h1v1h-1zM6 14h1v1h-1zM8 14h3v1h-3zM13 14h1v1h-1zM17 14h2v1h-2zM20 14h1v1h-1zM26 14h1v1h-1zM3 15h2v1h-2zM7 15h1v1h-1zM9 15h3v1h-3zM17 15h2v1h-2zM20 15h2v1h-2zM25 15h2v1h-2zM2 16h3v1h-3zM6 16h1v1h-1zM8 16h2v1h-2zM13 16h1v1h-1zM16 16h3v1h-3zM23 16h2v1h-2zM26 16h1v1h-1zM6 17h1v1h-1zM9 17h2v1h-2zM12 17h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM21 17h3v1h-3zM2 18h3v1h-3zM6 18h1v1h-1zM8 18h4v1h-4zM13 18h2v1h-2zM17 18h6v1h-6zM25 18h1v1h-1zM10 19h3v1h-3zM14 19h2v1h-2zM17 19h2v1h-2zM22 19h1v1h-1zM26 19h1v1h-1zM2 20h7v1h-7zM10 20h1v1h-1zM14 20h1v1h-1zM17 20h2v1h-2zM20 20h1v1h-1zM22 20h1v1h-1zM26 20h1v1h-1zM2 21h1v1h-1zM8 21h1v1h-1zM13 21h2v1h-2zM16 21h3v1h-3zM22 21h1v1h-1zM25 21h2v1h-2zM2 22h1v1h-1zM4 22h3v1h-3zM8 22h1v1h-1zM11 22h1v1h-1zM14 22h1v1h-1zM17 22h6v1h-6zM26 22h1v1h-1zM2 23h1v1h-1zM4 23h3v1h-3zM8 23h1v1h-1zM11 23h2v1h-2zM16 23h4v1h-4zM22 23h1v1h-1zM24 23h2v1h-2zM2 24h1v1h-1zM4 24h3v1h-3zM8 24h1v1h-1zM10 24h1v1h-1zM13 24h3v1h-3zM19 24h1v1h-1zM21 24h3v1h-3zM25 24h2v1h-2zM2 25h1v1h-1zM8 25h1v1h-1zM18 25h2v1h-2zM21 25h2v1h-2zM2 26h7v1h-7zM10 26h9v1h-9zM20 26h1v1h-1zM23 26h1v1h-1zM26 26h1v1h-1z" fill="#0A0F1A"/></svg>';

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function reg(node, run) { tiles.push({ el: node, run: run }); return node; }

    function build() {
        root = el("section", "ab-screen abq");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner abq__inner");

        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); } }));

        var head = el("div", "abq__head");
        head.appendChild(el("h1", "abq__title", L("\u0639\u0646\u062f\u0643 \u0645\u0634\u0643\u0644\u0629\u061f", "Something wrong?")));
        inner.appendChild(head);

        var card = el("div", "abq__card");

        var qrBox = el("div", "abq__qrbox");
        qrBox.innerHTML = QR;
        card.appendChild(qrBox);

        var txt = el("div", "abq__txt");
        txt.appendChild(el("div", "abq__link num", LINK));
        txt.appendChild(el("div", "abq__line", L(
            "\u0627\u0628\u0639\u062a\u0644\u0646\u0627 \u0627\u0644\u0645\u0634\u0643\u0644\u0629 \u0639\u0644\u0649 \u062a\u0644\u064a\u062c\u0631\u0627\u0645 \u0648\u0645\u0639\u0627\u0647\u0627 \u0645\u0648\u062f\u064a\u0644 \u062a\u0644\u0641\u0632\u064a\u0648\u0646\u0643",
            "Send us the problem on Telegram with your TV model")));
        txt.appendChild(el("div", "abq__hint", L(
            "\u0635\u0648\u0651\u0631 \u0627\u0644\u0643\u0648\u062f \u0628\u0643\u0627\u0645\u064a\u0631\u0627 \u0645\u0648\u0628\u0627\u064a\u0644\u0643",
            "Point your phone camera at the code")));
        card.appendChild(txt);

        inner.appendChild(card);
        root.appendChild(inner);
        document.body.appendChild(root);

        nav = new APL.Nav({
            rows: true,
            onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
            onBack: function () { close(); return true; }
        });
        global.addEventListener("resize", fit);
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    function render() {
        if (!inner) return;
        tiles = [];
        var topBack = null;
        var icos = inner.querySelectorAll(".ah-top .ah-ico[role=button]");
        for (var i = 0; i < icos.length; i++) {
            if ((icos[i].textContent || "").indexOf(L("\u0631\u062c\u0648\u0639", "Back")) >= 0) topBack = icos[i];
        }
        if (topBack) {
            topBack.setAttribute("data-nav", "1");
            topBack.setAttribute("tabindex", "0");
            reg(topBack, function () { close(); });
        }
        var card = inner.querySelector(".abq__card");
        if (card) reg(card, function () {});
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        nav.focus(0);
    }

    function open() {
        if (APL.closeScreens) APL.closeScreens("complaint");
        if (!root) build();
        openFlag = true;
        if (APL.sessionResume) APL.sessionResume.note("complaint");
        render();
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
    }

    APL.abrarComplaint = { open: open, close: close, isOpen: function () { return openFlag; } };
    if (APL.registerScreen) APL.registerScreen("complaint", APL.abrarComplaint);
})(window);
