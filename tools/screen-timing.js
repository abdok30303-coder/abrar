/* tools/screen-timing.js — the first open of each screen, measured, not guessed.

   Dev-only (needs Chrome). Boots the shipped bundle the way tests/boot.test.js does: a copy of app/
   with the preview's Tizen stand-in, served over http, opened in headless Chrome at 1920x1080. The
   page waits for the Home Screen, then opens ONE screen through the bottom bar's own entry, and
   writes its numbers into the title:

     firstFrame   ms from the press to the first frame the TV would show (two rAF after the opener)
     built        ms from the press until the DOM stops changing for 120 ms (the screen has stopped
                  building; lazy modules, data and images included)
     painted      ms from the press to the frame after that quiet period

   One screen per page load, so every number is a cold first open - the case the owner cares about.

   Usage:
     node tools/screen-timing.js                 all nine screens
     node tools/screen-timing.js --screen adhkar  one screen
     node tools/screen-timing.js --runs 3        median of three per screen (slow)
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip screen-timing: no Chrome on this machine"); process.exit(0); }

/* the bottom bar's entries, in its own order - the same paths a viewer takes */
var SCREENS = ["prayer", "mushaf", "adhkar", "tasbih", "hadith", "radio", "calc", "settings"];
var runs = 1, ri = process.argv.indexOf("--runs");
if (ri > -1) runs = Math.max(1, parseInt(process.argv[ri + 1], 10) || 1);
var only = null, si = process.argv.indexOf("--screen");
if (si > -1) only = process.argv[si + 1];
if (only) SCREENS = [only];

var PROBE = [
    'window.addEventListener("load", function () {',
    '  var OPEN = {',
    '    prayer: function () { APL.prayerPage.open(); },',
    '    mushaf: function () { if (APL.openQuran) APL.openQuran(); else APL.quran.open(); },',
    '    adhkar: function () { APL.prayerPage.openAdhkar(); },',
    '    tasbih: function () { APL.openTasbih(); },',
    '    hadith: function () { APL.prayerPage.openRiyad(); },',
    '    radio: function () { APL.abrarRadio.open(); },',
    '    calc: function () { APL.abrarCalc.open(); },',
    '    settings: function () { APL.abrarSettings.open(); }',
    '  };',
    '  function now() { return Math.round(performance.now()); }',
    '  /* round 23: the DOM going quiet is noisy (the Home, the clock and the animator all settle at their own',
    '     pace), so every run also adds up the long tasks the open caused - that is CPU the TV actually spends. */',
    '  var longTask = 0, ltCount = 0, ltMax = 0, ltEnd = 0;',
    '  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { longTask += e.duration; ltCount++; if (e.duration > ltMax) ltMax = Math.round(e.duration); ltEnd = Math.round(e.startTime + e.duration); }); }).observe({ entryTypes: ["longtask"] }); } catch (e) {}',
    '  var key = (location.hash || "#").replace("#", "") || "prayer";',
    '  var tries = 0;',
    '  (function waitHome() {',
    '    var ready = false;',
    '    try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ready && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    '    if (!ready) { document.title = "SCREEN" + JSON.stringify({ key: key, error: "no home" }); return; }',
    '    var t0 = now(), quiet = 0, timer = 0, done = false;',
    '    function finish() {',
    '      if (done) return; done = true;',
    '      /* the title is set here, not from a rAF: a screen with a running animation can hold the',
    '         frame callback past the headless run and the report never lands */',
    '      /* 2 Jan 2027 (main): "built" counted every DOM mutation, and the bar being BUILT ONCE produced most of them,',
    '         so it measured construction rather than what a viewer feels. The reported number is now "settled": the',
    '         screen has stopped changing AND no long task is running, both true for a 120 ms window - plus the two',
    '         numbers a viewer feels directly, the first frame and the worst freeze. */',
    '      var lastMutation = quiet ? quiet - 120 - t0 : -1;',
    '      var lastLT = ltEnd ? ltEnd - t0 : -1;',
    '      var settled = -1;',
    '      if (lastMutation >= 0) settled = Math.max(lastMutation, lastLT) + 120;',
    '      document.title = "SCREEN" + JSON.stringify({ key: key, firstFrame: firstFrame, built: quiet ? quiet - t0 : -1, settled: settled, lastMutation: lastMutation, longTask: Math.round(longTask), ltCount: ltCount, ltMax: ltMax });',
    '    }',
    '    var obs = new MutationObserver(function () { clearTimeout(timer); timer = setTimeout(function () { quiet = now(); obs.disconnect(); finish(); }, 120); });',
    '    var firstFrame = -1;',
    '    try { OPEN[key](); } catch (e) { document.title = "SCREEN" + JSON.stringify({ key: key, error: String(e && e.message || e) }); return; }',
    '    requestAnimationFrame(function () { requestAnimationFrame(function () { firstFrame = now() - t0; }); });',
    '    obs.observe(document.body, { childList: true, subtree: true, attributes: true });',
    '    timer = setTimeout(function () { quiet = now(); obs.disconnect(); finish(); }, 2500);',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-screens-"));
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
fs.writeFileSync(path.join(dir, "screenprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="screenprobe.js"></script>'));

var port = 9020 + Math.floor(Math.random() * 60);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

function run(key, done) {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=20000", "--user-data-dir=" + path.join(dir, "prof-" + key + "-" + Date.now()),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html#" + key],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
    } catch (e) { /* the dump still carries what the page managed */ }
    var m = /<title>SCREEN(\{.*?\})<\/title>/.exec(dom);
    var v = null;
    try { v = m ? JSON.parse(m[1]) : null; } catch (e2) { v = null; }
    done(v);
}

setTimeout(function () {
    var out = [], i = 0;
    (function loop() {
        if (i >= SCREENS.length) {
            try { server.kill("SIGKILL"); } catch (e) {}
            try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e2) {}
            console.log(JSON.stringify({ screens: out }, null, 1));
            return;
        }
        var key = SCREENS[i++], got = [];
        (function one() {
            if (got.length >= runs) {
                var ok = got.filter(Boolean).sort(function (a, b) { return a.built - b.built; });
                if (!ok.length) { out.push({ key: key, error: "no report" }); loop(); return; }
                /* round 23: a single run swings by 200ms, so the number to trust is the best of N (the same
                   machine, the same build) and the long-task total, not one median that hides both ends. */
                var best = ok[0], med = ok[Math.floor(ok.length / 2)];
                var ltMin = Math.min.apply(null, ok.map(function (r) { return r.longTask || 0; }));
                var settledMin = Math.min.apply(null, ok.map(function (r) { return r.settled >= 0 ? r.settled : 1e9; }));
                var ltMaxWorst = Math.max.apply(null, ok.map(function (r) { return r.ltMax || 0; }));
                out.push({ key: key, built: best.built, builtMedian: med.built, firstFrame: best.firstFrame,
                           settled: settledMin === 1e9 ? -1 : settledMin, ltMax: ltMaxWorst,
                           longTask: ltMin, runs: ok.length,
                           spread: ok[ok.length - 1].built - ok[0].built });
                loop();
                return;
            }
            run(key, function (v) { got.push(v); one(); });
        })();
    })();
}, 1200);
