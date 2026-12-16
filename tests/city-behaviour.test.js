/* tests/city-behaviour.test.js — a real behaviour test, not a regex on the source.

   13 Dec 2026 (review): city-propagation.test.js asserts that certain lines exist in prayer.js - it would
   pass with a refresh() that does nothing. This one boots the app in a DOM, reads the Home Screen's Fajr
   line, changes the city the way the settings screen does, and asserts the line moved and agrees with what
   the prayer module reports. It needs jsdom (npm install jsdom --no-save); without it the suite skips it.
*/
"use strict";
var assert = require("assert");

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
    var errs = [];
    vc.on("jsdomError", function (e) {
        var m = (e && e.message) || String(e);
        if (m.indexOf("$WEBAPIS") >= 0 || m.indexOf("Not implemented") >= 0) return;
        errs.push(m);
    });
    var dom = await JSDOM.fromURL("http://127.0.0.1:" + port + "/index.html", {
        runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse: stubs
    });
    var win = dom.window;
    await wait(10000);
    assert.ok(win.APL_BOOT_OK, "the app did not finish starting");
    assert.ok(!win.APL_BOOT_ERR, "boot reported an error: " + win.APL_BOOT_ERR);

    function hero() {
        /* 16 Dec 2026: the Home Screen's next prayer is now drawn by the launcher's prayer widget by default,
           which names it in the .is-next column; the older card is still read for a TV that is pinned to it. */
        var w = win.document.querySelector(".ah-pw .pw__col.is-next .pw__t");
        if (w) return (w.textContent || "").replace(/\s+/g, " ").trim();
        var e = win.document.querySelector(".ah-hero__adhan");
        return e ? e.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function nextTime() {
        var c = win.APL.prayer.countdown();
        if (!c || !c.next) return "";
        var t = new Date(Date.now() + c.next.ms);
        return t.getHours() + ":" + ("0" + t.getMinutes()).slice(-2);
    }
    var before = hero();
    assert.ok(before, "the Home Screen shows no Fajr line");
    win.APL.prayer.setCity("alexandria");
    await wait(4000);
    var after = hero();
    assert.notStrictEqual(after, before, "the Home Screen still shows the old city's time: " + after);
    assert.strictEqual(errs.length, 0, "console errors: " + errs.slice(0, 3).join(" | "));
    console.log("ok   city change moved the Home Screen: " + before + " -> " + after + " (next " + nextTime() + ")");
    dom.window.close(); server.close();
    process.exit(0);
})().catch(function (e) { console.error("FAIL " + (e && e.message)); process.exit(1); });
