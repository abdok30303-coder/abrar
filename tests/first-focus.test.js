/* tests/first-focus.test.js - the first thing the cursor lands on, on every screen.

   Design round 25 (Muse 22): the tasbih opened with the ring still on the bottom bar's «السبحة» tile -
   the tile that had just opened it - so the cursor sat at y=935 and OK re-opened the same tab instead of
   counting a bead. The rule behind the fix: the first focus is the screen's first primary action in its
   content, never a navigation item, and only one element carries the ring.

   This opens each screen in a real browser and checks three things about the first focus:
     - exactly one element carries .is-focused
     - it is not inside the bottom bar (.ah-nav / .ab-bar--nav)
     - it is on screen (a real rect inside the viewport)

   It also prints the class of the first focus for every screen, so the table in the spec can be read off
   a run instead of guessed.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip first focus: no Chrome on this machine"); process.exit(0); }

var PROBE = [
    'window.addEventListener("load", function () {',
    '  var out = [];',
    '  var tries = 0;',
    '  (function waitHome() {',
    '    var ready = false;',
    '    try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ready && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    '    if (!ready) { document.title = "FF" + JSON.stringify([{ screen: "home", error: "no home" }]); return; }',
    '    var SCREENS = [',
    '      { key: "home", open: function () { APL.abrarHome.open(); } },',
    '      { key: "prayer", open: function () { APL.prayerPage.open(); } },',
    /* 2 Jan 2027: the mushaf reader is lazy - open it the way a press does, through the opener */
    '      { key: "mushaf", open: function () { if (APL.openQuran) APL.openQuran(); else if (APL.quran) APL.quran.open(); } },',
    '      { key: "hadith", open: function () { APL.prayerPage.openRiyad(); } },',
    '      { key: "adhkar", open: function () { APL.prayerPage.openAdhkar(); } },',
    '      { key: "tasbih", open: function () { APL.openTasbih(); } },',
    '      { key: "radio", open: function () { APL.abrarRadio.open(); } },',
    '      { key: "calc", open: function () { APL.abrarCalc.open(); } },',
    '      { key: "settings", open: function () { APL.abrarSettings.open(); } },',
    '      { key: "khatma", open: function () { APL.abrarKhatma.open(); } }',
    '    ];',
    '    function closeAll() {',
    '      ["abrarSettings", "abrarCalc", "abrarRadio", "abrarKhatma", "quran"].forEach(function (m) {',
    '        try { if (APL[m] && APL[m].close && APL[m].isOpen && APL[m].isOpen()) APL[m].close(); } catch (e) {}',
    '      });',
    '      try { if (APL.tasbih && APL.tasbih.isOpen && APL.tasbih.isOpen()) APL.tasbih.close(); } catch (e) {}',
    '      try { if (APL.prayerPage && APL.prayerPage.close) APL.prayerPage.close(); } catch (e) {}',
    '    }',
    '    var i = 0;',
    '    (function next() {',
    '      if (i >= SCREENS.length) { document.title = "FF" + JSON.stringify(out); return; }',
    '      var s = SCREENS[i++];',
    '      closeAll();',
    '      setTimeout(function () {',
    '        try { APL.abrarHome.open(); } catch (e) {}',
    '        setTimeout(function () {',
    '          try { s.open(); } catch (e) { out.push({ screen: s.key, error: String(e && e.message || e) }); next(); return; }',
    '          /* v0.2.46: a fixed 1300 ms wait was the flake. The tasbih opens through two lazy-loaded files',
    '             (tasbih-engine.js + tasbih.js), and on a busy machine that took longer than the wait, so the',
    '             ring was measured while it was still on the Home card behind the screen. The probe now waits',
    '             for the screen to carry a ring at all, up to 5 s, and records the order of events so a real',
    '             failure shows when the ring arrived. */',
    '          var tOpen = (window.performance && performance.now) ? performance.now() : 0;',
    '          var waits = 0;',
    '          (function waitRing() {',
    '            var candsNow = document.querySelectorAll(".mq.is-open, .aplpage.is-open, .ab-screen.is-open, .tb-box.is-open, .tb-box");',
    '            var homeNow = APL.abrarHome && APL.abrarHome.root ? APL.abrarHome.root() : null;',
    '            var ok = false;',
    '            for (var q = 0; q < candsNow.length && !ok; q++) {',
    '              if (candsNow[q] === homeNow) continue;',
    '              if (candsNow[q].querySelector(".is-focused")) ok = true;',
    '            }',
    '            if (s.key === "home" && homeNow && homeNow.querySelector(".is-focused")) ok = true;',
    '            if (!ok && waits++ < 50) { setTimeout(waitRing, 100); return; }',
    '            var tRing = (window.performance && performance.now) ? performance.now() : 0;',
    '            var all = document.querySelectorAll(".is-focused");',
    '            var el = all.length === 1 ? all[0] : null;',
    '            var r = el ? el.getBoundingClientRect() : null;',
    '            /* the ring has to be INSIDE the screen that was just opened - the bug was a ring left on the',
    '               Home Screen behind it, which passed a "one ring, on screen" check on its own. */',
    '            var homeRoot = APL.abrarHome && APL.abrarHome.root ? APL.abrarHome.root() : null;',
    '            var cands = document.querySelectorAll(".tb-box, .mq.is-open, .aplpage.is-open, .ab-screen.is-open");',
    '            var inside = false;',
    '            if (el) {',
    '              if (s.key === "home") inside = !!(homeRoot && homeRoot.contains(el));',
    '              else for (var q = 0; q < cands.length; q++) { if (cands[q] !== homeRoot && cands[q].contains(el)) { inside = true; break; } }',
    '            }',
    '            var inBar = false;',
    '            if (el) { var p = el; for (var k = 0; k < 8 && p; k++) { var c = (p.className || "").toString(); if (c.indexOf("ah-nav") >= 0 || c.indexOf("ab-bar--nav") >= 0) { inBar = true; break; } p = p.parentNode; } }',
    '            out.push({ screen: s.key, count: all.length, waitedMs: Math.round(tRing - tOpen),',
    '                        cls: el ? (el.className || "").toString().split(" ").slice(0, 2).join(".") : (all.length ? "multiple" : "none"),',
    '                        inBar: inBar, insideScreen: inside,',
    '                        visible: !!(r && r.width > 4 && r.height > 4 && r.top >= -2 && r.bottom <= (window.innerHeight + 2)) });',
    '            next();',
    '          })();',
    '        }, 500);',
    '      }, 250);',
    '    })();',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-firstfocus-"));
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
fs.writeFileSync(path.join(dir, "ffprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="ffprobe.js"></script>'));

var port = 9150 + Math.floor(Math.random() * 40);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=45000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
    } catch (e) { /* the dump still carries what the page managed */ }
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}

    var m = /<title>FF(\[.*?\])<\/title>/.exec(dom);
    var rows = null;
    try { rows = m ? JSON.parse(m[1]) : null; } catch (e2) { rows = null; }
    if (!rows || !rows.length) { console.log("FAIL no report from the page"); process.exit(1); }

    var fails = [];
    rows.forEach(function (r) {
        if (r.error) { fails.push(r.screen + ": " + r.error); return; }
        if (r.count !== 1) fails.push(r.screen + ": " + r.count + " elements carry the ring");
        else if (r.inBar) fails.push(r.screen + ": the first focus is a navigation item (" + r.cls + ")");
        else if (!r.visible) fails.push(r.screen + ": the first focus is not on screen (" + r.cls + ")");
        else if (!r.insideScreen) fails.push(r.screen + ": the ring is not inside the opened screen (" + r.cls + ")");
    });
    console.log(rows.map(function (r) { return "  " + r.screen + " -> " + (r.cls || r.error) + (r.inBar ? " (BAR)" : ""); }).join("\n"));
    if (fails.length) { fails.forEach(function (f) { console.log("FAIL " + f); }); process.exit(1); }
    console.log("ok: every screen opens on its own content, one ring");
}, 1500);
