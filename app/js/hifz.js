/* ============================================================
   hifz.js — التحفيظ: memorise a range of verses, one verse at a time.

   The launcher's memorisation was an audio repeat ("block of 2..7 verses")
   and a link to an outside site. This is the screen that was missing: pick a
   surah, pick the range, and the verse comes up covered. OK shows it, OK again
   covers it, ◀ ▶ move, a long OK marks it memorised, and Back leaves with the
   progress saved on the device.

   Read-only against the same local Quran files the Mushaf uses
   (data/quran/meta.json + juz/NN.json). No network, no new privilege,
   no writing to the Quran text.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL = global.APL || {};
    var DIR = "data/quran/";
    var KEY_STORE = "apl.hifz";

    var root = null, styled = false, meta = null, metaReq = null;
    var screen = "list";            /* list | range | session */
    var cursor = 0;                 /* surah index in the list */
    var page = 0;                   /* list page (7 rows) */
    var rangeFrom = 1, rangeTo = 1, field = 0;   /* 0 = from, 1 = to */
    var session = null;             /* {surah, from, to, at, shown, done:{}} */
    var verses = null;              /* flat text for the open range */
    var longTimer = 0, longFired = false;

    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    function num(n) { return APL.digits ? APL.digits(String(n)) : String(n); }

    /* ---------------- progress on this device ---------------- */
    function store() {
        try { return JSON.parse(global.localStorage.getItem(KEY_STORE) || "{}") || {}; } catch (e) { return {}; }
    }
    function put(surah, from, to, done) {
        var all = store();
        all[surah] = { from: from, to: to, done: done };
        try { global.localStorage.setItem(KEY_STORE, JSON.stringify(all)); } catch (e) {}
    }

    /* ---------------- the Quran files (read only) ---------------- */
    function getJSON(path) {
        if (APL.dataPack && APL.dataPack.has(DIR + path)) return APL.dataPack.getP(DIR + path);   /* v1.0.24: packed */
        return new Promise(function (resolve, reject) {
            var r = new global.XMLHttpRequest(), done = false;
            function fin(err, d) {
                if (done) return; done = true;
                if (err) reject(err); else resolve(d);
            }
            r.open("GET", global.APL_ASSET ? global.APL_ASSET(DIR + path) : DIR + path, true);
            r.timeout = 15000;
            r.onload = function () {
                try {
                    if (r.status !== 0 && (r.status < 200 || r.status >= 300)) throw new Error("HTTP " + r.status);
                    fin(null, JSON.parse(r.responseText));
                } catch (e) { fin(e); }
            };
            r.onerror = r.ontimeout = function () { fin(new Error("local Quran unavailable")); };
            r.send();
        });
    }
    function ensureMeta() {
        if (meta) return Promise.resolve(meta);
        if (metaReq) return metaReq;
        metaReq = getJSON("meta.json").then(function (d) {
            if (!d || !d.surahs || d.surahs.length !== 114) throw new Error("bad meta");
            meta = d;
            return d;
        }, function (e) {
            /* round 24: the rejected promise stayed cached, so after one failed read every later open got the same
               rejection and the screen never recovered until the app restarted */
            metaReq = null;
            throw e;
        });
        return metaReq;
    }
    /* juz n covers verses [meta.juz[n-1], meta.juz[n]) */
    function juzOf(index) {
        var j = meta.juz, i;
        for (i = 0; i < j.length - 1; i++) if (index >= j[i] && index < j[i + 1]) return i + 1;
        return 30;
    }
    function loadRange(si, from, to) {
        return ensureMeta().then(function () {
            var s = meta.surahs[si], start = s[1] + (from - 1), end = s[1] + to;
            var first = juzOf(start), last = juzOf(end - 1), want = [], n;
            for (n = first; n <= last; n++) want.push(n);
            return Promise.all(want.map(function (n) {
                return getJSON("juz/" + (n < 10 ? "0" : "") + n + ".json").then(function (j) { return j; });
            })).then(function (files) {
                var flat = {}, i;
                files.forEach(function (f) { flat[f.start] = f.verses; });
                var out = [], k;
                for (k = start; k < end; k++) {
                    var jn = juzOf(k), base = meta.juz[jn - 1], arr = flat[base];
                    out.push(arr ? arr[k - base] : "");
                }
                return out;
            });
        });
    }

    /* ---------------- the screen ---------------- */
    var CSS = "" +
        ".hf{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9100;display:flex;flex-direction:column;" +
        "padding:38px 64px 30px;box-sizing:border-box;color:#F7F1E3;" +
        "background:radial-gradient(ellipse at 50% 38%,rgba(24,34,58,.985),rgba(5,8,14,.995))}" +
        ".hf__top{display:flex;align-items:baseline;justify-content:space-between;gap:24px;margin-bottom:22px}" +
        ".hf__t{font-size:40px;font-weight:800;color:#F2D492}" +
        ".hf__sub{font-size:28px;color:#C7CDD8}" +
        ".hf__list{display:flex;flex-direction:column;gap:10px;flex:1;min-height:0}" +
        ".hf__row{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:64px;padding:0 26px;" +
        "border-radius:18px;background:rgba(255,255,255,.055);border:2px solid rgba(255,255,255,.10);font-size:30px}" +
        ".hf__row.is-on{border-color:#F5C842;background:linear-gradient(160deg,rgba(245,200,66,.22),rgba(245,200,66,.07));box-shadow:0 0 0 4px rgba(245,200,66,.18)}" +
        ".hf__n{font-weight:700}" +
        ".hf__p{font-size:28px;color:#C7CDD8;font-variant-numeric:tabular-nums}" +
        ".hf__card{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;" +
        "border-radius:30px;background:rgba(255,255,255,.05);border:3px solid #F5C842;padding:34px 56px;box-sizing:border-box;" +
        "box-shadow:0 0 0 6px rgba(20,14,18,.7),0 24px 60px rgba(0,0,0,.55)}" +
        ".hf__ayah{font-family:'APL Hafs',serif;line-height:1.95;text-align:center;direction:rtl;" +
        "color:#FFF7E6;max-height:100%;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;-ms-overflow-style:none;" +
        "transition:filter .18s ease,opacity .18s ease}" +
        ".hf__ayah::-webkit-scrollbar{width:0;height:0}" +
        ".hf__ayah.is-hidden{filter:blur(16px);opacity:.35}" +
        ".hf__cover{font-size:30px;color:#F2D492;font-weight:700}" +
        ".hf__foot{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:20px;font-size:28px;color:#C7CDD8}" +
        ".hf__badge{color:#3DDC84;font-weight:700}";

    function inject() {
        if (styled || !global.document) return;
        styled = true;
        try {
            var s = global.document.createElement("style");
            s.id = "apl-hifz-css";
            s.textContent = CSS;
            (global.document.head || global.document.body).appendChild(s);
        } catch (e) {}
    }

    function surahName(i) {
        var ar = meta ? meta.surahs[i][0] : "";
        if (APL.lang === "ar") return ar;
        return (APL.quran && APL.quran.surahName) ? (APL.quran.surahName(ar) || ar) : ar;
    }

    function paint() {
        if (!root) return;
        if (!meta) {
            root.innerHTML = '<div class="hf__top"><div class="hf__t">' + esc(L("التحفيظ", "Memorisation")) + "</div></div>" +
                '<div class="hf__sub">' + esc(L("جاري تحميل المصحف…", "Loading the Quran…")) + "</div>";
            return;
        }
        if (screen === "list") return paintList();
        if (screen === "range") return paintRange();
        return paintSession();
    }

    function paintList() {
        var prog = store(), rows = "", i, last = Math.min(114, page * 7 + 7);
        for (i = page * 7; i < last; i++) {
            var p = prog[i + 1], line = L("لم يبدأ", "not started");
            if (p) line = num(Object.keys(p.done || {}).length) + " / " + num(p.to - p.from + 1);
            rows += '<div class="hf__row' + (i === cursor ? " is-on" : "") + '">' +
                '<span class="hf__n">' + esc(num(i + 1) + ". " + surahName(i)) + "</span>" +
                '<span class="hf__p">' + esc(line) + "</span></div>";
        }
        root.innerHTML =
            '<div class="hf__top"><div class="hf__t">' + esc(L("التحفيظ", "Memorisation")) + "</div>" +
            '<div class="hf__sub">' + esc(L("اختر سورة ثم اضغط OK", "Pick a surah, then press OK")) + "</div></div>" +
            '<div class="hf__list">' + rows + "</div>" +
            '<div class="hf__foot"><span>' + esc(L("▲▼ اختيار · ◀▶ صفحة", "Up/Down to pick, Left/Right to page")) + "</span>" +
            "<span>" + esc(L("رجوع للخروج", "Back to close")) + "</span></div>";
    }

    function paintRange() {
        var count = meta.surahs[cursor][2];
        root.innerHTML =
            '<div class="hf__top"><div class="hf__t">' + esc(surahName(cursor)) + "</div>" +
            '<div class="hf__sub">' + esc(L("حدّد نطاق الحفظ", "Choose the range")) + "</div></div>" +
            '<div class="hf__list">' +
            '<div class="hf__row' + (field === 0 ? " is-on" : "") + '"><span class="hf__n">' + esc(L("من الآية", "From verse")) +
            '</span><span class="hf__p">' + esc(num(rangeFrom)) + "</span></div>" +
            '<div class="hf__row' + (field === 1 ? " is-on" : "") + '"><span class="hf__n">' + esc(L("إلى الآية", "To verse")) +
            '</span><span class="hf__p">' + esc(num(rangeTo)) + "</span></div>" +
            "</div>" +
            '<div class="hf__foot"><span>' + esc(L("▲▼ الرقم · ◀▶ السطر · OK للبدء", "Up/Down the number, Left/Right the line, OK to start")) +
            "</span><span>" + esc(num(count) + " " + L("آية", "verses")) + "</span></div>";
    }

    /* A verse is as big as it can be: the size steps down with the length so a short verse fills the card and the
       longest verse in the Quran still fits without a single character cut (the card scrolls as a last resort). */
    function ayahSize(text) {
        var n = String(text || "").length;
        if (n <= 90) return 68;
        if (n <= 180) return 58;
        if (n <= 320) return 48;
        if (n <= 600) return 40;
        return 32;
    }

    function paintSession() {
        var s = session, idx = s.at, total = s.to - s.from + 1;
        var text = verses && verses[idx] ? verses[idx] : "";
        var isDone = !!s.done[idx];
        root.innerHTML =
            '<div class="hf__top"><div class="hf__t">' + esc(surahName(s.surah)) + "</div>" +
            '<div class="hf__sub">' + esc(L("آية", "Verse") + " " + num(s.from + idx) + " · " + num(idx + 1) + " / " + num(total)) +
            (isDone ? ' · <span class="hf__badge">' + esc(L("محفوظة", "memorised")) + "</span>" : "") + "</div></div>" +
            '<div class="hf__card"><div class="hf__ayah' + (s.shown ? "" : " is-hidden") + '" style="font-size:' + ayahSize(text) + 'px">' + esc(text) + "</div>" +
            (s.shown ? "" : '<div class="hf__cover">' + esc(L("OK لإظهار الآية", "OK to show the verse")) + "</div>") + "</div>" +
            '<div class="hf__foot"><span>' + esc(L("OK: إظهار · OK مطوّلة: تم الحفظ", "OK to show, hold OK: memorised")) + "</span>" +
            '<span>' + esc(L("◀▶ تنقّل · رجوع للخروج", "Left/Right to move, Back to leave")) + "</span></div>";
    }

    function startSession() {
        screen = "session";
        session = { surah: cursor, from: rangeFrom, to: rangeTo, at: 0, shown: false, done: {} };
        var saved = store()[cursor + 1];
        if (saved && saved.from === rangeFrom && saved.to === rangeTo && saved.done) session.done = saved.done;
        verses = null;
        paint();
        loadRange(cursor, rangeFrom, rangeTo).then(function (list) {
            verses = list;
            paint();
        }, function () {
            if (root) root.querySelector && 0;
            verses = [];
            paint();
        });
    }

    function persist() {
        if (!session) return;
        put(session.surah + 1, session.from, session.to, session.done);
    }

    function onKey(e) {
        if (!root) return;
        var K = APL.KEY || {};
        var code = e && (e.keyCode || e.which);
        var stop = function () { try { e.preventDefault(); e.stopPropagation(); } catch (x) {} };

        if (code === (K.RETURN || 10009) || code === (K.ESC || 27)) {
            stop();
            if (screen === "session") { persist(); screen = "range"; paint(); return; }
            if (screen === "range") { screen = "list"; paint(); return; }
            close(); return;
        }
        if (screen === "list") {
            if (!meta) return;                     /* the Quran files are still loading: the arrows do nothing yet */
            if (code === (K.UP || 38)) { stop(); cursor = (cursor + 113) % 114; page = Math.floor(cursor / 7); paint(); }
            else if (code === (K.DOWN || 40)) { stop(); cursor = (cursor + 1) % 114; page = Math.floor(cursor / 7); paint(); }
            else if (code === (K.LEFT || 37)) { stop(); if (page > 0) { page--; cursor = page * 7; paint(); } }
            else if (code === (K.RIGHT || 39)) { stop(); if (page < 15) { page++; cursor = page * 7; paint(); } }
            else if (code === (K.ENTER || 13)) {
                stop();
                rangeFrom = 1; rangeTo = Math.min(7, meta.surahs[cursor][2]); field = 0;
                screen = "range"; paint();
            }
            return;
        }
        if (screen === "range") {
            var count = meta.surahs[cursor][2];
            if (code === (K.UP || 38)) { stop(); field = 0; paint(); }
            else if (code === (K.DOWN || 40)) { stop(); field = 1; paint(); }
            else if (code === (K.LEFT || 37)) {
                stop();
                if (field === 0) rangeFrom = Math.max(1, rangeFrom - 1); else rangeTo = Math.max(rangeFrom, rangeTo - 1);
                if (rangeTo < rangeFrom) rangeTo = rangeFrom;
                paint();
            } else if (code === (K.RIGHT || 39)) {
                stop();
                if (field === 0) { rangeFrom = Math.min(rangeTo, rangeFrom + 1); }
                else { rangeTo = Math.min(count, rangeTo + 1); }
                paint();
            } else if (code === (K.ENTER || 13)) { stop(); startSession(); }
            return;
        }
        /* session */
        if (code === (K.LEFT || 37)) { stop(); session.shown = false; session.at = (session.at + session.to - session.from) % (session.to - session.from + 1); paint(); }
        else if (code === (K.RIGHT || 39)) { stop(); session.shown = false; session.at = (session.at + 1) % (session.to - session.from + 1); paint(); }
        else if (code === (K.UP || 38)) { stop(); session.shown = false; session.at = (session.at + session.to - session.from) % (session.to - session.from + 1); paint(); }
        else if (code === (K.DOWN || 40)) { stop(); session.shown = false; session.at = (session.at + 1) % (session.to - session.from + 1); paint(); }
        else if (code === (K.ENTER || 13)) {
            stop();
            if (e.type === "keydown") {
                if (longFired) return;
                clearTimeout(longTimer);
                longTimer = setTimeout(function () {
                    longFired = true;
                    session.done[session.at] = true;
                    persist();
                    paint();
                }, 650);
                return;
            }
            if (longFired) { longFired = false; return; }
            clearTimeout(longTimer);
            session.shown = !session.shown;
            paint();
        }
    }

    function onKeyUp(e) {
        if (!root || !session) return;
        var K = APL.KEY || {};
        var code = e && (e.keyCode || e.which);
        if (code === (K.ENTER || 13)) {
            clearTimeout(longTimer);
            if (longFired) { longFired = false; return; }
            if (screen === "session") { session.shown = !session.shown; paint(); }
        }
    }

    function open() {
        if (root || !global.document) return;
        inject();
        root = global.document.createElement("div");
        root.className = "hf";
        global.document.body.appendChild(root);
        root.addEventListener("keydown", onKey, true);
        root.addEventListener("keyup", onKeyUp, true);
        screen = "list";
        paint();
        ensureMeta().then(function () { paint(); }, function () { paint(); });
    }

    function close() {
        if (!root) return;
        if (screen === "session") persist();
        var node = root;
        root = null; session = null; verses = null;
        clearTimeout(longTimer);
        try { node.removeEventListener("keydown", onKey, true); } catch (e) {}
        try { node.removeEventListener("keyup", onKeyUp, true); } catch (e2) {}
        try { if (node.parentNode) node.parentNode.removeChild(node); } catch (e3) {}
    }

    APL.hifz = {
        open: open, close: close,
        isOpen: function () { return !!root; },
        progress: function () { return store(); },
        _state: function () { return { screen: screen, cursor: cursor, from: rangeFrom, to: rangeTo, session: session }; }
    };
})(window);
