/* node tests/data-usage.test.js - how much data Abrar itself used, kept on this TV and nowhere else.

   1 Jan 2027 (owner's decision, 23 Dec + 1 Jan): a LOCAL counter. No server, no analytics, nothing uploaded; the
   totals live in localStorage for 62 days and are shown back to the person who made them. The measured part is
   every request the app makes (one hook on XMLHttpRequest and fetch, so no module had to change); the radio and
   the Quran are estimated from the playing time, with the bitrate in the address when it is there and 96/64 kbps
   when it is not.

   Checked here through the real module: the hook really counts an XHR's bytes (Content-Length first, the body
   when the server hides it), the audio estimate follows the playing clock and ignores a seek, the estimate is
   marked as one, the counter can be switched off, and the reset empties the day. */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var SRC = path.join(ROOT, "app", "js", "data-usage.js");
var src = fs.readFileSync(SRC, "utf8");
var settings = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-settings.js"), "utf8");
var build = fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8");

assert.ok(/"js\/data-usage\.js"/.test(build), "the module is in the boot list");
assert.ok(/ar: "استهلاك البيانات", en: "Data usage", rows: rowsData/.test(settings), "Settings has the section");
/* the header says why the launcher's /proc path is gone; the code must not have one */
var code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
assert.ok(!/\/proc\/net\/dev|net\/dev/.test(code), "no /proc path in the code: Abrar has no root, and the whole-TV counters need one");
assert.ok(!/fetch\(\s*["']http/.test(src), "the module sends nothing anywhere");

function harness(prefs) {
    var store = {}, p = prefs || {}, ticks = [], timers = [], full = 0;
    function FakeXHR() { this.__l = {}; this.responseText = ""; this.__h = {}; }
    FakeXHR.prototype.open = function () {};
    FakeXHR.prototype.send = function () {};
    FakeXHR.prototype.addEventListener = function (n, fn) { this.__l[n] = fn; };
    FakeXHR.prototype.getResponseHeader = function (n) { return this.__h[String(n).toLowerCase()] || null; };
    function FakeMedia() { this.__l = {}; this.currentTime = 0; this.src = ""; }
    FakeMedia.prototype.addEventListener = function (n, fn) { this.__l[n] = fn; };
    FakeMedia.prototype.play = function () { return Promise.resolve(); };

    var ctx = {
        console: console,
        TextEncoder: TextEncoder,          /* Chromium 76 has it; the VM needs it handed over */
        setTimeout: function (fn) { timers.push(fn); return timers.length; }, clearTimeout: function () {},
        setInterval: function (fn) { ticks.push(fn); return ticks.length; },
        localStorage: {
            getItem: function (k) { return store[k] === undefined ? null : store[k]; },
            setItem: function (k, v) {
                /* the owner's question: what happens when localStorage is full */
                if (full > 0) { full--; throw new Error("QuotaExceededError"); }
                store[k] = String(v);
            }
        },
        XMLHttpRequest: FakeXHR,
        HTMLMediaElement: FakeMedia,
        APL: {
            lang: "ar",
            tx: function (s) { return s; },
            sys: { pref: function (k) { return p[k]; } }
        }
    };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    function flush() { var q = timers.slice(); timers.length = 0; q.forEach(function (fn) { fn(); }); }
    function setFull(n) { full = n; }
    return { du: ctx.APL.dataUsage, ctx: ctx, FakeXHR: FakeXHR, FakeMedia: FakeMedia, store: store, ticks: ticks, flush: flush, setFull: setFull };
}

/* 1. an XHR that says its size: counted from Content-Length */
(function () {
    var h = harness({});
    var x = new h.FakeXHR();
    x.open("GET", "https://example.test/prayer.json");
    x.send();
    x.__h["content-length"] = "5000";
    x.responseText = "irrelevant";
    x.__l.load();
    assert.strictEqual(h.du.today().bytes, 5000, "Content-Length is the size that was paid for");
    assert.strictEqual(h.du.today().bySource.data, 5000, "and it is filed under the app's own data");
})();

/* 2. an XHR whose size the server hides: the body that arrived is counted */
(function () {
    var h = harness({});
    var x = new h.FakeXHR();
    x.open("GET", "https://example.test/x");
    x.send();
    x.responseText = new Array(1201).join("x");
    x.__l.load();
    assert.strictEqual(h.du.today().bytes, 1200, "the received body is the fallback");
})();

/* 2b. a body is counted in bytes, not characters: an Arabic response is two bytes per letter */
(function () {
    var h = harness({});
    var x = new h.FakeXHR();
    x.open("GET", "https://example.test/ar.json");
    x.send();
    x.responseText = "مواقيت";              /* 6 characters, 12 bytes in UTF-8 */
    x.__l.load();
    assert.strictEqual(h.du.today().bytes, 12, "an Arabic body counts its bytes, not its characters");
})();

/* 3. the radio, from the playing clock, at the owner's default rate */
(function () {
    var h = harness({});
    var a = new h.FakeMedia();
    a.src = "https://radio.mp3islam.com/listen/refaat/radio.mp3";
    a.play();
    for (var t = 1; t <= 10; t++) { a.currentTime = t; a.__l.timeupdate(); }
    var want = Math.round(10 * 96 * 1000 / 8);
    assert.strictEqual(h.du.today().bySource.radio, want, "10 s of radio at 96 kbps is 120000 bytes");
    assert.strictEqual(h.du.estimatedSources.radio, true, "and it is marked as an estimate");
})();

/* 4. the Quran: 64 kbps by default, and the address wins when it carries a rate */
(function () {
    var h = harness({});
    var a = new h.FakeMedia();
    a.src = "https://server.test/quran/surah/001.mp3";
    a.play();
    for (var t = 1; t <= 10; t++) { a.currentTime = t; a.__l.timeupdate(); }
    assert.strictEqual(h.du.today().bySource.quran, Math.round(10 * 64 * 1000 / 8), "10 s of Quran at 64 kbps");

    var b = new h.FakeMedia();
    b.src = "https://server.test/quran/surah/002-128kbps.mp3";
    b.play();
    for (var t2 = 1; t2 <= 10; t2++) { b.currentTime = t2; b.__l.timeupdate(); }
    assert.strictEqual(h.du.today().bySource.quran, Math.round(10 * 64 * 1000 / 8) + Math.round(10 * 128 * 1000 / 8),
        "the rate in the address is used when it is there");
})();

/* 5. a seek is not playback */
(function () {
    var h = harness({});
    var a = new h.FakeMedia();
    a.src = "https://radio.mp3islam.com/listen/x";
    a.play();
    a.currentTime = 1; a.__l.timeupdate();
    a.currentTime = 300; a.__l.timeupdate();     /* the viewer dragged the bar */
    assert.strictEqual(h.du.today().bySource.radio, Math.round(1 * 96 * 1000 / 8), "only the one real second counts");
})();

/* 5b. the radio that plays through AVPlay: no <audio> element at all, so its clock is read instead */
(function () {
    var h = harness({});
    var pos = 0;
    h.ctx.APL.radio = {
        isPlaying: function () { return true; },
        clock: function () { return pos; },
        url: "https://radio.mp3islam.com/listen/refaat/radio.mp3"
    };
    var tick = h.ticks[0];
    assert.ok(typeof tick === "function", "the module started its own clock for the AVPlay radio");
    tick();
    pos = 5000; tick();
    pos = 10000; tick();
    assert.strictEqual(h.du.today().bySource.radio, Math.round(10 * 96 * 1000 / 8), "10 s of AVPlay radio at 96 kbps");
    pos = 900000; tick();                                /* the viewer jumped the stream */
    assert.strictEqual(h.du.today().bySource.radio, Math.round(10 * 96 * 1000 / 8), "a jump is not playback");
    h.ctx.APL.radio.isPlaying = function () { return false; };
    pos = 905000; tick();
    assert.strictEqual(h.du.today().bySource.radio, Math.round(10 * 96 * 1000 / 8), "and a stopped radio adds nothing");
})();

/* 5b2. the real APL.radio hands its address over as a function (radio.js: url: url). Read as a string it was the
   source of that function, so bitrate() never saw the stream and every station was counted at the fallback rate. */
(function () {
    var h = harness({});
    var pos = 0;
    /* the address is held in a variable, the way radio.js holds it: a literal inside the function would have leaked
       its own bitrate into String(fn) and the test would pass on the broken code too (measured) */
    var station = "https://stream.example.test/live-320k.mp3";
    h.ctx.APL.radio = {
        isPlaying: function () { return true; },
        clock: function () { return pos; },
        url: function () { return station; }
    };
    var tick = h.ticks[0];
    tick();
    pos = 10000; tick();
    assert.strictEqual(h.du.today().bySource.radio, Math.round(10 * 320 * 1000 / 8), "10 s at the station's own 320 kbps, not the 96 fallback");
})();

/* 5c. one count per request, even on a reused XMLHttpRequest object */
(function () {
    var h = harness({});
    var x = new h.FakeXHR();
    x.open("GET", "https://example.test/a"); x.send();
    x.__h["content-length"] = "100"; x.__l.load();
    x.open("GET", "https://example.test/b"); x.send();
    x.__h["content-length"] = "200"; x.__l.load();
    assert.strictEqual(h.du.today().bytes, 300, "two sends are two counts, not three: the first listener was taken off");
})();

/* 5d. a full localStorage: the history shrinks instead of the counter going quiet, one day at a time, and a store that
   never accepts a write keeps everything it had on disk (round 81, Claude: the old code trimmed the LIVE store before it
   could write, so a long full spell left one day in memory and the next successful write put that over the 62 on disk) */
(function () {
    function withDays(n) {
        var h = harness({}), days = {}, now = new Date();
        for (var i = 1; i <= n; i++) {
            var d = new Date(now.getTime() - i * 86400000);
            days[d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1) + "-" + (d.getDate() < 10 ? "0" : "") + d.getDate()] = { data: 1024 };
        }
        h.store["abrar.dataUsage.v1"] = JSON.stringify({ since: "2026-11-01", days: days });
        return h;
    }
    /* one failed write: the history stays as long as it can, and the write lands */
    var a = withDays(62);
    a.du.add("data", 4096);
    a.setFull(1);
    a.flush();
    var savedA = JSON.parse(a.store["abrar.dataUsage.v1"]);
    assert.ok(Object.keys(savedA.days).length >= 60, "one full write costs one day, not forty-eight: " + Object.keys(savedA.days).length);
    assert.strictEqual(a.du.full(), false, "and the write landed");
    /* many failed writes: it keeps dropping days until it fits, and still says nothing scary */
    var b = withDays(62);
    b.du.add("data", 4096);
    b.setFull(40);
    b.flush();
    var savedB = JSON.parse(b.store["abrar.dataUsage.v1"]);
    assert.ok(Object.keys(savedB.days).length <= 24 && Object.keys(savedB.days).length >= 20, "it stops as soon as it fits: " + Object.keys(savedB.days).length);
    assert.strictEqual(b.du.full(), false, "and it does not claim to be full once a write got through");
    /* a store that never accepts anything: what is on disk is not destroyed */
    var c = withDays(62);
    var before = c.store["abrar.dataUsage.v1"];
    c.du.add("data", 4096);
    c.setFull(999);
    c.flush();
    assert.strictEqual(c.store["abrar.dataUsage.v1"], before, "nothing on disk was touched");
    assert.strictEqual(c.du.full(), true, "and the module says the figures are not being saved");
})();

/* 5e. a store that will not take even one day: the module says so instead of recording into memory for ever
   (round 14, ChatGPT: the last resort could fail with one day left and nothing said anything) */
(function () {
    var h = harness({});
    h.du.add("data", 4096);
    h.setFull(999);                 /* every write fails, whatever the history is trimmed to */
    h.flush();
    assert.strictEqual(h.du.full(), true, "the module reports that today's figures are not being saved");
    h.setFull(0);
    h.du.add("data", 1024);
    h.flush();
    assert.strictEqual(h.du.full(), false, "and it clears the flag once a write gets through again");
})();

/* 5f. round 81 (Claude, run in a harness): a local file is not internet data, and a json/blob/arraybuffer answer must
   not throw when its size is read */
(function () {
    var h = harness({});
    var x = new h.FakeXHR();
    x.open("GET", "data/quran/meta.json"); x.send();
    x.__h["content-length"] = "5000"; x.__l.load();
    assert.strictEqual(h.du.today().bytes, 0, "a packaged data file read over XHR is not counted as internet data");
    x.open("GET", "https://example.test/a"); x.send();
    x.__h["content-length"] = "5000"; x.__l.load();
    assert.strictEqual(h.du.today().bytes, 5000, "an http answer still is");
})();

/* 6. the counter can be switched off, and nothing is recorded while it is */
(function () {
    var h = harness({ dataUsage: false });
    var x = new h.FakeXHR();
    x.open("GET", "https://example.test/x");
    x.send();
    x.__h["content-length"] = "9000";
    x.__l.load();
    assert.strictEqual(h.du.today().bytes, 0, "switched off means nothing is kept");
})();

/* 7. the reset empties the day, and the month total and the biggest source follow the stored days */
(function () {
    var h = harness({});
    h.du.add("data", 3 * 1024 * 1024);
    h.du.add("radio", 1 * 1024 * 1024);
    assert.ok(h.du.today().bytes > 4 * 1024 * 1024 - 1, "both sources are in the day");
    assert.strictEqual(h.du.top().source, "data", "the biggest source is the measured one here");
    assert.strictEqual(h.du.month().bytes, h.du.today().bytes, "the month starts at today");
    h.du.reset();
    assert.strictEqual(h.du.today().bytes, 0, "and the reset empties it");
})();

console.log("ok   data usage: measured requests, estimated audio, marked as such, local only, and it can be switched off");
