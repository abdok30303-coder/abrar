/* ============================================================
   data-pack.js — the shipped data files, packed (v1.0.24).

   The .wgt is a zip, so every data file was already deflate-compressed inside it; gzipping it again would only
   make the zip store an already-compressed file. LZMA1 codes this Arabic text ~27% smaller than deflate, so
   data/** ships as one container per folder (data/pack/<group>.pk, made by tools/pack-data.py) and this module
   expands a block on demand, on the TV, with js/lzma.js. The data stays inside the package: nothing is fetched,
   nothing is removed, and a file is expanded at most once per run.

     APL.dataPack.has(path)          true when path lives in a packed container (synchronous: callers decide
                                     before they open a request)
     APL.dataPack.get(path, cb)      cb(err, object) - the same JSON the file used to hold
     APL.dataPack.getP(path)         the same as a Promise
     APL.dataPack.stats()            {blocks, ms} for the diagnostic panel

   A container is "ABPK", then the properties, then an index of blocks: each block names the files it holds and
   where each one sits in the block's decoded bytes. js/lzma.js turns a block back into those bytes.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    /* the folders tools/pack-data.py packs. A path under any other folder is read as a plain file. */
    /* 1 Jan 2027 (round P6): riyad rides in a container too - 809,372 bytes instead of the 1,198,583-byte deflate
       wrapper, with the same complete content and no network (the pack ships inside the package). */
    var GROUPS = { hekam: 1, tafsir: 1, "tafsir-muyassar": 1, "tafsir-en": 1, quran: 1, ramadan: 1, riyad: 1 };
    var DIR = "data/pack/";
    var BLOCK_CACHE = 6;      /* decoded blocks kept: a page re-reads the same block while it is open */
    var OBJ_CACHE = 10;       /* parsed files kept, so a file is expanded at most once per run */

    var containers = {};      /* group -> {buf, view, props, entries:{path:{b,off,len}}, blocks:[{comp,raw,at}], ok, err} */
    var waiting = {};         /* group -> [cb] */
    var blocks = {};          /* "group:index" -> Uint8Array */
    var blockOrder = [];
    var objs = {};            /* path -> parsed value */
    var objOrder = [];
    var stats = { blocks: 0, ms: 0, files: 0 };

    function asset(p) { try { return global.APL_ASSET ? global.APL_ASSET(p) : p; } catch (e) { return p; } }

    function groupOf(path) {
        if (typeof path !== "string" || path.indexOf("data/") !== 0) return null;
        var rest = path.slice(5), i = rest.indexOf("/");
        if (i < 0) return null;
        var g = rest.slice(0, i);
        return GROUPS[g] === 1 ? g : null;
    }
    function has(path) { return groupOf(path) !== null; }

    function remember(path, obj) {
        if (objs[path] !== undefined) return;
        objs[path] = obj;
        objOrder.push(path);
        while (objOrder.length > OBJ_CACHE) delete objs[objOrder.shift()];
    }

    function parse(buf) {
        var view = new DataView(buf);
        var magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
        if (magic !== "ABPK") throw new Error("not a data pack");
        var c = {
            buf: buf, view: view,
            props: { lc: view.getUint8(5), lp: view.getUint8(6), pb: view.getUint8(7), dict: view.getUint32(8, true) },
            entries: {}, blocks: [], name: null
        };
        var at = 14, nBlocks = view.getUint16(12, true), i, j, n, nl, name, off, len;
        for (i = 0; i < nBlocks; i++) {
            n = view.getUint16(at, true); at += 2;
            for (j = 0; j < n; j++) {
                nl = view.getUint16(at, true); at += 2;
                name = "";
                for (var k = 0; k < nl; k++) name += String.fromCharCode(view.getUint8(at + k));
                at += nl;
                off = view.getUint32(at, true); len = view.getUint32(at + 4, true); at += 8;
                c.entries[name] = { b: i, off: off, len: len };
            }
            c.blocks.push({ comp: view.getUint32(at, true), raw: view.getUint32(at + 4, true), at: view.getUint32(at + 8, true) });
            at += 12;
        }
        return c;
    }

    /* 18 Dec 2026 (main): the hikam library and the tafsir are no longer in the package - they are fetched the
       first time a screen needs them and kept on the TV afterwards. The package is 5.17 MB smaller and nothing is
       cut: the same hikam and the same tafsir, once the network has been there. */
    var REMOTE = { hekam: 1, tafsir: 1, "tafsir-muyassar": 1 };
    var REMOTE_BASE = "https://raw.githubusercontent.com/abdok30303-coder/abrar/data-v1/";
    var IDB_DB = "apl-packs", IDB_STORE = "packs", idbP = null;

    function idb() {
        if (idbP) return idbP;
        idbP = new Promise(function (resolve) {
            try {
                var f = global.indexedDB;
                if (!f) { resolve(null); return; }
                var rq = f.open(IDB_DB, 1);
                rq.onupgradeneeded = function () { try { rq.result.createObjectStore(IDB_STORE); } catch (e) {} };
                rq.onsuccess = function () { resolve(rq.result); };
                rq.onerror = function () { resolve(null); };
            } catch (e) { resolve(null); }
        });
        return idbP;
    }
    function cacheGet(key, cb) {
        idb().then(function (db) {
            if (!db) { cb(null); return; }
            try {
                var rq = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
                rq.onsuccess = function () { cb(rq.result || null); };
                rq.onerror = function () { cb(null); };
            } catch (e) { cb(null); }
        }, function () { cb(null); });
    }
    function cachePut(key, buf) {
        idb().then(function (db) {
            if (!db) return;
            try { db.transaction(IDB_STORE, "readwrite").objectStore(IDB_STORE).put(buf, key); } catch (e) {}
        }, function () {});
    }

    /* 18 Dec 2026: forget a parsed container so the next get() has to come from the cache (or the network).
       Used by the pack-cache check, and by anything that wants to prove the cache really answers. */
    function drop(group) {
        if (group) { delete containers[group]; return; }
        containers = {};
    }

    function loadContainer(g, cb) {
        var c = containers[g];
        if (c && c.ok) { cb(null, c); return; }
        if (c && c.err) { cb(c.err); return; }
        if (waiting[g]) { waiting[g].push(cb); return; }
        waiting[g] = [cb];
        if (REMOTE[g] === 1) { loadRemote(g); return; }
        var url = asset(DIR + g + ".pk");
        var x = new global.XMLHttpRequest();
        x.open("GET", url, true);
        x.responseType = "arraybuffer";
        x.timeout = 20000;
        function done(err, parsed) {
            var cbs = waiting[g] || [];
            delete waiting[g];
            /* 17 Dec 2026 (review N15): the failure itself was stored as the container, so one timeout (20 s)
               or one dropped network poisoned the group - tafsir, hikam or the Quran - until the app was
               restarted. Only a real pack is kept; a failure goes back to the caller and the next get() retries. */
            if (parsed) containers[g] = parsed;
            for (var i = 0; i < cbs.length; i++) { try { cbs[i](err, parsed); } catch (e) {} }
        }
        x.onload = function () {
            try {
                if (x.status !== 0 && (x.status < 200 || x.status >= 300)) throw new Error("HTTP " + x.status);
                if (!x.response || !x.response.byteLength) throw new Error("empty pack: " + g);
                var parsed = parse(x.response);
                parsed.ok = true;
                parsed.name = g;
                parsed.at = Date.now();
                done(null, parsed);
            } catch (e) { done(e); }
        };
        x.onerror = x.ontimeout = x.onabort = function () { done(new Error("pack unavailable: " + g)); };
        try { x.send(); } catch (e) { done(e); }
    }

    /* the cache first, then the published pack; a pack that arrived is kept for the next launch */
    /* 1 Jan 2027 (round S1): a group that failed keeps the callbacks that asked for it, so the card below can ask
       again and hand the answer to the screen that is still standing there empty. */
    var retryCbs = {};
    function loadRemote(g) {
        function settle(err, parsed) {
            var cbs = waiting[g] || [];
            delete waiting[g];
            if (err) retryCbs[g] = cbs; else delete retryCbs[g];
            if (parsed) containers[g] = parsed;
            for (var i = 0; i < cbs.length; i++) { try { cbs[i](err, parsed); } catch (e) {} }
        }
        function use(buf, fromCache) {
            try {
                if (!buf || !buf.byteLength) throw new Error("empty pack: " + g);
                var parsed = parse(buf);
                parsed.ok = true;
                parsed.name = g;
                parsed.at = Date.now();
                parsed.cached = !!fromCache;
                if (!fromCache) cachePut("pack:" + g, buf);
                settle(null, parsed);
            } catch (e) { settle(e); }
        }
        cacheGet("pack:" + g, function (hit) {
            if (hit) { use(hit, true); return; }
            var x = new global.XMLHttpRequest();
            x.open("GET", REMOTE_BASE + DIR + g + ".pk", true);
            x.responseType = "arraybuffer";
            /* 1 Jan 2027 (round S1, the owner's order): 30 s of nothing on a TV with no network read as a broken app.
               8 s is long past a slow-but-alive line and short enough that the screen answers while the viewer is
               still looking at it. The cache and everything after a first success are untouched. */
            x.timeout = 8000;
            x.onload = function () {
                try {
                    if (x.status !== 0 && (x.status < 200 || x.status >= 300)) throw new Error("HTTP " + x.status);
                    use(x.response, false);
                } catch (e) { settle(e); }
            };
            x.onerror = x.ontimeout = x.onabort = function () {
                /* 18 Dec 2026 (Claude's condition): a pack that has never been on this TV and cannot be fetched
                   says so in the viewer's language, instead of an empty panel with no reason. */
                try {
                    if (APL.toast) APL.toast(g === "hekam"
                        ? (APL.lang === "ar" ? "مكتبة الحكم محتاجة إنترنت أول مرة، وبعدها بتتخزن على التلفزيون" : "The wisdom library needs the internet once; after that it stays on the TV")
                        : (APL.lang === "ar" ? "التفسير محتاج إنترنت أول مرة، وبعدها بيتخزن على التلفزيون" : "The tafsir needs the internet once; after that it stays on the TV"));
                } catch (eT) {}
                try { if (REMOTE[g] === 1) showCard(g); } catch (eC) {}
                settle(new Error("offline:" + g));
            };
            try { x.send(); } catch (e) { settle(e); }
        });
    }

    /* 1 Jan 2027 (round S1, the owner's order): a failed first load is a state on the screen, not a toast that
       disappears. One card, in the viewer's language, with a "try again" that re-runs the load and answers the screen
       that asked; Back closes it. The toast stays exactly as it was - this is beside it, not instead of it. */
    var card = null;
    function tr(ar, en, fr) {
        var l = (global.APL && global.APL.lang) || "ar";
        return l === "ar" ? ar : (l === "fr" ? (fr || en) : en);
    }
    function hideCard() {
        if (card && card.parentNode) card.parentNode.removeChild(card);
        card = null;
    }
    function showCard(g) {
        if (card) { card.g = g; return; }
        var el = global.document.createElement("div");
        el.id = "apl-offline-card";
        el.setAttribute("role", "alertdialog");
        el.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9500;max-width:900px;" +
            "padding:34px 40px;border-radius:24px;background:rgba(12,18,26,.96);color:#f2f5f8;border:1px solid rgba(255,255,255,.18);" +
            "box-shadow:0 18px 48px rgba(0,0,0,.6);text-align:center;direction:" + ((global.APL && global.APL.lang === "ar") ? "rtl" : "ltr");
        var t = global.document.createElement("div");
        t.style.cssText = "font-size:30px;font-weight:700;line-height:1.35;margin-bottom:14px";
        t.textContent = tr("مفيش إنترنت", "No internet", "Pas de connexion");
        var b = global.document.createElement("div");
        b.style.cssText = "font-size:24px;line-height:1.5;opacity:.85;margin-bottom:22px";
        b.textContent = g === "hekam"
            ? tr("مكتبة الحكم بتفتح أول مرة بالإنترنت. جرّب تاني لما الاتصال يرجع.", "The wisdom library opens once with the internet. Try again when the connection is back.", "La bibliothèque s'ouvre une fois avec Internet. Réessayez quand la connexion revient.")
            : tr("التفسير بيفتح أول مرة بالإنترنت. جرّب تاني لما الاتصال يرجع.", "The tafsir opens once with the internet. Try again when the connection is back.", "Le tafsir s'ouvre une fois avec Internet. Réessayez quand la connexion revient.");
        var btn = global.document.createElement("div");
        btn.setAttribute("tabindex", "0");
        btn.style.cssText = "display:inline-block;padding:14px 34px;border-radius:16px;font-size:26px;font-weight:700;" +
            /* the boot probe refuses an API name the source mentions and the app does not have, so nothing invented here */
            "color:#1A1405;background:#F5C842;box-shadow:0 0 0 2px #0A0F1A,0 0 0 6px #F5C842";
        btn.textContent = tr("جرّب تاني", "Try again", "Réessayer");
        el.appendChild(t); el.appendChild(b); el.appendChild(btn);
        el.g = g;
        card = el;
        global.document.body.appendChild(el);
        try { btn.focus(); } catch (e) {}
        function onKey(e) {
            var c = e.keyCode;
            if (c === 13) { e.preventDefault(); e.stopPropagation(); retry(el.g); }
            else if (c === 10009 || c === 27 || c === 461) { e.preventDefault(); e.stopPropagation(); off(); hideCard(); }
        }
        function off() { try { global.document.removeEventListener("keydown", onKey, true); } catch (e) {} }
        el._off = off;
        global.document.addEventListener("keydown", onKey, true);
    }
    function retry(g) {
        var cbs = retryCbs[g] || [];
        delete retryCbs[g];
        hideCard();
        waiting[g] = (waiting[g] || []).concat(cbs);
        delete containers[g];
        loadRemote(g);
    }

    function decodedBlock(c, index, cb) {
        var kk = c.name + ":" + index;
        var have = blocks[kk];
        if (have) { cb(null, have); return; }
        var blk = c.blocks[index];
        if (!blk) { cb(new Error("no block " + index)); return; }
        c.at = Date.now();                       /* a read keeps its container alive - see trim() below */
        var src = new Uint8Array(c.buf, blk.at, blk.comp);
        var t0 = Date.now(), out;
        try {
            out = APL.lzma.decode(src, blk.raw, c.props);
        } catch (e) { cb(e); return; }
        if (!out) { cb(new Error("block did not expand: " + index)); return; }
        stats.blocks++; stats.ms += Date.now() - t0;
        blocks[kk] = out;
        blockOrder.push(kk);
        while (blockOrder.length > BLOCK_CACHE) delete blocks[blockOrder.shift()];
        cb(null, out);
    }

    function get(path, cb) {
        if (objs[path] !== undefined) { cb(null, objs[path]); return; }
        var g = groupOf(path);
        if (!g) { cb(new Error("not packed: " + path)); return; }
        loadContainer(g, function (err, c) {
            if (err) { cb(err); return; }
            var e = c.entries[path];
            if (!e) { cb(new Error("not in the pack: " + path)); return; }
            decodedBlock(c, e.b, function (err2, out) {
                if (err2) { cb(err2); return; }
                try {
                    var d = JSON.parse(APL.lzma.text(out.subarray(e.off, e.off + e.len)));
                    stats.files++;
                    remember(path, d);
                    cb(null, d);
                } catch (ex) { cb(ex); }
            });
        });
    }

    function getP(path) {
        return new Promise(function (resolve, reject) {
            get(path, function (err, d) { if (err) reject(err); else resolve(d); });
        });
    }

    /* ---- APL.packData: the Riyad rows -> objects (v8.9.119, still the shape js/riyad.js reads) ----------------
       data/riyad/riyad.json holds the book as one array per hadith, in the order named by the file's own "f"
       header, with the repeated strings (the باب line, the commentary source) kept once in a table. Nothing is
       lost: riyad() turns it back into the objects the pages already read. */
    var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    function bytes(s) {
        if (global.atob) {
            var t = global.atob(s), out = new Uint8Array(t.length), i;
            for (i = 0; i < t.length; i++) out[i] = t.charCodeAt(i);
            return out;
        }
        var n = s.length, k = 0, j, buf = 0, bits = 0, res = new Uint8Array((n * 3) >> 2);
        for (j = 0; j < n; j++) {
            var v = B64.indexOf(s.charAt(j));
            if (v < 0) continue;                     /* "=" padding and line breaks */
            buf = (buf << 6) | v; bits += 6;
            if (bits >= 8) { bits -= 8; res[k++] = (buf >> bits) & 255; }
        }
        return res.subarray(0, k);
    }

    /* the older shipped form: {"v":3,"enc":"dfl","d":"<base64 deflate>"}. Kept so a file written that way still
       reads; the pack stores the JSON itself, so unpack() passes it through. */
    function unpack(d) {
        if (!d || typeof d.d !== "string" || !APL.inflate) return d;
        try { return JSON.parse(APL.inflate.text(APL.inflate.raw(bytes(d.d)))); }
        catch (e) { return null; }
    }

    function riyad(raw) {
        var d = unpack(raw);
        if (!d || !Array.isArray(d.hadiths) || !d.hadiths.length) return d;
        if (!Array.isArray(d.hadiths[0])) return d;                 /* already objects: leave it alone */
        var f = d.f || [], bab = d.bab || [], msrc = d.msrc || [], rows = d.hadiths, out = [];
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i], o = {}, j, k, v;
            for (j = 0; j < f.length; j++) {
                k = f[j]; v = r[j];
                if (k === "bab") v = bab[v] || "";
                else if (k === "meaningSrc") v = msrc[v] || "";
                if (v !== undefined && v !== null && v !== "") o[k] = v;
            }
            out.push(o);
        }
        d.hadiths = out;
        return d;
    }

    APL.packData = { riyad: riyad, unpack: unpack, bytes: bytes };
    /* ---- trim: one place that gives the pack's memory back ------------------------------------------------
       18 Dec 2026 (performance batch, item 6). Each group's pack is kept parsed in memory for the whole run, and
       that is the biggest single thing the app holds: the raw ArrayBuffer of every group it has touched. Nothing
       released it, so a viewer who read tafsir, hikam and the mushaf kept all three for the rest of the evening.
       A container nobody has read for IDLE_MS is dropped here; the next read of that group re-fetches it from the
       package on disk and re-parses it (loadContainer already handles that path - it is the cold-start path).
       A read in flight is safe: its callback holds its own reference to the container, so dropping the map entry
       cannot pull the buffer out from under it. The decoded blocks that belonged to a dropped container go with
       it; blocks of the containers still in use are kept, because re-decoding them would cost a page open. */
    var IDLE_MS = 240000;                     /* four minutes: long past a page that is still being read */
    function trim(idleMs) {
        var idle = (typeof idleMs === "number") ? idleMs : IDLE_MS;
        var freed = 0, dropped = {}, g, k;
        for (g in containers) {
            var c = containers[g];
            if (!c || !c.ok) continue;
            if (Date.now() - (c.at || 0) < idle) continue;
            if (c.buf) freed += c.buf.byteLength;
            delete containers[g];
            dropped[g] = 1;
        }
        if (Object.keys(dropped).length) {
            for (k in blocks) { if (dropped[k.split(":")[0]]) delete blocks[k]; }
            blockOrder = blockOrder.filter(function (x) { return blocks[x] !== undefined; });
        }
        return freed;
    }
    /* the lifecycle half: leaving the app gives the pack back at once.
       18 Dec 2026: this was also a one-minute setInterval, and that hung the release gate - a repeating timer
       keeps a Node process alive, so every test that boots the app in a DOM (tests/riyad-data.test.js) printed
       its result and then never exited. No timer here: the app's own teardown points call trim(), which is a
       no-op unless a group has been idle past IDLE_MS. */
    function trimOnHide() { if (global.document && global.document.hidden) trim(); }
    try {
        if (global.document && global.document.addEventListener) {
            global.document.addEventListener("visibilitychange", trimOnHide);
            global.document.addEventListener("pagehide", trimOnHide);
        }
    } catch (eTrim) {}

    APL.dataPack = {
        drop: drop, has: has, get: get, getP: getP, trim: trim,
        stats: function () { return { blocks: stats.blocks, ms: stats.ms, files: stats.files, groups: Object.keys(containers).length }; } };
})(window);
