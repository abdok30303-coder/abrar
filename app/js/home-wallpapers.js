/* ============================================================
   home-wallpapers.js — local home-screen and screen-saver pictures.

   Thirteen wallpapers are packaged in images/wallpapers/ (3.79 MB): the set was curated
   down from 43 for package size in design round 13, and on 13 Dec 2026 the eleven scenery and
   illustration pictures left it (owner's call: the natural ones go, the mosque pictures and the
   Quran page stay). The files that stayed are the original bytes - nothing was recompressed at a
   lower quality. All are 1920 px wide; five are exactly 1920x1080 and eight are taller, drawn
   full-bleed with background-size: cover so the screen crops them to its own 16:9 frame. They
   never download.

   v1.2.108: ONLINE WALLPAPERS, OFF UNLESS YOU TURN THEM ON (Settings ›
   Appearance › Home Wallpapers › Wallpaper Source). Family-friendly by
   construction: the pictures come only from two curated, editor-chosen
   daily collections, never from a free search:
     - Bing "Image of the Day" (8 countries, the last 8 days of each)
     - NASA "Astronomy Picture of the Day" (still pictures only)
   and any title that mentions something that is not for a family screen
   is dropped as well. A picture joins the rotation only after it has
   loaded completely, so with no internet the local wallpapers keep going.
   The list is kept on the screen and renewed once a day.
   ============================================================ */
(function (global) {
    "use strict";
    function TX(s) { return APL.tx ? APL.tx(s) : s; }   /* French: the English text is the key into lang-fr.js; missing = English */

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var LIST = [
        { file: "images/wallpapers/wp21-masjid-haram.webp", ar: "المسجد الحرام", en: "Al Masjid Al Haram" },
        { file: "images/wallpapers/wp22-masjid-aqsa.webp", ar: "المسجد الأقصى", en: "Al Masjid Al Aqsa" },
        { file: "images/wallpapers/wp23-masjid-nabawi.webp", ar: "المسجد النبوي", en: "Al Masjid An Nabawi" },
        { file: "images/wallpapers/wp24-madinah-umbrellas.webp", ar: "مظلات المسجد النبوي", en: "Madinah umbrellas" },
        { file: "images/wallpapers/wp25-dome-calligraphy.webp", ar: "قبة وخط عربي", en: "Dome calligraphy" },
        { file: "images/wallpapers/wp27-mosque-hall.webp", ar: "قاعة المسجد", en: "Mosque hall" },
        { file: "images/wallpapers/wp29-madinah-courtyard.webp", ar: "ساحة المسجد النبوي", en: "Madinah courtyard" },
        { file: "images/wallpapers/wp31-kaaba.webp", ar: "الكعبة المشرفة", en: "The Kaaba" },
        { file: "images/wallpapers/wp32-madinah-dusk.webp", ar: "المدينة وقت الغروب", en: "Madinah at dusk" },
        { file: "images/wallpapers/wp33-quran-page.webp", ar: "صفحة من المصحف", en: "Quran page" },
        { file: "images/wallpapers/wp50-dome-old-city.webp", ar: "قبة الصخرة والمدينة القديمة", en: "Dome of the Rock and the old city" },
        { file: "images/wallpapers/wp52-dome-tiles.webp", ar: "زخارف القبة", en: "Dome tilework" },
        { file: "images/wallpapers/wp53-mosque-rose.webp", ar: "مسجد ووردة", en: "Mosque and a rose" }
    ];

    var KEY = "apl.wallpaper", ONLINE_KEY = "apl.onlineWallpapers";
    var state = null;

    /* ---------- online pictures (opt-in) ---------- */
    var BLOCK = /\bnude|\bnudity|desnud|naked|nsfw|erotic|sexual|\bsex\b|porn|lingerie|bikini|topless|explicit|gore|corpse|war dead|massacre|عار|اباح|إباح/i;   /* claude-9a M9: "Sussex"/"Essex" matched sex\\b, and bare nud matched innocent words */
    var online = { at: 0, list: [] }, ready = {}, fetching = false, preloading = false;
    function srcMode() { var m = sys.pref("wallpaperSource"); return (m === "mixed" || m === "online") ? m : "local"; }
    function srcKind() { var k = sys.pref("onlineWallpaperSource"); return (k === "bing" || k === "nasa") ? k : "both"; }
    function loadOnline() {
        try {
            var o = JSON.parse(global.localStorage.getItem(ONLINE_KEY) || "null");
            if (o && o.list) {
                o.list = o.list.filter(function (x) { return !x.bad; });              /* claude-9a M8: dead URLs used to be retried after every restart */
                o.list.forEach(function (x) { if (x.ok) ready[x.url] = true; });
                online = o;
            }
        } catch (e) {}
    }
    function saveOnline() { try { global.localStorage.setItem(ONLINE_KEY, JSON.stringify(online)); } catch (e) {} }
    function get(url) {
        return new Promise(function (resolve, reject) {
            var x = new global.XMLHttpRequest();
            x.open("GET", url, true); x.timeout = 20000;
            if (APL.netBusy) APL.netBusy(true, APL.lang !== "ar" ? "wallpapers" : "الخلفيات");   /* v8.9.108 (audit B42) */
            var off = function () { if (APL.netBusy) APL.netBusy(false); };
            x.onload = function () { off(); if (x.status >= 200 && x.status < 300) resolve(x.responseText); else reject(new Error("HTTP " + x.status)); };
            x.onerror = x.ontimeout = function () { off(); reject(new Error("network")); };
            x.send();
        });
    }
    function clean(t) { return !BLOCK.test(String(t || "")); }
    function fetchBing() {
        /* 18 Dec 2026 (report item 70): the eight markets went out one after another with a 20 s timeout each, so a bad
           network could spend 160 s here before NASA's answer was even gathered. Three markets go out together, a
           second wave follows only when the first gave little, and one 25 s guard ends it either way. */
        var mk = ["en-US", "en-GB", "en-IN", "de-DE", "fr-FR", "ja-JP", "pt-BR", "es-ES"], out = [];
        function one(m) {
            return get("https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=" + m).then(function (t) {
                var j = {}; try { j = JSON.parse(t); } catch (e) {}
                (j.images || []).forEach(function (im) {
                    var title = String(im.title || "").replace(/\s*\(©.*$/, "") || String(im.copyright || "").replace(/\s*\(©.*$/, "");
                    if (im.urlbase && clean(title + " " + im.copyright)) out.push({ url: "https://www.bing.com" + im.urlbase + "_1920x1080.jpg", t: title, k: "bing" });
                });
            }, function () {});
        }
        function wave(list) { return Promise.all(list.map(one)); }
        return new Promise(function (resolve) {
            var fin = false;
            function finish() { if (fin) return; fin = true; global.clearTimeout(guard); resolve(out); }
            var guard = global.setTimeout(finish, 25000);
            wave(mk.slice(0, 3)).then(function () {
                if (fin) return;
                if (out.length >= 4) return finish();
                return wave(mk.slice(3, 6)).then(finish, finish);
            }, finish);
        });
    }
    function fetchNasa() {
        return get("https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY&count=16").then(function (t) {
            var a = []; try { a = JSON.parse(t); } catch (e) {}
            return (Array.isArray(a) ? a : []).filter(function (x) { return x && x.media_type === "image" && x.url && !/['"\s()]/.test(x.url) && clean(x.title + " " + x.explanation); })
                .map(function (x) { return { url: String(x.url), t: String(x.title || "NASA"), k: "nasa" }; });
        }, function () { return []; });
    }
    function refreshOnline(force) {
        if (fetching || srcMode() === "local") return;
        loadOnline();
        var stale = !online.at || Date.now() - online.at > 86400000 || online.kind !== srcKind();
        if (!stale && !force) { preload(); return; }
        if (global.navigator && global.navigator.onLine === false) { preload(); return; }
        fetching = true;
        var kind = srcKind();
        Promise.all([kind !== "nasa" ? fetchBing() : [], kind !== "bing" ? fetchNasa() : []]).then(function (r) {
            var seen = {}, list = [];
            r[0].concat(r[1]).forEach(function (x) { if (!seen[x.url]) { seen[x.url] = 1; list.push(x); } });
            fetching = false;
            if (list.length) { online = { at: Date.now(), kind: kind, list: list.slice(0, 80) }; saveOnline(); }
            preload();
        }, function () { fetching = false; preload(); });
    }
    /* One picture at a time: a picture counts only after it has loaded whole */
    function preload() {
        if (preloading) return;
        var todo = online.list.filter(function (x) { return !ready[x.url] && !x.bad; }).slice(0, 12), i = 0;
        if (!todo.length) return;
        preloading = true;
        (function step() {
            if (i >= todo.length || srcMode() === "local") { preloading = false; return; }
            var x = todo[i++], im = new global.Image(), settled = false;
            function end(ok) {
                if (settled) return; settled = true; clearTimeout(tm);
                if (ok) { ready[x.url] = true; x.ok = 1; } else x.bad = 1;
                saveOnline();   /* claude-9a M8: keep the outcome across restarts */
                setTimeout(step, 600);
            }
            var tm = setTimeout(function () { end(false); }, 30000);
            im.onload = function () { end(true); };
            im.onerror = function () { end(false); };
            im.src = x.url;
        })();
    }
    function onlineReadyCount() { return online.list.filter(function (x) { return ready[x.url]; }).length; }

    /* The pictures in rotation: the local ones, the online ones that loaded, or both alternating */
    function items() {
        var mode = srcMode();
        if (mode === "local") return LIST;
        var onl = online.list.filter(function (x) { return ready[x.url]; }).map(function (x) { return { file: x.url, ar: x.t, en: x.t, online: true }; });
        if (!onl.length) return LIST;
        if (mode === "online") return onl;
        var out = [], a = 0, b = 0;
        while (a < LIST.length || b < onl.length) {
            if (a < LIST.length) out.push(LIST[a++]);
            if (b < onl.length) out.push(onl[b++]);
        }
        return out;
    }

    function asset(p) { return p && global.APL_ASSET ? global.APL_ASSET(p) : p; }
    function every() {
        var m = parseInt(sys.pref("wallpaperEvery"), 10);
        return (m >= 1 && m <= 120) ? m : 5;
    }
    function on() { return sys.pref("wallpapers") !== false; }

    /* claude-9a H3: the state remembers WHICH picture (its file), not its position — items() grows and
       reorders while online pictures finish loading, so a stored index silently pointed at another picture. */
    function idxOf(f) {
        var L = items();
        for (var i = 0; i < L.length; i++) if (L[i].file === f) return i;
        return -1;
    }
    function read() {
        if (state) return state;
        var saved = null;
        try { saved = JSON.parse(global.localStorage.getItem(KEY) || "null"); } catch (e) {}
        var L = items(), i = 0;
        if (saved && typeof saved.f === "string") { var j = idxOf(saved.f); i = j >= 0 ? j : 0; }   /* a pruned picture: start over, stable */
        else { i = saved && typeof saved.i === "number" ? saved.i % L.length : 0; if (i < 0) i = 0; }   /* old index-only saves convert once */
        state = { f: L.length ? L[i].file : "", at: (saved && saved.at) || Date.now() };
        return state;
    }
    function curIdx() { var i = idxOf(read().f); return i >= 0 ? i : 0; }
    function write() {
        try { global.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }

    function at(i) { var L = items(); return L[((i % L.length) + L.length) % L.length]; }
    function file(i) { return at(i).file; }
    function name(i) {
        var w = at(i);
        return APL.lang === "ar" ? w.ar : w.en;
    }
    function pic(i) { var w = at(i); return w.online ? w.file : asset(w.file); }

    /* v8.7.92: the user may pin one picture: a packaged one (pref wallpaperPick = its file) or a link of his own
       (pref wallpaperPick = "custom", link in wallpaperUrl). It counts only after it has loaded; until then the rotation shows. */
    var customOk = null, customUrl = "";
    function pick() { var k = sys.pref("wallpaperPick"); return (typeof k === "string" && k) ? k : ""; }
    function pinned() {
        var k = pick();
        if (!k) return null;
        if (k === "custom") {
            var u = String(sys.pref("wallpaperUrl") || "");
            if (!/^https?:\/\/[^\s"'()]+$/i.test(u)) return null;
            if (u !== customUrl) {
                customUrl = u; customOk = false;
                var im = new global.Image();
                im.onload = function () { if (customUrl === u) { customOk = true; notify(); } };
                im.onerror = function () { if (customUrl === u) { customOk = false; try { APL.toast(APL.lang === "ar" ? "الصورة مفتحتش من اللينك" : TX("That picture would not load"), true); } catch (e) {} } };
                im.src = u;
            }
            return customOk ? u : null;
        }
        /* 1 Jan 2027: a picture off a USB stick, copied into wgt-private first (js/usb-wallpaper.js). The stick
           itself is never read here: it may already be out of the TV. */
        if (k === "usb") {
            var up = String(sys.pref("wallpaperUsbPath") || "");
            return /^(file:\/\/|\/)/.test(up) ? up : null;
        }
        for (var j = 0; j < LIST.length; j++) if (LIST[j].file === k) return asset(k);
        return null;
    }
    var previewFile = null;     /* v8.7.92: a picture shown while the user looks through the list (not saved) */
    function current() {
        if (!on()) return null;
        if (previewFile) return asset(previewFile);
        return pinned() || pic(curIdx());
    }

    // Pre-decode only the next compact wallpaper for a smooth changeover.
    var warmImg = null;
    function warm() {
        if (previewFile || (pick() && pinned())) return;   /* claude-9a M10: the rotation never advances while pinned, so that decode is waste */
        try {
            warmImg = new Image();
            warmImg.src = pic(curIdx() + 1);
            if (warmImg.decode) warmImg.decode().then(function () {}, function () {});
        } catch (e) {}
    }

    var listeners = [];
    var warmT = 0;
    function notify() {
        var pic = current();
        listeners.forEach(function (fn) { try { fn(pic); } catch (e) {} });
        global.clearTimeout(warmT); warmT = setTimeout(warm, 800);   /* claude-9a M10: rapid pref changes used to queue several 1080p decodes */
    }

    function next() {
        if (pick() && pinned()) return current();
        var L = items();
        if (!L.length) return current();
        var i = (curIdx() + 1) % L.length;
        state = { f: L[i].file, at: Date.now() };
        write();
        notify();
        preload();
        return current();
    }

    function restart() {
        APL.timers.cancel("wallpaper");
        if (!on()) return;
        var ms = every() * 60000;
        if (Date.now() - read().at >= ms) next();
        APL.timers.every("wallpaper", ms, function () {      // v1.2.100: shared timer; skipped while hidden
            if (!on()) return;
            next();
        });
    }

    APL.wallpapers = {
        list: function () { return items().map(function (w, i) { return { index: i, file: w.online ? w.file : asset(w.file), ar: w.ar, en: w.en, online: !!w.online }; }); },
        current: current,
        currentName: function () { return name(curIdx()); },
        index: function () { return curIdx(); },
        next: next,
        show: function (i) {
            var L = items();
            if (!L.length) return current();
            i = ((parseInt(i, 10) || 0) % L.length + L.length) % L.length;
            state = { f: L[i].file, at: Date.now() };
            write();
            notify();
            return current();
        },
        on: on,
        pinned: function () { return pick(); },
        preview: function (f) { previewFile = f || null; notify(); },
        choices: function () { return LIST.map(function (w) { return [w.file, APL.lang === "ar" ? w.ar : w.en]; }); },
        every: every,
        restart: restart,
        refreshOnline: function () { refreshOnline(true); },
        onlineCount: onlineReadyCount,
        onChange: function (fn) { listeners.push(fn); return fn; }
    };

    sys.onPref("wallpapers", function () { restart(); notify(); });
    sys.onPref("wallpaperPick", function () { customUrl = ""; notify(); });
    sys.onPref("wallpaperUrl", function () { customUrl = ""; notify(); });
    sys.onPref("wallpaperEvery", function () { restart(); });
    sys.onPref("wallpaperSource", function () { state = null; refreshOnline(true); restart(); notify(); });
    sys.onPref("onlineWallpaperSource", function () { refreshOnline(true); });
    loadOnline();
    setTimeout(refreshOnline, 6000);
    setTimeout(restart, 1500);
    setTimeout(warm, 4000);
})(window);
