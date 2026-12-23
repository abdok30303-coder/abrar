/* node tests/talawat-page.test.js — «تلاوات مختارة» (js/abrar-talawat.js + js/talawat-data.js).

   The page is booted in a DOM with Tilawah's own answers stubbed (the real reciter snapshot, a feed,
   a reciter's pages, the surahs, the stations, the rewayat), and the rules the owner asked for are
   held to it: the nine tabs in his order, the reciter list whole (346, no duplicates), the letter
   key and the sort taken from the FIRST letter of the displayed name, the letter strip filtering,
   the long press adding and removing a favourite (the name above the letter row), a recording played
   on Abrar's own engine with its address registered, and Back leaving a view before the page. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var JSDOM;
try { JSDOM = require("jsdom").JSDOM; } catch (e) { console.log("SKIP talawat-page (needs jsdom)"); process.exit(2); }

var APP = path.join(__dirname, "..", "app");
function read(f) { return fs.readFileSync(path.join(APP, f), "utf8"); }

var SNAP = fs.readFileSync(path.join(APP, "data", "talawat-authors.json"), "utf8");
var HOME = { stats: { authors_count: 346, audios_count: 42826, stations_count: 15 },
    featured_audios: [1, 2, 3].map(function (i) { return { id: i, title: "مختارة " + i, original_url: "https://x/f" + i + ".mp3", duration: 400, plays_count: 50, surahs: [], author: { name: "قارئ مختارة" } }; }),
    latest_audios: [{ id: 9, title: "حديثة", original_url: "https://x/l.mp3", duration: 300, plays_count: 5, surahs: [], author: { name: "قارئ حديث" } }] };
function authorPage(slug, page) {
    var audios = [], k;
    for (k = 0; k < 30; k++) audios.push({ id: 1000 + k + (page || 1) * 100, title: "0" + (k + 1) + "- سورة", original_url: "https://x/" + slug + "/" + k + ".mp3", duration: 300, plays_count: 5000 - k, surahs: [] });
    return { author: { name: "محمود خليل الحصري", slug: slug }, audios: audios, audios_meta: { current_page: page || 1, last_page: 34, total: 1019 },
        muratal_rewayat: [{ code: 1, name: "حفص عن عاصم" }], mujawad_rewayat: [] };
}
var HITS = [];

var dom = new JSDOM("<!doctype html><html lang=\"ar\" dir=\"rtl\"><head></head><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true, runScripts: "dangerously" });
var win = dom.window, doc = win.document;
win.localStorage.clear();

/* ---------- Tilawah's answers ---------- */
function XHR() { this.open = function (m, u) { this._u = String(u || ""); }; this.setRequestHeader = function () {}; }
XHR.prototype.send = function () {
    var u = this._u || "", body = null, m;
    HITS.push(u);
    if (/talawat-authors\.json/.test(u)) body = SNAP;
    else if (/majlis\/index\.json/.test(u)) body = JSON.stringify({ v: 1, reciters: [
        { slug: "mhmod-khlyl-alhsry", name: "محمود خليل الحصري", n: 2,
          sections: [{ id: "mujawad", name: "المصحف المجوّد", n: 2 }] },
        { slug: "syd-alnqshbndy", name: "سيد النقشبندي", n: 1,
          sections: [{ id: "ibtihal", name: "الابتهالات", n: 1 }] }] });
    else if (/ibtihalat\.json/.test(u)) body = JSON.stringify({ v: 1, reciters: [{ name: "سيد النقشبندي",
        tracks: [{ s: "ibtihal", n: 1, t: "ابتهال", u: "https://a/1.mp3", d: "3:00" }] }] });
    else if (/data\/majlis\/[^\/]+\.json/.test(u)) body = JSON.stringify({ tracks: [
        { s: "mujawad", n: 1, t: "المصحف المجوّد ١", u: "https://a/m1.mp3", d: "10:00" },
        { s: "mujawad", n: 2, t: "المصحف المجوّد ٢", u: "https://a/m2.mp3", d: "12:00" }] });
    else if (/\/home$/.test(u)) body = JSON.stringify(HOME);
    else if (/\/surahs$/.test(u)) body = JSON.stringify({ data: [{ id: 1, name: "سورة الفاتحة", ayah: 7, revelation: "مكية", audios_count: 233 }] });
    else if (/\/stations$/.test(u)) body = JSON.stringify({ data: [{ id: 1, name: "إذاعة القرآن الكريم من القاهرة", link: "https://s/1" }] });
    else if (/\/live-streams$/.test(u)) body = JSON.stringify([{ id: 6, name: "قناة تلاوة", stream_url: "https://c/1.m3u8", sort_order: 1 }]);
    else if (/\/rewayat$/.test(u)) body = JSON.stringify([{ id: 1, name: "حفص عن عاصم" }]);
    else if ((m = u.match(/\/authors\/([^\/?#]+)/))) body = JSON.stringify(authorPage(decodeURIComponent(m[1]), 1));
    else if (/\/mushafs\?/.test(u)) body = JSON.stringify({ data: [{ name: "مصحف كامل", download_link: "https://d/1.zip" }] });
    else if (/\/search\?/.test(u)) body = JSON.stringify({ results: [{ id: 56, name: "محمود خليل الحصري", slug: "mhdr", audios: [{ id: 5, title: "تلاوة", url: "https://x/s.mp3" }] }] });
    var self = this;
    setTimeout(function () {
        if (body === null) { self.status = 404; if (self.onload) self.onload(); return; }
        self.status = 200; self.responseText = body; if (self.onload) self.onload();
    }, 0);
};
win.XMLHttpRequest = XHR;

/* ---------- Abrar's own surface ---------- */
var prefs = {}, played = 0, listeners = [], screens = {};
win.APL = {
    lang: "ar",
    digits: function (s) { return String(s); },
    toast: function () {}, t: function (s) { return s; }, tx: function (s) { return s; },
    qr: { canvas: function () { return doc.createElement("canvas"); } },
    sys: { pref: function (k) { return prefs[k] === undefined ? "" : prefs[k]; }, setPref: function (k, v) { prefs[k] = v; } },
    radio: {
        state: function () { return { playing: false, starting: false, url: "", why: "" }; },
        play: function () { played++; return Promise.resolve(true); },
        stop: function () {},
        onChange: function (fn) { listeners.push(fn); }
    },
    abrarChrome: {
        topBar: function () { var d = doc.createElement("div"); d.className = "ah-top"; return d; },
        buildNav: function () { var d = doc.createElement("div"); d.className = "ah-nav"; return d; },
        withBarTiles: function (l) { return l; }
    },
    pushNav: function () {}, popNav: function () {}, showScreen: function () {}, hideScreen: function () {},
    closeScreens: function () {},
    registerScreen: function (n, api) { screens[n] = api; },
    sessionResume: { note: function () {} }
};
function Nav(opts) { this.opts = opts; this.tiles = []; this.index = -1; }
Nav.prototype.setTiles = function (list) { this.tiles = list; };
Nav.prototype.focus = function (i) { this.index = i; };
Nav.prototype.current = function () { return this.tiles[this.index]; };
Nav.prototype.press = function () { var t = this.tiles[this.index]; if (t && this.opts.onSelect) this.opts.onSelect(this.index); return t; };
Nav.prototype.longPress = function () { if (this.opts.onLongPress) this.opts.onLongPress(this.index); };
win.APL.Nav = Nav;
win.APL.invalidateNavGeometry = function () {};

/* the modules are IIFEs called with `window`, so they are run as scripts in the page itself */
function load(f) { var s = doc.createElement("script"); s.textContent = read(f); doc.head.appendChild(s); }
load("js/talawat-data.js");
load("js/abrar-talawat.js");

var P = win.APL.abrarTalawat, TD = win.APL.talawatData;
assert.ok(P && TD, "the page and its data module exist");
assert.deepStrictEqual(NA(P.__tabs()), ["home", "reciters", "munshids", "surahs", "mushafs", "stations", "live", "fav", "about"],
    "the owner's tabs, with the munshids where the launcher keeps them");
assert.ok(screens.talawat, "the page is registered with the app (one screen at a time, Back)");

/* an array built inside the page belongs to the page's realm: compare it as a plain list */
function NA(x) { return Array.prototype.slice.call(x); }
function tick(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function rows() { return Array.prototype.slice.call(doc.querySelectorAll(".ard__row")); }
function tabs() { return Array.prototype.slice.call(doc.querySelectorAll(".tlw-tab")); }
function navOf() { return P.__nav ? P.__nav() : null; }

(async function run() {
    /* ---------- it opens on the feed ---------- */
    P.open();
    assert.ok(P.isOpen(), "the page is open");
    await tick(30);
    assert.strictEqual(tabs().length, 9, "nine tabs are drawn");
    assert.deepStrictEqual(NA(tabs().map(function (t) { return t.textContent; })),
        ["مختارة", "القراء", "ابتهالات وتواشح", "السور", "المصاحف", "الإذاعات", "البث", "مفضلتي", "عن الصفحة"],
        "the tabs carry the owner's names");
    assert.ok(rows().length >= 4, "the feed's recordings are rows, got " + rows().length);

    /* ---------- the reciters: 346 names, the site's 294 plus the 52 the API leaves out ---------- */
    tabs()[1].click();
    await tick(60);
    var names = rows().map(function (r) { return r.querySelector(".ard__rname").textContent; });
    assert.strictEqual(names.length, 346, "every reciter the site carries is in the list, got " + names.length);
    assert.strictEqual(new Set(names).size, names.length, "no reciter twice");
    assert.ok(names.indexOf("محمود خليل الحصري") >= 0, "a reciter only the API has");
    assert.ok(names.indexOf("محمد صديق المنشاوي") >= 0, "and the famous ones");
    var sorted = names.slice().sort(function (a, b) { return TD.sortKey(a) < TD.sortKey(b) ? -1 : 1; });
    assert.deepStrictEqual(NA(names), NA(sorted), "the list is in the same order the letter strip is keyed on");

    /* the letter key is the FIRST letter of the displayed name */
    assert.strictEqual(TD.letterOf("أحمد بن علي العجمي"), "ا", "أحمد sorts under ا");
    assert.strictEqual(TD.letterOf("محمود خليل الحصري"), "م", "محمود under م");
    assert.strictEqual(TD.letterOf("عبد الباسط عبد الصمد"), "ع", "عبد الباسط under ع");
    assert.strictEqual(TD.letterOf("إبراهيم الأخضر"), "ا", "إبراهيم under ا with أحمد");

    /* ---------- the letter strip filters ---------- */
    var chips = Array.prototype.slice.call(doc.querySelectorAll(".tlw-letters .ard__lt"));
    assert.ok(chips.length > 20, "the strip is built from the names, not the alphabet: " + chips.length);
    var meem = chips.filter(function (c) { return c.textContent === "م"; })[0];
    assert.ok(meem, "the strip has م");
    meem.click();
    await tick(20);
    var after = rows().map(function (r) { return r.querySelector(".ard__rname").textContent; });
    assert.ok(after.length && after.length < 346, "the letter filters the list, got " + after.length);
    assert.ok(after.every(function (n) { return TD.letterOf(n) === "م"; }), "every row under م starts with م");

    /* ---------- the long press adds a favourite, and its name appears above the letter row ---------- */
    var nav = P.__nav();
    assert.ok(nav, "the page exposes its nav for the test");
    nav.focus(0);                                   /* the first chip of the strip is «الجميع» */
    var firstRow = rows()[0];
    var target = firstRow.querySelector(".ard__rname").textContent;
    var rowIdx = nav.tiles.indexOf(firstRow);
    assert.ok(rowIdx > 0, "the rows are tiles of the page's own nav");
    nav.focus(rowIdx);
    nav.longPress();
    await tick(10);
    assert.ok(TD.favHas(TD.authorsNow().filter(function (a) { return a.name === target; })[0].slug), "the long press added him");
    var strip = doc.querySelector(".tlw-favs");
    assert.ok(strip, "the favourites strip is drawn");
    assert.strictEqual(strip.textContent.trim(), target, "the name sits above the letter row");
    nav.focus(nav.tiles.indexOf(strip.children[0]));
    nav.longPress();
    await tick(10);
    assert.strictEqual(TD.favs().length, 0, "another long press removes it");
    assert.ok(!doc.querySelector(".tlw-favs"), "and the strip goes with it");

    /* ---------- one reciter: his recordings, on Abrar's own engine ---------- */
    var reciterRow = rows()[0];
    nav.focus(nav.tiles.indexOf(reciterRow));
    nav.press();
    await tick(80);
    var head = doc.querySelector(".tlw-headrow .ard__rname");
    assert.ok(head && head.textContent === target, "the reciter's page opens on his name");
    var recRows = rows().filter(function (r) { return r.querySelector(".ard__rsub"); });
    assert.ok(recRows.length >= 20, "his recordings are rows, got " + recRows.length);
    var playRow = rows().filter(function (r) { return r.textContent.indexOf("\u25B6") >= 0; })[0];
    assert.ok(playRow, "a recording carries the play mark");
    nav.focus(nav.tiles.indexOf(playRow));
    nav.press();
    await tick(20);
    assert.ok(P.isReelsOpen(), "a recitation opens on the whole screen");
    assert.ok(doc.querySelector(".tlw-reel"), "the reel is on the document");

    /* ---------- ten seconds either way, the right direction in Arabic, and never past the ends ---------- */
    var rr = P.__reel(), ra = rr.audio, key = P.__nav().opts.onKey;
    Object.defineProperty(ra, "duration", { value: 300, configurable: true });
    ra.currentTime = 100;
    key(39);                       /* right is forward, in both languages */
    assert.ok(Math.abs(ra.currentTime - 110) < 0.01, "right is forward ten seconds, got " + ra.currentTime);
    key(37);
    assert.ok(Math.abs(ra.currentTime - 100) < 0.01, "left is back ten seconds, got " + ra.currentTime);
    ra.currentTime = 4;
    key(37);
    assert.strictEqual(ra.currentTime, 0, "back at the start stops at zero, it does not go under");
    ra.currentTime = 299;
    key(39);
    assert.ok(Math.abs(ra.currentTime - 299.7) < 0.01, "forward at the end stops just before it, got " + ra.currentTime);
    /* the synced way (one file per ayah): the last ayah stays on the screen instead of closing it */
    rr.mode = "exact"; rr.count = 3; rr.ayah = 3; ra.currentTime = 299;
    key(39);
    assert.ok(P.isReelsOpen(), "at the last ayah, forward does not close the recitation");
    rr.mode = "vinyl"; rr.ayah = 0;
    P.closeReels();

    /* the rules themselves, read from the source: the launcher's own wording, so the two cannot drift apart */
    var srcReel = fs.readFileSync(path.join(APP, "js", "abrar-talawat.js"), "utf8");
    assert.ok(/if \(code === K\.LEFT \|\| code === 37\) \{ reelNudge\(-10\); return true; \}/.test(srcReel),
        "left is back ten seconds, with no RTL flip");
    assert.ok(/if \(code === K\.RIGHT \|\| code === 39\) \{ reelNudge\(10\); return true; \}/.test(srcReel),
        "right is forward ten seconds");
    assert.ok(!/reelNudge\(\(right !==/.test(srcReel), "the flipped step is gone from the reel path");
    var cssReel = fs.readFileSync(path.join(APP, "css", "abrar-talawat.css"), "utf8");
    assert.ok(/\.tlw-reel__prow \{[^}]*direction: ltr/.test(cssReel),
        "the three buttons read left to right in both languages: back on the left, forward on the right");
    await tick(20);
    assert.strictEqual(P.isReelsOpen(), false, "and closing it leaves the page");

    /* ---------- a reciter who has sections in the Majlis gets the sections screen ---------- */
    tabs()[1].click();
    await tick(60);
    var secRow = rows().filter(function (r) {
        return r.querySelector(".ard__rname") && r.querySelector(".ard__rname").textContent === "محمود خليل الحصري";
    })[0];
    if (secRow) {
        nav.focus(nav.tiles.indexOf(secRow));
        nav.press();
        await tick(120);
        assert.ok(doc.querySelector(".tlw-secs"), "his sections are cards on his page");
        var cards = doc.querySelectorAll(".tlw-sec-card");
        assert.ok(cards.length >= 1, "at least one section card, got " + cards.length);
        assert.ok(/كل تسجيلاته/.test(doc.querySelector(".tlw").textContent), "and all his recordings sit below them");
        cards[0].click();
        await tick(80);
        assert.ok(rows().length >= 2, "a section opens on its own recordings, got " + rows().length);
        nav.focus(nav.tiles.indexOf(rows()[0]));
        nav.press();
        await tick(40);
        assert.ok(P.isReelsOpen(), "and one of them plays on the reel screen");
        P.closeReels();
        await tick(20);
        P.__nav().opts.onBack();
        await tick(20);
    }

    /* ---------- the munshids tab ---------- */
    tabs()[2].click();
    await tick(80);
    assert.ok(rows().length >= 1, "the munshids tab lists the munshids, got " + rows().length);
    assert.ok(/النقشبندي/.test(rows()[0].textContent), "the munshid comes from the packaged file");

    /* ---------- the surahs, the stations and the live channels ---------- */
    tabs()[3].click();
    await tick(60);
    assert.ok(rows().length === 1 && rows()[0].querySelector(".ard__rname").textContent === "سورة الفاتحة", "the surahs tab lists the surahs");
    tabs()[5].click();
    await tick(60);
    assert.ok(/إذاعة/.test(rows()[0].textContent), "the stations tab lists the site's stations");
    tabs()[6].click();
    await tick(60);
    assert.ok(/قناة تلاوة/.test(rows()[0].textContent), "the live tab lists the live channels");

    /* ---------- the search: typed letters filter the 346 locally, and the site answers too ---------- */
    doc.querySelector(".tlw-search").click();
    await tick(20);
    var keys = Array.prototype.slice.call(doc.querySelectorAll(".tlw-kb__k"));
    assert.ok(keys.length > 30, "the keyboard is drawn, got " + keys.length);
    var kaf = keys.filter(function (k) { return k.textContent === "م"; })[0];
    kaf.click();
    await tick(10);
    var localRows = rows().filter(function (r) { return r.querySelector(".tlw-mono"); });
    assert.ok(localRows.length > 0, "typing م finds the reciters whose name carries it");
    assert.ok(localRows.every(function (r) { return TD.sortName(r.querySelector(".ard__rname").textContent).replace(/\s+/g, "").indexOf("م") >= 0; }),
        "and only those");

    /* ---------- Back leaves the view, then the page ---------- */
    var nav2 = P.__nav();
    nav2.opts.onBack();
    await tick(10);
    assert.ok(P.isOpen(), "Back left the search and the page is still open");
    nav2.opts.onBack();
    await tick(10);
    assert.strictEqual(P.isOpen(), false, "and the next Back closes it");
    assert.strictEqual(doc.querySelectorAll(".tlw").length, 0, "the page's node is gone from the document");

    console.log("ok   talawat: 9 tabs, 346 reciters, letter key, favourites, reels, search, Back");
    process.exit(0);
})().catch(function (e) { console.error("FAIL " + (e && e.message)); console.error(e && e.stack); process.exit(1); });
