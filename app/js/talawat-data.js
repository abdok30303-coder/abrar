/* ============================================================
   talawat-data.js — the data of «تلاوات مختارة» (js/abrar-talawat.js).

   The content is شبكة تلاوة (tilawah.net): the same reciters, recordings, surahs, complete
   mushafs, radio stations and live channels its own app carries. Nothing is invented and nothing
   is copied into the package: the page reads the site's own public API (api/v1), streams the
   audio from its storage, and keeps only the lists on the TV so a second open is instant.

   Two rules this file exists to keep:
     - Zero content loss. The reciter list is the site's 346 names: the API pages 294 of them
       (36 a page, nine pages) and leaves out the 52 that only carry a complete mushaf, so the
       snapshot in data/talawat-authors.json (built from the site's sitemap, 23 KB) is merged in by
       slug. Every recording, every surah, every rewaya stays reachable behind its own list.
     - Light. One request per list, a week's cache in localStorage, and a stale list is used when
       the network is down rather than showing an empty page on a TV.

   Playback is Abrar's own engine (js/radio.js) — no second player. A recording is registered here
   as a one-file episode list (the same way «قصص الصحابة» registers a story), so the engine finds
   its address, keeps its position per recording, stops cleanly at the end, and keeps playing when
   the page closes.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var API = "https://tilawah.net/api/v1";
    var CK = "tlw.v1.";                    /* the catalogs kept on the TV */
    var TTL = 7 * 24 * 3600 * 1000;        /* a week: the lists move slowly, and an old list is better than none */

    /* ---------- storage ---------- */
    function storeGet(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } }
    function storeSet(k, v) { try { global.localStorage.setItem(k, v); } catch (e) {} }
    function jget(k, dflt) {
        var s = storeGet(k);
        if (!s) return dflt;
        try { var o = JSON.parse(s); return (o === null || o === undefined) ? dflt : o; } catch (e) { return dflt; }
    }
    function jset(k, v) { try { storeSet(k, JSON.stringify(v)); } catch (e) {} }

    /* ---------- the network: one GET, JSON, bounded ---------- */
    function get(path, cb) {
        var x = new XMLHttpRequest(), done = false;
        function fin(ok, data) { if (done) return; done = true; cb(!!ok, data || null); }
        try {
            x.open("GET", API + path, true);
            x.timeout = 15000;
            x.onload = function () {
                if (x.status >= 200 && x.status < 300) { try { fin(true, JSON.parse(x.responseText)); } catch (e) { fin(false); } }
                else fin(false);
            };
            x.onerror = function () { fin(false); };
            x.ontimeout = function () { fin(false); };
            x.send();
        } catch (e) { fin(false); }
    }
    /* an absolute address (the hosted catalogs), same bounds as the API's */
    function getUrl(url, cb) {
        var x = new XMLHttpRequest(), done = false;
        function fin(ok, data) { if (done) return; done = true; cb(!!ok, data || null); }
        try {
            x.open("GET", url, true);
            x.timeout = 15000;
            x.onload = function () {
                if (x.status >= 200 && x.status < 300) { try { fin(true, JSON.parse(x.responseText)); } catch (e) { fin(false); } }
                else fin(false);
            };
            x.onerror = function () { fin(false); };
            x.ontimeout = function () { fin(false); };
            x.send();
        } catch (e) { fin(false); }
    }

    /* a list, from the cache when it is fresh, from the network when it is not, and from the cache
       even when it is old if the network fails: a TV with no internet shows last week's reciters
       instead of an empty page. */
    function cached(name, path, cb) {
        var c = jget(CK + "c." + name, null);
        if (c && c.t && ("d" in c) && Date.now() - c.t <= TTL) { cb(true, c.d); return; }
        get(path, function (ok, d) {
            if (ok && d) { jset(CK + "c." + name, { t: Date.now(), d: d }); cb(true, d); return; }
            if (c && c.d) { cb(true, c.d); return; }
            cb(false, null);
        });
    }

    /* ---------- the names: one order, one letter ---------- */
    var LETTERS = ["ا", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي"];
    var SORT_RANK = (function () {
        var o = {}, L = LETTERS.join("");
        for (var i = 0; i < L.length; i++) o[L.charAt(i)] = i + 1;
        return o;
    })();
    /* the name as it sorts: no harakat, no tatweel, and the hamza forms folded to their bare letter
       (أ إ آ -> ا, ى ئ -> ي, ؤ -> و, ة -> ه), so أحمد and إبراهيم stand together under ا. */
    function sortName(s) {
        return String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/\s+/g, " ")
            .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627").replace(/[\u0649\u0626]/g, "\u064A")
            .replace(/\u0624/g, "\u0648").replace(/\u0629/g, "\u0647").trim();
    }
    function rankKey(t) {
        var k = "", i, r;
        for (i = 0; i < t.length; i++) {
            r = SORT_RANK[t.charAt(i)];
            k += (r === undefined ? "\uFFFF" : ("000" + r).slice(-3));
        }
        return k;
    }
    /* the owner's rule: sort, and the letter key, are the FIRST letter of the name as it is shown
       (أحمد under ا, محمود under م, عبد الجليل under ع) - not the last part of the name. */
    function sortKey(name) { return rankKey(sortName(name)) + "|" + sortName(name); }
    function letterOf(name) {
        var n = sortName(name), c = n.charAt(0);
        return LETTERS.indexOf(c) >= 0 ? c : "";
    }
    function lettersOf(list) {
        var has = {}, out = [];
        (list || []).forEach(function (a) { var L = letterOf(a.name); if (L) has[L] = 1; });
        LETTERS.forEach(function (L) { if (has[L]) out.push(L); });
        return out;
    }
    /* the first letter of the name as a monogram, for the row's disc */
    function monogram(name) {
        var n = sortName(name), c = n.charAt(0);
        return c || "?";
    }

    /* ---------- the reciters: the site's list, with the snapshot beside it ---------- */
    var BUNDLED = null, API_AUTH = null, AUTHOR_HITS = 0;
    function loadBundled(cb) {
        if (BUNDLED) { cb(!!BUNDLED.length); return; }
        var x = new XMLHttpRequest(), done = false;
        function fin(ok, d) {
            if (done) return; done = true;
            if (ok && d && d.authors && d.authors.length) BUNDLED = d.authors;
            cb(!!(BUNDLED && BUNDLED.length));
        }
        try {
            x.open("GET", "data/talawat-authors.json", true);
            x.timeout = 12000;
            x.onload = function () {
                if (x.status === 200 || x.status === 0) { try { fin(true, JSON.parse(x.responseText)); } catch (e) { fin(false); } }
                else fin(false);
            };
            x.onerror = function () { fin(false); };
            x.ontimeout = function () { fin(false); };
            x.send();
        } catch (e) { fin(false); }
    }
    /* the two lists, by slug: the snapshot draws at once (it is in the package), the API corrects
       it in the background with today's counts. */
    function merge() {
        var by = {}, out = [], k;
        (BUNDLED || []).forEach(function (a) { by[a.s] = { slug: a.s, name: a.n, audios_count: a.c || 0 }; });
        (API_AUTH || []).forEach(function (a) { by[a.slug] = { slug: a.slug, name: a.name, audios_count: a.audios_count || 0, id: a.id }; });
        for (k in by) if (Object.prototype.hasOwnProperty.call(by, k)) out.push(by[k]);
        out.sort(function (a, b) { var ka = sortKey(a.name), kb = sortKey(b.name); return ka < kb ? -1 : (ka > kb ? 1 : 0); });
        return out;
    }
    var AUTHOR_CACHE = null;
    function refreshAuthors(cb) {
        var c = jget(CK + "c.authors", null);
        if (c && c.t && c.d && Date.now() - c.t <= TTL) { API_AUTH = c.d; AUTHOR_CACHE = null; if (cb) cb(AUTHOR_CACHE = merge()); return; }
        get("/authors?page=1", function (ok, d) {
            AUTHOR_HITS++;
            if (!ok || !d || !d.data) { if (cb) cb(AUTHOR_CACHE || merge()); return; }
            var list = d.data.slice(), last = (d.meta && d.meta.last_page) || 1, left = last - 1;
            function fin() { API_AUTH = list; jset(CK + "c.authors", { t: Date.now(), d: list }); AUTHOR_CACHE = null; if (cb) cb(AUTHOR_CACHE = merge()); }
            if (!left) { fin(); return; }
            for (var p = 2; p <= last; p++) {
                (function (page) {
                    get("/authors?page=" + page, function (ok2, d2) {
                        if (ok2 && d2 && d2.data) list = list.concat(d2.data);
                        if (--left <= 0) fin();
                    });
                })(p);
            }
        });
    }
    /* every reciter the site carries, sorted, with the letter key the page draws its strip from */
    function authors(cb) {
        if (typeof cb !== "function") cb = function () {};
        if (AUTHOR_CACHE) { cb(AUTHOR_CACHE); return; }
        loadBundled(function () {
            AUTHOR_CACHE = merge();
            cb(AUTHOR_CACHE);
            refreshAuthors(function (list) { AUTHOR_CACHE = list; if (list && list.length) cb(list); });
        });
    }

    /* ---------- one reciter: his recordings, a page at a time ---------- */
    function author(slug, page, cb) {
        get("/authors/" + encodeURIComponent(slug) + (page > 1 ? "?page=" + page : ""), function (ok, d) {
            if (!ok || !d || !d.audios) { cb(false, null); return; }
            cb(true, {
                author: d.author || null,
                audios: d.audios || [],
                total: (d.audios_meta && d.audios_meta.total) || (d.audios || []).length,
                last: (d.audios_meta && d.audios_meta.last_page) || 1,
                muratal: d.muratal_rewayat || [],
                mujawad: d.mujawad_rewayat || []
            });
        });
    }
    /* his complete mushafs: the site's own catalogue, per rewaya and type, each a downloadable archive.
       The TV cannot download a whole mushaf, so the page shows a QR to fetch it on a phone. */
    function authorMushafs(slug, det, cb) {
        var jobs = [];
        (det.muratal || []).forEach(function (r) { jobs.push({ rewaya: r.code, name: r.name, type: 0, label: "مرتل" }); });
        (det.mujawad || []).forEach(function (r) { jobs.push({ rewaya: r.code, name: r.name, type: 1, label: "مجوّد" }); });
        if (!jobs.length) { cb([]); return; }
        var left = jobs.length, got = [];
        jobs.forEach(function (j) {
            get("/mushafs?rewaya_id=" + j.rewaya + "&author=" + encodeURIComponent(slug) + "&type=" + j.type, function (ok, d) {
                if (ok && d && d.data && d.data.length) {
                    d.data.forEach(function (m) {
                        got.push({ name: m.name, rewaya: j.name, label: j.label, link: m.download_link || "" });
                    });
                }
                if (--left <= 0) cb(got);
            });
        });
    }

    /* ---------- the other lists ---------- */
    function home(cb) { cached("home", "/home", cb); }
    function surahs(cb) { cached("surahs", "/surahs", cb); }
    function stations(cb) { cached("stations", "/stations", cb); }
    function live(cb) { cached("live", "/live-streams", cb); }
    function rewayat(cb) { cached("rewayat", "/rewayat", cb); }
    function surah(id, page, cb) {
        get("/surahs/" + id + (page > 1 ? "?page=" + page : ""), function (ok, d) {
            if (!ok || !d || !d.audios) { cb(false, null); return; }
            cb(true, {
                surah: d.surah || null,
                audios: d.audios || [],
                total: (d.audios_meta && d.audios_meta.total) || (d.audios || []).length,
                last: (d.audios_meta && d.audios_meta.last_page) || 1
            });
        });
    }
    function rewayaMushafs(id, cb) { cached("rw" + id, "/rewayat/" + id + "/mushafs", cb); }
    function search(q, cb) {
        get("/search?q=" + encodeURIComponent(q), function (ok, d) {
            if (!ok || !d) { cb(false, null); return; }
            cb(true, d.results || []);
        });
    }

    /* ---------- the recordings: one order ---------- */
    /* the surah a recording belongs to: the API's own list, or the "066- ..." prefix of a mushaf file */
    function surahNo(a) {
        if (a && a.surahs && a.surahs.length && a.surahs[0].id) return +a.surahs[0].id;
        var m = /^\s*0*(\d{1,3})\s*[-–.]/.exec(String((a && a.title) || ""));
        if (m) { var n = +m[1]; if (n >= 1 && n <= 114) return n; }
        return 999;
    }
    /* the mushaf's order (1 al-Fatiha to 114 an-Nas); a recording that names no surah comes after them */
    function sortAudios(list) {
        return (list || []).slice().sort(function (a, b) {
            var na = surahNo(a), nb = surahNo(b);
            if (na !== nb) return na - nb;
            var da = a.duration || 0, db = b.duration || 0;
            if (da !== db) return db - da;
            return String(a.title || "").localeCompare(String(b.title || ""));
        });
    }
    function audKey(a) { return String((a && (a.id || a.slug || a.url || a.original_url)) || ""); }
    function uniqAudios(list) {
        var seen = {}, out = [];
        (list || []).forEach(function (a) { var k = audKey(a); if (!k || seen[k]) return; seen[k] = 1; out.push(a); });
        return out;
    }
    function urlOf(a) { return (a && (a.url || a.original_url)) || ""; }
    function mmss(sec) {
        sec = Math.max(0, Math.round(sec || 0));
        var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        function p2(n) { return (n < 10 ? "0" : "") + n; }
        return (h ? h + ":" + p2(m) : m) + ":" + p2(s);
    }

    /* ---------- مجلس القرّاء: hosted, one reciter at a time ----------
       The launcher carries the whole source in its package (3.39 MB). Abrar's ceiling is 10 MB and it has
       ~0.36 MB of room, so the source is hosted beside the package instead: the index (44 names, 130
       sections, their counts - 11 KB) ships in the package so the reciter list is complete the moment it
       opens, and a reciter's recordings (median 39 KB, largest 394 KB) are fetched the first time he is
       opened and kept on the TV. Nothing is lost: every section and every recording of the source is
       reachable, and the second open is instant. */
    var MAJ_URL = "https://raw.githubusercontent.com/abdok30303-coder/abrar/main/data/majlis/";
    var MAJ_CACHE = CK + "maj.", MAJ_BUDGET = 2500000;   /* bytes of hosted tracks kept on the TV */
    var MAJ_INDEX = null;

    function localJson(path, cb) {
        var x = new XMLHttpRequest(), done = false;
        function fin(ok, d) { if (done) return; done = true; cb(!!ok, d || null); }
        try {
            x.open("GET", path, true);
            x.timeout = 12000;
            x.onload = function () {
                if (x.status === 200 || x.status === 0) { try { fin(true, JSON.parse(x.responseText)); } catch (e) { fin(false); } }
                else fin(false);
            };
            x.onerror = function () { fin(false); };
            x.ontimeout = function () { fin(false); };
            x.send();
        } catch (e) { fin(false); }
    }
    function majlisIndex(cb) {
        if (MAJ_INDEX) { cb(MAJ_INDEX); return; }
        localJson("data/majlis/index.json", function (ok, d) {
            if (!ok || !d || !d.reciters) { cb([]); return; }
            MAJ_INDEX = d;
            cb(d);
        });
    }
    /* keep the hosted files under a budget: the oldest goes when a new one does not fit */
    function majBudgetUse(except) {
        var total = 0, keys = [], i, k;
        try {
            for (i = 0; i < global.localStorage.length; i++) {
                k = global.localStorage.key(i);
                if (!k || k.indexOf(MAJ_CACHE) !== 0 || k === except) continue;
                total += (global.localStorage.getItem(k) || "").length;
                keys.push(k);
            }
        } catch (e) { return 0; }
        return total;
    }
    function majEvict(need) {
        var list = [], i, k, o;
        try {
            for (i = 0; i < global.localStorage.length; i++) {
                k = global.localStorage.key(i);
                if (!k || k.indexOf(MAJ_CACHE) !== 0) continue;
                o = jget(k, null);
                list.push({ k: k, t: (o && o.t) || 0, n: (global.localStorage.getItem(k) || "").length });
            }
        } catch (e) { return; }
        list.sort(function (a, b) { return a.t - b.t; });
        var total = 0, j;
        for (j = 0; j < list.length; j++) total += list[j].n;
        for (j = 0; j < list.length && total + need > MAJ_BUDGET; j++) { try { global.localStorage.removeItem(list[j].k); } catch (e2) {} total -= list[j].n; }
    }
    /* one reciter's recordings: from the TV when they are there, from the hosted file when they are not */
    function majlisReciter(slug, cb) {
        var key = MAJ_CACHE + slug, c = jget(key, null);
        if (c && c.d && c.d.tracks) { cb(true, c.d); return; }
        getUrl(MAJ_URL + encodeURIComponent(slug) + ".json", function (ok, d) {
            if (ok && d && d.tracks) {
                majEvict((JSON.stringify(d) || "").length + 64);
                jset(key, { t: Date.now(), d: d });
                cb(true, d);
                return;
            }
            if (c && c.d && c.d.tracks) { cb(true, c.d); return; }   /* an old copy beats an empty screen */
            cb(false, null);
        });
    }
    /* the Majlis entry for a Tilawah reciter, matched on the words of the name, never on the exact text:
       «الشحات انور» and «الشحات محمد أنور» are one man, and «صديق المنشاوي» is «محمد صديق المنشاوي». */
    var TITLES = ["الشيخ", "القارئ", "الدكتور", "المهندس", "الأستاذ"];
    function nameTokens(s) {
        var t = sortName(s).replace(/[^\u0621-\u064A\s]/g, " ").replace(/\s+/g, " ").trim();
        return t.split(" ").filter(function (w) { return w.length > 1 && TITLES.indexOf(w) < 0; });
    }
    function nameScore(a, b) {
        var A = nameTokens(a), B = nameTokens(b), i, hit = 0;
        if (!A.length || !B.length) return 0;
        for (i = 0; i < A.length; i++) if (B.indexOf(A[i]) >= 0) hit++;
        return hit / Math.min(A.length, B.length);
    }
    function majlisFor(name, index) {
        var list = (index && index.reciters) || [], best = null, bestScore = 0, i, sc;
        for (i = 0; i < list.length; i++) {
            sc = nameScore(name, list[i].name);
            if (sc > bestScore) { bestScore = sc; best = list[i]; }
        }
        return (best && bestScore >= 0.8 && nameTokens(best.name).length >= 2) ? best : null;
    }

    /* ---------- ابتهالات وتواشح: the munshids of the Egyptian radio, from archive.org ---------- */
    var IBT = null;
    function munshids(cb) {
        if (IBT) { cb(IBT); return; }
        localJson("data/ibtihalat.json", function (ok, d) {
            IBT = (ok && d && d.reciters) ? d.reciters : [];
            cb(IBT);
        });
    }

    /* ---------- playback: a recording on Abrar's own radio engine ---------- */
    /* A recording is registered as a one-file episode list, exactly as a story of «قصص الصحابة» is:
       the engine finds its address, remembers its position, stops cleanly when it ends, and keeps
       playing when the page closes. The registry is kept on the TV (the last 40) so the recording
       that was playing before a restart still resolves after it. */
    var REG_KEY = CK + "reg", REG_MAX = 40;
    var REG = null;
    function regLoad() {
        if (REG) return REG;
        REG = {};
        (jget(REG_KEY, []) || []).forEach(function (r) { if (r && r.id && r.url) REG[r.id] = r; });
        return REG;
    }
    function regSave() {
        var list = [], k;
        for (k in REG) if (Object.prototype.hasOwnProperty.call(REG, k)) list.push(REG[k]);
        list.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
        jset(REG_KEY, list.slice(0, REG_MAX));
    }
    function regId(a) { return "tlw_" + String(audKey(a) || "x").replace(/[^A-Za-z0-9_-]/g, "").slice(-40); }
    function register(item) {
        regLoad();
        var id = regId(item);
        var line = item.title || "";
        if (item.who) line = line + " · " + item.who;
        REG[id] = { id: id, url: urlOf(item), title: item.title || "", who: item.who || "", ar: line, en: line, ts: Date.now() };
        regSave();
        return REG[id];
    }
    /* the station object the radio engine asks for by id */
    function station(id) {
        if (!id || String(id).indexOf("tlw_") !== 0) return null;
        var r = regLoad()[id];
        return r || null;
    }
    function urls(id) { var s = station(id); return s && s.url ? [s.url] : []; }
    function isOurs(id) { return !!station(id); }

    /* what this page is playing, read from the engine's own state - never from the saved choice */
    function current() {
        var s = {};
        try { s = (APL.radio && APL.radio.state && APL.radio.state()) || {}; } catch (e) { s = {}; }
        var pref = sys.pref("radioStation") || "";
        var id = isOurs(pref) ? pref : "";
        var url = s.url || "";
        var reg = regLoad();
        /* the engine is on an address of ours but the choice moved on: find the item by its address */
        if (!id && url) {
            for (var k in reg) if (Object.prototype.hasOwnProperty.call(reg, k) && reg[k].url === url) { id = k; break; }
        }
        var item = id ? reg[id] : null;
        return {
            item: item,
            id: id,
            playing: !!(s.playing || s.starting) && !!item,
            starting: !!s.starting
        };
    }
    function play(a, who) {
        var st = register({ id: a && a.id, slug: a && a.slug, url: urlOf(a), title: a && a.title, who: who || "" });
        if (!st || !st.url) return false;
        var prev = sys.pref("radioStation") || "";
        sys.setPref("radioStation", st.id);
        try {
            if (APL.radio && APL.radio.stop) APL.radio.stop();
        } catch (e0) {}
        /* the same beat the radio screen gives the player between one station and the next */
        global.setTimeout(function () {
            try {
                var p = APL.radio && APL.radio.play();
                if (p && p.catch) p.catch(function () {});
            } catch (e1) {}
        }, 350);
        return true;
    }
    function stop() { try { if (APL.radio && APL.radio.stop) APL.radio.stop(); } catch (e) {} }
    /* the reels' sound, handed back to the engine from where it had reached */
    function handover(a, who, sec) {
        var st = register({ id: a && a.id, slug: a && a.slug, url: urlOf(a), title: a && a.title, who: who || "" });
        if (!st || !st.url) return false;
        try { global.localStorage.setItem("radio_eppos_" + st.id, String(Math.max(0, Math.round(sec || 0)))); } catch (e) {}
        sys.setPref("radioStation", st.id);
        try { if (APL.radio && APL.radio.stop) APL.radio.stop(); } catch (e0) {}
        global.setTimeout(function () { try { var p = APL.radio && APL.radio.play(); if (p && p.catch) p.catch(function () {}); } catch (e1) {} }, 350);
        return true;
    }

    /* a live station or a live channel: one address, no position, no end */
    function playLive(url, name) {
        if (!url) return false;
        var st = register({ id: "live_" + name, url: url, title: name, who: "" });
        sys.setPref("radioStation", st.id);
        try { if (APL.radio && APL.radio.stop) APL.radio.stop(); } catch (e0) {}
        global.setTimeout(function () { try { var p = APL.radio && APL.radio.play(); if (p && p.catch) p.catch(function () {}); } catch (e1) {} }, 350);
        return true;
    }

    /* ---------- favourites and history, on the TV only ---------- */
    var FAV_KEY = CK + "fav", HIST_KEY = CK + "hist", HIST_MAX = 60;
    function favs() { var v = jget(FAV_KEY, []); return (v && v.length) ? v : []; }
    function favHas(slug) { var l = favs(), i; for (i = 0; i < l.length; i++) if (l[i].slug === slug) return true; return false; }
    function favToggle(a) {
        var l = favs(), i, had = false;
        for (i = 0; i < l.length; i++) if (l[i].slug === a.slug) { l.splice(i, 1); had = true; break; }
        if (!had) l.unshift({ slug: a.slug, name: a.name });
        jset(FAV_KEY, l.slice(0, 40));
        return !had;
    }
    function hist() { var v = jget(HIST_KEY, []); return (v && v.length) ? v : []; }
    function histPush(a, who) {
        var l = hist(), k = audKey(a);
        l = l.filter(function (x) { return audKey(x) !== k; });
        l.unshift({ id: a.id, slug: a.slug, title: a.title || "", url: urlOf(a), duration: a.duration || 0,
                    author: (who && (who.name || who)) || (a.author && a.author.name) || "" });
        jset(HIST_KEY, l.slice(0, HIST_MAX));
    }

    APL.talawatData = {
        API: API,
        authors: authors,
        authorsNow: function () { return AUTHOR_CACHE || []; },
        refreshAuthors: refreshAuthors,
        lettersOf: lettersOf,
        letterOf: letterOf,
        monogram: monogram,
        sortName: sortName,
        sortKey: sortKey,
        author: author,
        authorMushafs: authorMushafs,
        home: home,
        surahs: surahs,
        surah: surah,
        stations: stations,
        live: live,
        rewayat: rewayat,
        rewayaMushafs: rewayaMushafs,
        search: search,
        surahNo: surahNo,
        sortAudios: sortAudios,
        uniqAudios: uniqAudios,
        urlOf: urlOf,
        mmss: mmss,
        /* playback */
        play: play,
        playLive: playLive,
        stop: stop,
        handover: handover,
        current: current,
        station: station,
        urls: urls,
        isOurs: isOurs,
        /* the hosted Majlis al-Qurra source and the munshids */
        majlisIndex: majlisIndex,
        majlisReciter: majlisReciter,
        majlisFor: majlisFor,
        nameTokens: nameTokens,
        nameScore: nameScore,
        munshids: munshids,
        /* lists kept on the TV */
        favs: favs,
        favHas: favHas,
        favToggle: favToggle,
        hist: hist,
        histPush: histPush
    };

    /* the registry is read once at load, so the recording that was playing before a restart is
       resolvable by the engine the moment the app comes up - not only after the page is opened */
    regLoad();
})(window);
