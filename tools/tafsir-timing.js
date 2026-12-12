/* tools/tafsir-timing.js - the tafsir of one surah, measured.

   Dev-only (needs Chrome). Boots the shipped bundle the way tests/boot.test.js does, waits for the Home
   Screen, then opens the mushaf and calls APL.quran.tafsir(n) for each surah in turn and reports, per
   surah, the two numbers that matter to a viewer:

     firstFrame  ms from the call to the first frame the TV would show (two rAF after it)
     built       ms from the call until the DOM stops changing for 150 ms - the tafsir is on screen

   One surah per page load, so every number is a cold open of that surah's JSON (2.json is 532 KB).

   Usage:
     node tools/tafsir-timing.js                 the surahs below
     node tools/tafsir-timing.js --surah 2       one surah
     node tools/tafsir-timing.js --runs 3        median of three per surah
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip tafsir-timing: no Chrome on this machine"); process.exit(0); }

var SURAHS = [1, 2, 3, 4, 18, 36, 67, 114];
var runs = 1, i = process.argv.indexOf("--runs");
if (i > -1) runs = Math.max(1, parseInt(process.argv[i + 1], 10) || 1);
var only = null, j = process.argv.indexOf("--surah");
if (j > -1) only = parseInt(process.argv[j + 1], 10);
if (only) SURAHS = [only];

var PROBE = [
    'window.addEventListener("load", function () {',
    '  function now() { return Math.round(performance.now()); }',
    '  var n = parseInt((location.hash || "#2").replace("#", ""), 10) || 2;',
    '  var tries = 0;',
    '  (function waitHome() {',
    '    var ready = false;',
    '    try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ready && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    '    if (!ready) { document.title = "TAFSIR" + JSON.stringify({ surah: n, error: "no home" }); return; }',
    '    try { APL.quran.open(); } catch (e) { document.title = "TAFSIR" + JSON.stringify({ surah: n, error: "open: " + e.message }); return; }',
    '    setTimeout(function () {',
    '      var t0 = now(), quiet = 0, firstFrame = -1, done = false, timer = 0;',
    '      function finish() {',
    '        if (done) return; done = true;',
    '        document.title = "TAFSIR" + JSON.stringify({ surah: n, firstFrame: firstFrame, firstMutation: firstMutation, firstBlock: firstBlock, blocks: blocks, built: quiet ? quiet - t0 : -1 });',
    '      }',
    '      var firstMutation = -1, firstBlock = -1, blocks = 0;',
    '      var obs = new MutationObserver(function () {',
    '        if (firstMutation < 0) firstMutation = now() - t0;',
    '        var b = document.querySelectorAll(".mq__tafsir-block");',
    '        if (firstBlock < 0 && b.length) { firstBlock = now() - t0; }',
    '        blocks = b.length;',
    '        clearTimeout(timer); timer = setTimeout(function () { quiet = now(); obs.disconnect(); finish(); }, 150);',
    '      });',
    '      try { APL.quran.tafsir(n); } catch (e) { document.title = "TAFSIR" + JSON.stringify({ surah: n, error: "tafsir: " + e.message }); return; }',
    '      requestAnimationFrame(function () { requestAnimationFrame(function () { firstFrame = now() - t0; }); });',
    '      obs.observe(document.body, { childList: true, subtree: true, attributes: true });',
    '      timer = setTimeout(function () { quiet = now(); obs.disconnect(); finish(); }, 6000);',
    '    }, 900);',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-tafsir-"));
function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
        var a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
    });
}
["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
    var a = path.join(ROOT, "app", n);
    if (!fs.existsSync(a)) return;
    if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
});
fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));
fs.writeFileSync(path.join(dir, "tafsirprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="tafsirprobe.js"></script>'));

var port = 9080 + Math.floor(Math.random() * 60);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

function run(n, done) {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=30000", "--user-data-dir=" + path.join(dir, "prof-" + n + "-" + Date.now()),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html#" + n],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90000 });
    } catch (e) { /* the dump still carries what the page managed */ }
    var m = /<title>TAFSIR(\{.*?\})<\/title>/.exec(dom);
    var v = null;
    try { v = m ? JSON.parse(m[1]) : null; } catch (e2) { v = null; }
    done(v);
}

setTimeout(function () {
    var out = [], k = 0;
    (function loop() {
        if (k >= SURAHS.length) {
            try { server.kill("SIGKILL"); } catch (e) {}
            try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e2) {}
            console.log(JSON.stringify({ tafsir: out }, null, 1));
            return;
        }
        var n = SURAHS[k++], got = [];
        (function one() {
            if (got.length >= runs) {
                var ok = got.filter(Boolean).sort(function (a, b) { return a.built - b.built; });
                out.push(ok.length ? ok[Math.floor(ok.length / 2)] : { surah: n, error: "no report" });
                loop();
                return;
            }
            run(n, function (v) { got.push(v); one(); });
        })();
    })();
}, 1200);
