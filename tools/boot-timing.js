/* tools/boot-timing.js — how long Abrar takes to show its Home Screen, measured, not guessed.

   Dev-only (needs Chrome). Boots the shipped bundle exactly as tests/boot.test.js does: a copy of
   app/ with the preview's Tizen stand-in, served over http, opened in headless Chrome at 1920x1080.
   The page then writes its own numbers into the title, which this script prints as JSON:

     dcl          DOMContentLoaded
     load         the load event (every stylesheet, font and image the first screen needs)
     bundleEnd    the end of app.bundle.js (boot.js sets APL_BOOT_MS)
     homeReady    the first moment the Home Screen is open
     firstPaint   first-paint from the paint timing entries

   All in milliseconds from navigation start. Run it before and after a change to see whether the
   change actually made the app start faster on this machine.

   Usage:
     node tools/boot-timing.js            one run
     node tools/boot-timing.js --runs 3   median of three
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip boot-timing: no Chrome on this machine"); process.exit(0); }

var runs = 1, ri = process.argv.indexOf("--runs");
if (ri > -1) runs = Math.max(1, parseInt(process.argv[ri + 1], 10) || 1);

function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
        var a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
    });
}

var PROBE = [
    'window.addEventListener("load", function () {',
    '  var t0 = 0;',
    '  function now() { return Math.round(performance.now()); }',
    '  function paints() {',
    '    var o = {};',
    '    try { performance.getEntriesByType("paint").forEach(function (e) { o[e.name] = Math.round(e.startTime); }); } catch (e) {}',
    '    return o;',
    '  }',
    '  var loadAt = now();',
    '  var tries = 0;',
    '  (function waitHome() {',
    '    var ready = false;',
    '    try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ready && tries++ < 600) { setTimeout(waitHome, 25); return; }',
    '    var p = paints();',
    '    function navMs(endKey, startKey) {',
    '      try {',
    '        var n = performance.getEntriesByType("navigation")[0];',
    '        if (n && typeof n[endKey] === "number" && n[endKey] > 0) return Math.round(n[endKey]);',
    '      } catch (e) {}',
    '      return 0;',
    '    }',
    '    var out = {',
    /* 18 Dec 2026: performance.timing is zeroed in current Chrome, so loadEventEnd - navigationStart came back as
       -1.8e12 (navigationStart alone, because loadEventEnd was 0). The navigation entry carries the real values, and
       the load event's own timestamp is the fallback. */
    '      dcl: navMs("domContentLoadedEventEnd", "domContentLoadedEventStart"),',
    '      load: (loadAt || navMs("loadEventEnd", "loadEventStart")),',
    '      loadSeen: loadAt,',
    '      bundleEnd: Math.round(window.APL_BOOT_MS || 0),',
    '      homeReady: now(),',
    '      firstPaint: p["first-paint"] || 0,',
    '      firstContentfulPaint: p["first-contentful-paint"] || 0,',
    '      homeOpen: ready,',
    '      marks: (window.__APL_MARKS || []).slice()',
    '    };',
    '    document.title = "TIMING" + JSON.stringify(out);',
    '  })();',
    '});'
].join("\n");

function oneRun(done) {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-timing-"));
    ["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
        var a = path.join(ROOT, "app", n);
        if (!fs.existsSync(a)) return;
        if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
    });
    fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));
    fs.writeFileSync(path.join(dir, "timingprobe.js"), PROBE);
    var index = path.join(dir, "index.html");
    var html = fs.readFileSync(index, "utf8");
    html = html.replace('<script src="js/build.js"></script>',
        '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="timingprobe.js"></script>');
    fs.writeFileSync(index, html);

    var port = 8940 + Math.floor(Math.random() * 40);
    var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
    setTimeout(function () {
        var dom = "";
        try {
            dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
                "--window-size=1920,1080", "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof"),
                "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
                { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
        } catch (e) { /* the dump still carries what the page managed */ }
        try { server.kill("SIGKILL"); } catch (e2) {}
        var m = /<title>TIMING(\{.*?\})<\/title>/.exec(dom);
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e3) {}
        if (!m) { done(null); return; }
        var v = null;
        try { v = JSON.parse(m[1]); } catch (e4) {}
        done(v);
    }, 1200);
}

var got = [];
(function loop() {
    if (got.length >= runs) {
        var ok = got.filter(Boolean);
        if (!ok.length) { console.log("no timing: the page never reported (did the app fail to boot?)"); process.exit(1); }
        var keys = ["dcl", "load", "bundleEnd", "homeReady", "firstPaint"];
        var med = {};
        med.marks = (ok[ok.length - 1] && ok[ok.length - 1].marks) || [];
        keys.forEach(function (k) {
            var xs = ok.map(function (o) { return o[k]; }).sort(function (a, b) { return a - b; });
            med[k] = xs[Math.floor(xs.length / 2)];
        });
        med.runs = ok.length;
        med.homeOpen = ok.every(function (o) { return o.homeOpen; });
        console.log(JSON.stringify(med, null, 1));
        return;
    }
    oneRun(function (v) { got.push(v); loop(); });
}());
