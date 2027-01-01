/* ============================================================
   data-usage.js - how much internet data Abrar itself used, on this TV, for the person using it.

   Owner's decision, 1 Jan 2027: a LOCAL counter, and nothing leaves the TV. No server, no analytics, no upload -
   the numbers are kept in localStorage for 62 days and shown back to the person who made them.

   What is measured, and what is estimated (both are shown, and the estimate says so on the screen):
     - MEASURED: every request the app makes itself, through XMLHttpRequest and fetch. The size is the
       Content-Length the server sent, or the body that actually arrived when the server hides it. Headers and TLS
       are not counted - a few percent.
     - ESTIMATED: the radio and the Quran, which play through an <audio> element that reports no byte counter. The
       playing time is measured exactly (timeupdate); the rate is the bitrate in the address when the address
       carries one, and otherwise the two defaults below. Owner's order: 96 kbps for the radio, 64 kbps for the
       Quran - the launcher assumes 128 for both, and these are the same kind of guess, written down.
     - NOT KNOWN to a web app on Tizen: anything outside Abrar (YouTube and the other apps), and the whole TV's
       traffic. The launcher read /proc/net/dev through root for that part; Abrar has no root and that path is
       gone on purpose.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    var KEY = "abrar.dataUsage.v1";
    var KEEP_DAYS = 62;
    var RADIO_KBPS = 96;   /* owner's order, 1 Jan 2027: the radio when the address does not say (launcher: 128) */
    var QURAN_KBPS = 64;   /* owner's order, 1 Jan 2027: the Quran when the address does not say (launcher: 128) */

    var NAMES = {
        data: ["بيانات أخرى (مواقيت، طقس، تحديثات)", "Other data (prayer times, weather, updates)"],
        radio: ["الراديو", "Radio"],
        quran: ["الاستماع للقرآن والتلاوات", "Quran and recitations"],
        media: ["صوت آخر", "Other audio"]
    };
    var ESTIMATED = { radio: true, quran: true, media: true };

    function L(ar, en) { return APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en); }
    function num(n) { return APL.digits ? APL.digits(String(n)) : String(n); }
    function dayKey(d) {
        d = d || new Date();
        return d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1) + "-" + (d.getDate() < 10 ? "0" : "") + d.getDate();
    }

    var store = null, saveT = 0, full = false;   /* full: the store would not take even one day (see save()) */
    function load() {
        if (store) return store;
        try { store = JSON.parse(global.localStorage.getItem(KEY) || "null"); } catch (e) { store = null; }
        if (!store || typeof store !== "object" || !store.days) store = { since: dayKey(), days: {} };
        return store;
    }
    function write() {
        var s = load();
        try { global.localStorage.setItem(KEY, JSON.stringify(s)); full = false; return true; } catch (e) { return false; }
    }
    function save() {
        if (saveT) return;
        saveT = global.setTimeout(function () {
            saveT = 0;
            prune();
            if (write()) return;
            /* the store is full: keep the last two weeks instead of sixty-two, and if even that does not fit,
               drop the oldest days one by one. A counter that stops recording without saying so is worse than
               a shorter history. */
            /* round 81 (Claude, run in a harness): the old code deleted days from the LIVE store and only then tried to
               write, so a store that was full for a while left the history trimmed to one day in memory - and the first
               write that succeeded then put that one day over the 62 still saved on disk. The trimming now happens on a
               copy, one day at a time, and the live store is only replaced by a copy that was actually written. */
            var live = load(), keys = Object.keys(live.days).sort(), t = { since: live.since, days: {} }, i;
            for (i = 0; i < keys.length; i++) t.days[keys[i]] = live.days[keys[i]];
            for (i = 0; i < keys.length; i++) {
                if (i) delete t.days[keys[i - 1]];
                try {
                    global.localStorage.setItem(KEY, JSON.stringify(t));
                    store = t; full = false;
                    return;
                } catch (eW) {}
            }
            /* one day left and still no room (review round 14, ChatGPT, 1 Jan 2027): the figures were kept in memory
               and never written, and nothing said so. The screen that shows them says it now, from this flag. */
            full = true;
        }, 4000);
    }
    function prune() {
        var s = load(), keys = Object.keys(s.days).sort(), i;
        for (i = 0; i < keys.length - KEEP_DAYS; i++) delete s.days[keys[i]];
    }
    function on() { try { return APL.sys && APL.sys.pref ? APL.sys.pref("dataUsage") !== false : true; } catch (e) { return true; } }
    /* the size of a body we have as text: UTF-8 bytes, not UTF-16 units. An Arabic response is two bytes per
       character, and counting characters under-reported it by half (review round 2, Gemini, 1 Jan 2027). */
    function bytesOf(s) {
        s = String(s == null ? "" : s);
        try { if (global.TextEncoder) return new global.TextEncoder().encode(s).length; } catch (e) {}
        try { if (global.Blob) return new global.Blob([s]).size; } catch (e2) {}
        return s.length;
    }

    function add(src, bytes) {
        if (!on()) return;                 /* the counter can be switched off: a local record nobody asked for is still a record */
        bytes = Math.round(Number(bytes) || 0);
        if (bytes <= 0 || bytes > 4 * 1024 * 1024 * 1024) return;   /* a bad Content-Length must not poison the day */
        var s = load(), k = dayKey(), day = s.days[k] || (s.days[k] = {});
        day[src] = (day[src] || 0) + bytes;
        save();                      /* the pruning happens in the write, not on every byte counted */
    }

    /* ---------- measured: XMLHttpRequest, every call site at once ---------- */
    if (global.XMLHttpRequest && global.XMLHttpRequest.prototype && !global.XMLHttpRequest.prototype.__abUsage) {
        var xp = global.XMLHttpRequest.prototype, xOpen = xp.open, xSend = xp.send;
        xp.open = function (m, u) { try { this.__abUrl = String(u || ""); } catch (e) {} return xOpen.apply(this, arguments); };
        xp.send = function () {
            var self = this;
            try {
                if (self.__abCounted) { try { self.removeEventListener("load", self.__abCounted); } catch (e0) {} }
                self.__abCounted = function () {
                    try { self.removeEventListener("load", self.__abCounted); } catch (e0) {}
                    self.__abCounted = null;
                    /* round 81 (Claude, run in a harness): a local file is not internet data - the packaged data files are
                       read through XHR too, and counting them made the figure a fiction. Only http(s) addresses count. */
                    if (!/^https?:/i.test(String(self.__abUrl || ""))) return;
                    var len = 0;
                    try { var h = self.getResponseHeader("Content-Length"); if (h) len = parseInt(h, 10) || 0; } catch (e) {}
                    if (!len) {
                        var r = self.response;
                        if (typeof r === "string") len = bytesOf(r);
                        else if (r && typeof r.byteLength === "number") len = r.byteLength;
                        else if (r && typeof r.size === "number") len = r.size;
                        /* responseText THROWS InvalidStateError when the response type is json, blob, arraybuffer or
                           document - the old code read it anyway, so those answers were never counted and the throw
                           escaped the listener */
                        else { try { if (typeof self.responseText === "string") len = bytesOf(self.responseText); } catch (eT) { len = 0; } }
                    }
                    add("data", len);
                };
                self.addEventListener("load", self.__abCounted);
            } catch (e) {}
            return xSend.apply(this, arguments);
        };
        xp.__abUsage = true;
    }

    /* ---------- measured: fetch, when the engine has it ---------- */
    if (global.fetch && !global.fetch.__abUsage) {
        var origFetch = global.fetch;
        var wrapped = function () {
            var p = origFetch.apply(global, arguments);
            try {
                p.then(function (res) {
                    var len = 0;
                    try { var h = res.headers && res.headers.get ? res.headers.get("content-length") : null; if (h) len = parseInt(h, 10) || 0; } catch (e) {}
                    if (len) { add("data", len); return; }
                    /* a body we cannot read (opaque, or already consumed) is not guessed at: counting it as zero is
                       honest, and cloning a big stream just to measure it costs RAM this TV does not have */
                    if (res.type === "opaque" || !res.clone) return;
                    /* round 81 (Claude, measured: a 100 000-byte binary body counted as 300 000): decoding a binary body
                       as text turns every invalid byte into a 3-byte replacement character. The bytes are read as bytes. */
                    var cl = res.clone();
                    if (cl.arrayBuffer) { cl.arrayBuffer().then(function (b) { add("data", (b && b.byteLength) || 0); }, function () {}); return; }
                    cl.text().then(function (t) { add("data", bytesOf(t)); }, function () {});
                }, function () {});
            } catch (e) {}
            return p;
        };
        wrapped.__abUsage = true;
        global.fetch = wrapped;
    }

    /* ---------- estimated: the radio and the Quran, from the playing time ---------- */
    function classify(url) {
        var u = String(url || "").toLowerCase();
        if (/radio|listen|icecast|stream|\.m3u8/.test(u)) return "radio";
        if (/quran|surah|ayah|verse|talawat|mp3quran|everyayah/.test(u)) return "quran";
        return "media";
    }
    function bitrate(url) {
        var m = /(\d{2,3})\s*kbps/i.exec(String(url || "")) || /[_-](\d{2,3})k\b/.exec(String(url || ""));
        var n = m ? parseInt(m[1], 10) : 0;
        return (n >= 16 && n <= 512) ? n : 0;
    }
    function watch(el) {
        if (!el || el.__abWatched) return;
        el.__abWatched = true;
        var last = 0;
        el.addEventListener("timeupdate", function () {
            var t = Number(el.currentTime) || 0, d = t - last;
            last = t;
            /* a seek jumps by more than a few seconds, and a stall moves not at all: neither is playback */
            if (d <= 0 || d > 5) return;
            var src = el.currentSrc || el.src || "";
            var cls = classify(src);
            var kbps = bitrate(src) || (cls === "quran" ? QURAN_KBPS : RADIO_KBPS);
            add(cls, Math.round(d * kbps * 1000 / 8));
        });
        el.addEventListener("ended", function () { last = 0; });
    }
    if (global.HTMLMediaElement && global.HTMLMediaElement.prototype && !global.HTMLMediaElement.prototype.__abUsage) {
        var mp = global.HTMLMediaElement.prototype, mPlay = mp.play;
        mp.play = function () { try { watch(this); } catch (e) {} return mPlay.apply(this, arguments); };
        mp.__abUsage = true;
    }

    /* ---------- estimated: the radio, which plays through the TV's own AVPlay ----------
       The AVPlay engine is not an <audio> element, so it has no timeupdate and no byte counter at all: hooking
       HTMLMediaElement alone would have counted only the rare fallback engine and reported a number far too small
       - the failure the owner named. APL.radio.clock() is the position of the engine actually in use (the listening
       timer already trusts it), so the same clock is read here every few seconds and the difference is the playing
       time. A stall leaves the clock still and adds nothing. */
    var radioLast = -1, radioT = 0;
    function radioTick() {
        try {
            /* 2 Jan 2027 (bg-timers: 1 repeating interval still firing while hidden): the radio cannot be playing
               while the launcher is not the app in front, so this 5 s wake-up did nothing twelve times a minute,
               forever. Skipped while hidden; the listening clock reads the engine's own position, so nothing is
               lost when the viewer comes back. */
            if (global.document && global.document.hidden) { radioLast = -1; return; }
            var r = APL.radio;
            if (!r || !r.isPlaying || !r.isPlaying() || !r.clock) { radioLast = -1; return; }
            var now = Number(r.clock());
            if (!(now >= 0)) { radioLast = -1; return; }
            var d = radioLast >= 0 ? now - radioLast : 0;
            radioLast = now;
            if (d <= 0 || d > 20000) return;                 /* a seek or a stall, not playback */
            /* APL.radio.url is a FUNCTION (radio.js: url: url), so String(r.url) was the source of that function and
               the address never reached bitrate(): every station was counted at the fallback rate, whatever its own
               stream said (review round 10, 1 Jan 2027). Read it the way the module offers it, and take a string
               too, because a test or an older build may hand one over. */
            var url = "";
            try { url = String(typeof r.url === "function" ? (r.url() || "") : (r.url || "")); } catch (eU) { url = ""; }
            var kbps = bitrate(url) || RADIO_KBPS;
            add("radio", Math.round(d / 1000 * kbps * 1000 / 8));
        } catch (e) {}
    }
    function startRadioTicker() {
        if (radioT || !global.setInterval) return;
        radioT = global.setInterval(radioTick, 5000);
    }
    function stopRadioTicker() {
        if (!radioT || !global.clearInterval) return;
        try { global.clearInterval(radioT); } catch (e) {}
        radioT = 0;
        radioLast = -1;
    }
    /* 2 Jan 2027 (bg-timers): the 5 s radio ticker was the one repeating interval still waking the JS thread while
       the launcher was in the background - twelve wake-ups a minute for a radio that cannot be playing then. The
       ticker is stopped while the app is hidden and restarted when it is back; the listening clock reads the
       engine's own position, so the interval that was missed adds nothing. */
    try {
        if (global.document && global.document.addEventListener) {
            global.document.addEventListener("visibilitychange", function () {
                if (global.document.hidden) stopRadioTicker(); else startRadioTicker();
            });
        }
    } catch (eVis) {}

    /* ---------- what the screen reads ---------- */
    function totalOf(day) { var n = 0; for (var k in day) if (Object.prototype.hasOwnProperty.call(day, k)) n += Number(day[k]) || 0; return n; }
    function today() {
        var d = load().days[dayKey()] || {}, copy = {};
        for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) copy[k] = d[k];
        return { bytes: totalOf(d), bySource: copy };
    }
    function month() {
        var s = load(), prefix = dayKey().slice(0, 7), n = 0, est = 0, by = {};
        Object.keys(s.days).forEach(function (k) {
            if (k.slice(0, 7) !== prefix) return;
            var d = s.days[k];
            for (var src in d) {
                if (!Object.prototype.hasOwnProperty.call(d, src)) continue;
                var v = Number(d[src]) || 0;
                n += v; by[src] = (by[src] || 0) + v;
                if (ESTIMATED[src]) est += v;
            }
        });
        return { bytes: n, estimated: est, bySource: by };
    }
    function top() {
        var by = month().bySource, best = "", v = 0;
        for (var k in by) if (Object.prototype.hasOwnProperty.call(by, k) && by[k] > v) { v = by[k]; best = k; }
        return best ? { source: best, name: L(NAMES[best][0], NAMES[best][1]), bytes: v, estimated: !!ESTIMATED[best] } : null;
    }
    function fmt(bytes) {
        var n = Number(bytes) || 0;
        if (n < 1024) return num(n) + " " + L("بايت", "B");
        if (n < 1024 * 1024) return num(Math.round(n / 1024)) + " " + L("ك.ب", "KB");
        if (n < 1024 * 1024 * 1024) return num(Math.round(n / (1024 * 1024) * 10) / 10) + " " + L("م.ب", "MB");
        return num(Math.round(n / (1024 * 1024 * 1024) * 100) / 100) + " " + L("ج.ب", "GB");
    }
    function reset() {
        store = { since: dayKey(), days: {} };
        try { global.localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
    }

    startRadioTicker();

    APL.dataUsage = {
        today: today,
        month: month,
        top: top,
        fmt: fmt,
        reset: reset,
        add: add,               /* the test and any future module call this; nothing else should need to */
        full: function () { return !!full; },   /* true when even one day would not fit: the figures are in memory only */
        estimatedSources: ESTIMATED,
        rates: { radio: RADIO_KBPS, quran: QURAN_KBPS }
    };
})(window);
