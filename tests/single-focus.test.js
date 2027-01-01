/* tests/single-focus.test.js — one element on the screen carries the cursor, never two.

   Design round 25 (Muse 15): three elements were "focused" at the same time - a radio tile on the Home
   Screen that was not even visible, the prayer card, and the adhkar card on top of them. On a TV the
   cursor is the only thing telling a viewer where OK goes, so two rings, or a ring on a screen nobody can
   see, is a lie about where the press lands. This opens the adhkar page over the Home Screen in a real
   browser and counts every element carrying the focus class.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip single focus: no Chrome on this machine"); process.exit(0); }

var PROBE = [
    'window.addEventListener("load", function () {',
    '  function now() { return Math.round(performance.now()); }',
    '  var tries = 0;',
    '  (function waitHome() {',
    '    var ok = false; try { ok = !!(APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ok && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    '    setTimeout(function () {',
    '      try { APL.prayerPage.openAdhkar(); } catch (e) { document.title = "FOCUS-ERR open:" + e.message; return; }',
    '      setTimeout(function () {',
    '        var all = document.querySelectorAll(".is-focused");',
    '        var seen = [];',
    '        for (var i = 0; i < all.length; i++) {',
    '          var n = all[i], r = n.getBoundingClientRect();',
    '          seen.push((n.className || "").toString().split(" ")[0] +',
    '            (r.width && r.height ? "@" + Math.round(r.left) + "," + Math.round(r.top) : "@hidden"));',
    '        }',
        '        document.title = "FOCUS" + JSON.stringify({ count: seen.length, list: seen.slice(0, 8) });',
    '      }, 1400);',
    '    }, 900);',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-focus-"));
/* the copy this test works in is deleted when the process ends: 23 GB of them piled up in /tmp */
process.on("exit", function () { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} });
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
fs.writeFileSync(path.join(dir, "focusprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="focusprobe.js"></script>'));

var port = 9080 + Math.floor(Math.random() * 40);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) {
    if (msg) console.log(msg);
    try { server.kill("SIGKILL"); } catch (e) {}
    process.exit(code);
}
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            /* 13 Dec 2026: 30 s of virtual time was not enough while the rest of the suite kept the machine busy -
               the probe never reported and the test failed once in a full run, passing alone every time.
               The settings and memory probes already run on 120 s; this one matches them. */
            "--window-size=1920,1080", "--virtual-time-budget=120000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90000 });
    } catch (e) { finish(1, "FAIL single focus: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>FOCUS(\{.*?\})<\/title>/.exec(dom);
    if (!m) { finish(1, "FAIL single focus: the probe never reported"); }
    var v = null;
    try { v = JSON.parse(m[1]); } catch (e2) { finish(1, "FAIL single focus: unreadable report"); }
    if (v.count === 0) finish(1, "FAIL single focus: nothing carries the cursor at all");
    if (v.count > 1) finish(1, "FAIL single focus: " + v.count + " elements carry the focus class at once: " + v.list.join(", "));
    finish(0, "ok   single focus: one element (" + v.list[0] + ")");
}, 1200);
