/* ============================================================
   home-status.js — the small lines under the clock on the Home
   Screen: the weather, then the next prayer and the time left.

   Each feature writes its own line; this file owns the box, so a
   feature that has nothing to say (no network, times not fetched
   yet) simply leaves its line empty and nothing moves.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    if (!APL || !APL.sys) return;

    var box = null;
    var rows = {};              // id -> { el, order }

    function build() {
        if (box) return box;
        box = document.createElement("div");
        box.className = "statusx";
        document.body.appendChild(box);
        return box;
    }

    var lastSig = null;

    /* one row, with its click (weather and prayer open the Prayer and Quran page) */
    function makeLine(id) {
        var r = rows[id];
        if (!r || r.html === null || r.html === undefined || r.html === "") return null;
        var line = document.createElement("div");
        line.className = "statusx__row statusx__row--" + id;
        line.innerHTML = r.html;
        /* Chromium < 105 has no :has(): mark rows that hold the prayer widget (replaces .statusx__row:has(.pw)) */
        try { if (line.querySelector(".pw")) line.className += " statusx__row--haspw"; } catch (eHp) {}
        /* 12 Dec 2026 (owner): these rows answered a mouse click and nothing else - no tabindex, no role,
           so the remote's arrows stepped straight over them and OK never opened them. They are Home tiles
           now (registered at the end of paint()), and they carry the row's id so the cursor can be put
           back on the same row after a repaint. */
        if (id === "weather") {
            line._hsRun = function () {
                if (APL.prayerPage && typeof APL.prayerPage.openWeather === "function") {
                    APL.prayerPage.open();
                    APL.prayerPage.openWeather();
                }
            };
        } else if (id === "prayer") {
            line._hsRun = function () {
                if (APL.prayerPage) APL.prayerPage.open();
            };
        } else if (id === "hekam") {
            line._hsRun = function () {
                if (APL.prayerPage && APL.prayerPage.openHekam) {
                    APL.prayerPage.open();
                    APL.prayerPage.openHekam();
                }
            };
        }
        if (line._hsRun) {
            line.style.cursor = "pointer";
            line.setAttribute("tabindex", "0");
            line.setAttribute("role", "button");
            line.setAttribute("data-hsrow", id);
            line.addEventListener("click", function () { line._hsRun(); });
        }
        return line;
    }

    /* v7.1.1 full-width view: the next four occasions (the same ones as the Prayer and Quran page; the Monday/Thursday fast
       and the White Days repeat all the time, so they stay out), as plain cards */
    function occasionsHtml() {
        var o = null, html = "";
        try { o = APL.islamic ? APL.islamic.occasions() : null; } catch (e) { o = null; }
        if (!o || !o.all) return "";
        o.all.filter(function (st) { return st.ev && st.ev.key !== "white" && st.ev.key !== "monthu"; }).slice(0, 4).forEach(function (st) {
            var big, unit = "", now = false;
            if (st.kind === "soon") { big = APL.digits(String(st.days)); unit = APL.t("days"); }
            else if (st.kind === "today") { big = APL.t("Today"); now = true; }
            else if (st.kind === "tonight") { big = APL.t("Tonight"); now = true; }
            else { big = APL.digits(String(st.left)); unit = APL.t("days left"); now = true; }
            html += '<div class="sx-ev' + (now ? " is-now" : "") + '"><div class="sx-ev__name">' + esc(st.name) + '</div>' +
                '<div class="sx-ev__val"><span class="sx-ev__num">' + big + '</span>' + (unit ? '<span class="sx-ev__unit">' + unit + "</span>" : "") + '</div>' +
                '<div class="sx-ev__date">' + (st.exact ? "" : "\u2248 ") + esc(APL.digits(String(st.dateText || ""))) + "</div>" +
                (st.fadl && APL.lang === "ar" ? '<div class="sx-ev__fadl">' + esc(st.fadl) + "</div>" : "") + "</div>";
        });
        return html;
    }

    /* v7.2.1: "verse of the day" for the full-screen widget: one verse of the verified local mushaf (data/quran), short ones only.
       Loaded once, only when this option is on (meta.json 8 KB + one juz file). No tafsir here: the OCR tafsir has no reliable verse mapping. */
    var ayahCache = null, ayahLoading = false;
    function getJ(path, cb) {
        if (APL.dataPack && APL.dataPack.has(path)) { APL.dataPack.get(path, cb); return; }   /* v1.0.24: packed */
        var r = new XMLHttpRequest();
        r.open("GET", global.APL_ASSET ? global.APL_ASSET(path) : path, true); r.timeout = 15000;
        r.onload = function () { try { cb(null, JSON.parse(r.responseText)); } catch (e) { cb(e); } };
        r.onerror = r.ontimeout = r.onabort = function () { cb(new Error("quran")); };
        r.send();
    }
    function dayKey() {
        /* v8.9.108 (audit): the app's one "today" (APL.today, the city's day); the device date only as the fallback */
        try { var t = APL.today ? String(APL.today() || "") : ""; if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t; } catch (e) {}
        var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    }
    function ayahFail() {   /* claude-9a M1: an uncached failure used to re-issue both XHRs on every repaint */
        ayahLoading = false;
        ayahCache = { day: dayKey(), text: "", name: "", n: 0, s: 0 };
    }
    function loadAyah() {
        if (ayahLoading || (ayahCache && ayahCache.day === dayKey())) return;
        ayahLoading = true;
        var d = new Date(), doy = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 864e5);   /* claude-9a L2: Egypt has DST again - floor() drops a day across the spring switch */
        var idx = (doy * 97 + d.getFullYear() * 13) % 6236;
        getJ("data/quran/meta.json", function (e, m) {
            if (e || !m || !m.juz || !m.surahs || m.juz.length !== 30) { ayahFail(); return; }   /* claude-9a L3: a short juz table used to load juz 1 for every ayah */
            var j = 0, i;
            for (i = 0; i < 30; i++) if (m.juz[i] <= idx) j = i;
            getJ("data/quran/juz/" + (j + 1 < 10 ? "0" : "") + (j + 1) + ".json", function (e2, jd) {
                ayahLoading = false;
                if (e2 || !jd || !jd.verses) { ayahFail(); return; }
                var k = idx, v = jd.verses[k - jd.start], tries = 0, s = 0;
                while (v && v.length > 240 && tries < 40 && k + 1 - jd.start < jd.verses.length) { k++; tries++; v = jd.verses[k - jd.start]; }
                if (!v) { ayahFail(); return; }
                for (i = 0; i < 114; i++) if (m.surahs[i] && m.surahs[i][1] <= k) s = i;
                var n = k - m.surahs[s][1] + 1;
                if (n === 1 && s !== 0 && m.opening && v.indexOf(m.opening) === 0) v = v.slice(m.opening.length).replace(/^\s+/, "");
                ayahCache = { day: dayKey(), text: v, name: m.surahs[s][0], n: n, s: s + 1 };
                lastSig = null; paint();
            });
        });
    }
    function ayahHtml() {
        if (!ayahCache || ayahCache.day !== dayKey()) { loadAyah(); return ayahCache ? ayahBlock() : ""; }
        return ayahBlock();
    }
    function ayahBlock() {
        var a = ayahCache; if (!a || !a.text) return "";
        /* 14 Dec 2026 (owner): the ornate parens U+FD3E/U+FD3F around the verse are the same pair the owner
           rejected on the mushaf's ayah marker («قوسين معكوسين»). They were invisible only because this
           card is not mounted; the wrong string would have shown the moment it was. */
        return '<div class="sx-ev sx-ayah"><div class="sx-ayah__t">' + esc(a.text) + '</div><div class="sx-ayah__s">' + APL.enx("سورة ") + esc(a.name) + APL.enx(" · آية ") + APL.digits(String(a.n)) + '</div></div>';
    }

    /* v8.2.0/v8.5.0: fifth choice, today's ayah + its Saadi tafsir excerpt (verified data/tafsir/NN.json). */
    var tfxCache = null, tfxLoading = false;
    function loadTfx() {
        var a = ayahCache; if (tfxLoading || !a || !a.s) return;
        if (tfxCache && tfxCache.day === a.day) return;
        tfxLoading = true;
        getJ("data/tafsir/" + a.s + ".json", function (e2, t) {
            tfxLoading = false;
            var tx = !e2 && t && t.ayahs && t.ayahs[String(a.n)] ? String(t.ayahs[String(a.n)]) : "";
            if (tx.length > 280) tx = tx.slice(0, 275) + "…";
            tfxCache = { day: a.day, text: tx };
            lastSig = null; paint();
        });
    }
    function tafHtml() {
        var h = ayahHtml(), a = ayahCache; if (!a) return h;
        if (!tfxCache || tfxCache.day !== a.day) { loadTfx(); return h; }
        if (!tfxCache.text) return h;   /* v8.9.97: no short tafsir for this ayah: show the ayah alone, never a label under the scholar's name */
        return h + '<div class="sx-ev sx-ayah"><div class="sx-ayah__t">' + tfxCache.text + '</div><div class="sx-ayah__s">تيسير الكريم الرحمن في تفسير كلام المنان · الشيخ السعدي</div></div>';
    }

    /* v8.9.9 audit: the old persHtml line went away (dead code; it also carried an emoji the TV shows as a tofu box). The personal-occasions column is persListHtml below. */

    /* v8.5.0: wisdom from Kalem Tayeb (data/hekam/excerpts.json)
       v8.6.4: the wisdom shown is picked AT RANDOM (never the same one twice in a row): when the data is first read, every time the
       launcher comes back to the Home Screen (APL.hekamOnHome, called from APL.refreshWidgets) and on every 5-minute rotation.
       Before, the widget always started from the first item of the file and then walked through the list in order.
       v8.7.39: the pool is the WHOLE Kalem Tayeb library - 35,219 wisdoms over 53 sections (data/hekam/sec_*.json,
       indexed by data/hekam/sections.json) - not only the 1,000-item excerpts sample. A pick chooses a section at
       random, weighted by how many wisdoms it holds (so every wisdom has the same chance), loads just that one file
       (at most 3 stay in memory; a section file can reach ~1.8 MB) and takes one wisdom from it. Wisdoms over 500
       letters (about 7% of the library) are too long for a Home-screen widget and are skipped here; every one of
       them is still readable in the full reader (Prayer & Quran > Hekam). If the index cannot be read, the old
       excerpts file stays the fallback. */
    var hekamCache = null, hekamLoading = false, hekamCur = null, hekamLastPick = 0;
    var hkIndex = null, hkIndexLoading = false, hkTotal = 0;
    var hkSecCache = {}, hkSecOrder = [], hkSecLoading = {};
    var HK_MAXLEN = 500;
    function esc(v) { return String(v === null || v === undefined ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    function pickFromSection(sec, d) {
        var items = d && d.items;
        if (!items || !items.length) return null;
        var n2 = items.length, st0 = Math.floor(Math.random() * n2), t;
        for (t = 0; t < n2; t++) {   /* claude-9a M4: random sampling could miss every short wisdom in a long-text section */
            var x = items[(st0 + t) % n2];
            if (!x || !x.text) continue;
            var tx = String(x.text);
            if (tx.length > HK_MAXLEN) continue;
            if (hekamCur && ((x.id !== undefined && x.id === hekamCur.id) || tx === hekamCur.text)) continue;
            hekamCur = { id: x.id, text: tx, ref: x.ref || "", sec: sec.name || "" };
            hekamLastPick = Date.now();
            return hekamCur;
        }
        return null;
    }
    function loadHekamSection(sec) {
        if (hkSecLoading[sec.id]) return;
        hkSecLoading[sec.id] = true;
        getJ("data/hekam/" + sec.file, function (e, d) {
            delete hkSecLoading[sec.id];
            if (e || !d || !d.items || !d.items.length) return;
            hkSecCache[sec.id] = d;
            hkSecOrder.push(sec.id);
            while (hkSecOrder.length > 3) delete hkSecCache[hkSecOrder.shift()];
            if (pickFromSection(sec, d)) {
                lastSig = null;
                paint();
            }
        });
    }
    function hekamPick() {
        if (hkIndex && hkIndex.length && hkTotal > 0) {
            var r = Math.floor(Math.random() * hkTotal), sec = hkIndex[hkIndex.length - 1];
            for (var i = 0; i < hkIndex.length; i++) { r -= hkIndex[i].count; if (r < 0) { sec = hkIndex[i]; break; } }
            var d = hkSecCache[sec.id];
            if (!d) {
                /* claude-9a M3: a miss used to mark the pick done and show the OLD wisdom for a whole
                   rotation. Load it for next time, and rotate from a cached section meanwhile. */
                loadHekamSection(sec);
                var q;
                for (q = hkSecOrder.length - 1; q >= 0; q--) {
                    var alt = hkSecCache[hkSecOrder[q]];
                    if (alt) { var got = pickFromSection({ id: hkSecOrder[q], name: "" }, alt); if (got) return got; }
                }
                return hekamCur;
            }
            var oi = hkSecOrder.indexOf(sec.id);
            if (oi !== -1) { hkSecOrder.splice(oi, 1); hkSecOrder.push(sec.id); }
            return pickFromSection(sec, d) || hekamCur;
        }
        var items = hekamCache && hekamCache.items;
        if (!items || !items.length) return null;
        var j = Math.floor(Math.random() * items.length);
        if (items.length > 1 && items[j] === hekamCur) j = (j + 1 + Math.floor(Math.random() * (items.length - 1))) % items.length;
        hekamCur = items[j];
        hekamLastPick = Date.now();
        return hekamCur;
    }
    /* Review 5 (design system v1.7): the Home screen shows a wisdom only together with its
       source, so this picks one that carries a citation. The library has entries with an empty
       ref; they are skipped here and never reach the screen. */
    function hekamSourcedHtml() {
        var i, cur = null;
        for (i = 0; i < 12; i++) {
            var got = null;
            try { got = hekamPick(); } catch (e) { got = null; }
            if (got && got.ref && String(got.ref).replace(/\s+/g, "")) { cur = got; break; }
            if (!got && !hkIndex && !hekamCache) break;   /* nothing loaded yet: try again on the next refresh */
        }
        if (!cur) return "";
        return '<div class="sx-ev sx-ayah"><div class="sx-ayah__t">' + esc(cur.text) + '</div><div class="sx-ayah__s">' + esc(cur.ref) + '</div></div>';
    }
    function hekamActive() {
        return !!(document.body && (document.body.classList.contains("screensaver-active") || document.body.classList.contains("mihrab-active")));
    }
    function hekamFullMode() {
        return APL.sys.pref("prayerWidgetFull") === true && APL.sys.pref("prayerWidgetShow") === "hekam";
    }
    /* v8.7.55: English UI: the wisdom pool is data/hekam/en.json (English only, read on demand); the Kalem Tayeb library stays Arabic-only.
       If the file cannot be read the Arabic library is the fallback. */
    var hkEnLoading = false;
    function hkTxt(it) { return String(it.text || "") + (APL.lang !== "ar" && it.ref ? " \u2014 " + it.ref : ""); }
    function loadHekam() {
        if (hekamLoading || hekamCache || hkIndex || hkIndexLoading || hkEnLoading) return;
        if (APL.lang !== "ar") {
            hkEnLoading = true;
            getJ("data/hekam/en.json", function (e, d) {
                hkEnLoading = false;
                if (!e && d && d.items && d.items.length) {
                    hekamCache = { day: dayKey(), items: d.items };
                    hekamPick();
                    lastSig = null;
                    paint();
                    return;
                }
                loadHekamAr();
            });
            return;
        }
        loadHekamAr();
    }
    function loadHekamAr() {
        if (hekamLoading || hekamCache || hkIndex || hkIndexLoading) return;
        hkIndexLoading = true;
        getJ("data/hekam/sections.json", function (e, d) {
            hkIndexLoading = false;
            if (!e && d && d.length) {
                hkIndex = [];
                var i;
                for (i = 0; i < d.length; i++) if (d[i] && d[i].count > 0 && d[i].file) hkIndex.push(d[i]);
                hkTotal = 0;
                for (i = 0; i < hkIndex.length; i++) hkTotal += hkIndex[i].count;
                if (hkIndex.length) {
                    hekamPick();
                    lastSig = null;
                    paint();
                    return;
                }
            }
            /* the section index could not be read: the old 1,000-wisdom excerpts file is the fallback */
            hekamLoading = true;
            getJ("data/hekam/excerpts.json", function (e2, d2) {
                hekamLoading = false;
                if (e2 || !d2 || !d2.length) return;
                hekamCache = { day: dayKey(), items: d2 };
                hekamPick();
                lastSig = null;
                paint();
            });
        });
    }
    function hekamHtml() {
        if (!hekamCache && !hkIndex) { loadHekam(); return ""; }   /* v8.9.8: the real app reads the wisdom from the sectioned index (hkIndex), not only the single list */
        var cur = hekamCur || hekamPick();
        if (!cur) return "";
        /* v8.9.9: no category caption under the wisdom — only the source citation, and only where there is one */
        var cite = cur.ref ? '<div class="sx-ayah__s">' + esc(cur.ref) + '</div>' : "";
        return '<div class="sx-ev sx-ayah"><div class="sx-ayah__t">' + esc(cur.text) + '</div>' + cite + '</div>';
    }
    /* v8.6.4: the launcher is back on the Home Screen (from an app, HDMI or a page): a new random wisdom. Calls that arrive in a burst
       (visibilitychange + focus + the 400 ms / 1.5 s looks) pick only once (4 s), and nothing is picked while a page covers the Home Screen. */
    function hekamOnHome(force) {
        try {
            if (document.hidden || hekamActive()) return;
            var cl = document.body.classList;
            if (cl.contains("has-quran") || cl.contains("has-aplpage") || cl.contains("has-settings") || cl.contains("has-cc") || cl.contains("has-search") || cl.contains("blackout-active") || cl.contains("has-blackout")) return;
            var fullOn = hekamFullMode();
            if (!fullOn && !frameWide()) return;
            if (!hkIndex && !hekamCache) { loadHekam(); return; }
            if (!force && Date.now() - hekamLastPick < 4000) return;
            hekamPick();
            if (fullOn || hkInFrame()) { lastSig = null; paint(); }
        } catch (e) {}
    }

    function paint() {
        if (!box) return;
        var ids = Object.keys(rows).sort(function (a, b) { return rows[a].order - rows[b].order; });
        var wide = APL.sys.pref("prayerWidgetFull") === true && !!rows.prayer && !!rows.prayer.html && rows.prayer.html.indexOf("pw pw--") >= 0;
        var show = APL.sys.pref("prayerWidgetShow"), occ = wide ? (show === "ayah" ? ayahHtml() : show === "tafsir" ? tafHtml() : show === "hekam" ? hekamHtml() : "") : "";
        /* v1.2.96: nothing changed since the last paint (the usual case on the 15 s refresh): leave the DOM alone */
        /* v8.9.9: in the unified widget the dome IS the wisdom's home -
           it asks for the wisdom whether or not the separate floating widget is enabled (hkInFrame gated it on that pref) */
        var hk = (wide && !occ) ? hekamHtml() : "";   /* claude-9a H2: with the dome on ayah/tafsir this fetched and parsed 1.8 MB sections for a wisdom that is never shown */
        var dome = occ || hk, isl = wide ? islListHtml() : "", pers = wide ? persListHtml() : "";
        var sig = (wide ? "W" : "N") + dome + "\u0004" + isl + "\u0004" + pers + "\u0004" + (document.querySelector(".rw.is-on") ? "R" : "") + "\u0003" + ids.map(function (id) { return id + "\u0001" + rows[id].html; }).join("\u0002");
        if (sig === lastSig) return;
        /* 17 Dec 2026 (review N8): the fix was to write lastSig at the end of a successful paint instead of here.
           1.0.30 shipped that and the publish workflow's memory test then measured the Home growing 81 DOM nodes
           per cycle (it passed here and failed on the runner), so the write is back where it was: a Home that
           throws half-way stays half-painted until something else changes, which is the smaller fault of the two. */
        lastSig = sig;
        try { var keepRw = box.querySelector(".rw"); if (keepRw) document.body.appendChild(keepRw); } catch (eK) {}   /* v8.9.8: the Ramadan / Eid card is rescued before the box is rebuilt */
        try { var keepSt = box.querySelector(".status"); if (keepSt) document.body.appendChild(keepSt); } catch (eS) {}   /* v8.9.86: belt and suspenders - the clock never dies with a box rebuild */
        box.innerHTML = "";
        try { if (wide && hekamBox && hekamBox.parentNode && !document.body.classList.contains("screensaver-active") && !document.body.classList.contains("mihrab-active")) { hekamBox.parentNode.removeChild(hekamBox); hekamBox = null; } } catch (eH) {}
        box.classList.toggle("statusx--wide", wide);
        try { document.body.classList.toggle("sx-unified", wide); } catch (eU) {}   /* v8.9.8: the clock card joins the one-surface widget */
        if (wide) {
            /* v8.9.9 (the dome look): the wisdom sits in the dome, the prayers are one strip, and one glass panel holds the clock, the tasks and the occasions.
               The Ramadan / Eid card takes the top corner (where the month calendar was in the mock-up); it is the only place that card shows. */
            var d, l, ln;
            if (dome) {
                d = document.createElement("div"); var dl = dome.replace(/<[^>]*>/g, "").length; d.className = "sx-dome " + (dl > 360 ? "sx-dome--xs" : dl > 250 ? "sx-dome--s" : dl > 150 ? "sx-dome--m" : "sx-dome--l");
                d.innerHTML = '<div class="sx-dome__cres">' + CRES_SVG + '</div><div class="sx-dome__in">' + dome + '</div>';
                box.appendChild(d);
                /* / main: long wisdom must fit inside the dome in every state - shrink until the whole text is inside (never clipped) */
                /* v8.9.89: the first fit ran before the box had a height or before the Quran font loaded, so the text showed at its full CSS size and shrank 350 ms later. It stays invisible until a real fit has run (or 500 ms at most), and it fits again once the fonts are in. */
                var domeIn = d.querySelector(".sx-dome__in"), domeShown = false;
                var showDome = function () { if (!domeShown) { domeShown = true; try { domeIn.style.visibility = ""; } catch (eV) {} } };
                try { domeIn.style.visibility = "hidden"; } catch (eH0) {}
                var fitDome = function () {
                    try {
                        var inn = d.querySelector(".sx-dome__in"), t = d.querySelector(".sx-ayah__t") || inn.firstChild; if (!inn || !t || !inn.clientHeight) return;
                        var fs = parseFloat(window.getComputedStyle(t).fontSize) || 24, n = 0;
                        /* v8.9.97: in tafsir mode the dome holds the ayah AND the tafsir side by side; only the first block was measured, so a long tafsir clipped at the top.
                           Now the tallest block decides, every text block shrinks together, and the floor is 22px (18px for the tafsir, which is the secondary text). */
                        var blocks = inn.querySelectorAll(".sx-ayah__t"), two = inn.children.length > 1, floor = 22, tall = function () { var m = 0, q; for (q = 0; q < inn.children.length; q++) m = Math.max(m, inn.children[q].offsetHeight); return m; };
                        /* 14 Dec 2026 (hunter, measured): the dome clipped 19px of its content because tall() read each block's
                           offsetHeight, which leaves out the source line's margin and rounds down. scrollHeight of the
                           box is the whole content - text, source and the space between them - the same figure fitWisdom
                           uses, so the loop shrinks against what actually has to fit. */
                        /* 17 Dec 2026 (performance batch, item 2): the old loop stepped 1.5px at a time and each step wrote the
                           styles of every block and then read scrollHeight, so a long text cost up to forty layout passes on
                           the TV. A binary search over the same range finds the largest size that fits in six, and a text that
                           already fits costs one read. Same floor, same result size to within half a pixel. */
                        var apply = function (size) {
                            for (var bi = 0; bi < blocks.length; bi++) { blocks[bi].style.fontSize = (bi === 0 ? Math.max(size, floor) : size) + "px"; blocks[bi].style.lineHeight = "1.4"; }
                        };
                        var fitsAt = function (size) { apply(size); return inn.scrollHeight <= inn.clientHeight + 1; };
                        var low = two ? 18 : floor;
                        if (inn.firstElementChild && !fitsAt(fs)) {
                            if (fitsAt(low)) {
                                var hi = fs, lo = low, best = low, it, mid;
                                for (it = 0; it < 6 && hi - lo > 0.5; it++) {
                                    mid = (lo + hi) / 2;
                                    if (fitsAt(mid)) { best = mid; lo = mid; } else { hi = mid; }
                                }
                                apply(best);
                            }   /* else: even the floor does not fit - leave it at the floor, the same as the old loop */
                        }   /* floor 22px: below that it is unreadable on the TV; long text clips rather than shrinks to nothing */
                        showDome();
                    } catch (eF) { showDome(); }
                };
                fitDome();
                try { window.requestAnimationFrame(fitDome); } catch (eR) {}
                try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitDome); } catch (eFo) {}
                setTimeout(fitDome, 350); setTimeout(showDome, 500);
            }
            qaClock();
            var corner = document.createElement("div"); corner.className = "sx-corner";
            /* v8.9.9: during Ramadan/Eid the calendar leaves and the card takes its exact box.
               The calendar stays rendered (invisible) as the sizer, so the card gets the same footprint to the pixel; long text clips inside. */
            var rwOnNow = !!document.querySelector(".rw.is-on");
            if (rwOnNow) corner.className = "sx-corner sx-corner--rw";
            corner.innerHTML = rwOnNow ? calHtml() : ""; box.appendChild(corner);   /*: no calendar at all; the corner holds only the Ramadan / Eid wisdom (the hidden calendar is just the size template), empty otherwise */
            var strip = document.createElement("div"); strip.className = "sx-strip";
            l = makeLine("prayer"); if (l) strip.appendChild(l);
            box.appendChild(strip);
            /* v8.9.84: no separate countdown line - it lives inside the prayer strip itself,
               under the prayer times; the freed space above goes to a bigger dome */
            var cnt = document.createElement("div"); cnt.className = "sx-count"; cnt.id = "sxCount";
            cnt.innerHTML = '<span class="sx-count__nx"></span><span class="sx-count__dot" aria-hidden="true"></span><span class="sx-count__sn"></span>';
            strip.appendChild(cnt); updateCount(); armCount();
            var panel = document.createElement("div"); panel.className = "sx-panel";
            function cell(cls, title, ico, inner) {
                var c = document.createElement("div"); c.className = "sx-pc " + cls;
                c.innerHTML = (title ? '<div class="sx-pc__h">' + ico + '<span>' + title + '</span></div>' : "") + (inner || "");
                panel.appendChild(c); return c;
            }
            cell("sx-pc--isl", APL.enx("مناسبات إسلامية"), ICO_CRES, isl);
            cell("sx-pc--pers", APL.enx("مناسباتي"), ICO_STAR, pers);
            var tc = cell("sx-pc--tasks", "", "", ""); ln = makeLine("tasks"); if (ln) tc.appendChild(ln);
            var cc = cell("sx-pc--clock", "", "", ""); ln = makeLine("weather"); if (ln) cc.appendChild(ln);   /* v8.9.9: the weather stays in the wide panel */
            box.appendChild(panel);
            adoptRw();
            /* 13 Dec 2026 (review): this branch returned before registerTiles(), so on the wide Home the four
               cells were on screen and none of them was a tile - focusable = 0. The narrow branch below has
               always registered; the wide one does now too. */
            registerTiles();
            return;
        }
        ids.forEach(function (id) { var line = makeLine(id); if (line) box.appendChild(line); });
        /* v8.9.9: over the Quran player the clock sits inside the weather cell, right under the weather */
        qaClock();
        registerTiles();
    }

    /* the rows that do something become Home tiles, held by key so a repaint cannot lose the cursor */
    function registerTiles() {
        try {
            if (!box || !APL.abrarHome || !APL.abrarHome.setExtraTiles) return;
            var list = [];
            [].slice.call(box.querySelectorAll("[data-hsrow]")).forEach(function (n) {
                /* only a row that is really on screen becomes a tile: the box is hidden in the normal
                   Home (0 x 0), and a tile nobody can see is a cursor that lands on nothing - measured
                   before this guard: the ring sat on an invisible row at the end of the list. */
                var b = n.getBoundingClientRect();
                /* 12 Dec 2026 (design agent): the row kept tabindex="0" while the box was hidden, so every
                   screen carried two zero-area rows in the browser's focus order - the invisible stops the
                   owner could feel. A row that is not on screen is out of that order. */
                n.setAttribute("tabindex", (!b.width || !b.height) ? "-1" : "0");
                if (!b.width || !b.height) return;
                var id = n.getAttribute("data-hsrow");
                list.push({ el: n, key: "hs-" + id, run: function () { if (n._hsRun) n._hsRun(); } });
            });
            APL.abrarHome.setExtraTiles(list);
        } catch (e) {}
    }
    var clockNode = null;   /* v8.9.86: the one clock element, remembered so a lost one can always be put back */
    function qaClock() {
        try {
            var stEl = document.querySelector(".status");
            if (stEl) clockNode = stEl;
            else if (clockNode) { document.body.appendChild(clockNode); stEl = clockNode; }   /* v8.9.86: the clock was detached by a box rebuild - bring it back to the page */
            if (!stEl) return;
            var qaOn = document.body.classList.contains("quran-audio-active");
            if (qaOn) {
                /* v8.9.85 / v8.9.86: the clock joins ONLY the visible listening-page bar.
                   Never park it in the hidden Home widget while the slot is not built yet: the next paint()
                   rebuilds the box with innerHTML="" and the clock element would be destroyed for good
                   (this is why the clock never showed on the real TV). */
                var wRow = document.querySelector(".qa-widget-slot .statusx__row--weather");
                if (wRow && (stEl.parentNode !== wRow || wRow.firstChild !== stEl)) wRow.insertBefore(stEl, wRow.firstChild);
            } else if (stEl.parentNode !== document.body) {
                document.body.appendChild(stEl);
            }
        } catch (e) {}
    }
    /* v8.9.9: the approved mock-up keeps a رزنامة (this month's calendar) in the corner.
       A live Ramadan/Eid card takes the corner over it (adoptRw runs after and replaces it). */
    function calHtml() {
        try {
            var now = new global.Date(), y = now.getFullYear(), mo = now.getMonth(), today = now.getDate(), g = null;
            try { g = APL.islamic && APL.islamic.gregorian ? APL.islamic.gregorian(now) : null; } catch (e) {}
            var title = g ? g.month + " " + APL.digits(String(g.year)) : APL.digits(String(mo + 1) + "/" + y);
            var start = (new global.Date(y, mo, 1).getDay() + 1) % 7, days = new global.Date(y, mo + 1, 0).getDate(), cells = "", i;
            for (i = 0; i < start; i++) cells += '<span class="sx-cal__d"></span>';
            for (i = 1; i <= days; i++) cells += '<span class="sx-cal__d' + (i === today ? " is-today" : "") + '">' + APL.digits(String(i)) + "</span>";
            return '<div class="sx-cal"><div class="sx-cal__t">' + APL.enx("رزنامة") + '</div><div class="sx-cal__m">' + title + '</div><div class="sx-cal__g">' + cells + "</div></div>";
        } catch (e) { return ""; }
    }
    /* v8.9.9: the approved countdown line, one full-width line with live seconds, both parts equally visible:
       "الصلاة التالية: المغرب 01:23:15 · منذ العشاء 00:10:29". */
    function updateCount() {
        var el = document.getElementById("sxCount");
        if (!el || !APL.prayer || !APL.prayer.countdown) return;
        var cd = APL.prayer.countdown(), t1 = "", t2 = "";
        if (cd.next) t1 = APL.t("Next prayer") + ": " + cd.next.name + " " + APL.prayer.durText(cd.next.ms);
        if (cd.prev) t2 = APL.t("Since {prayer}", { prayer: cd.prev.name }) + " " + APL.prayer.durText(cd.prev.ms);
        if (el.firstChild && el.firstChild.textContent !== t1) el.firstChild.textContent = t1;
        if (el.lastChild && el.lastChild.textContent !== t2) el.lastChild.textContent = t2;
    }
    /* claude-9a L15: the shared timer instead of a private interval (it already skips while hidden) */
    var cntArmed = false;
    function armCount() {
        if (cntArmed) return;
        cntArmed = true;
        APL.timers.every("sx-count", 1000, function () {
            if (!document.body.classList.contains("sx-unified")) return;
            /* round 22: a page over the Home Screen hides this panel - rebuilding it every second was
               invisible work (and DOM churn) behind the mushaf, the adhkar and the settings screens. */
            if (APL.homeCovered && APL.homeCovered()) return;
            updateCount();
        });
    }
    /* v8.9.9: small inline SVG marks for the panel titles (emoji do not render on the TV) */
    var CRES_SVG = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 2A11 11 0 1 0 31 14A9 9 0 1 1 20 2Z" fill="currentColor"/><path d="M20 24V34M12 34H28L30 44H10Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    var ICO_CRES = '<svg class="sx-pc__i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3a9 9 0 1 0 6 13A7.5 7.5 0 1 1 15 3Z" fill="currentColor"/><path d="M19 4l.8 1.8 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9L16.3 6l1.9-.2z" fill="currentColor"/></svg>';
    var ICO_STAR = '<svg class="sx-pc__i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.1 6.4.6-4.8 4.3 1.4 6.4L12 16l-5.6 3.4 1.4-6.4L3 8.7l6.4-.6z" fill="currentColor"/></svg>';
    /* v8.9.9: the two occasion columns of the panel: the next Islamic occasions and the next personal ones (name, and when) */
    function islListHtml() {
        var o = null, html = "";
        try { o = APL.islamic ? APL.islamic.occasions() : null; } catch (e) { o = null; }
        /* v8.9.9: while the Ramadan/Eid card is on, it already covers that period — never list the same occasion in the column too */
        var rwOn = !!document.querySelector(".rw.is-on");
        /* 13 Dec 2026 (owner): the strip card holds three occasions at most and then one "+N" line, so the
           card keeps the measured height instead of growing a line for every occasion. */
        var all = o && o.all ? o.all.filter(function (st) { return st.ev && st.ev.key !== "white" && st.ev.key !== "monthu" && !(rwOn && (st.ev.key === "ramadan" || st.ev.key === "fitr" || st.ev.key === "adha")); }) : [];
        var shown = all.slice(0, 3), rest = all.length - shown.length;
        shown.forEach(function (st) {
            var when = st.kind === "today" ? APL.t("Today") : st.kind === "tonight" ? APL.t("Tonight") : st.kind === "soon" ? (st.exact ? "" : "\u2248 ") + APL.digits(String(st.dateText || "")) : APL.digits(String(st.left)) + " " + APL.t("days left");
            html += '<div class="sx-oc"><div class="sx-oc__n">' + esc(st.name) + '</div><div class="sx-oc__d">' + esc(when) + '</div></div>';
        });
        if (rest > 0) html += '<div class="sx-oc sx-oc--more"><div class="sx-oc__d">+' + APL.digits(String(rest)) + ' ' + esc(APL.enx("غيرها")) + '</div></div>';
        return html;
    }
    function persListHtml() {
        var n = []; try { n = APL.personal && APL.personal.list ? APL.personal.list(3) : []; } catch (e) { n = []; }
        if (!n.length) return '<div class="sx-oc sx-oc--empty"><div class="sx-oc__d">' + esc(APL.enx("مفيش مناسبات شخصية متسجّلة")) + '</div></div>';
        return n.map(function (x) {
            var when = x.days === 0 ? APL.enx("النهارده") : x.days === 1 ? APL.enx("بكرة") : (APL.lang === "ar" ? "باقي " + APL.digits(String(x.days)) + " يوم" : APL.digits(String(x.days)) + " " + APL.t("days"));
            return '<div class="sx-oc"><div class="sx-oc__n">' + esc(x.name) + '</div><div class="sx-oc__d">' + esc(when) + '</div></div>';
        }).join("");
    }
    /* v8.9.8: the unified widget holds the Ramadan / Eid card as one of its layers (only while it is on); outside the wide widget the card goes back to its own place */
    function frameWide() {
        return APL.sys.pref("prayerWidgetFull") === true && !!rows.prayer && !!rows.prayer.html && rows.prayer.html.indexOf("pw pw--") >= 0;
    }
    function hkInFrame() {
        return APL.sys.pref("prayerWidgetFull") === true && APL.sys.pref("hekamWidget") === true && APL.sys.pref("prayerWidgetShow") !== "hekam";
    }
    function adoptRw() {
        try {
            if (!box || !box.classList.contains("statusx--wide") || box.classList.contains("statusx--qa")) return;
            var rw = document.querySelector(".rw");
            var corner = box.querySelector(".sx-corner");
            if (!rw || !corner || rw.parentNode === corner) return;
            corner.appendChild(rw);
            rw.style.top = ""; rw.style.left = ""; rw.style.right = ""; rw.style.width = ""; rw.style.height = "";
            rw.classList.remove("rw--short"); rw.classList.remove("rw--tiny");   /* those belong to the floating placement, not the corner box */
        } catch (e) {}
    }

    /* html: a string, or null to hide the line. order: 0 = first (top). */
    function set(id, html, order) {
        build();
        rows[id] = { html: html, order: order === undefined ? 10 : order };
        paint();
    }

    APL.sys.onPref("prayerWidgetFull", function () { lastSig = null; paint(); });
    APL.sys.onPref("prayerWidgetShow", function () { lastSig = null; paint(); if (hekamFullMode() && !hekamCache) loadHekam(); });
    APL.sys.onPref("personalRemindDays", function () {});
    APL.hekamOnHome = hekamOnHome;
    /* v8.7.14: the full-screen prayer widget (the same prayer / weather / tasks row and the occasions strip as the Home Screen
       "full view"), built as a loose element for the Quran listening page. Independent of the Home option; null if the prayer times are not ready. */
    function wideNode() {
        try {
            var pr = rows.prayer && rows.prayer.html;
            if (!pr || pr.indexOf("pw pw--") < 0) {
                pr = APL.prayer && APL.prayer.widgetHtml ? APL.prayer.widgetHtml({ variant: "home" }) : "";
                if (!pr) return null;
            }
            var node = document.createElement("div"), top = document.createElement("div"), saved = rows.prayer, tmp = { html: pr, order: 20 }, l;
            node.className = "statusx statusx--wide statusx--qa";
            top.className = "sx-top";
            rows.prayer = tmp;
            try {
                ["prayer", "weather", "tasks"].forEach(function (id) { l = makeLine(id); if (l) { l.style.cursor = "default"; top.appendChild(l); } });
                /* v8.9.85: the listening-page bar also carries the next Islamic occasions and his own occasions */
                var occCell = function (cls, title, inner) {
                    var r = document.createElement("div");
                    r.className = "statusx__row statusx__row--" + cls;
                    /* 14 Dec 2026 (#2, measured on fr@1920): the card took the page's direction, which is RTL even
                       on the French build, so a Latin occasion name read «Isra et Miraj •» with its bullet at the
                       end, «Ramadan» carried its «≈» at the end, and the count line read «autres 13+». The card
                       follows the language now: RTL in Arabic, LTR in English and French. */
                    r.setAttribute("dir", APL.lang === "ar" ? "rtl" : "ltr");
                    r.innerHTML = '<div class="qa-occ"><div class="qa-occ__h">' + esc(title) + '</div>' + inner + '</div>';
                    return r;
                };
                var wRowEl = top.querySelector(".statusx__row--weather");
                var islH = islListHtml(); if (islH) top.insertBefore(occCell("occ", APL.enx("مناسبات إسلامية"), islH), wRowEl);
                top.insertBefore(occCell("pers", APL.enx("مناسباتي"), persListHtml()), wRowEl);
            }
            finally { if (saved) rows.prayer = saved; else delete rows.prayer; }
            node.appendChild(top);
            var occ = ""; try { occ = occasionsHtml(); } catch (eOc) {}
            if (occ) { var strip = document.createElement("div"); strip.className = "sx-occ"; strip.innerHTML = occ; node.appendChild(strip); }
            return node;
        } catch (e) { return null; }
    }
    APL.homeStatus = { set: set, wideNode: wideNode, qaClock: qaClock, hekamHtml: function () { try { return hekamHtml(); } catch (e) { return ""; } }, sourcedHtml: function () { try { return hekamSourcedHtml(); } catch (e) { return ""; } }, adopt: function () { if (box && box.classList.contains("statusx--wide")) { lastSig = null; paint(); } }, clear: function (id) { if (rows[id]) { delete rows[id]; paint(); } } };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { build(); });
    else { build(); }
})(window);
