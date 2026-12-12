/* tests/img-alt.test.js - every image on screen says what it is, or says it is decoration.

   Design row 20 (Muse 26): alternative text for images. The app draws almost everything as inline
   SVG, so the real <img> surface is a handful of tags. Each one must carry an alt: a label when the
   picture carries meaning, an empty alt when it is decoration. An <img> with no alt attribute at all
   is announced as its file name.

   Reading the source for this was wrong (a CSS string that mentions img, or an attribute list with a
   > inside it, both look like a tag). This opens the app in a real browser, walks the screens, and
   asks the DOM: is there an <img> without an alt attribute anywhere on the visible screen?
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip img alt: no Chrome on this machine"); process.exit(0); }

var PROBE = [
    'window.addEventListener("load", function () {',
    '  var tries = 0, out = [];',
    '  (function waitHome() {',
    '    var ready = false;',
    '    try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ready && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    '    var SCREENS = [',
    '      { key: "home", open: function () { APL.abrarHome.open(); } },',
    '      { key: "prayer", open: function () { APL.prayerPage.open(); } },',
    '      { key: "mushaf", open: function () { APL.quran.open(); } },',
    '      { key: "hadith", open: function () { APL.prayerPage.openRiyad(); } },',
    '      { key: "adhkar", open: function () { APL.prayerPage.openAdhkar(); } },',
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
    '      if (i >= SCREENS.length) { document.title = "ALT" + JSON.stringify(out); return; }',
    '      var s = SCREENS[i++];',
    '      closeAll();',
    '      setTimeout(function () {',
    '        try { APL.abrarHome.open(); } catch (e) {}',
    '        setTimeout(function () {',
    '          try { s.open(); } catch (e) {}',
    '          setTimeout(function () {',
    '            var bad = [], imgs = document.querySelectorAll("img"), seen = 0;',
    '            for (var k = 0; k < imgs.length; k++) {',
    '              var im = imgs[k], r = im.getBoundingClientRect();',
    '              if (r.width < 2 || r.height < 2) continue;',
    '              seen++;',
    '              if (!im.hasAttribute("alt")) bad.push((im.className || im.src || "img").toString().slice(0, 30));',
    '            }',
    '            out.push({ screen: s.key, images: seen, missing: bad });',
    '            next();',
    '          }, 1200);',
    '        }, 400);',
    '      }, 250);',
    '    })();',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-alt-"));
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
fs.writeFileSync(path.join(dir, "altprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="altprobe.js"></script>'));

var port = 9180 + Math.floor(Math.random() * 30);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=45000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
    } catch (e) {}
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}

    var m = /<title>ALT(\[.*?\])<\/title>/.exec(dom);
    var rows = null;
    try { rows = m ? JSON.parse(m[1]) : null; } catch (e2) { rows = null; }
    if (!rows || !rows.length) { console.log("FAIL no report from the page"); process.exit(1); }
    var fails = [];
    rows.forEach(function (r) { if (r.missing && r.missing.length) fails.push(r.screen + ": " + r.missing.join(", ")); });
    console.log(rows.map(function (r) { return "  " + r.screen + " -> " + r.images + " images" + (r.missing.length ? "  MISSING alt: " + r.missing.join(",") : ""); }).join("\n"));
    if (fails.length) { fails.forEach(function (f) { console.log("FAIL " + f); }); process.exit(1); }
    console.log("ok: every image on screen carries an alt");
}, 1500);
