/* ============================================================
   abrar-chrome.js — the bar every Abrar screen carries.

   Same bar as the Home screen, on every page: «أبرار» with its star on the
   right, the city, the clock, the Gregorian and Hijri dates in the middle,
   and «خيارات» + «بحث» on the left at 84x76 with a 24px label. One builder
   so no screen invents its own.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;

    var STAR = '<svg class="ah-brand__star" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.6l2.6 6.1 6.6.5-5 4.3 1.5 6.4-5.7-3.5-5.7 3.5 1.5-6.4-5-4.3 6.6-.5z"/></svg>';
    var MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>';
    var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>';

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : en; }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function parts() {
        var cc = APL.cityClock, out = { clock: "", date: "", hijri: "", city: "" };
        try { out.city = (APL.prayer && APL.prayer.cityName && APL.prayer.cityName()) || ""; } catch (e) {}
        try { if (cc && cc.now) { var n = cc.now(); out.clock = n.time || n.t || ""; out.date = n.date || n.d || ""; } } catch (e) {}
        /* the bar never asks a screen for its fields: if the clock module gives no date, the bar makes one */
        if (!out.date) {
            try {
                if (APL.islamic && APL.islamic.gregorian) {
                    var g = APL.islamic.gregorian(new Date());
                    out.date = (g && g.date) || "";
                }
            } catch (e) {}
        }
        if (!out.date) {
            var dd = new Date();
            out.date = String(dd.getDate()) + "/" + String(dd.getMonth() + 1) + "/" + dd.getFullYear();
        }
        if (!out.clock) {
            var d = new Date(), h = d.getHours(), m = d.getMinutes();
            var h12 = h % 12; if (!h12) h12 = 12;
            out.clock = String(h12) + ":" + pad(m) + (h < 12 ? L(" ص", " AM") : L(" م", " PM"));
        }
        try { out.hijri = (APL.prayer && APL.prayer.hijri && APL.prayer.hijri()) || ""; } catch (e) {}
        return out;
    }

    var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>';

    /* opts.back: a sub-screen hands the bar the way out, and the bar puts «رجوع» first on the left */
    function topBar(opts) {
        var bar = el("div", "ah-top");
        var right = el("div", "ah-top__side");
        var brand = el("div", "ah-brand", STAR + "<span>" + L("أبرار", "Abrar") + "</span>");
        right.appendChild(brand);
        bar.appendChild(right);

        var mid = el("div", "ah-top__center");
        var p = parts();
        if (p.city) mid.appendChild(el("span", "ah-top__city", p.city));
        if (p.city && p.date) mid.appendChild(el("span", "ah-top__dot", "·"));
        if (p.date) mid.appendChild(el("span", "ah-top__date", p.date));
        if (p.date) mid.appendChild(el("span", "ah-top__dot", "·"));
        mid.appendChild(el("span", "ah-top__clock", p.clock));
        if (p.hijri) { mid.appendChild(el("span", "ah-top__dot", "·")); mid.appendChild(el("span", "ah-top__date", p.hijri)); }
        bar.appendChild(mid);

        var left = el("div", "ah-top__side");
        if (opts && typeof opts.back === "function") {
            var bk = el("div", "ah-ico", BACK + '<span class="ah-ico__t">' + L("رجوع", "Back") + "</span>");
            bk.setAttribute("role", "button");
            bk.addEventListener("click", opts.back);
            left.appendChild(bk);
        }
        var opt = el("div", "ah-ico", MENU + '<span class="ah-ico__t">' + L("خيارات", "Options") + "</span>");
        opt.setAttribute("role", "button");
        opt.addEventListener("click", function () { try { if (APL.contextMenu) APL.contextMenu.open(opt, []); } catch (e) {} });
        var sea = el("div", "ah-ico", SEARCH + '<span class="ah-ico__t">' + L("بحث", "Search") + "</span>");
        sea.setAttribute("role", "button");
        sea.addEventListener("click", function () { try { if (APL.search && APL.search.open) APL.search.open(); } catch (e) {} });
        left.appendChild(opt);
        left.appendChild(sea);
        bar.appendChild(left);
        return bar;
    }

    APL.abrarChrome = { topBar: topBar };
})(window);
