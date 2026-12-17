/* tools/memory-probe.js — what the app holds after a normal session, and whether it grows.

   The owner's worry is the TV killing the app: on Tizen the webview is the first thing the system
   reclaims, so a launcher that grows a little on every screen it opens dies after an evening.

   This boots the shipped bundle exactly as tests/boot.test.js does, then runs the same round trip a
   viewer makes - open a screen, go back - through every screen, several times, and samples:
     heap    performance.memory.usedJSHeapSize (MB) - needs --enable-precise-memory-info
     nodes   document.getElementsByTagName("*").length
     listens nothing to count listeners directly, so nodes and heap are the signal

   Usage:
     node tools/memory-probe.js              10 cycles
     node tools/memory-probe.js --cycles 20
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip memory-probe: no Chrome on this machine"); process.exit(0); }

var cycles = 10, ci = process.argv.indexOf("--cycles");
if (ci > -1) cycles = Math.max(1, parseInt(process.argv[ci + 1], 10) || 10);

var PROBE = [
    'window.addEventListener("load", function () {',
    '  var CYCLES = ' + cycles + ';',
    '  var SCREENS = [',
    '    ["settings", function () { APL.abrarSettings.open(); }, function () { APL.abrarSettings.close(); }, function () { return APL.abrarSettings.isOpen && APL.abrarSettings.isOpen(); }],',
    /* 17 Dec 2026 (the CI memory test): this line called APL.prayerPage.back(), which the page has never
       exported - the throw was swallowed and the adhkar screen was never closed, so the probe measured a
       page that stayed open while the other screens' closes cleared the flag it reads as "closed". It closes
       the page for real now, and asks the page itself whether it is open. */
    '    ["adhkar", function () { APL.prayerPage.openAdhkar(); }, function () { APL.prayerPage.close(); }, function () { return (APL.prayerPage.isOpen && APL.prayerPage.isOpen()) || document.body.classList.contains("has-aplpage"); }],',
    '    ["calc", function () { APL.abrarCalc.open(); }, function () { APL.abrarCalc.close(); }, function () { return APL.abrarCalc.isOpen && APL.abrarCalc.isOpen(); }],',
    '    ["radio", function () { APL.abrarRadio.open(); }, function () { APL.abrarRadio.close(); }, function () { return APL.abrarRadio.isOpen && APL.abrarRadio.isOpen(); }],',
    '    ["mushaf", function () { APL.quran.open(); }, function () { APL.quran.close(); }, function () { return APL.quran.isOpen && APL.quran.isOpen(); }],',
    '    ["help", function () { APL.remoteHelp.open(); }, function () { APL.remoteHelp.close(); }, function () { return APL.remoteHelp.isOpen && APL.remoteHelp.isOpen(); }]',
    '  ];',
    '  function heap() { try { return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : -1; } catch (e) { return -1; } }',
    '  function nodes() { return document.getElementsByTagName("*").length; }',
    /* 13 Dec 2026 (owner): a node count that grows without saying what grew cannot be fixed. Each sample
       carries a histogram of tag + first class, so a failing run names the element that is not let go. */
    '  function hist() {',
    '    var m = {}, all = document.getElementsByTagName("*"), i, k;',
    '    for (i = 0; i < all.length; i++) {',
    '      k = all[i].tagName + "." + String(all[i].className || "").split(" ")[0];',
    '      m[k] = (m[k] || 0) + 1;',
    '    }',
    '    return m;',
    '  }',
    /* 17 Dec 2026 (the red v1.0.33 gate): the failure named the adhkar cards, and the log could not say
       whether they were in the page at sample time or left behind by a screen that never closed. These three
       counts go into every sample so a failing run answers that question itself. */
    '  function adhState() {',
    '    return { cards: document.querySelectorAll(".adh-card").length,',
    '             rails: document.querySelectorAll(".adh-scroll").length,',
    '             zones: document.querySelectorAll(".adh-zone").length };',
    '  }',
    '  function allClosed() { for (var i = 0; i < SCREENS.length; i++) { try { if (SCREENS[i][3]()) return false; } catch (e) {} } return true; }',
    '  var tries = 0;',
    '  (function waitHome() {',
    '    var ok = false; try { ok = !!(APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ok && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    /* 13 Dec 2026 (owner): the first sample was taken the moment the Home Screen reported open, while the
       screens that build themselves at start-up were still adding nodes - and every later cycle then read as
       growth against a baseline that was too low. This is what produced the 81 nodes/cycle reading that only
       appeared in full-suite runs, when the machine was still busy with the tests before it. The baseline
       waits for the count to stop moving, the same way every other sample does. */
    '    var samples = [], c = 0, si = 0;',
    '    (function baseline() {',
    '      var prev = -1, same = 0, guard = 0;',
    '      (function settleFirst() {',
    '        var n = nodes();',
    '        if (n === prev) same++; else { same = 0; prev = n; }',
    '        if (same < 3 && guard++ < 60) { setTimeout(settleFirst, 50); return; }',
    '        samples.push({ cycle: 0, heap: heap(), nodes: nodes(), hist: hist() });',
    '        setTimeout(step, 40);',
    '      })();',
    '    })();',
    '    function step() {',
    '      if (c >= CYCLES) { done(); return; }',
    /* 12 Dec 2026 (owner: "الاختبار اللي بيفشل حسب الحمل مش اختبار"): the cycle sample is taken only
       when the node count has stopped moving - two reads 40 ms apart that agree - so a screen still
       giving its DOM back under a loaded machine is not counted as growth. A fixed 60 ms was the flake. */
    '      if (si >= SCREENS.length) {',
    '        var prev = -1, same = 0, guard = 0;',
    '        (function settle() {',
    '          var n = nodes();',
    '          if (n === prev) same++; else { same = 0; prev = n; }',
    /* 12 Dec 2026: a screen can stop adding nodes while it is still open (the sample then counts its DOM
       as growth on the next cycle). The sample is taken only when every screen reports closed as well. */
    '          if (!allClosed()) same = 0;',
    '          if (same < 2 && guard++ < 40) { setTimeout(settle, 40); return; }',
    '          c++; si = 0; samples.push({ cycle: c, heap: heap(), nodes: nodes(), hist: hist(), adh: adhState() }); setTimeout(step, 40);',
    '        })();',
    '        return;',
    '      }',
    '      var s = SCREENS[si++];',
    '      try { s[1](); } catch (e1) {}',
    '      /* v0.2.46: the screen used to be closed 60 ms after it was asked to open, and a screen that',
    '         lazy-loads its code (adhkar, tasbih) finished building AFTER the close - its nodes stayed in',
    '         the document and the next cycle counted them as growth (the +48.6 nodes/cycle reading). The',
    '         probe now waits until the screen really reports open, or 700 ms, before it closes it. */',
    '      var wt = 0;',
    '      (function waitOpen() {',
    '        var ok = false;',
    '        try { ok = !!(s[3] && s[3]()); } catch (e0) {}',
    '        if (!ok && wt++ < 14) { setTimeout(waitOpen, 50); return; }',
    '        setTimeout(function () { try { s[2](); } catch (e2) {} setTimeout(step, 40); }, 60);',
    '      })();',
    '    }',
    '    function done() {',
    '      document.title = "MEM" + JSON.stringify({ cycles: CYCLES, samples: samples });',
    '    }',
    '    setTimeout(step, 400);',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-mem-"));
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
fs.writeFileSync(path.join(dir, "memprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="memprobe.js"></script>'));

var port = 9120 + Math.floor(Math.random() * 50);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--enable-precise-memory-info", "--js-flags=--expose-gc",
            "--window-size=1920,1080", "--virtual-time-budget=240000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 180000 });
    } catch (e) { /* the dump still carries what the page managed */ }
    try { server.kill("SIGKILL"); } catch (e2) {}
    var m = /<title>MEM(\{.*?\})<\/title>/.exec(dom);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e3) {}
    if (!m) { console.log("no memory report: the page never finished (did the app boot?)"); process.exit(1); }
    var v = null;
    try { v = JSON.parse(m[1]); } catch (e4) { console.log("unreadable memory report"); process.exit(1); }
    var s = v.samples, first = s[0], last = s[s.length - 1];
    /* cycle 1 is the warm-up: several screens build their DOM once and keep it so a reopen is instant.
       A leak is growth AFTER that, so the slope is measured from cycle 1. */
    var base = s.length > 1 ? s[1] : s[0];
    var span = Math.max(1, last.cycle - base.cycle);
    /* 13 Dec 2026 (measured): the slope was taken from cycle 1 to the last, and a lazy screen that finished
       building AFTER a cycle's sample counted its whole DOM as growth for that cycle - the reading that
       flaked the suite under load (48.6 nodes/cycle) while 12 opens of each screen in isolation showed no
       per-open growth at all (adhkar 254 on the first open then 0,0,0,0,0,0,8; settings 141 then 0s). The
       leak question is steady state: the slope is measured over the second half of the cycles, and the
       whole run is still printed beside it for context. */
    var tail = s.slice(Math.max(2, Math.floor(s.length / 2)));
    var t0 = tail[0] || base, t1 = tail[tail.length - 1] || last;
    var tailSpan = Math.max(1, t1.cycle - t0.cycle);
    var perCycleHeap = (t1.heap - t0.heap) / tailSpan;
    var perCycleNodes = (t1.nodes - t0.nodes) / tailSpan;
    console.log(JSON.stringify({
        cycles: v.cycles,
        home: { heapMB: first.heap, nodes: first.nodes },
        afterFirstCycle: { heapMB: base.heap, nodes: base.nodes },
        end: { heapMB: last.heap, nodes: last.nodes },
        perCycle: { heapMB: Math.round(perCycleHeap * 100) / 100, nodes: Math.round(perCycleNodes * 10) / 10 },
        wholeRun: { heapMB: Math.round((last.heap - base.heap) / span * 100) / 100, nodes: Math.round((last.nodes - base.nodes) / span * 10) / 10 },
        samples: s
    }, null, 1));
    var bad = [];
    if (perCycleNodes > 2) bad.push("DOM nodes grow " + perCycleNodes.toFixed(1) + " per cycle - a screen is not giving back what it built");
    if (perCycleHeap > 0.4) bad.push("heap grows " + perCycleHeap.toFixed(2) + " MB per cycle");
    console.log("first cycle keeps " + (base.nodes - first.nodes) + " extra nodes and " +
        (Math.round((base.heap - first.heap) * 10) / 10) + " MB - the screens that build once and stay built");
    if (bad.length) {
        /* what grew, by tag and first class, between the first and the last sampled cycle */
        try {
            var h0 = t0.hist || {}, h1 = t1.hist || {}, grew = [];
            Object.keys(h1).forEach(function (k) { var d = h1[k] - (h0[k] || 0); if (d > 0) grew.push(k + " +" + d); });
            grew.sort(function (a, b) { return parseInt(b.split("+")[1], 10) - parseInt(a.split("+")[1], 10); });
            if (grew.length) console.log("grew by class: " + grew.slice(0, 8).join(" · "));
        } catch (eH) {}
        var adb = last.adh || {};
        console.log("at the last sample: adhkar " + (adb.cards || 0) + " cards / " + (adb.rails || 0) +
            " rails / " + (adb.zones || 0) + " zones");
        console.log("LEAK? " + bad.join(" | "));
        process.exit(2);
    }
    var ad = last.adh || {};
    console.log("ok   memory: stable over " + v.cycles + " cycles (" + last.heap + " MB, " + last.nodes +
        " nodes, adhkar " + (ad.cards || 0) + " cards / " + (ad.rails || 0) + " rails / " + (ad.zones || 0) + " zones)");
}, 1500);
