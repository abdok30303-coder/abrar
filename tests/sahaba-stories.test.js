/* node tests/sahaba-stories.test.js — «قصص الصحابة»: the list, and the radio engine playing it.

   1. the data file carries the source's own list: 114 stories, the source's ids in the source's
      order, and the source's own MP3 addresses, unchanged;
   2. the registry turns them into the ids the rest of the app sees, and the radio's station table
      answers for them without putting one of them in the station list;
   3. the real js/radio.js plays one: it opens that story's own address, it saves the position per
      story, it resumes each story where it stopped, and a story that ends stops instead of
      restarting itself from the top.

   node tests/sahaba-stories.test.js [app dir]
*/
"use strict";
var fs = require("fs"), vm = require("vm"), path = require("path");
var APP = process.argv[2] || path.join(__dirname, "..", "app");
function src(rel) { return fs.readFileSync(path.join(APP, rel), "utf8"); }

var pass = 0, fail = 0;
function check(name, cond, detail) {
    if (cond) { pass++; console.log("PASS  " + name); }
    else { fail++; console.log("FAIL  " + name + "  ->  " + detail); }
}

/* ---------- 1 + 2: the data and the registry, in their own little window ---------- */
function loadData(extra) {
    var ctx = { console: console };
    ctx.window = ctx;
    ctx.APL = Object.assign({ lang: "ar" }, extra || {});
    vm.createContext(ctx);
    vm.runInContext(src("js/sahaba-data.js"), ctx, { filename: "sahaba-data.js" });
    vm.runInContext(src("js/sahaba-stories.js"), ctx, { filename: "sahaba-stories.js" });
    return ctx;
}

var d = loadData();
var DATA = d.APL.sahabaData, S = d.APL.sahabaStories;

check("the data file carries 114 stories", DATA.length === 114, String(DATA.length));
check("every id is a whole number, unique and rising", (function () {
    var seen = {}, last = 0;
    for (var i = 0; i < DATA.length; i++) {
        var id = DATA[i].id;
        if (!(id > last)) return false;
        if (seen[id]) return false;
        seen[id] = 1; last = id;
    }
    return true;
})(), JSON.stringify(DATA.map(function (x) { return x.id; }).slice(0, 8)));
check("every address is the source's own https MP3 on list.qurango.net",
    DATA.every(function (x) { return /^https:\/\/list\.qurango\.net\/sahabah\/[A-Za-z0-9._-]+\.mp3$/.test(x.url); }),
    JSON.stringify(DATA.filter(function (x) { return !/^https:\/\/list\.qurango\.net\/sahabah\/[A-Za-z0-9._-]+\.mp3$/.test(x.url); }).map(function (x) { return x.url; })));
check("no two stories share an address",
    new Set(DATA.map(function (x) { return x.url; })).size === DATA.length,
    String(new Set(DATA.map(function (x) { return x.url; })).size));
check("every story has an Arabic and an English name, with no stray spaces",
    DATA.every(function (x) { return x.ar && x.en && x.ar === x.ar.trim() && x.en === x.en.trim(); }),
    JSON.stringify(DATA.filter(function (x) { return !(x.ar && x.en) || x.ar !== x.ar.trim() || x.en !== x.en.trim(); }).slice(0, 3)));
check("the first and the last are the source's first and last", (function () {
    var a = DATA[0], z = DATA[DATA.length - 1];
    return a.id === 1 && /mosab\.mp3$/.test(a.url) && z.id === 119 && /um-salamah\.mp3$/.test(z.url);
})(), DATA[0].url + " / " + DATA[DATA.length - 1].url);

check("the registry keeps the source's order", S.list.length === 114 && S.list[0].id === "sahaba_1" && S.list[113].id === "sahaba_119",
    S.list[0].id + " ... " + S.list[113].id);
check("a story id resolves to its own address, and to nothing else",
    S.urls("sahaba_1").length === 1 && S.urls("sahaba_1")[0] === DATA[0].url,
    JSON.stringify(S.urls("sahaba_1")));
check("an unknown id resolves to nothing", S.get("nope") === null && S.urls("nope").length === 0 && S.episodic("nope") === false,
    JSON.stringify(S.urls("nope")));
check("every story is a resumable one-file list", S.list.every(function (o) { return S.episodic(o.id) === true; }), "not every story is episodic");
check("an address names its story (that is how the page knows what is playing)",
    S.byUrl(DATA[42].url) && S.byUrl(DATA[42].url).id === "sahaba_" + DATA[42].id, String(S.byUrl(DATA[42].url)));
check("a radio station's address names no story", S.byUrl("https://qurango.net/radio/ahmad_alhawashi") === null,
    String(S.byUrl("https://qurango.net/radio/ahmad_alhawashi")));

/* the name the page shows: Arabic on the Arabic screen, English on the English and French ones */
/* 14 Dec 2026 (owner's decision): 106 of the 114 names in the data begin with «الصحابي» / «الصحابية» and the
   owner asked for the honorific to be dropped on screen - the row already says who he is. The data still carries
   the full name, so this compares against the name with that prefix removed, which is what the screen shows. */
var stripHonorific = function (t) { return String(t || "").replace(/^\s*\u0627\u0644\u0635\u062d\u0627\u0628\u064a(\u0629)?\s+/, ""); };
check("the Arabic screen reads the Arabic name", d.APL.sahabaStories.name(S.get("sahaba_1")) === stripHonorific(DATA[0].ar), d.APL.sahabaStories.name(S.get("sahaba_1")));
var dEn = loadData({ lang: "en" }), dFr = loadData({ lang: "fr" });
check("the English screen reads the English name", dEn.APL.sahabaStories.name(dEn.APL.sahabaStories.get("sahaba_1")) === DATA[0].en, dEn.APL.sahabaStories.name(dEn.APL.sahabaStories.get("sahaba_1")));
check("the French screen reads the English name too (the source has no French)",
    dFr.APL.sahabaStories.name(dFr.APL.sahabaStories.get("sahaba_1")) === DATA[0].en, dFr.APL.sahabaStories.name(dFr.APL.sahabaStories.get("sahaba_1")));

/* ---------- 2b: the radio's own station table answers for a story ---------- */
var stationsCtx = { console: console };
stationsCtx.window = stationsCtx;
stationsCtx.APL = { sahabaStories: S };
vm.createContext(stationsCtx);
vm.runInContext(src("js/radio-stations.js"), stationsCtx, { filename: "radio-stations.js" });
var ST = stationsCtx.APL.radioStations;
check("the station table resolves a story", ST.get("sahaba_7") && ST.get("sahaba_7").url === S.get("sahaba_7").url, String(ST.get("sahaba_7")));
check("the station table hands the engine the story's one address", ST.urls("sahaba_7").join() === S.urls("sahaba_7").join(), JSON.stringify(ST.urls("sahaba_7")));
check("a story is a finite list with a saved position", ST.episodic("sahaba_7") === true, String(ST.episodic("sahaba_7")));
check("no story was added to the radio screen's own station list",
    /* the count is the station table's own size, not a rule: 181 until 1.0.79, when eleven stations the
       provider had added were verified live and appended (each HTTP 200, no duplicate names) */
    ST.list.every(function (o) { return o.id.indexOf("sahaba_") !== 0; }) && ST.list.length === 192,
    ST.list.length + " stations, " + ST.list.filter(function (o) { return o.id.indexOf("sahaba_") === 0; }).length + " of them stories");
check("a station still resolves to its stream, not to a story",
    ST.get("ahmad_alhawashi") && ST.urls("ahmad_alhawashi")[0] === "https://qurango.net/radio/ahmad_alhawashi",
    JSON.stringify(ST.urls("ahmad_alhawashi")));

/* ---------- 3: the real radio engine, with the real station table ---------- */
var RADIO = src("js/radio.js");

function boot(opts) {
    opts = opts || {};
    var timers = [], tid = 1;
    function add(kind, fn, delay) { var t = { id: tid++, kind: kind, fn: fn, delay: delay || 0 }; timers.push(t); return t.id; }
    function drop(id) { for (var i = 0; i < timers.length; i++) if (timers[i].id === id) { timers.splice(i, 1); return; } }

    var av = {
        opened: null, state: "IDLE", listeners: null, pos: 0, seeked: undefined, opens: [],
        open: function (u) { this.opened = u; this.opens.push(u); this.state = "IDLE"; },
        setListener: function (l) { this.listeners = l; },
        prepareAsync: function (ok) { add("t", function () { av.state = "READY"; ok(); }, 0); },
        play: function () { this.state = "PLAYING"; },
        getState: function () { return this.state; },
        getCurrentTime: function () { return this.pos; },
        seekTo: function (p) { this.seeked = p; },
        stop: function () { this.state = "IDLE"; },
        close: function () { this.state = "IDLE"; }
    };
    var store = Object.assign({}, opts.store || {});
    var prefs = Object.assign({ radioStation: "sahaba_5", radioDuringAlert: true }, opts.prefs || {});
    var handlers = {};
    var doc = { hidden: false, addEventListener: function (n, fn) { handlers["doc:" + n] = fn; } };
    var ctx = {};
    ctx.window = ctx;
    ctx.console = console;
    ["Promise", "Date", "Math", "String", "Number", "Object", "JSON", "Array", "Set"].forEach(function (k) { ctx[k] = global[k]; });
    ctx.setTimeout = function (fn, d) { return add("t", fn, d); };
    ctx.setInterval = function (fn, d) { return add("i", fn, d); };
    ctx.clearTimeout = drop;
    ctx.clearInterval = drop;
    ctx.localStorage = {
        getItem: function (k) { return (k in store) ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); },
        removeItem: function (k) { delete store[k]; }
    };
    ctx.document = doc;
    ctx.addEventListener = function (n, fn) { handlers["win:" + n] = fn; };
    ctx.webapis = { avplay: av };
    ctx.APL_SITE = {};
    ctx.APL = {
        sys: { PREVIEW: true, exec: null, pref: function (k) { return (k in prefs) ? prefs[k] : undefined; } },
        toast: function () {},
        radioStations: ST,
        t: function (x) { return x; },
        bgAudio: null,
        quranAudio: null
    };
    vm.createContext(ctx);
    vm.runInContext(RADIO, ctx, { filename: "radio.js" });
    return {
        radio: ctx.APL.radio, av: av, store: store, prefs: prefs, timers: timers,
        fire: function (delay) {
            var t = timers.filter(function (x) { return x.delay === delay; })[0];
            if (!t) return false;
            if (t.kind !== "i") drop(t.id);
            t.fn();
            return true;
        },
        fireAll: function (delay) {
            var n = 0;
            timers.filter(function (x) { return x.delay === delay; }).forEach(function (x) {
                if (x.kind !== "i") drop(x.id);
                x.fn(); n++;
            });
            return n;
        },
        flush: function () { return new Promise(function (r) { setImmediate(r); }); }
    };
}
/* the engine only calls AVPlay "playing" once the player's own clock moves (radio.js, onConnected),
   so the stub's clock moves and its 300 ms poll is fired - otherwise every assertion below would read
   the connect state instead of the playing state */
async function settle(b) {
    for (var i = 0; i < 12; i++) {
        await b.flush();
        b.av.pos += 600;
        b.fireAll(300);
        if (!b.fire(0)) break;
    }
    await b.flush();
    return b;
}
async function started(opts) {
    var b = boot(opts);
    b.radio.play().catch(function () {});
    await settle(b);
    return b;
}

(async function () {
    /* the address the engine opens is the story's own, and nothing else */
    {
        var b = await started();
        check("playing a story opens that story's own address",
            b.av.opened === S.urls("sahaba_5")[0], String(b.av.opened));
        check("the engine says it is playing the story", b.radio.state().playing === true, JSON.stringify(b.radio.state()));
        check("the engine reports the address that is really on",
            b.radio.state().url === S.urls("sahaba_5")[0], b.radio.state().url);
        check("a story with no saved position does not seek", b.av.seeked === undefined, String(b.av.seeked));
    }

    /* the position is saved while it plays, per story */
    {
        var b2 = await started({ prefs: { radioStation: "sahaba_5", radioDuringAlert: true } });
        b2.av.pos = 95000;                       /* 95 s in */
        b2.fire(5000);                           /* the engine's own position tick */
        check("the position is saved under the story's own key", b2.store.radio_eppos_sahaba_5 === "95", String(b2.store.radio_eppos_sahaba_5));
        check("and under no other story's key", !b2.store.radio_eppos_sahaba_6, String(b2.store.radio_eppos_sahaba_6));
        b2.radio.stop();
        check("stopping does not throw the position away", b2.store.radio_eppos_sahaba_5 === "95", String(b2.store.radio_eppos_sahaba_5));
    }

    /* reopening the same story resumes it where it stopped */
    {
        var b3 = await started({ prefs: { radioStation: "sahaba_5", radioDuringAlert: true }, store: { radio_eppos_sahaba_5: "95" } });
        check("reopening the story seeks to the saved position", b3.av.seeked === 95000, String(b3.av.seeked));
        check("reopening the story opens the story's address again", b3.av.opened === S.urls("sahaba_5")[0], String(b3.av.opened));
    }

    /* each story keeps its own position: switching does not carry one into the other */
    {
        var b4 = await started({ prefs: { radioStation: "sahaba_5", radioDuringAlert: true }, store: { radio_eppos_sahaba_5: "95" } });
        b4.radio.stop();
        b4.av.seeked = undefined;                /* a fresh marker: the seek is what the next play asks for */
        b4.prefs.radioStation = "sahaba_9";
        await settle(b4);
        b4.radio.play().catch(function () {});
        await settle(b4);
        check("a second story opens its own address", b4.av.opened === S.urls("sahaba_9")[0], String(b4.av.opened));
        check("a second story starts where it stopped, not where the first one was", b4.av.seeked === undefined, String(b4.av.seeked));
        check("the first story's position is untouched", b4.store.radio_eppos_sahaba_5 === "95", String(b4.store.radio_eppos_sahaba_5));
    }

    /* a story that ends stops: it does not start itself again from the top */
    {
        var b5 = await started({ prefs: { radioStation: "sahaba_5", radioDuringAlert: true }, store: { radio_eppos_sahaba_5: "95" } });
        var opensBefore = b5.av.opens.length;
        b5.av.listeners.onstreamcompleted();
        await settle(b5);
        check("a finished story stops the player", b5.radio.state().playing === false && b5.radio.wanted() === false, JSON.stringify(b5.radio.state()));
        check("a finished story does not reopen itself", b5.av.opens.length === opensBefore, b5.av.opens.length + " opens, was " + opensBefore);
        check("a finished story clears its saved position", !b5.store.radio_eppos_sahaba_5, String(b5.store.radio_eppos_sahaba_5));
    }

    /* a live station still behaves like a station: the stream ending reconnects, it does not "finish" */
    {
        var b6 = await started({ prefs: { radioStation: "ahmad_alhawashi", radioDuringAlert: true } });
        check("a station still opens its stream", b6.av.opened === "https://qurango.net/radio/ahmad_alhawashi", String(b6.av.opened));
        b6.radio.stop();
    }

    console.log((fail ? "FAILED" : "OK") + "  " + pass + " passed, " + fail + " failed");
    process.exit(fail ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
