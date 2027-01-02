/* ============================================================
   abrar-radio.js — «الراديو» per design system v1.32 (§16.6 + §6.5).

   right 840 : «يُشغَّل الآن» 840x536 + «حجم الصوت» 840x160
   left  896 : category rail 320 + station list 552, 24 apart

   Rules this screen follows:
     - one gold surface: the active category. The focus ring is the only other gold.
     - the playing state is white (a 12px dot + «قيد التشغيل» 22px), never gold, never a second badge
     - no waveform: the volume is one horizontal element that reads «70%», filled from the right
     - the playing station appears once, in the player panel; the list row only gets a quiet tint + a dot
     - every station of radio-stations.js is reachable: the nine real categories, favourites,
       the episodic kids lists with their progress, and the listening-time line
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var root = null, inner = null, nav = null, tiles = [], openFlag = false;
    /* 13 Dec 2026 (panel, measured): build() runs on every open (close() drops the DOM), and it added a window
       resize listener and a radio onChange waiter every time - ten opens left ten of each on the app for good.
       Both are registered once now; the onChange callback already checks openFlag, so one is enough. */
    var fitBound = false, radioBound = false;
    var CAT_ORDER = ["quran", "translation", "tafseer", "adhkar", "biography_of_the_prophet", "roqyah", "fatwas", "others", "kids"];
    var FAV = "__fav";
    var cat = "quran", letter = "";

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }
    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function num(n) { return String(n); }
    function plural(n, one, two, few, many) {
        var c = APL.cityClock;
        if (c && c.plural) { try { return c.plural(n, one, two, few, many); } catch (e) {} }
        return num(n) + " " + many;
    }
    function S() { return APL.radioStations; }
    function R() { return APL.radio; }
    /* round 28: where the category rail sits in the focus order, and the tile UP returns to from it */
    var railFrom = -1, railTo = -1, railReturn = 0;
    /* 12 Dec 2026: the station rows are refilled in place when the letter changes on focus, so the strip
       keeps the focus and the 128 rows are not rebuilt with the whole screen */
    var listBody = null, listRowStart = -1, listStart = -1, stripCount = 0, listCountEl = null, langOnly = false;
    /* 18 Dec 2026 (report item 60): the chip and row positions were recorded as indexes into `tiles` while the list card
       was being built, and build() then splices the list and the rail out and puts them back in another order - so every
       one of those indexes pointed at the wrong tile by the time it was used. Positions are found from the element now. */
    function tileIndex(el) { for (var i = 0; i < tiles.length; i++) if (tiles[i] && tiles[i].el === el) return i; return -1; }
    function reg(node, run, extra) {
        var t = { el: node, run: run }, k;
        if (extra) for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) t[k] = extra[k];
        tiles.push(t);
        return node;
    }
    function toast(m) { try { APL.toast(m, true); } catch (e) {} }
    /* 12 Dec 2026 (owner): Back removes a filter before it leaves the screen - the hint under the list
       says «رجوع للإلغاء», so a Back press must not close the radio while a filter is on. */
    function filterOn() { return !!(letter || langOnly); }
    function clearFilters() {
        letter = ""; langOnly = false;
        var i, at = -1;
        for (i = 0; i < tiles.length; i++) if (tiles[i] && tiles[i].chip) { at = i; break; }
        render(at > 0 ? at : 0);
    }
    function curId() { try { return sys.pref("radioStation") || ""; } catch (e) { return ""; } }
    /* 13 Dec 2026 (owner: «بس مبتعرضش اسم المحطة اللي شغالة»): the screen named the station from the saved
       preference only. A station that started somewhere else - the home widget, the prayer page, a restart that
       resumed the stream - left the player card and the list marker on the last saved choice, so the name shown
       was not the one playing. What is really playing is in R().state().url, so the screen asks the URL first
       and keeps the preference as the fallback for the moments when nothing is playing. */
    /* 18 Dec 2026 (report item 62): every paint walked the whole station table building each station's URL array just
       to find the one that is playing - measured on 1920x1080, one open of the radio made 905 calls to urls(). The map
       is built once per station table and reused; it is rebuilt only when the table's shape changes. */
    var uIdx = null, uIdxKey = "";
    function urlIndexOf() {
        var list = (S() && S().list) || [], m = {}, i, j, arr;
        for (i = 0; i < list.length; i++) {
            try { arr = S().urls(list[i].id) || []; } catch (e) { arr = []; }
            for (j = 0; j < arr.length; j++) if (arr[j]) m[String(arr[j])] = list[i].id;
        }
        return m;
    }
    function playingId() {
        var u = "", s = {}, list = (S() && S().list) || [];
        try { s = rs() || {}; } catch (e0) { s = {}; }
        try { u = String(s.url || ""); } catch (e1) { u = ""; }
        if (u && S() && S().urls) {
            var key = list.length + "|" + ((list[0] && list[0].id) || "") + "|" + ((list[list.length - 1] && list[list.length - 1].id) || "");
            if (!uIdx || uIdxKey !== key) { uIdx = urlIndexOf(); uIdxKey = key; }
            if (uIdx[u]) return uIdx[u];
        }
        return curId();
    }
    function rs() { try { return (R() && R().state()) || {}; } catch (e) { return {}; } }
    function isPlaying() { var s = rs(); return !!s.playing || !!(R() && R().isPlaying && R().isPlaying()); }
    function isStarting() { var s = rs(); return !!s.starting || (!!s.wanted && !s.playing); }
    function catName(k) { var c = S() && S().cats ? S().cats[k] : null; return c ? L(c[0], c[1]) : ""; }
    function favList() {
        var a = sys.pref("radioFavs"), out = [], i;
        if (!Array.isArray(a)) return out;
        for (i = 0; i < a.length; i++) if (typeof a[i] === "string" && S() && S().get(a[i]) && out.indexOf(a[i]) < 0) out.push(a[i]);
        return out;
    }
    /* §16.6 + the owner's correction: a category longer than 30 gets a letter column, so a station at the
       end of «تلاوات القرآن الكريم» (128 rows) is a few presses away instead of 128. */
    /* 18 Dec 2026 (report item 61): AR_ORDER was defined twice in this function, and the second one won - an escaped
       copy that had no «ى», so a station starting with it was filed under an unknown letter at the end of the strip.
       One definition now, and it carries every letter the strip can show. */
    var AR_ORDER = "ابتثجحخدذرزسشصضطظعغفقكلمنهوىي";
    function firstLetter(o) {
        var n = String(o ? (APL.lang === "ar" ? o.ar : (o.en || o.ar)) : "").replace(/^\s+/, "");
        if (!n) return "";
        var c = n.charAt(0);
        if (APL.lang === "ar") {
            if (/[\u0623\u0625\u0622\u0671]/.test(c)) return "\u0627";
            if (c === "\u0629") return "\u0647";
            return c;
        }
        return c.toUpperCase();
    }
    /* the category's stations, before the letter filter - the letter strip is built from this, so the
       strip never depends on what is currently filtered */
    /* 12 Dec 2026 (owner: «زي اللانشر بالظبط»): one flat list, the whole station table in the data file's
       own order - the launcher has no category rail and neither does this screen now. The category field
       stays in radio-stations.js, untouched, in case the client wants it back. */
    function catItems() {
        var all = (S() && S().list) || [];
        return all.slice();
    }
    /* every letter that actually has a station here, in the alphabet's order: a strip with a dead letter
       on it is worse than no strip (owner's rule, 12 Dec 2026) */
    function lettersFor(list) {
        var seen = {}, i, ch;
        for (i = 0; i < list.length; i++) { ch = firstLetter(list[i]); if (ch) seen[ch] = 1; }
        var out = Object.keys(seen);
        out.sort(function (a, b) {
            var ia = AR_ORDER.indexOf(a), ib = AR_ORDER.indexOf(b);
            if (ia < 0) ia = 100 + a.charCodeAt(0);
            if (ib < 0) ib = 100 + b.charCodeAt(0);
            return ia - ib;
        });
        return out;
    }
    /* 18 Dec 2026 (Claude, the two squares in the strip): two stations are named «1 محمد أيوب» and
       «2 محمد أيوب», so their first character is a number and the strip drew a «١» chip and a «٢» chip that
       read as two more letters on a TV. The strip draws ONE «أرقام» chip for every number-initial station:
       letter === "#" is that group, and it is not a letter anywhere else in this file. */
    function isDigitLetter(ch) { return !!ch && /[0-9\u0660-\u0669]/.test(ch); }
    function items() {
        var base = catItems(), out = [], i, ch;
        for (i = 0; i < base.length; i++) {
            if (langOnly && base[i].cat !== "translation") continue;
            if (letter) {
                ch = firstLetter(base[i]);
                if (letter === "#" ? !isDigitLetter(ch) : ch !== letter) continue;
            }
            out.push(base[i]);
        }
        return out;
    }
    /* «أحمد الطرابلسي - رواية قالون عن نافع» is one station name; the part after the dash is its riwaya,
       so the row reads as a name 28px and a line 22px instead of one long line that has to be clipped */
    function splitName(o) {
        var n = o ? (APL.lang === "ar" ? o.ar : (o.en || o.ar)) : "", at = n.indexOf(" - ");
        /* 14 Dec 2026 (French scan of every screen): the station table carries an Arabic and an English name
           only, so a French interface showed the English one. APL.t translates what the French table knows -
           the category names - and returns every reciter's name unchanged. */
        var fr = (APL.lang !== "ar" && APL.t) ? APL.t : null;
        if (at > 0) { var nm = n.slice(0, at), sub = n.slice(at + 3).replace(/^\s+/, ""); if (fr) { nm = fr(nm); sub = fr(sub); } return { name: nm, sub: sub }; }
        /* a station with no riwaya needs no second line: the category is already the list header */
        return { name: fr ? fr(n) : n, sub: "" };
    }

    /* ---------- playback ---------- */
    function pick(id) {
        var r = R(), prev = curId(), s = rs();
        /* OK on the station that is playing stops it; another station switches (the launcher's own rule) */
        if (r && (id || "") === prev && (s.playing || s.starting || s.wanted)) {
            try { r.stop(); } catch (e0) {}
            toast(L("تم إيقاف الراديو", "Radio stopped"));
            setTimeout(function () { if (openFlag) render(nav && nav.index); }, 150);
            return;
        }
        sys.setPref("radioStation", id || "");
        var o = id ? S().get(id) : null;
        toast(L("جاري تشغيل: ", "Playing: ") + (o ? splitName(o).name : L("الإذاعة الأصلية · القاهرة", "Original radio · Cairo")) + " …");
        if (!r) return;
        try { r.stop(); } catch (e1) {}
        setTimeout(function () {
            try {
                r.play().then(function () { if (openFlag) render(nav && nav.index); },
                    function (e) {
                        try { APL.toast((e && e.message) || L("الراديو يحتاج إنترنت", "The radio needs the internet"), false, "error"); } catch (e2) {}
                        if (openFlag) render(nav && nav.index);
                    });
            } catch (e2) {}
        }, 350);
    }
    function step(dir) {
        var list = items(), i, at = -1;
        if (!list.length) return;
        for (i = 0; i < list.length; i++) if (list[i].id === curId()) { at = i; break; }
        var n = at < 0 ? 0 : ((at + dir) % list.length + list.length) % list.length;
        pick(list[n].id);
    }
    function toggleFav(id) {
        var f = favList(), at = f.indexOf(id);
        if (at >= 0) { f.splice(at, 1); toast(L("اتشالت من المفضلة", "Removed from favourites")); }
        else { f.push(id); toast(L("اتضافت للمفضلة", "Added to favourites")); }
        sys.setPref("radioFavs", f);
        render(nav && nav.index);
    }

    /* ---------- the volume element (the TV's real volume) ---------- */
    function vol() { try { return sys.audio.getVolume(); } catch (e) { return 0; } }
    function setVol(v) {
        v = Math.max(0, Math.min(100, Math.round(v)));
        try { sys.audio.setVolume(v); } catch (e) {}
        paintVol();
    }
    function paintVol() {
        if (!inner) return;
        var v = vol(), n = inner.querySelector(".ard__volnum"), f = inner.querySelector(".ard__volbar i");
        if (n) n.textContent = APL.pct ? APL.pct(v) : num(v) + (APL.lang === "fr" ? " %" : "%");
        if (f) f.style.width = v + "%";
    }

    /* ---------- the player panel ---------- */
    function icon(path, extra) {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + ">" + path + "</svg>";
    }
    var I_PREV = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.2 12 17 6.4v11.2z"/><rect x="5.2" y="6.2" width="2.4" height="11.6" rx="1.2"/></svg>';
    var I_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.8 12 7 6.4v11.2z"/><rect x="16.4" y="6.2" width="2.4" height="11.6" rx="1.2"/></svg>';
    var I_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.4 5.6 19 12 8.4 18.4z"/></svg>';
    var I_STOP = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>';

    function tbtn(ic, label, run, extra) {
        var b = el("div", "ard__tbtn" + (extra || ""));
        b.appendChild(el("span", "ard__tbico", ic));
        b.appendChild(el("span", "ard__tblab", label));
        b.addEventListener("click", run);
        reg(b, run);
        return b;
    }

    function cardPlayer() {
        var c = el("div", "ab-card ard__player");
        var st = el("div", "ard__state");
        var on = isPlaying();
        st.appendChild(el("span", "ard__dot" + (on ? " is-on" : "")));
        st.appendChild(el("span", "ard__statet", on ? L("قيد التشغيل", "Playing") : (isStarting() ? L("جارٍ التشغيل…", "Starting…") : L("غير مشغّل", "Not playing"))));
        c.appendChild(st);

        var id = playingId(), o = id ? S().get(id) : null;
        c.appendChild(el("div", "ard__name", o ? splitName(o).name : L("الإذاعة الأصلية · القاهرة", "Original radio · Cairo")));
        var sub = o ? (splitName(o).sub || catName(o.cat)) : catName("quran");
        var ep = null;
        try { if (o && R() && R().episodeInfo) ep = R().episodeInfo(o.id); } catch (e0) {}
        if (ep) sub += " · " + L("الحلقة ", "Episode ") + num(ep.i + 1) + L(" من ", " of ") + num(ep.n) + (ep.name ? ": " + ep.name : "");
        c.appendChild(el("div", "ard__sub", sub));

        var ctr = el("div", "ard__ctr");
        /* v1.41: in a right-to-left screen «السابق» is to the right and its arrow points right, «التالي» is to
           the left and points left. The two glyphs were not mirrored, so both pointed the wrong way. */
        var rtl = false;
        try { rtl = (document.documentElement.getAttribute("dir") || "") === "rtl"; } catch (e) { rtl = false; }
        ctr.appendChild(tbtn(rtl ? I_NEXT : I_PREV, L("السابق", "Previous"), function () { step(-1); }));
        ctr.appendChild(tbtn(on ? I_STOP : I_PLAY, on ? L("إيقاف", "Stop") : L("تشغيل", "Play"), function () { pick(curId()); }, " ard__tbtn--main"));
        ctr.appendChild(tbtn(rtl ? I_PREV : I_NEXT, L("التالي", "Next"), function () { step(1); }));
        c.appendChild(ctr);

        /* design row 21: adding a station to the favourites was reachable only by holding OK, and a TV
           remote gives no hint that a press can be held - a rule the design system states plainly: no
           action may exist on the long press alone. The named button does it in one press and says which
           way it will go; the hold stays as the shortcut for whoever already knows it. */
        /* only when there is a station to act on: a button that does nothing is worse than no button */
        if (curId()) {
            var favOn = favList().indexOf(curId()) >= 0;
            var favBtn = el("div", "ard__fav" + (favOn ? " is-on" : ""), favOn ? L("إزالة من المفضلة", "Remove from favourites") : L("أضف للمفضلة", "Add to favourites"));
            var favRun = function () { var id2 = curId(); if (id2) toggleFav(id2); };
            favBtn.addEventListener("click", favRun);
            reg(favBtn, favRun);
            c.appendChild(favBtn);
        }

        /* the kids episode lists keep their «from the beginning» row */
        if (o && ep) {
            var rb = el("div", "ard__restart", L("من الأول", "From the beginning"));
            var run = function () {
                try { R().epReset(o.id); } catch (e1) {}
                var s = rs();
                if (s.playing || s.starting || s.wanted) {
                    try { R().stop(); } catch (e2) {}
                    setTimeout(function () { try { R().play(); } catch (e3) {} }, 400);
                } else pick(o.id);
            };
            rb.addEventListener("click", run);
            reg(rb, run);
            c.appendChild(rb);
        }
        var lt = listenLine();
        if (lt) c.appendChild(el("div", "ard__listen", lt));
        return c;
    }

    /* the listening time in full words: «00 ساعة · 00 دقيقة», never «0 س 00 د» (the owner's rule on numbers) */
    /* Each block is number+unit as ONE unit (the unit 8px from its number) and the blocks are separated by
       40px and a dot, so the grouping is visible from the spacing and not only from the order. */
    /* 12 Dec 2026 (owner): the listening line on this screen is the launcher's own format - «٠ س ٠٠ د» -
       while the words formatter below stays for the player card's line */
    function hmShort(ms) {
        var m = Math.max(0, Math.round((Number(ms) || 0) / 60000)), h = Math.floor(m / 60), mm = m % 60;
        /* 19 Dec 2026 (Claude, final review): a bare «m» can be read as «mètres» in French, so French says
           «min» - «0 h 00 min» - and English keeps «0 h 00 m». Arabic keeps the words (hmCard).
           MEASURED at fontScale 150, French: the today card holds «23 h 59 min» with 0 px cut (the most a
           day can hold) and the month card holds «744 h 59 min» with 0 px cut (31 days of 24 h, the most a
           month can hold). Only an impossible 123 h in ONE day clips, by 11 px. */
        var hu = L("س", "h"), mu = APL.lang === "fr" ? "min" : L("د", "m");
        var txt = h + " " + hu + " " + (mm < 10 ? "0" : "") + mm + " " + mu;
        return APL.digits ? APL.digits(txt) : txt;
    }
    /* 18 Dec 2026 (Claude): «٠ س ٠٠ د» was rejected as too short to read as a duration and «٠٠:٠٠» as a wall
       clock, so the card says the time in words - «٠ ساعة ٠٠ دقيقة» - with no dot between the two parts, and it
       is never truncated (the card is a column, so the value has the card's full width). The Arabic number rules
       are the ones this screen already follows: 1 and 2 carry no digit (ساعة، ساعتان), 3-10 take the plural,
       11 and up the singular, and 0 takes the singular with its digit («٠ ساعة»). */
    function cardWord(n, one, two, few, many, pad) {
        var d = ((pad && n < 10) ? "0" : "") + n;
        if (APL.lang === "ar") {
            if (n === 1) return one;
            if (n === 2) return two;
            if (n === 0) return num(d) + " " + one;
            return num(d) + " " + (n <= 10 ? few : many);
        }
        return num(d) + " " + (n === 1 ? one : many);
    }
    function hmCard(ms) {
        /* 19 Dec 2026 (measured in French at 150%): the words form is an Arabic decision - «٠ ساعة ٠٠ دقيقة».
           In French and English the same words («0 heures 00 minutes») are far wider than the value box and the
           card truncated them by 69px and 128px. Those two languages keep the compact form the card had before,
           which fits: «0 h 00 min» / «0 h 00 m». Arabic keeps the words. */
        if (APL.lang !== "ar") return hmShort(ms);
        var m = Math.max(0, Math.round((Number(ms) || 0) / 60000)), h = Math.floor(m / 60), mm = m % 60;
        return cardWord(h, L("ساعة", "hour"), L("ساعتان", "two hours"), L("ساعات", "hours"), L("ساعة", "hours"), false) +
            " " + cardWord(mm, L("دقيقة", "minute"), L("دقيقتان", "two minutes"), L("دقائق", "minutes"), L("دقيقة", "minutes"), true);
    }
    function hmWords(ms) {
        var m = Math.max(0, Math.round((Number(ms) || 0) / 60000)), h = Math.floor(m / 60), mm = m % 60;
        /* plural() returns the bare word for 0 and for 11 and up — that is how the line came out
           «ساعة · دقيقة» with nothing counted. The count is written here, except in the two cases
           where Arabic carries it inside the word: 1 «ساعة» and 2 «ساعتان». */
        function blk(n, one, two, few, many) {
            /* Arabic takes one/two/few/many; French and English keep the digit and only inflect the word */
            var t = APL.lang === "ar" ? plural(n, one, two, few, many) : (num(n) + " " + (n === 1 ? one : many)), sp = t.indexOf(" ");
            var ntxt = sp > 0 ? t.slice(0, sp) : (n === 1 || n === 2 ? "" : num(n));
            var word = sp > 0 ? t.slice(sp + 1) : t;
            return '<span class="ard__hm"><span class="ard__hmn">' + ntxt + '</span><span class="ard__hmu">' + word + '</span></span>';
        }
        return blk(h, L("ساعة", "hour"), L("ساعتان", "two hours"), L("ساعات", "hours"), L("ساعة", "hours")) +
            '<span class="ard__hmsep">\u00b7</span>' +
            blk(mm, L("دقيقة", "minute"), L("دقيقتان", "two minutes"), L("دقائق", "minutes"), L("دقيقة", "minutes"));
    }
    function listenLine() {
        var t = null;
        try { if (APL.listenTime && APL.listenTime.totals) t = APL.listenTime.totals(); } catch (e) {}
        if (!t) return "";
        /* nothing listened today and nothing this month: the two rows would read «00 ساعة · 00 دقيقة» twice */
        if (!(Number(t.day) > 0) && !(Number(t.month) > 0)) return "";
        /* Two rows, not one: at the 28px floor the single line wrapped mid-block and left
           «0 دقيقة» alone on a second line, which reads as a broken number. */
        return '<span class="ard__lstrow">' + L("سماع القرآن \u2014 اليوم ", "Quran listening - today ") + hmWords(t.day) + '</span>' +
            '<span class="ard__lstrow">' + L("هذا الشهر ", "this month ") + hmWords(t.month) + '</span>';
    }

    function cardVolume() {
        var c = el("div", "ab-card ard__vol");
        var row = el("div", "ard__volrow");
        row.appendChild(el("span", "ard__vollab", L("حجم الصوت", "Volume")));
        var bar = el("span", "ard__volbar");
        var fill = el("i");
        fill.style.width = vol() + "%";
        bar.appendChild(fill);
        row.appendChild(bar);
        row.appendChild(el("span", "ard__volnum", APL.pct ? APL.pct(vol()) : num(vol()) + (APL.lang === "fr" ? " %" : "%")));
        row.setAttribute("data-vol", "1");
        reg(row, function () {}, { vol: true });
        c.appendChild(row);
        return c;
    }

    /* ---------- the category rail and the station list ---------- */
    function railCard() {
        var c = el("div", "ab-card ard__rail");
        var add = function (key, label) {
            var it = el("div", "ard__cat" + (cat === key ? " is-on" : ""), label);
            var run = function () { if (cat !== key) { cat = key; letter = ""; render(0); } };
            it.addEventListener("click", run);
            reg(it, run);
            c.appendChild(it);
        };
        add(FAV, "\u2605 " + L("المفضلة", "Favourites"));
        for (var i = 0; i < CAT_ORDER.length; i++) add(CAT_ORDER[i], catName(CAT_ORDER[i]));
        return c;
    }

    /* the station rows of the current filter: shared by the first build and the in-place refill */
    function fillRows(body, list, cur) {
        var i, o, sn, on, row, main, sid, run;
        while (body.firstChild) body.removeChild(body.firstChild);
        if (!list.length) {
            body.appendChild(el("div", "ard__empty", cat === FAV ? L("لا توجد إذاعات في المفضلة — اضغط OK مطوّلاً على أي إذاعة لإضافتها", "No favourites yet - hold OK on a station to add it") : L("لا توجد إذاعات في هذا التصنيف", "No stations in this category")));
            return;
        }
        var rest = [];
        for (i = 0; i < list.length; i++) {
            o = list[i]; sn = splitName(o); on = o.id === cur;
            row = el("div", "ard__row" + (on ? " is-playing" : ""));
            main = el("div", "ard__rmain");
            main.appendChild(el("div", "ard__rname", sn.name));
            if (sn.sub) main.appendChild(el("div", "ard__rsub", sn.sub));
            row.appendChild(main);
            /* 14 Dec 2026 (owner): «نجمة المفضلة مش على كارت الإذاعة» - the star was only drawn on a station
               that was already a favourite, so a viewer had no way to see the mark, let alone what it means,
               and the only way to make one was a long press (which the design rules forbid as the sole path).
               Every station carries the star now: hollow when it is not a favourite, filled when it is. */
            var isFav = favList().indexOf(o.id) >= 0;
            var star = el("span", "ard__rfav" + (isFav ? " is-on" : ""), isFav ? "\u2605" : "\u2606");
            star.setAttribute("aria-label", isFav ? L("في المفضلة", "In favourites") : L("مش في المفضلة", "Not in favourites"));
            row.appendChild(star);
            if (on) row.appendChild(el("span", "ard__rdot"));
            sid = o.id;
            run = (function (id) { return function () { pick(id); }; })(sid);
            row.addEventListener("click", run);
            reg(row, run, { sid: sid, hold: (function (id) { return function () { toggleFav(id); }; })(sid) });
            /* 2 Jan 2027 (measured: 181 rows = 697 elements built in one go = a 65 ms long task on the press): the
               first 60 rows - more than a screenful plus a buffer - are attached now, the rest in an idle callback.
               The rows are built and registered in the SAME loop order either way, so tiles[] and the remote's
               order are exactly what they were; the second batch only attaches elements that already have their
               place in that order, then refreshes the nav's geometry. */
            if (i < 30) body.appendChild(row); else rest.push(row);
        }
        if (rest.length) {
            var attach = function () {
                for (var r2 = 0; r2 < rest.length; r2++) body.appendChild(rest[r2]);
                if (nav) { try { nav.setTiles(tiles.map(function (t) { return t.el; }), true); } catch (eNV) {} }
                rest = [];
            };
            /* after the first frame, not on idle: the screen is painted with the rows that fit, and the rest lands
               in the next frame or two - a slower idle callback made "built" (the quiet-DOM proxy) worse than the
               freeze it removed. */
            if (global.requestAnimationFrame) global.requestAnimationFrame(function () { global.setTimeout(attach, 0); });
            else global.setTimeout(attach, 16);
        }
    }
    /* the letter changed while the remote was on the strip: swap the rows under it, leave the focus alone */
    function refillRows(chipIdx) {
        if (!listBody || listRowStart < 0) return;
        var list = items();
        if (tiles.length > listRowStart) tiles.length = listRowStart;
        fillRows(listBody, list, playingId());
        if (listCountEl) listCountEl.textContent = "· " + num(list.length);
        listBody.scrollTop = 0;
        if (nav) { nav.setTiles(tiles.map(function (t) { return t.el; }), true); nav.focus(chipIdx); }
    }

    function listCard() {
        var c = el("div", "ard__list ard__list--flat");
        /* 12 Dec 2026 (owner): the strip is one row across the screen, the launcher's own shape - a letter
           that has no station here is never drawn, and «كل» clears the filter. */
        var catAll = catItems(), letters = lettersFor(catAll);
        var cardAt = tiles.length;   /* this card's first tile in the build order (the chips) */
        var strip = el("div", "ard__letters");
        var allChip = el("span", "ard__lt ard__lt--all" + (letter === "" ? " is-on" : ""), L("الجميع", "All"));
        /* 12 Dec 2026 (owner, items 2 and 4): one rule for every chip - OK filters when it is a different
           letter and drops into the list when it is the one already filtering. «الجميع» is the way back to
           everything, and pressing it when nothing is filtered does nothing at all (no jump to the list). */
        /* the chip keeps the cursor when the list is rebuilt: its position in the focus order is the first row's
           position plus its own place in the strip (18 Dec 2026, item 60 - the index is worked out when it is used) */
        var allRun = function () {
            if (letter !== "" || langOnly) { letter = ""; langOnly = false; render(listStart + 0); }
        };
        allChip.addEventListener("click", allRun);
        reg(allChip, allRun, { chip: true, letter: "" });
        strip.appendChild(allChip);
        /* 18 Dec 2026 (Claude): every number-initial station shares one «أرقام» chip instead of a chip per digit -
           the label is a word, so it grows like «الجميع» (ard__lt--wide) */
        var specs = [], hasDigits = false;
        letters.forEach(function (ch) {
            if (isDigitLetter(ch)) { hasDigits = true; return; }
            specs.push({ ch: ch, label: ch });
        });
        if (hasDigits) specs.push({ ch: "#", label: L("أرقام", "Numbers") });
        specs.forEach(function (sp, chAt) {
            var chip = el("span", "ard__lt" + (sp.ch === "#" ? " ard__lt--wide" : "") + (letter === sp.ch ? " is-on" : ""), sp.label);
            var run = function () {
                /* filter, keep the cursor on this chip - found by element, because the chip's index changes when
                   build() moves the list card and the rail into the focus order */
                if (letter !== sp.ch) { letter = sp.ch; render(listStart + chAt + 1); return; }
                /* the same letter again: keep the filter and move the cursor to its first station; when the
                   filter leaves no station the cursor stays on the chip and the empty line stays up */
                if (nav && listRowStart >= 0 && tiles[listRowStart]) nav.focus(listRowStart);
            };
            chip.addEventListener("click", run);
            reg(chip, run, { chip: true, letter: sp.ch });
            strip.appendChild(chip);
        });
        c.appendChild(strip);

        var body = el("div", "ard__lbody");
        c.appendChild(body);
        listBody = body;
        stripCount = tiles.length - cardAt;   /* the strip's chips: they open the list card's block of tiles */
        listStart = cardAt;   /* correct for render(), which appends the card straight into the focus order; build() sets it again after it moves the cards */
        listRowStart = tiles.length;   /* provisional: build() sets both positions again once the list and the rail are in order */
        fillRows(body, items(), playingId());
        return c;
    }

    /* ---------- the nine-item bar (the list lives in abrar-chrome.js) ---------- */
    function navItems() { return APL.abrarChrome.navItems("radio"); }
    function buildNavBar() {
        inner.appendChild(APL.abrarChrome.buildNav({ current: "radio", reg: reg }));
    }

    function build() {
        /* a rebuild starts from an empty tile list: the screen is dropped on close (see close()) and built
           again on the next open, so nothing from the last build may survive in these module references */
        tiles = []; rendered = false; listBody = null; listRowStart = -1; listStart = -1; stripCount = 0; listCountEl = null;
        root = el("section", "ab-screen ard");
        root.setAttribute("role", "main");
        inner = el("div", "ab-screen__inner ard__inner");
        if (APL.abrarChrome) inner.appendChild(APL.abrarChrome.topBar({ back: function () { close(); }, title: L("الراديو", "Radio") }));
        var wrap = el("div", "ard__wrap");
        var right = el("div", "ard__right");
        right.appendChild(cardPlayer());
        right.appendChild(cardVolume());
        var left = el("div", "ard__left");
        /* design round 28 (Muse 26): the focus order follows the reading order - play, volume, the letter
           grid, the stations - and the category rail is the LAST stop, not a step between volume and the
           list. The rail is built first because it sits above the list on screen, so its tiles are cut out
           and put back at the end. */
        var railAt = tiles.length;
        left.appendChild(railCard());
        var railTiles = tiles.splice(railAt);
        var listAt = tiles.length;
        left.appendChild(listCard());
        var listTiles = tiles.splice(listAt);
        railFrom = tiles.length;
        tiles = tiles.concat(listTiles, railTiles);
        /* 18 Dec 2026 (item 60): the real positions, once the list and the rail are in their final order - listStart is
           the card's first tile (the «الجميع» chip), and the rows begin after the strip's chips. */
        listStart = tiles.length - railTiles.length - listTiles.length;
        listRowStart = listStart + stripCount;
        railTo = tiles.length - 1;
        wrap.appendChild(right);
        wrap.appendChild(left);
        inner.appendChild(wrap);
        root.appendChild(inner);
        document.body.appendChild(root);

        nav = new APL.Nav({
            /* 14 Dec 2026 (owner, on his TV): «لما اتنقل لذاعات بلغات أخرى وقصص الصحابة الريموت بينزل تحت».
               The three mode buttons sit on one row at y=196 and the letter rail starts at y=240, and this nav
               let Left and Right cross rows: the letter 44px below the button won the horizontal move, so the
               two buttons could not be entered from anywhere (measured: from the first button Left landed on
               «ب», from the second on «خ»). Rows are rows now - Left and Right stay on the row they are on. */
            rows: true,
            onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
            /* 12 Dec 2026 (owner): the launcher filters the stations the moment the remote lands on a letter -
               no OK. The strip keeps the focus; only the rows under it change. */
            onFocus: function (i) {
                var t = tiles[i];
                if (!t || !t.chip || t.letter === letter) return;
                letter = t.letter;
                var k;
                for (k = 0; k < tiles.length; k++) if (tiles[k].chip) tiles[k].el.classList.toggle("is-on", tiles[k].letter === letter);
                refillRows(i);
            },
            onBack: function () { if (filterOn()) clearFilters(); else close(); },
            canHold: function (i) { return !!(tiles[i] && tiles[i].hold); },
            onLongPress: function (i) { if (tiles[i] && tiles[i].hold) tiles[i].hold(); },
            onKey: function (code) {
                var t = tiles[nav.index];
                /* wherever the reader is before the rail is where UP from the rail goes back to */
                if (railFrom > 0 && nav.index < railFrom) railReturn = nav.index;
                /* design round 28 (Muse 26): the rail is the last stop in the order, so UP from it must not
                   walk back through the whole list - it returns to the tile the reader came from. */
                if (code === APL.KEY.UP && railFrom > 0 && nav.index >= railFrom && nav.index <= railTo) {
                    nav.focus(Math.max(0, Math.min(railReturn, railFrom - 1)));
                    if (APL.sound) APL.sound.tick();
                    return true;
                }
                if (!t || !t.vol) return false;
                if (code === APL.KEY.RIGHT) { setVol(vol() - 2); return true; }
                if (code === APL.KEY.LEFT) { setVol(vol() + 2); return true; }
                return false;
            }
        });
        if (!fitBound) { fitBound = true; global.addEventListener("resize", fit); }
        if (!radioBound && R() && R().onChange) { radioBound = true; R().onChange(function () { if (openFlag) render(nav && nav.index); }); }
    }

    function fit() {
        if (!root) return;
        var w = global.innerWidth || 1920;
        root.style.setProperty("--ab-s", String(Math.round((w / 1920) * 10000) / 10000));
    }

    /* round 23: render() is the ~51ms block on the first open (the station list and the two panels),
       so it is done once while the TV is idle and skipped on open when nothing changed. */
    var rendered = false;

    function render(keepIdx) {
        if (!inner) return;
        var keep = (keepIdx !== undefined && keepIdx !== null && keepIdx >= 0) ? keepIdx : 0;
        tiles = [];
        var wrap = inner.querySelector(".ard__wrap");
        var bar = inner.querySelector(".ah-nav");
        if (wrap) wrap.parentNode.removeChild(wrap);
        if (bar) bar.parentNode.removeChild(bar);
        wrap = el("div", "ard__wrap ard__wrap--one");
        wrap.appendChild(el("div", "ard__title", L("إذاعات القرآن الكريم", "Holy Quran Radio")));
        var top = el("div", "ard__top");
        /* the launcher's own line, always on screen: «ساعات سماع القرآن اليوم … · وهذا الشهر …», counted from
           the app's own listening clock (APL.listenTime) - not a fixed string, and not hidden at zero */
        var t = null;
        try { if (APL.listenTime && APL.listenTime.totals) t = APL.listenTime.totals(); } catch (e) {}
        /* 18 Dec 2026 (Claude's decision, option A): the bar is four cards in a 2x2 grid, one fact each - the
           two listening totals, what is playing and the station - label over value at 28px, instead of two
           long lines that had to be read as a sentence. Padding sits inside each card (780x140 + 20 gap), the
           only arithmetic in the spec that closes: 140x2 + 20 = 300 and 780x2 + 20 = 1580 of 1600. */
        var grid = el("div", "ard__grid");
        var mkCard = function (lab, val, cls, col) {
            var c = el("div", "ard__card" + (col ? " ard__card--col" : ""));
            c.appendChild(el("div", "ard__lab", lab));
            c.appendChild(el("div", "ard__val " + (cls || ""), val));
            grid.appendChild(c);
            return c;
        };
        if (t) {
            /* 18 Dec 2026 (Claude, his option 2): the labels drop to «الاستماع اليوم» and «الاستماع هذا الشهر» so the
               value «٠ ساعة ٠٠ دقيقة» fits on ONE line beside them - the two-line card cost the list a row (the body
               went 404.7 -> 368.3px, 5 -> 4 rows at fontScale 150), and the value carries its own units, so the
               shorter label does not take a fact away. Claude's wording, verbatim. */
            mkCard(L("الاستماع اليوم", "Listening today"), hmCard(t.day), "ard__listen");
            mkCard(L("الاستماع هذا الشهر", "Listening this month"), hmCard(t.month), "ard__month");
        }
        /* 13 Dec 2026 (owner, on his TV: «بس مبتعرضش اسم المحطة اللي شغالة»): this layout had no line that named
           the station at all - the only sign was a marker on a row that may not even be in the open category.
           The name sits next to the listening hours, so the screen says what is playing as soon as it opens. */
        var nowId = playingId(), nowO = nowId ? S().get(nowId) : null;
        mkCard(L("\u0642\u064a\u062f \u0627\u0644\u062a\u0634\u063a\u064a\u0644", "Playing"),
            nowO ? splitName(nowO).name : "\u2014", "ard__now" + (isPlaying() ? " is-on" : ""));
        mkCard(L("\u0627\u0644\u0625\u0630\u0627\u0639\u0629", "Station"),
            (nowO && splitName(nowO).sub) ? splitName(nowO).sub : "\u2014", "ard__station");
        top.appendChild(grid);
        var btns = el("div", "ard__btns");
        var origBtn = el("div", "ard__btn ard__btn--orig" + (playingId() ? "" : " is-on"), L("الإذاعة الأصلية · القاهرة", "Original radio · Cairo"));
        var origRun = function () { pick(""); };
        origBtn.addEventListener("click", origRun);
        reg(origBtn, origRun);
        btns.appendChild(origBtn);
        if (S() && S().cats && S().cats.translation) {
            var langBtn = el("div", "ard__btn ard__btn--lang" + (langOnly ? " is-on" : ""),
                langOnly ? L("إذاعات بلغات أخرى · مفعّل", "Non-Arabic stations · On") : L("إذاعات بلغات أخرى", "Non-Arabic stations"));
            langBtn.setAttribute("aria-pressed", langOnly ? "true" : "false");
            var langIndex = tiles.length;
            var langRun = function () { langOnly = !langOnly; letter = ""; render(langIndex); };
            langBtn.addEventListener("click", langRun);
            reg(langBtn, langRun);
            btns.appendChild(langBtn);
        }
        /* 13 Dec 2026 (owner): «قصص الصحابة» is its own page of the radio, opened from here the way the
           non-Arabic stations are - the same pill, the same row, one press away. */
        if (APL.abrarSahaba) {
            var sahBtn = el("div", "ard__btn ard__btn--sahaba", L("قصص الصحابة", "Companions' stories"));
            var sahRun = function () { try { APL.abrarSahaba.open(); } catch (eS) {} };
            sahBtn.addEventListener("click", sahRun);
            reg(sahBtn, sahRun);
            btns.appendChild(sahBtn);
        }
        /* 23 Dec 2026 (owner: «أبرار هندرِج ميزة تلاوات مختارة برضه فيه»): the recitations page of
           شبكة تلاوة, opened from here the way the Companions' stories are - the same pill, the same row. */
        /* 2 Jan 2027 (main's order: talawat next): js/abrar-talawat.js is 73,981 bytes and this row is the only
           way in. The button is always drawn now - it used to be conditional on the module, so making the page lazy
           would have removed the row itself - and the press loads the page with the same failure surface as every
           other lazy screen (a message naming the file, OK retries). */
        var tlwBtn = el("div", "ard__btn ard__btn--talawat", L("تلاوات مختارة", "Selected recitations"));
        var tlwRun = function () {
            if (APL.abrarTalawat && APL.abrarTalawat.open) { try { APL.abrarTalawat.open(); } catch (eT) {} return; }
            if (APL.loadFail) {
                APL.loadFail.load(["js/abrar-talawat.js"], function () {
                    if (APL.abrarTalawat && APL.abrarTalawat.open) { try { APL.abrarTalawat.open(); } catch (e2) {} }
                    else if (APL.loadFail) APL.loadFail.show("js/abrar-talawat.js", tlwRun);
                });
                return;
            }
            if (APL.lazyLoad) APL.lazyLoad("js/abrar-talawat.js", function (ok) { if (ok && APL.abrarTalawat) APL.abrarTalawat.open(); });
        };
        tlwBtn.addEventListener("click", tlwRun);
        reg(tlwBtn, tlwRun);
        btns.appendChild(tlwBtn);
        top.appendChild(btns);
        wrap.appendChild(top);
        wrap.appendChild(listCard());
        wrap.appendChild(el("div", "ard__hint", L("الأسهم للتنقل · الحروف تصفّي فورًا · OK للاختيار · اضغط OK مطوّل للمفضلة ★ · رجوع للإلغاء",
                                                  "Arrows move · letters filter at once · OK to choose · hold OK for favourite ★ · Back to cancel")));
        inner.appendChild(wrap);
        buildNavBar();
        scrollToPlaying();
        if (!nav) return;
        if (APL.abrarChrome && APL.abrarChrome.withBarTiles) APL.abrarChrome.withBarTiles(tiles, inner);
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        nav.focus(tiles.length ? Math.min(keep, tiles.length - 1) : 0);
        rendered = true;
    }

    /* the station that is playing is brought into view when the screen opens on a long list */
    function scrollToPlaying() {
        var body = inner.querySelector(".ard__lbody"), row = inner.querySelector(".ard__row.is-playing");
        if (!body || !row) return;
        var rb = row.getBoundingClientRect(), bb = body.getBoundingClientRect();
        /* snap to a row boundary so the list never opens on a half row.
           14 Dec 2026 (measured): the step was the constant 102 - an older row height - while the rows are
           52px plus the list's 8px gap, so every snap drifted and the list opened between two rows. The pitch
           is measured from the DOM now (two rows apart, so padding and the big-text height come with it), and
           the boundary is counted from the first row, not from the top of the padding box. */
        var rows = body.querySelectorAll(".ard__row"), step = 0;
        if (rows.length > 1) step = Math.round(rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top);
        if (!(step > 0)) step = Math.round(row.getBoundingClientRect().height) + 8;
        var firstTop = rows.length ? (rows[0].getBoundingClientRect().top - bb.top + body.scrollTop) : 0;
        var y = Math.max(0, body.scrollTop + (rb.top - bb.top) - 140);
        body.scrollTop = Math.max(0, firstTop + Math.round((y - firstTop) / step) * step);
    }

    /* the play button is where the screen opens (the panel's main action) */
    function primaryIndex() {
        for (var i = 0; i < tiles.length; i++) if (tiles[i].el && tiles[i].el.className.indexOf("ard__tbtn--main") >= 0) return i;
        return 0;
    }

    function open() {
        /* v1.46: one screen open at a time - see APL.closeScreens in js/navigation.js */
        if (APL.closeScreens) APL.closeScreens("radio");
        if (!root) build();
        openFlag = true;
        /* a screen rendered while hidden measured zero rects, so the list is re-aligned here */
        if (rendered) { scrollToPlaying(); var pi = primaryIndex(); if (nav && tiles.length) nav.focus(pi); }
        /* 13 Dec 2026 (the panel read this line): this used to be render(primaryIndex()), and primaryIndex()
           is evaluated as the ARGUMENT - before render() has rebuilt `tiles` - so on the first open it read
           the empty list, returned 0, and the focus landed on the play button instead of the first station.
           The boot-time warm render hid it by having built the list earlier. Render first, then ask where to
           put the focus. */
        else { render(0); if (nav) nav.focus(primaryIndex()); }
        if (APL.sessionResume) APL.sessionResume.note("radio");
        fit();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-abrar-home");
        APL.pushNav(nav);
        /* 14 Dec 2026 (owner, measured on the radio): the focus was set BEFORE the screen was shown, and
           setFocus() in js/navigation.js refuses the ring while the Home still covers the screen - so the
           screen opened with the only ring in the document still painted on the covered Home card and
           nothing at all on the radio. Measured: 1 ring, the Home hero, hidden at 0,0; after this re-assert,
           1 ring on the radio's own button. */
        if (nav && tiles.length) nav.focus(nav.index >= 0 ? nav.index : 0);
    }
    function close() {
        if (!openFlag) return;
        openFlag = false;
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-abrar-home");
        APL.popNav(nav);
        /* 13 Dec 2026 (measured, CPU x6): this screen is 697 elements - 181 station rows - and leaving it in
           the document made every OTHER screen carry it (home: 1046 elements of which 697 were this closed
           screen). It is dropped here; open() already rebuilds it (`if (!root) build()`), which costs about
           236ms on the press that opens the radio, once, instead of 697 elements on every screen always. */
        try { if (root && root.parentNode) root.parentNode.removeChild(root); } catch (eDrop) {}
        root = null; inner = null; nav = null; rendered = false;
    }

    /* round 23 built the whole radio here, idle after the Home Screen, to save the ~51ms first press.
       13 Dec 2026 (measured, CPU x6): that pre-build is 697 elements - 181 station rows with their names and
       subtitles - and it stays in the document on EVERY screen, more than half the page: the home screen
       held 1046 elements of which 697 were this closed screen, and each open screen carried them too.
       The trade is now the other way: the screen builds on the first press (open() already did
       `if (!root) build()`), so the document carries only what is showing. */

    APL.abrarRadio = { open: open, close: close, isOpen: function () { return openFlag; }, listenLine: listenLine, hmWords: hmWords };
    /* v1.46: this screen is in the one-screen register (js/navigation.js) */
    if (APL.registerScreen) APL.registerScreen("radio", APL.abrarRadio);
})(window);
