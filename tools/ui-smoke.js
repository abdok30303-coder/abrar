#!/usr/bin/env node
/* Dev-only: boot Abrar's app/ in a DOM (jsdom) and open every page, to catch a
   start-up crash or a page that throws after a change. Not part of tools/run-tests.sh
   because it needs jsdom:

     npm install jsdom --no-save            (in the repo root, once)
     node tools/ui-smoke.js [path-to-app]   (default: app/)

   What it does: serves app/ over a local port, stubs the Samsung webapis and the
   tizen modules the app asks for, loads index.html the way the TV does, waits for
   APL_BOOT_OK, then opens the prayer page, the Mushaf, listening, tasks, settings,
   backup, the khatma panel, the radio and the tasbih, and prints one line per page.
   Exit code 1 if the boot failed, a page threw, or the console reported an error. */
"use strict";
var http = require("http"), fs = require("fs"), path = require("path");
var JSDOM, VirtualConsole;
try {
    var jsdom = require("jsdom");
    JSDOM = jsdom.JSDOM; VirtualConsole = jsdom.VirtualConsole;
} catch (e) {
    console.error("ui-smoke needs jsdom: run `npm install jsdom --no-save` in the repo root first.");
    process.exit(2);
}
var ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", "app"));
var TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
    ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
var errors = [];

function serve() {
    return http.createServer(function (req, res) {
        var p = decodeURIComponent(req.url.split("?")[0]);
        if (p === "/") p = "/index.html";
        var f = path.join(ROOT, p);
        if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end("not found"); }
        res.setHeader("Content-Type", TYPES[path.extname(f)] || "application/octet-stream");
        fs.createReadStream(f).pipe(res);
    });
}

function stubs(win) {
    win.webapis = {
        productinfo: { isSamsung: function () { return true; }, getModel: function () { return "SMOKE"; }, getFirmware: function () { return "1"; }, getDUID: function () { return "smoke"; }, isTv: function () { return true; } },
        avplay: { open: function () {}, setDisplayRect: function () {}, prepareAsync: function () {}, play: function () {}, pause: function () {}, stop: function () {}, close: function () {}, setListener: function () {} },
        network: { getActiveType: function () { return "WIFI"; }, isConnected: function () { return true; } },
        time: { getCurrentTime: function () { return new Date(); }, setDateTimeChangeListener: function () {}, getTimeZone: function () { return "Asia/Riyadh"; } }
    };
    win.tizen = {
        application: { getCurrentApplication: function () { return { appInfo: { id: "com.abrar.salah.Abrar" }, getRequestedAppControl: function () { return { appControl: { data: [] } }; } }; }, getAppsInfo: function (ok) { if (ok) ok([]); }, launch: function () {} },
        tvinputdevice: { registerKey: function () {}, getSupportedKeys: function () { return []; }, registerKeyBatch: function () {} },
        tvwindow: { getSourceList: function (ok) { if (ok) ok([]); } },
        alarm: { add: function () { return "smoke-alarm"; }, remove: function () { return true; } },
        AlarmAbsolute: function (d) { this.d = d; },
        ApplicationControl: function () {},
        ApplicationControlData: function () {},
        systeminfo: { getCapability: function (c, ok) { if (ok) ok(""); }, getPropertyValue: function (p, ok) { if (ok) ok(""); } },
        tvaudiocontrol: { setVolume: function () {}, getVolume: function () { return 10; }, setMute: function () {}, isMute: function () { return false; }, registerVolumeChangeListener: function () {} },
        time: { getCurrentDateTime: function () { return new Date(); }, setDateTimeChangeListener: function () {}, getTimeZone: function () { return "Asia/Riyadh"; } },
        filesystem: { getStorage: function () {} },
        power: { request: function () {} },
        package: { setPackageInfoEventListener: function () {} },
        keymanager: {}, system: {}
    };
}

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

(async function () {
    var server = serve();
    await new Promise(function (r) { server.listen(0, r); });
    var port = server.address().port;
    var vc = new VirtualConsole();
    vc.on("jsdomError", function (e) {
        var m = (e && e.message) || String(e);
        if (m.indexOf("$WEBAPIS") >= 0) return;      /* the TV injects that file; a DOM has no such path */
        errors.push("jsdomError: " + m.slice(0, 200));
    });
    vc.on("error", function () { errors.push("console.error: " + Array.prototype.map.call(arguments, String).join(" ").slice(0, 200)); });
    var dom = await JSDOM.fromURL("http://127.0.0.1:" + port + "/index.html", {
        runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse: stubs
    });
    var win = dom.window, out = {}, A;
    await wait(10000);
    A = win.APL || {};
    out.boot = { ok: !!win.APL_BOOT_OK, err: win.APL_BOOT_ERR || null, failed: win.APL_BOOT_FAILED || null };
    /* 13 Dec 2026: this counted the old launcher shelf (#row0), which v0.2.46 removed - it was always 0 and
       made the tool look broken. The Home Screen's own cards are the right count now. */
    out.home_tiles = win.document.querySelectorAll(".ah-card, .ah-go, .ah-hero").length;
    /* 2 Jan 2027 (main): the listening screen is lazy now, so APL.quranAudio does not exist at boot - the entry
       reports "missing" and the tool looked broken. The opener loads it and then opens it, the way a press does. */
    out.quranAudio = await new Promise(function (res) {
        try {
            if (A.quranAudio && A.quranAudio.open) { A.quranAudio.open(); res("ok"); return; }
            if (!A.openListen) { res("missing"); return; }
            A.openListen();
            var tries = 0;
            var iv = setInterval(function () {
                tries++;
                if (A.quranAudio && A.quranAudio.open) { clearInterval(iv); res("ok (loaded on demand)"); }
                else if (tries > 40) { clearInterval(iv); res("missing"); }
            }, 100);
        } catch (e) { res("THROW " + e.message); }
    });
    var pages = [["prayerPage", "open"], ["quran", "open"], ["tasksPage", "open"],
                 ["abrarSettings", "open"], ["backup", "open"], ["khatma", "panel"], ["radio", "toggle"],
                 /* 23 Dec 2026: «تلاوات مختارة» is a page of the radio; it boots with its own data module */
                 ["abrarTalawat", "open"]];
    for (var i = 0; i < pages.length; i++) {
        var mod = pages[i][0], fn = pages[i][1], m = A[mod], f = m && (m[fn] || m.open);
        if (!f) { out[mod] = "missing"; continue; }
        try {
            f.call(m);
            await wait(700);
            out[mod] = "ok" + (m.isOpen ? " open=" + m.isOpen() : "");
            if (m.close) { try { m.close(); } catch (eC) {} await wait(300); }
        } catch (e) { out[mod] = "THROW " + (e && e.message); }
    }
    out.tasbih = await new Promise(function (res) {
        try {
            A.lazyLoad("js/tasbih-engine.js", function () {
                A.lazyLoad("js/tasbih.js", function () {
                    try { A.tasbih.open(); res("ok"); } catch (e) { res("THROW " + e.message); }
                });
            });
        } catch (e) { res("THROW " + e.message); }
    });
    /* 13 Dec 2026: jsdom cannot implement HTMLMediaElement - the radio and the recitation ask for it and get
       a "Not implemented" notice. That is the harness, not the app, so it is not a failure. */
    out.errors = errors.filter(function (e) { return !/Not implemented: HTMLMediaElement/.test(String(e)); }).slice(0, 10);
    console.log(JSON.stringify(out, null, 1));
    dom.window.close(); server.close();
    var bad = !out.boot.ok || out.errors.length > 0 || Object.keys(out).some(function (k) { return /THROW|missing/.test(String(out[k])); });
    process.exit(bad ? 1 : 0);
})();
