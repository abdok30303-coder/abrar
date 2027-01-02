/* tests/lib-lazy-fail.js — boot the real app in a DOM with chosen lazy files answered 404, so a test can hold
   the failure path still.

   2 Jan 2027 (main): five of the seven lazy modules failed SILENTLY when their file was missing - a dead press, or
   a screen that looked finished. The fix is js/load-fail.js plus the call sites; these tests are the evidence that
   each one now says something. Every test boots the app once with its own file missing, presses the entry, and
   checks two things: a visible message (never a dead press), and - after the file is put back - the same press
   opens the screen with no restart (js/lazy-load.js keeps a failed path retryable).

     var H = require("./lib-lazy-fail.js");
     H.boot({ dead: ["js/tasbih.js"] }).then(function (h) { ... h.A, h.win, h.doc, h.dead(list), h.close() })

   jsdom is needed: `npm install jsdom --no-save` in the repo root (the suite says SKIP when it is absent). */
"use strict";
var http = require("http"), fs = require("fs"), path = require("path");
var jsdom;
try { jsdom = require("jsdom"); } catch (e) { console.log("needs jsdom: npm install jsdom --no-save"); process.exit(2); }
var JSDOM = jsdom.JSDOM, VirtualConsole = jsdom.VirtualConsole;

var ROOT = path.resolve(__dirname, "..", "app");
var TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
    ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg",
    ".woff2": "font/woff2", ".woff": "font/woff" };

function stubs(win, lang) {
    win.webapis = {
        productinfo: { isSamsung: function () { return true; }, getModel: function () { return "LAZYFAIL"; }, getFirmware: function () { return "1"; }, getDUID: function () { return "lazyfail"; }, isTv: function () { return true; } },
        avplay: { open: function () {}, setDisplayRect: function () {}, prepareAsync: function () {}, play: function () {}, pause: function () {}, stop: function () {}, close: function () {}, setListener: function () {} },
        network: { getActiveType: function () { return "WIFI"; }, isConnected: function () { return true; } },
        time: { getCurrentTime: function () { return new Date(); }, setDateTimeChangeListener: function () {}, getTimeZone: function () { return "Asia/Riyadh"; } }
    };
    win.tizen = {
        application: { getCurrentApplication: function () { return { appInfo: { id: "com.abrar.salah.Abrar" }, getRequestedAppControl: function () { return { appControl: { data: [] } }; } }; }, getAppsInfo: function (ok) { if (ok) ok([]); }, launch: function () {} },
        tvinputdevice: { registerKey: function () {}, getSupportedKeys: function () { return []; }, registerKeyBatch: function () {} },
        tvwindow: { getSourceList: function (ok) { if (ok) ok([]); } },
        alarm: { add: function () { return "lazyfail-alarm"; }, remove: function () { return true; } },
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
    /* seeded before any script runs: the what's-new panel seen, a city chosen, the language asked for */
    try {
        win.localStorage.setItem("apl.newsSeenEver", "1");
        win.localStorage.setItem("apl.firstrun.city", "1");
        win.localStorage.setItem("apl.prefs", JSON.stringify({ language: lang || "ar", prayerCity: "makkah" }));
    } catch (e) {}
}

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* boot({ dead: [paths], lang: "ar" }) -> { win, doc, A, errors, dead(list), close() } */
function boot(opts) {
    opts = opts || {};
    var dead = (opts.dead || []).slice();
    var requested = dead.slice();     /* the files this test asked to be missing: their 404 is the point, not an error */
    var errors = [];
    var server = http.createServer(function (req, res) {
        var p = decodeURIComponent(req.url.split("?")[0]);
        if (p === "/") p = "/index.html";
        if (dead.indexOf(p.replace(/^\//, "")) >= 0) { res.statusCode = 404; res.setHeader("Content-Length", "0"); return res.end(); }
        var f = path.join(ROOT, p);
        if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end("not found"); }
        res.setHeader("Content-Type", TYPES[path.extname(f)] || "application/octet-stream");
        fs.createReadStream(f).pipe(res);
    });
    return new Promise(function (resolve) {
        server.listen(0, async function () {
            var port = server.address().port;
            var vc = new VirtualConsole();
            vc.on("jsdomError", function (e) {
                var m = (e && e.message) || String(e);
                if (m.indexOf("$WEBAPIS") >= 0) return;
                /* jsdom reports a script it could not load; when that file is the one this test removed on purpose,
                   the report is the fixture, not a fault. Any other load failure still counts. */
                for (var q = 0; q < requested.length; q++) { if (m.indexOf("/" + requested[q]) >= 0) return; }
                errors.push("jsdomError: " + m.slice(0, 200));
            });
            vc.on("error", function () { errors.push("console.error: " + Array.prototype.map.call(arguments, String).join(" ").slice(0, 200)); });
            var dom = await JSDOM.fromURL("http://127.0.0.1:" + port + "/index.html", {
                runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc, beforeParse: function (w) { stubs(w, opts.lang); }
            });
            var win = dom.window;
            var waited = 0;
            while (!win.APL_BOOT_OK && waited < 20000) { await wait(200); waited += 200; }
            resolve({
                win: win, doc: win.document, A: win.APL || {}, errors: errors,
                bootOk: !!win.APL_BOOT_OK, bootErr: win.APL_BOOT_ERR || null,
                /* put a file back (or take another away) without restarting: js/lazy-load.js keeps a failed path retryable */
                dead: function (list) { dead = list.slice(); },
                close: function () { try { win.close(); } catch (e) {} try { server.close(); } catch (e2) {} }
            });
        });
    });
}

/* the visible failure text on this screen: the fixed message, or a page's own failure state */
function failText(doc) {
    var b = doc.querySelector("#apl-loadfail");
    var p = doc.querySelector(".aplpage__body");
    var m = doc.querySelector(".adh-miss");
    return [b && b.textContent, m && m.textContent, p && /تعذّر|didn't load|ne s'est pas/.test(p.textContent) ? p.textContent : ""]
        .filter(Boolean).join(" | ").replace(/\s+/g, " ").trim();
}
function hasFail(doc) { return !!doc.querySelector("#apl-loadfail") || !!doc.querySelector(".adh-miss"); }

module.exports = { boot: boot, wait: wait, failText: failText, hasFail: hasFail };
