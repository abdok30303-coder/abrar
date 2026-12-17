/* tools/first-run-timing.js — how long the first-run «بلدك؟» screen takes, and what each remote press costs.

   Dev-only (needs Chrome). Boots the shipped app the way tools/boot-timing.js does — a copy of app/ with the
   preview's Tizen stand-in, served over http, opened in headless Chrome at 1920x1080 — but with a FRESH
   browser profile, so js/first-run.js asks its question exactly as it does on a new install.

   It prints one JSON object:

     dcl / load          navigation start to DOMContentLoaded / load
     homeReady           APL.abrarHome.isOpen() first true
     frOpen              .fr (the question) in the DOM, from navigation start
     frTiles             tiles painted on the first page of the country grid
     pressMs[]           main-thread milliseconds each remote press spends (keydown handler, synchronous)
     pressMax            the slowest press
     longTasks           every long task (>50 ms) the page ran, with its start and duration
     marks               window.__APL_MARKS (the app's own start-up marks)
     nodes               document.getElementsByTagName("*").length once the question is up

   Real time, not virtual: the numbers are the wall clock of this machine, so run it before and after a change
   on the same machine and compare.

   Usage:
     node tools/first-run-timing.js
     node tools/first-run-timing.js --runs 3      median of three
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip first-run-timing: no Chrome on this machine"); process.exit(0); }

var runs = 1, ri = process.argv.indexOf("--runs");
if (ri > -1) runs = Math.max(1, parseInt(process.argv[ri + 1], 10) || 1);

function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
        var a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
    });
}

/* Runs in the page, after load. Everything it needs is here: it waits for the question, presses the remote the
   way the TV does (keydown with the Tizen keyCode), and times each press on the main thread. */
var PROBE = function () {
    return new Promise(function (resolve) {
        var out = { longTasks: [], pressMs: [], pressKeys: [] };
        try {
            var lt = performance.getEntriesByType("longtask") || [];
            lt.forEach(function (e) { out.longTasks.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) }); });
        } catch (eLT) {}
        try {
            new PerformanceObserver(function (list) {
                list.getEntries().forEach(function (e) { out.longTasks.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) }); });
            }).observe({ type: "longtask", buffered: false });
        } catch (ePO) {}
        try {
            var nav = performance.getEntriesByType("navigation")[0];
            out.dcl = Math.round(nav.domContentLoadedEventEnd);
            out.load = Math.round(nav.loadEventEnd);
        } catch (eN) { out.dcl = 0; out.load = 0; }
        var homeTries = 0;
        function waitHome() {
            var ready = false;
            try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (eH) {}
            if (ready) { out.homeReady = Math.round(performance.now()); waitFr(); return; }
            if (homeTries++ > 400) { finish(); return; }
            setTimeout(waitHome, 20);
        }
        var frTries = 0;
        function waitFr() {
            var fr = document.querySelector(".fr");
            if (fr) {
                out.frOpen = Math.round(performance.now());
                out.frTiles = document.querySelectorAll(".fr__tile").length;
                out.nodes = document.getElementsByTagName("*").length;
                /* one frame after the question is painted, the presses start */
                requestAnimationFrame(function () { setTimeout(press, 50); });
                return;
            }
            if (frTries++ > 400) { finish(); return; }
            setTimeout(waitFr, 20);
        }
        var KEYS = [40, 40, 40, 39, 39, 40, 38, 37, 40, 40, 39, 13];   /* down x3, left x2, down, up, right, down x2, left, OK */
        var pi = 0;
        function press() {
            if (pi >= KEYS.length) { setTimeout(finish, 120); return; }
            var kc = KEYS[pi++];
            var ev = new KeyboardEvent("keydown", { keyCode: kc, which: kc, bubbles: true, cancelable: true });
            var t0 = performance.now();
            try { window.dispatchEvent(ev); } catch (eD) {}
            var dt = performance.now() - t0;
            out.pressMs.push(Math.round(dt * 10) / 10);
            out.pressKeys.push(kc);
            setTimeout(press, 60);
        }
        function finish() {
            try { out.marks = (window.__APL_MARKS || []).slice(); } catch (eM) { out.marks = []; }
            out.frStillOpen = !!document.querySelector(".fr");
            out.errors = (function () { try { return (window.APL_BOOT_ERR || []).slice(0, 5); } catch (e) { return []; } })();
            resolve(out);
        }
        waitHome();
    });
};

function cdpGet(port, p) {
    return new Promise(function (resolve, reject) {
        var http = require("http");
        var req = http.get({ host: "127.0.0.1", port: port, path: p, timeout: 2000 }, function (res) {
            var b = "";
            res.on("data", function (d) { b += d; });
            res.on("end", function () { try { resolve(JSON.parse(b)); } catch (e) { reject(e); } });
        });
        req.on("error", reject);
        req.on("timeout", function () { req.destroy(new Error("timeout")); });
    });
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function oneRun() {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-firstrun-"));
    ["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
        var a = path.join(ROOT, "app", n);
        if (!fs.existsSync(a)) return;
        if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
    });
    /* the preview stub seeds a saved city and the answered flag; a first install has neither, so the seeding
       lines are dropped from this copy (the Tizen stand-ins below them are kept as they are). */
    var stub = fs.readFileSync(path.join(ROOT, "tools", "preview", "stub.js"), "utf8")
        .split("\n").filter(function (l) { return l.indexOf("localStorage.setItem(") < 0; }).join("\n");
    fs.writeFileSync(path.join(dir, "stub.js"), stub);
    var index = path.join(dir, "index.html");
    var html = fs.readFileSync(index, "utf8");
    html = html.replace('<script src="js/build.js"></script>',
        '<script src="stub.js"></script>\n    <script src="js/build.js"></script>');
    fs.writeFileSync(index, html);

    var port = 9060 + Math.floor(Math.random() * 60);
    var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
    await sleep(900);
    var dbg = 9500 + Math.floor(Math.random() * 300);
    var prof = path.join(dir, "prof");   /* fresh profile = a first install */
    var chrome = cp.spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
        "--window-size=1920,1080", "--remote-debugging-port=" + String(dbg), "--user-data-dir=" + prof,
        "http://127.0.0.1:" + port + "/index.html"], { stdio: "ignore" });

    var out = null, target = null;
    for (var i = 0; i < 60 && !target; i++) {
        await sleep(250);
        try {
            var list = await cdpGet(dbg, "/json/list");
            target = (list || []).filter(function (t) { return t.type === "page" && t.webSocketDebuggerUrl; })[0] || null;
        } catch (e) {}
    }
    if (target) {
        out = await new Promise(function (resolve) {
            var ws = new WebSocket(target.webSocketDebuggerUrl), id = 1, timer = setTimeout(function () { try { ws.close(); } catch (e) {} resolve(null); }, 60000);
            ws.onopen = function () {
                ws.send(JSON.stringify({ id: id++, method: "Runtime.enable" }));
                ws.send(JSON.stringify({ id: id++, method: "Runtime.evaluate", params: {
                    expression: "(" + PROBE.toString() + ")()", awaitPromise: true, returnByValue: true, timeout: 45000 } }));
            };
            ws.onmessage = function (m) {
                var d = null;
                try { d = JSON.parse(m.data); } catch (e) { return; }
                if (d.id === 2 && d.result) {
                    clearTimeout(timer);
                    var v = d.result.result && d.result.result.value;
                    try { ws.close(); } catch (e) {}
                    resolve(v || null);
                }
            };
            ws.onerror = function () { clearTimeout(timer); resolve(null); };
        });
    }
    try { chrome.kill("SIGKILL"); } catch (e) {}
    try { server.kill("SIGKILL"); } catch (e2) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e3) {}
    return out;
}

(async function () {
    var got = [];
    for (var i = 0; i < runs; i++) got.push(await oneRun());
    var ok = got.filter(function (v) { return v && v.frOpen; });
    if (!ok.length) { console.log(JSON.stringify({ runs: runs, got: got }, null, 1)); process.exit(1); }
    var keys = ["dcl", "load", "homeReady", "frOpen", "frTiles", "nodes"];
    var med = {};
    keys.forEach(function (k) {
        var xs = ok.map(function (o) { return o[k] || 0; }).sort(function (a, b) { return a - b; });
        med[k] = xs[Math.floor(xs.length / 2)];
    });
    med.pressMs = ok[ok.length - 1].pressMs;
    med.pressMax = Math.max.apply(null, med.pressMs.concat([0]));
    med.pressSum = Math.round(med.pressMs.reduce(function (a, b) { return a + b; }, 0) * 10) / 10;
    med.longTasks = ok[ok.length - 1].longTasks;
    med.longTotal = ok[ok.length - 1].longTasks.reduce(function (a, t) { return a + t.ms; }, 0);
    med.marks = ok[ok.length - 1].marks;
    med.runs = ok.length;
    med.frStillOpen = ok[ok.length - 1].frStillOpen;
    console.log(JSON.stringify(med, null, 1));
})();
